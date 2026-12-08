// ---------- Olheiro: pedir um jogador em português e achar quem joga como um dos seus ----------
// A base do mundo tem as estatísticas da temporada, não os atributos de quem você não observou: "rápido" vira piques,
// "forte" vira duelos pelo alto, e a tela sempre diz como leu o pedido.
const OL_POS = [["GOL", /\bgoleir|\bguarda.?redes/], ["ZAG", /\bzagueir|\bzaga\b|\bdefesa central|\bbeque/], ["LAT", /\blatera/], ["VOL", /\bvolante|\bmedio defensivo|\bcabeca de area/],
  ["MEI", /\bmeia|\barmador|\bcamisa 10|\benganche/], ["PON", /\bponta|\bextremo|\bala ofensiv/], ["CA", /\bcentroavante|\batacante|\bcamisa 9|\bartilheiro|\bgoleador|\bmatador/], ["MC", /\bmeio.?camp|\bmeia central|\bmedio centro|\bbox to box/]];
const OL_SKILL = [
  [/rapid|veloz|velocid|arranc|corre muito/, "rápido", ["SprintsPer90"]],
  [/forte|fisico|alto\b|aereo|cabece|cabeca/, "forte pelo alto", ["HeadersCompletedPer90", "HeaderCompletionPercentage"]],
  [/desarm|marcador|marca bem|combativ|rouba/, "desarma", ["TacklesCompletedPer90", "TackleCompletionPercentage"]],
  [/intercept|le o jogo|antecip|posicionad/, "lê o jogo", ["InterceptionsPer90"]],
  [/press(ao|ion)|intens|incansavel|\braca\b/, "pressiona", ["PressuresCompletedPer90"]],
  [/passe|passa\b|passador|sai(da)? jogando|constro|bola no pe|qualidade tecnica|tecnic/, "passa bem", ["ProgressivePassesPer90", "PassCompletionPercentage"]],
  [/cria|assist|garcom|decisiv|visao/, "cria chances", ["ExpectedAssistsPer90", "KeyPassesPer90"]],
  [/dribl|habilidos|1x1|um contra um/, "dribla", ["DribblesMadePer90"]],
  [/cruza/, "cruza", ["CrossesCompletedPer90"]],
  [/goleador|artilheiro|faz(a)? gol|faz muitos gols|matador|finaliza|\bgols?\b/, "faz gol", ["NonPenaltyExpectedGoalsPer90", "GoalsPer90"]],
  [/conver|frio|aproveita/, "aproveita bem as chances", ["ExpectedGoalsPerShot", "GoalsPer90"]],
  [/segur|nao perde a bola|perde pouc/, "perde pouco a bola", ["PossessionLostPer90"]],
  [/defende|milagre|pega tudo|evita gol/, "evita gols", ["ExpectedGoalsPreventedPer90"]],
];
const OL_EX = ["zagueiro rápido e forte", "centroavante que faz gol, até 23 anos", "volante que desarma e passa bem, de graça", "ponta driblador barato", "lateral que cruza, fim de contrato"];
function olParse(text) {
  const t = fold(text), Q = { text, g: null, skills: [], ageMax: null, ageMin: null, cheap: /barat|custo.?beneficio|moneyball|pouco dinheiro/.test(t), free: /sem contrato|livre|sem clube/.test(t), end: /fim de contrato|contrato acabando|pre.?contrato|de graca|gratis/.test(t), world: /qualquer pais|mundo|estrangeir|gringo/.test(t) };
  const hit = OL_POS.find(([, rx]) => rx.test(t)); Q.g = hit ? hit[0] : null;
  for (const [rx, label, ks] of OL_SKILL) if (rx.test(t)) Q.skills.push({ label, ks });
  let m = /(?:ate|menos de|no maximo|abaixo de)\s*(\d\d)\s*anos/.exec(t) || /sub.?(\d\d)/.exec(t); if (m) Q.ageMax = +m[1];
  m = /(?:mais de|acima de|a partir de)\s*(\d\d)\s*anos/.exec(t); if (m) Q.ageMin = +m[1];
  if (Q.ageMax == null) { m = /\bate (?:os )?(1[5-9]|2\d|3\d)\b(?! ?(?:mil|reais|k\b|,|\.))/.exec(t); if (m) Q.ageMax = +m[1]; }
  // lado (lateral e ponta) e teto de salário, no período e na moeda da sua tela
  Q.side = /direit/.test(t) ? "D" : /esquerd|canhot/.test(t) ? "E" : null;
  m = /(?:ate|menos de|no maximo|abaixo de)\s*(?:r\$\s*)?(\d[\d.,]*)\s*(mil\b|k\b|reais|milh)/.exec(t);
  if (m && m[2] !== "milh") Q.wageMax = parseFloat(m[1].replace(/\.(?=\d{3})/g, "").replace(",", ".")) * (m[2] === "reais" ? 1 : 1000) / moneyK();
  if (Q.ageMax == null && /jovem|\bnov[oa]\b|promessa|garoto|joia/.test(t)) Q.ageMax = 21;
  if (Q.ageMin == null && /experient|rodado|veteran/.test(t)) Q.ageMin = 28;
  return Q;
}
// chance de vir: quem já joga no seu país vem mais fácil; veterano e liga fraca descem na ordem (só ordem, não filtro)
// um salário fora da curva no elenco não vira referência: quem ganha bem mais que o segundo maior perde pontos
const olPay2 = () => squadPrepared().map(q => q.wage || 0).sort((a, b) => b - a)[1] || Infinity;
function olEasy(p, Q = {}) {
  const d = divisionsList().find(x => x.key === divKey(p)), home = d && d.country && d.country === homeNation();
  return (home ? 14 : 0) - (Q.ageMin ? 0 : Math.max(0, (p.age || 0) - 30) * 4) - (!home && weakLeague(p) ? 10 : 0) - (p.wage > olPay2() * 1.4 ? 18 : 0);
}
// posição sem nome no pedido: a vaga mais fraca do seu time
function olRun(Q) {
  const sq = squadPrepared(), fname = FORMATIONS[S.formation] ? S.formation : "4-3-3", w = sq.length ? weakSlots(bestXI(sq, fname, true)).list[0] : null;
  const g = Q.g || (w ? w.g : "CA"), cap = Math.max(...sq.map(p => p.wage || 0), 1) * 1.2, cut = contractCutoff();
  const base = scoreGroup(g, 900, true), ks = [...new Set(Q.skills.flatMap(s => s.ks))], inv = new Set(["PossessionLostPer90", "GoalMistakes"]);
  const fn = Object.fromEntries(ks.map(k => [k, percentileFn(base.map(p => p[k] ?? 0))])), pc = (p, k) => inv.has(k) ? 100 - fn[k](p[k] ?? 0) : fn[k](p[k] ?? 0);
  const list = [];
  for (const p of base) {
    if (p.mine || (Q.ageMax && !(p.age <= Q.ageMax)) || (Q.ageMin && !(p.age >= Q.ageMin)) || (!Q.world && !fromHome(p))) continue;
    if (!(p.wage > 0 && p.wage <= cap) && !(Q.free && !p.club)) continue;
    if (Q.free && p.club) continue;
    if ((Q.skip && Q.skip.has(p.uid)) || (Q.wageMax && !(p.wage <= Q.wageMax)) || (Q.side && (g === "LAT" || g === "PON") && !sideOf(p.pos).includes(Q.side))) continue;
    if (Q.end && p.club && !(p.end && p.end <= cut)) continue;
    const S1 = Q.skills.map(s => ({ label: s.label, v: s.ks.reduce((a, k) => a + pc(p, k), 0) / s.ks.length }));
    // todas as qualidades pedidas contam: a pior delas puxa a nota para baixo
    const sk = S1.length ? S1.reduce((a, x) => a + x.v, 0) / S1.length * .6 + Math.min(...S1.map(x => x.v)) * .4 : p.score;
    list.push({ p, sk: S1, fit: sk * .75 + p.score * .25 + (Q.cheap ? p.cb * .35 : 0) });
  }
  const n = list.length;
  list.sort((a, b) => b.fit - a.fit); list.length = Math.min(n, 250);
  for (const z of list) z.fit += olEasy(z.p, Q);
  list.sort((a, b) => b.fit - a.fit);
  return { g, guessed: !Q.g, list: list.slice(0, 12), n, cap };
}

// "Joga como": distância entre os percentis da posição (os mesmos do índice), com o peso de cada métrica
// Sem minutos dele na base, o estilo sai dos atributos: cada número vira o atributo que o produz, e compara-se o
// desenho (no que ele é melhor e pior que ele mesmo), não o nível.
const OL_ATTR = { SprintsPer90: ["Pace", "Acceleration"], HeadersCompletedPer90: ["Heading", "JumpingReach"], HeaderCompletionPercentage: ["Heading", "Strength"], TacklesCompletedPer90: ["Tackling", "Aggression"], TackleCompletionPercentage: ["Tackling", "Decisions"],
  InterceptionsPer90: ["Anticipation", "Positioning"], PressuresCompletedPer90: ["WorkRate", "Stamina"], ProgressivePassesPer90: ["Passing", "Vision"], PassCompletionPercentage: ["Passing", "Decisions"], ExpectedAssistsPer90: ["Vision", "Technique"], KeyPassesPer90: ["Vision", "Passing"],
  ChancesCreatedPer90: ["Vision", "Technique"], DribblesMadePer90: ["Dribbling", "Flair"], CrossesCompletedPer90: ["Crossing"], NonPenaltyExpectedGoalsPer90: ["Movement", "Finishing"], GoalsPer90: ["Finishing", "Composure"], ShotsPer90: ["LongShots", "Movement"], ExpectedGoalsPerShot: ["Movement", "Decisions"],
  PossessionLostPer90: ["FirstTouch", "Composure"], ClearancesPer90: ["Positioning", "Bravery"], BlocksPer90: ["Bravery", "Positioning"], ExpectedGoalsPreventedPer90: ["Reflexes", "Handling"], TotalExpectedSavePercentage: ["Reflexes", "OneOnOnes"], GoalMistakes: ["Concentration", "Decisions"] };
function olTwins(me, g) {
  const base = scoreGroup(g, 450, false), M = PROFILES[g].metrics; let x = base.find(p => p.uid === me.uid), style = false;
  if (!x) {
    const v = M.map(m => avOf(me, OL_ATTR[m[0]] || [])), ok = v.filter(z => z != null); if (ok.length < 3) return null;
    const mean = ok.reduce((a, b) => a + b, 0) / ok.length; style = true;
    x = { uid: me.uid, score: null, pcts: v.map(z => z == null ? null : Math.max(-45, Math.min(45, (z - mean) * 9))) };
  }
  const W = PROFILES[g].metrics.map(m => m[2]), ws = W.reduce((a, b) => a + b, 0), cap = Math.max(...squadPrepared().map(p => p.wage || 0), 1) * 1.2;
  const L = [];
  for (const p of base) {
    if (p.mine || !(p.wage > 0 && p.wage <= cap) || !fromHome(p) || (p.minutes || 0) < 900) continue;
    let d = 0, c = 0;
    if (style) c = p.pcts.reduce((a, b) => a + b, 0) / W.length;
    for (let i = 0; i < W.length; i++) if (x.pcts[i] != null) d += W[i] * (p.pcts[i] - c - x.pcts[i]) ** 2;
    L.push({ p, sim: Math.max(0, 100 - Math.sqrt(d / ws) * 1.4) });
  }
  L.sort((a, b) => b.sim - a.sim); L.length = Math.min(L.length, 400);
  for (const z of L) z.o = z.sim + olEasy(z.p) * .6;
  L.sort((a, b) => b.o - a.o);
  const floor = style ? 60 : x.score - 5;
  const used = new Set(), take = f => L.filter(z => !used.has(z.p) && f(z.p)).slice(0, 3).map(z => (used.add(z.p), z));
  return { x, style, now: take(p => p.age >= 22 && p.age <= 30 && p.score >= floor), mid: take(p => p.age >= 19 && p.age <= 23 && p.score >= floor - 15), far: take(p => p.age <= 19) };
}
const olRow = (p, sub, n, lbl) => `<button class="mini-p" data-open="${p.idx}">${face(p, "sm")}<span class="mp-t"><b>${esc(p.name)}</b><small>${crest(p.clubUid, "xs")}${esc(p.club || "Sem clube")} · ${p.age} anos · ${p.wage > 0 ? money(p.wage) : "sem salário"}</small><small class="ol-why">${esc(sub)}</small></span><span class="ol-n"><b>${Math.round(n)}</b><small>${lbl}</small></span></button>`;

function pageScout() {
  const head = `<section class="hero"><div>${hero("olheiro", "Peça um jogador do jeito que você falaria com o seu olheiro, ou ache quem joga como um dos seus.")}</div></section>${`<nav class="subtabs" aria-label="Mercado">${MB_TABS.map(([k, l]) => `<a href="#${k}" class="${S.page === k ? "on" : ""}">${l}</a>`).join("")}</nav>`}`;
  const sq = squadPrepared(); if (!sq.length || !S.players.length) return head + noDataState();
  const q = S.olQ || "", Q = q ? olParse(q) : null, R = Q ? olRun(Q) : null;
  const read = R ? [`${PROFILES[R.g].name}${R.guessed ? " (a vaga mais fraca do seu time: você não disse a posição)" : ""}`, ...Q.skills.map(s => s.label), Q.ageMax ? `até ${Q.ageMax} anos` : "", Q.ageMin ? `${Q.ageMin} anos ou mais` : "", Q.free ? "sem clube" : Q.end ? "fim de contrato" : "", Q.cheap ? "custo-benefício" : "", Q.side && (R.g === "LAT" || R.g === "PON") ? (Q.side === "D" ? "pela direita" : "pela esquerda") : "", `salário até ${money(Math.min(R.cap, Q.wageMax || R.cap))}`, Q.world ? "qualquer país" : ""].filter(Boolean) : [];
  const ask = `<div class="card-plain ol-ask"><form class="ol-f" data-olform><label class="pill search"><svg><use href="#i-search"/></svg><input type="search" id="olq" value="${esc(q)}" placeholder="Ex.: zagueiro rápido e forte" autocomplete="off" aria-label="Que jogador você procura?"></label><button class="btn primary">Procurar</button></form>
    <div class="chips">${OL_EX.map(e => `<button class="chip${e === q ? " dark" : ""}" data-olex="${esc(e)}">${esc(e)}</button>`).join("")}</div>
    ${R ? `<p class="note">Entendi: ${read.map(x => `<b>${esc(x)}</b>`).join(" · ")}. ${R.n ? `${nint(R.n)} ${R.n === 1 ? "jogador cabe" : "jogadores cabem"} no pedido.` : ""}${Q.skills.length ? "" : " Sem qualidade no pedido, a ordem é pelo índice geral."}</p>
      ${R.list.length ? `<div class="ol-list">${R.list.map(z => olRow(z.p, z.sk.length ? z.sk.map(s => `${s.label}: ${pctTxt(s.v)}`).join(" · ") : `custo-benefício ${Math.round(z.p.cb)}`, z.p.score, "índice")).join("")}</div>` : `<p class="muted">Ninguém cabe nesse pedido dentro do seu salário. Tire um dos filtros ou escreva "qualquer país".</p>`}` : ""}
    <p class="note">As qualidades saem dos números da temporada, contra a mesma posição: "rápido" são piques por jogo e "forte", duelos pelo alto. Antes de comprar, mande o olheiro do FM ver os atributos. Para pedir falando, use o Analista (Alt+A).</p></div>`;
  const { xi } = xiSlots(sq), cand = sq.filter(p => p.group && (p.minutes || 0) > 0).sort((a, b) => (b.age || 0) - (a.age || 0));
  const me = sq.find(p => String(p.uid) === String(S.olTwin)) || (successionList(xi)[0] || {}).p || cand[0];
  const D = me ? olTwins(me, me.group) : null;
  const col = (t, s, L) => `<div class="ol-col"><h3>${t}</h3><p class="muted">${s}</p>${L.length ? L.map(z => olRow(z.p, `índice ${Math.round(z.p.score)}${D.x.score != null ? `, o seu tem ${Math.round(D.x.score)}` : ""}`, z.sim, "% igual")).join("") : `<p class="muted">Ninguém parecido no seu orçamento.</p>`}</div>`;
  const dna = `<div class="card-plain ol-dna"><div class="xi-top"><h2 class="card-title">Quem joga como</h2>
      <label class="pill sel"><span class="k">Jogador</span><select data-oltwin aria-label="Jogador do seu elenco">${sq.slice().sort((a, b) => a.name.localeCompare(b.name, "pt")).map(p => `<option value="${p.uid}"${me && p.uid === me.uid ? " selected" : ""}>${esc(p.name)} · ${esc(posLbl(p))}, ${p.age} anos</option>`).join("")}</select></label></div>
    ${D ? `<div class="ol-cols">${col("Pronto hoje", D.style ? "22 a 30 anos, índice 60 ou mais" : "22 a 30 anos, rende igual ou mais", D.now)}${col("Para desenvolver", D.style ? "19 a 23 anos, índice 45 ou mais" : "19 a 23 anos, perto do nível dele", D.mid)}${col("Aposta", "até 19 anos, mesmo estilo", D.far)}</div>
      <p class="note">${D.style ? `${esc(shortName(me.name))} ainda não tem minutos na base: o Radar compara o estilo pelos atributos dele (no que é melhor e pior) com os números dos outros.` : `Compara ${PROFILES[me.group].metrics.length} números de ${esc(PROFILES[me.group].plural)} por 90 minutos.`} Serve para trocar ${esc(shortName(me.name))} sem mudar o jeito de o time jogar.</p>`
      : `<p class="muted">${me ? `${esc(me.name)} ainda não tem minutos suficientes na base para comparar.` : "Sem jogadores com minutos na base."} Escolha outro jogador ou releia a base depois de alguns jogos.</p>`}</div>`;
  return head + ask + dna;
}

// ---------- Liga: cada posição do seu time contra os titulares da liga, e o ranking do time em cada número ----------
const LG_RANK = [["NonPenaltyExpectedGoalsPer90", "Qualidade das chances (npxG)"], ["GoalsPer90", "Gols"], ["ShotsPer90", "Chutes"], ["KeyPassesPer90", "Passes decisivos"], ["ProgressivePassesPer90", "Passes progressivos"], ["PressuresCompletedPer90", "Pressões certas"], ["TacklesCompletedPer90", "Desarmes"], ["InterceptionsPer90", "Interceptações"], ["HeadersCompletedPer90", "Duelos pelo alto"], ["PossessionLostPer90", "Perdas de posse", true]];
const LG_N = { GOL: 1, ZAG: 2, LAT: 2, VOL: 1, MC: 2, MEI: 1, PON: 2, CA: 1 };
function lgData() {
  const me = S.players.find(p => p.mine && (p.minutes || 0) > 0); if (!me) return null;
  const key = divKey(me), teams = teamsOf(key), mine = teams.find(t => t.mine);
  const pos = GROUP_ORDER.map(g => {
    const by = new Map();
    for (const p of scoreGroup(g, 450, false)) if (divKey(p) === key && p.club) { if (!by.has(p.club)) by.set(p.club, []); by.get(p.club).push(p); }
    // titulares = quem mais jogou na posição
    const T = [...by].map(([club, ps]) => { const top = ps.sort((a, b) => b.minutes - a.minutes).slice(0, LG_N[g]); return { club, clubUid: top[0].clubUid, ps: top, mine: top.some(p => p.mine), v: top.reduce((a, p) => a + p.score, 0) / top.length }; }).sort((a, b) => b.v - a.v);
    const m = T.find(t => t.mine); if (T.length < 4) return null;
    return { g, T, m, avg: T.reduce((a, t) => a + t.v, 0) / T.length, best: T[0], rank: m ? T.indexOf(m) + 1 : null };
  }).filter(Boolean);
  const ranks = mine && teams.length >= 4 ? LG_RANK.map(([k, l, inv]) => { const s = teams.slice().sort((a, b) => inv ? a[k] - b[k] : b[k] - a[k]); return { k, l, v: mine[k], rank: s.indexOf(mine) + 1, of: s.length }; }).filter(r => Number.isFinite(r.v)) : [];
  return { div: me.division, pos, ranks, teams };
}
function pageLeague() {
  const head = `<section class="hero"><div>${hero("liga", "Onde seu time está acima e abaixo da liga, pelo que cada um fez na temporada da base.")}</div></section>${groupTabs()}`;
  const D = S.players.length ? lgData() : null;
  if (!D || (!D.pos.length && !D.ranks.length)) return head + (S.players.length ? stateCard("Ainda sem comparação", "A base precisa de pelo menos 4 times da sua liga com jogos na temporada. Depois de umas 10 rodadas, releia a base.") : noDataState());
  const P = D.pos.filter(x => x.m).sort((a, b) => (b.m.v - b.avg) - (a.m.v - a.avg)), none = D.pos.filter(x => !x.m);
  const bad = P.slice().reverse().find(x => x.m.v < x.avg - 3), good = P.find(x => x.m.v > x.avg + 3), rs = D.ranks.slice().sort((a, b) => a.rank - b.rank), r0 = rs[0], r1 = rs[rs.length - 1];
  const ans = answerStrip([
    good && { k: "Ponto forte", tone: "ok", v: `${esc(PROFILES[good.g].name)}: ${good.rank}º de ${good.T.length}`, why: `${good.m.ps.map(p => esc(shortName(p.name))).join(" e ")} ${good.m.ps.length > 1 ? "rendem" : "rende"} ${Math.round(good.m.v)}, contra ${Math.round(good.avg)} dos titulares da liga.` },
    bad && { k: "Reforce", tone: "bad", v: `${esc(PROFILES[bad.g].name)}: ${bad.rank}º de ${bad.T.length}`, why: `${bad.m.ps.map(p => esc(shortName(p.name))).join(" e ")} ${bad.m.ps.length > 1 ? "rendem" : "rende"} ${Math.round(bad.m.v)}, contra ${Math.round(bad.avg)} da liga. Peça nomes em Mercado → Olheiro.` },
    r1 && r0 !== r1 && { k: "No jogo", tone: "nt", v: `${r0.rank}º em ${esc(lcFirst(r0.l))}`, why: `E ${r1.rank}º de ${r1.of} em ${esc(lcFirst(r1.l))}: é o número que mais pede trabalho.` }]);
  const x = v => `${Math.max(0, Math.min(100, v)).toFixed(1)}%`;
  const posCard = `<div class="card-plain"><h2 class="card-title">Suas posições contra a liga</h2>
    <div class="lg-l">${P.map(z => `<div class="lg-r"><span class="lg-n"><b>${esc(PROFILES[z.g].name)}</b><small>${z.m.ps.map(p => `<button class="linklike" data-open="${p.idx}">${esc(shortName(p.name))}</button>`).join(", ")}</small></span>
      <span class="lg-b" role="img" aria-label="Seu índice ${Math.round(z.m.v)}, média da liga ${Math.round(z.avg)}, melhor ${Math.round(z.best.v)}"><i class="${z.m.v >= z.avg ? "up" : "dn"}" style="width:${x(z.m.v)}"></i><em style="left:${x(z.avg)}" title="Média dos titulares da liga: ${Math.round(z.avg)}"></em><u style="left:${x(z.best.v)}" title="Melhor da liga: ${esc(z.best.club)}, ${Math.round(z.best.v)}"></u></span>
      <span class="lg-v"><b>${Math.round(z.m.v)}</b><small>${z.rank}º de ${z.T.length}</small></span></div>`).join("")}</div>
    <p class="note">Barra = índice (0 a 100) de quem mais jogou. Traço escuro = média dos titulares da liga; pontilhado = o melhor time.${none.length ? ` Sem titular com minutos em ${none.map(z => esc(PROFILES[z.g].name.toLowerCase())).join(", ")}.` : ""}</p></div>`;
  const rkCard = `<div class="card-plain"><h2 class="card-title">Seu time em cada número</h2>
    <div class="lg-l">${rs.map(r => `<div class="lg-k"><span>${esc(r.l)}</span><span class="lg-dots"><i class="${r.rank <= r.of / 3 ? "up" : r.rank > r.of * 2 / 3 ? "dn" : ""}" style="left:${(100 * (r.rank - 1) / Math.max(1, r.of - 1)).toFixed(1)}%"></i></span><b>${r.rank}º</b><small>${fm(r.k, r.v)}</small></div>`).join("") || `<p class="muted">Seu time ainda tem poucos minutos na base.</p>`}</div>
    <p class="note">Posição entre os ${D.teams.length} times de ${esc(D.div || "sua liga")}, do primeiro (esquerda) ao último. Por jogo, somando o que cada um faz por 90 minutos.</p></div>`;
  let xr = ""; try { xr = leagueXray(); } catch { }
  return head + ans + `<div class="home-grid lg-grid">${posCard}${rkCard}</div>${xr}`;
}
function olClick(t) { const e = t.closest("[data-olex]"); if (!e) return false; S.olQ = e.dataset.olex; render(); return true; }
document.addEventListener("submit", e => { if (!e.target.matches("[data-olform]")) return; e.preventDefault(); S.olQ = document.getElementById("olq").value.trim(); render(); });
document.addEventListener("change", e => { if (e.target.matches("[data-oltwin]")) { S.olTwin = e.target.value; render(); } });
