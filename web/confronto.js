// ---------- Raio-X do confronto: previsão, escalação provável deles, duelos, bola parada e roteiro do jogo ----------
// O que o FM não junta numa tela: a condição, o ritmo e as lesões do elenco adversário, os 11 que eles devem usar,
// quem ganha cada duelo pelos atributos e o que fazer minuto a minuto. Tudo sai dos dados que o Radar lê do jogo;
// do lado deles, os atributos são os que o seu olheiro conhece (faixa "10-14" vale o meio).

const cxAvg = a => { const v = a.filter(x => x != null && !Number.isNaN(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const pctR = v => `${Math.round(v * 100)}%`;
const avOf = (p, ks) => cxAvg(ks.map(k => attr(p, k)));
const aerialOf = p => avOf(p, ["Heading", "JumpingReach", "Strength", "Bravery"]);
const posTag = s => `${(PROFILES[s.g] || {}).short || s.g}${s.side ? " " + s.side : ""}`;
const sideTxt = s => s === "E" ? "esquerda" : s === "D" ? "direita" : "meio";

// ===== Os 11 prováveis do adversário =====
// Formação: a que melhor encaixa o elenco deles pelos atributos conhecidos. Quem está lesionado ou de férias fica fora.
function oppXIPlan(opp, days) {
  if ((opp || []).length < 11) return null;
  for (const o of opp) o.group = o.group || groupOf(o.pos);
  const okP = p => (p.injured !== "True" && p.holiday !== "True") || fitOf(p, days).st === "back";
  let best = null;
  for (const f of Object.keys(FORMATIONS)) {
    const xi = bestXI(opp, f, true), fill = xi.filter(s => s.r);
    const sc = fill.reduce((a, s) => a + s.r.v, 0) + fill.length * .5;
    if (!best || sc > best.sc) best = { f, xi, sc };
  }
  // vagas sem atributo conhecido: o da posição com mais minutos (ou maior salário)
  const used = new Set(best.xi.map(s => s.p).filter(Boolean));
  const byUse = (a, b) => (b.minutes || 0) - (a.minutes || 0) || (b.wage || 0) - (a.wage || 0);
  for (const s of best.xi) if (!s.p) {
    const c = opp.filter(p => okP(p) && !used.has(p) && p.group === s.g).sort(byUse)[0]
      || opp.filter(p => okP(p) && !used.has(p) && p.group && p.group !== "GOL" && s.g !== "GOL").sort(byUse)[0];
    if (c) { s.p = c; used.add(c); s.r = null; }
  }
  // desfalques: quem estaria no 11 com todos disponíveis e está fora
  const full = bestXI(opp, best.f, false), out = [];
  full.forEach((s, i) => { if (s.p && !used.has(s.p) && !okP(s.p)) out.push({ p: s.p, g: s.g, lv: s.r ? s.r.v : null, sub: best.xi[i] && best.xi[i].p, subLv: best.xi[i] && best.xi[i].r ? best.xi[i].r.v : null }); });
  // estado de cada titular deles no dia do jogo
  const state = s => {
    const p = s.p, c = condOnMatchDay(p, days), f = fitOf(p, days), why = [];
    if (c != null && c < 90) why.push(`condição prevista ${Math.round(c)}%`);
    if (p.sharp != null && p.sharp >= 0 && p.sharp < 70) why.push(`ritmo ${Math.round(p.sharp)}%`);
    if (f.games >= 3) why.push(`${f.games} jogos em 14 dias`);
    if ((p.injRisk || 0) >= 2) why.push("risco de lesão alto");
    return why;
  };
  const xi = best.xi.filter(s => s.p);
  for (const s of xi) s.why = state(s);
  return { f: best.f, xi: best.xi, out, known: opp.filter(known).length, n: opp.length };
}

// ===== Duelos pelos atributos =====
// pares: atributo de quem ataca × atributo de quem defende
const DUEL_WING = [["Pace", "Pace"], ["Acceleration", "Acceleration"], ["Dribbling", "Tackling"], ["Technique", "Marking"], ["Agility", "Positioning"]];
const DUEL_BOX = [["Pace", "Pace"], ["Movement", "Positioning"], ["Strength", "Strength"], ["Heading", "Heading"], ["JumpingReach", "JumpingReach"], ["Finishing", "Marking"]];
const DUEL_MID = [["Passing", "Passing"], ["Stamina", "Stamina"], ["WorkRate", "WorkRate"], ["Decisions", "Decisions"], ["Technique", "Tackling"]];
function duelOf(a, b, pairs) {
  const rows = pairs.map(([ka, kb]) => { const va = attr(a, ka), vb = attr(b, kb); return va == null || vb == null ? null : { ka, kb, va, vb, d: va - vb }; }).filter(Boolean);
  if (rows.length < 3) return null;
  return { m: rows.reduce((s, r) => s + r.d, 0) / rows.length, rows: rows.slice().sort((x, y) => Math.abs(y.d) - Math.abs(x.d)) };
}
const pairLbl = r => r.ka === r.kb ? ATTR_PT[r.ka] : `${ATTR_PT[r.ka]} × ${(ATTR_PT[r.kb] || "").toLowerCase()}`;
function duelsOf(my, th) {
  const D = [], M = my.filter(s => s.p), T = th.filter(s => s.p);
  const flip = s => s === "E" ? "D" : "E";
  const find = (L, gs, side) => { for (const g of gs) { const s = L.find(z => z.g === g && (side == null || z.side === side)); if (s) return s; } return null; };
  for (const side of ["E", "D"]) {
    // seu jogador de lado contra o defensor do lado oposto deles
    const a = find(M, ["PON", "MEI", "LAT"], side), b = find(T, ["LAT", "ZAG"], flip(side));
    if (a && b) { const r = duelOf(a.p, b.p, DUEL_WING); if (r) D.push({ kind: "atk", where: sideTxt(side), me: a, them: b, r, adv: r.m }); }
    // o atacante de lado deles contra o seu lateral
    const c = find(T, ["PON", "MEI", "LAT"], flip(side)), d = find(M, ["LAT", "ZAG"], side);
    if (c && d) { const r = duelOf(c.p, d.p, DUEL_WING); if (r) D.push({ kind: "def", where: sideTxt(side), me: d, them: c, r, adv: -r.m }); }
  }
  // seu centroavante contra o zagueiro mais fraco deles; o centroavante deles contra o seu zagueiro mais fraco
  const defSc = s => avOf(s.p, ["Marking", "Positioning", "Heading", "Pace"]) ?? 99;
  const myCA = M.filter(s => s.g === "CA").sort((x, y) => (y.r ? y.r.v : 0) - (x.r ? x.r.v : 0))[0], thZ = T.filter(s => s.g === "ZAG").sort((x, y) => defSc(x) - defSc(y))[0];
  if (myCA && thZ) { const r = duelOf(myCA.p, thZ.p, DUEL_BOX); if (r) D.push({ kind: "atk", where: "área", me: myCA, them: thZ, r, adv: r.m }); }
  const thCA = T.filter(s => s.g === "CA").sort((x, y) => (y.r ? y.r.v : 0) - (x.r ? x.r.v : 0))[0], myZ = M.filter(s => s.g === "ZAG").sort((x, y) => defSc(x) - defSc(y))[0];
  if (thCA && myZ) { const r = duelOf(thCA.p, myZ.p, DUEL_BOX); if (r) D.push({ kind: "def", where: "área", me: myZ, them: thCA, r, adv: -r.m }); }
  // meio: o seu melhor meio-campista contra o volante (ou meia) deles
  const myM = M.filter(s => ["MC", "MEI", "VOL"].includes(s.g)).sort((x, y) => (y.r ? y.r.v : 0) - (x.r ? x.r.v : 0))[0], thM = find(T, ["VOL", "MC", "MEI"]);
  if (myM && thM) { const r = duelOf(myM.p, thM.p, DUEL_MID); if (r) D.push({ kind: "mid", where: "meio", me: myM, them: thM, r, adv: r.m }); }
  return D.sort((x, y) => Math.abs(y.adv) - Math.abs(x.adv));
}
function duelText(x) {
  const me = shortName(x.me.p.name), th = shortName(x.them.p.name), k = x.r.rows.slice(0, 2).map(r => `${pairLbl(r)} ${nf(r.va, 0)} × ${nf(r.vb, 0)}`).join(" · ");
  const strong = Math.abs(x.adv) >= 1;
  if (x.kind === "atk") return x.adv >= 1
    ? { tone: "pro", tag: "Vantagem sua", t: x.where === "área" ? `${me} ganha de ${th} na área` : `Ataque pela ${x.where}: ${me} ganha de ${th}`, k,
      act: x.where === "área" ? `Bola na área para ${me}: cruzamentos e bolas nas costas de ${th}.` : `Concentre as jogadas pela ${x.where}: ${me} no 1x1 contra ${th}.` }
    : x.adv <= -1 ? { tone: "con", tag: "Vantagem deles", t: `${th} segura ${me}${x.where === "área" ? " na área" : ` pela ${x.where}`}`, k, act: `Não insista por aí: crie pelo outro lado ou com o meia.` }
    : { tone: "", tag: "Parelho", t: `${me} × ${th}${x.where === "área" ? " na área" : ` pela ${x.where}`}`, k, act: "Duelo equilibrado: decide no detalhe." };
  if (x.kind === "def") return x.adv <= -1
    ? { tone: "bad", tag: "Perigo", t: x.where === "área" ? `${th} ganha de ${me} na sua área` : `${th} ganha de ${me} pela sua ${x.where}`, k,
      act: `No FM, Tácticas → Adversário: Marcação Apertada em ${th}${x.where === "área" ? "" : " e cobertura do volante por esse lado"}.` }
    : x.adv >= 1 ? { tone: "pro", tag: "Seguro", t: `${me} segura ${th}${x.where === "área" ? " na área" : ` pela ${x.where}`}`, k, act: `${me} dá conta sozinho: dá para liberar o apoio por esse lado.` }
    : { tone: "", tag: "Parelho", t: `${me} × ${th}${x.where === "área" ? " na área" : ` pela ${x.where}`}`, k, act: "Atenção normal." };
  return strong
    ? { tone: x.adv > 0 ? "pro" : "con", tag: x.adv > 0 ? "Vantagem sua" : "Vantagem deles", t: x.adv > 0 ? `Seu meio manda: ${me} × ${th}` : `O meio deles é melhor: ${th} × ${me}`, k,
      act: x.adv > 0 ? `Passe pelo ${me}: o time ganha o meio e fica mais com a bola.` : `Feche o meio e saia mais direto: evite trocar passes onde ${th} manda.` }
    : { tone: "", tag: "Parelho", t: `Meio parelho: ${me} × ${th}`, k, act: "Ninguém manda no meio pelos atributos." };
}

// ===== Previsão do placar =====
// Força: média do nível dos dois 11 prováveis (quando o olheiro conhece ao menos 7 titulares deles); sem isso, o que
// o FM diz dos elencos ou a reputação. Ajustes pela condição e pelo ritmo no dia do jogo e pelo mando. Gols por Poisson.
function poissonP(l, k) { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; }
function matchModel(P, O, nx, home, days) {
  const myL = P ? cxAvg(P.xi.map(s => s.r && s.r.v)) : null, myN = P ? P.xi.filter(s => s.r).length : 0;
  const opL = O ? cxAvg(O.xi.map(s => s.r && s.r.v)) : null, opN = O ? O.xi.filter(s => s.r).length : 0;
  let mode, d;
  if (myL != null && opL != null && opN >= 7 && myN >= 9) { mode = "attr"; d = (myL - opL) * .22; }
  else if (fmEven()) { mode = "fm"; d = 0; }
  else { mode = "rep"; const a = +nx.myRep || 0, b = +nx.opponentRep || 0; d = a && b ? -.35 * Math.log(b / a) : 0; }
  const cAvg = xi => cxAvg((xi || []).map(s => s.p ? condOnMatchDay(s.p, days) : null)), shAvg = xi => cxAvg((xi || []).map(s => s.p && s.p.sharp >= 0 ? s.p.sharp : null));
  const myC = P ? cAvg(P.xi) : null, opC = O ? cAvg(O.xi) : null, mySh = P ? shAvg(P.xi) : null, opSh = O ? shAvg(O.xi) : null;
  let adj = 0;
  if (myC != null && opC != null) adj += (myC - opC) / 100;
  if (mySh != null && opSh != null) adj += (mySh - opSh) / 200;
  const h = home ? .12 : -.12, rawLm = 1.3 * Math.exp(d + adj + h), rawLo = 1.3 * Math.exp(-d - adj - h);
  // calibragem pelo placar de acertos: o modelo corrige o próprio viés de gols depois de jogos conferidos
  const K = typeof predCalib === "function" ? predCalib() : { f: 1, a: 1, n: 0 }, lm = rawLm * K.f, lo = rawLo * K.a;
  let pW = 0, pD = 0, pL = 0; const sc = [];
  for (let i = 0; i <= 7; i++) for (let j = 0; j <= 7; j++) { const p = poissonP(lm, i) * poissonP(lo, j); sc.push([i, j, p]); if (i > j) pW += p; else if (i === j) pD += p; else pL += p; }
  const t = pW + pD + pL; pW /= t; pD /= t; pL /= t;
  sc.sort((a, b) => b[2] - a[2]);
  return { mode, myL, opL, opN, myC, opC, mySh, opSh, lm, lo, rawLm, rawLo, calib: K, pW, pD, pL, top: sc.slice(0, 3) };
}

// ===== Bola parada =====
function setPieces(P, O, pen) {
  const xi = P.xi.filter(s => s.p).map(s => s.p);
  const rank = (L, f) => L.map(p => ({ p, v: f(p) })).filter(z => z.v != null).sort((a, b) => b.v - a.v);
  const plus = (k, k2, w) => p => attr(p, k) == null ? null : attr(p, k) + (attr(p, k2) ?? 10) * w;
  const takers = [
    ["Pênaltis", "Marc. de Penáltis", rank(xi, plus("PenaltyTaking", "Composure", .25)), "PenaltyTaking"],
    ["Escanteios", "Marcadores de Cantos", rank(xi, p => attr(p, "Corners")), "Corners"],
    ["Faltas", "Marcador de Livres", rank(xi, p => attr(p, "FreeKicks")), "FreeKicks"],
    ["Laterais longos", "Marcador de Lançamentos Laterais", rank(xi, p => attr(p, "LongThrows")), "LongThrows"],
    ["Capitão", "Capitães", rank(xi, plus("Leadership", "Determination", .25)), "Leadership"],
  ].filter(t => t[2].length);
  const myAir = rank(xi.filter(p => p.group !== "GOL"), aerialOf);
  const thXI = O ? O.xi.filter(s => s.p && s.g !== "GOL") : [];
  const thDef = rank(thXI.filter(s => ["ZAG", "LAT", "VOL"].includes(s.g)).map(s => s.p), aerialOf);
  const thAir = rank(thXI.map(s => s.p), aerialOf);
  const myDef = rank(P.xi.filter(s => s.p && ["ZAG", "VOL", "LAT"].includes(s.g)).map(s => s.p), aerialOf);
  const shoot = pen ? rank(xi.filter(p => p.group !== "GOL"), plus("PenaltyTaking", "Composure", .5)).slice(0, 5) : null;
  return { takers, myAir, thDef, thAir, myDef, shoot };
}

// ===== Tudo do próximo jogo, guardado até mudar o jogo ou os dados =====
function cxData() {
  const nx = (S.status || {}).next || {}; if (!nx.opponent || !(S.squad || []).length) return null;
  const t = (S.tactic || {}).tactic || {};
  const key = `${nx.opponent}|${S.status.squadRev}|${(S.opp || []).length}|${(S.players || []).length}|${S.status.gameDate}|${S.formation}|${t.readAt || ""}`;
  if (S._cx && S._cx.key === key) return S._cx;
  const days = daysToMatch(nx), x = apNextFx(), home = x ? x.home : /casa/i.test(nx.where || "");
  let A = null; try { A = apNextCtx().A; } catch { }
  let P = null, O = null;
  try { P = matchdayPlan(nx, A); } catch (e) { console.warn("confronto", e); }
  try { O = oppXIPlan(S.opp || [], days); } catch (e) { console.warn("confronto", e); }
  const M = matchModel(P, O, nx, home, days);
  const D = P && O ? duelsOf(P.xi, O.xi) : [];
  const T = x ? tieInfo(x, apFixtures()) : null, pen = !!(T && (T.leg === 2 || T.leg === 0) && !(x && x.friendly));
  const SP = P ? setPieces(P, O, pen) : null;
  return (S._cx = { key, nx, days, x, home, A, P, O, M, D, T, pen, SP });
}

// ===== O que só o Radar mostra: as leituras mais fortes, em ordem =====
function cxInsights(C) {
  const I = [], { O, D, SP, M } = C;
  if (O) {
    for (const o of O.out) {
      const drop = o.lv != null && o.subLv != null ? o.lv - o.subLv : null;
      I.push({ w: 3 + (drop || 0), tone: "pro", t: `${shortName(o.p.name)} (${(PROFILES[o.g] || {}).short || ""}) não joga`,
        d: `${o.p.injured === "True" ? `Lesionado${o.p.injDays ? `, ${nDias(o.p.injDays)}` : ""}` : "De férias"}. ${o.sub ? `Deve entrar ${shortName(o.sub.name)}${drop != null && drop > 0 ? `, ${lvText(drop)} pontos de nível abaixo` : ""}: explore esse setor.` : "Eles não têm reserva da posição."}` });
    }
    const xi = O.xi.filter(s => s.p), rusty = xi.filter(s => s.p.sharp != null && s.p.sharp >= 0 && s.p.sharp < 70), tired = xi.filter(s => { const c = condOnMatchDay(s.p, C.days); return c != null && c < 90; });
    if (rusty.length >= 3) I.push({ w: 2.2 + rusty.length / 3, tone: "pro", t: `${rusty.length} titulares deles sem ritmo de jogo`,
      d: `Ritmo médio de ${Math.round(cxAvg(rusty.map(s => s.p.sharp)))}% (${rusty.slice(0, 3).map(s => shortName(s.p.name)).join(", ")}${rusty.length > 3 ? "…" : ""}). Sem ritmo, eles cansam e erram mais no fim: acelere no segundo tempo.` });
    if (tired.length >= 2) I.push({ w: 2 + tired.length / 3, tone: "pro", t: `${tired.length} titulares deles chegam cansados`,
      d: `${tired.slice(0, 3).map(s => `${shortName(s.p.name)} ${Math.round(condOnMatchDay(s.p, C.days))}%`).join(", ")} de condição prevista no dia. Pressione o setor deles e ponha gente descansada no fim.` });
    if (O.known < O.n * .4) I.push({ w: 1.6, tone: "note", t: `Seu olheiro conhece ${O.known} de ${O.n} jogadores deles`,
      d: "Com mais relatório, a escalação provável, os duelos e a previsão ficam mais precisos. No FM: Tácticas → Adversário → Ver Relatório da equipa." });
  }
  for (const x of D.slice(0, 4)) {
    if (Math.abs(x.adv) < 1.2) continue;
    const t = duelText(x);
    I.push({ w: 1.8 + Math.abs(x.adv) / 2, tone: t.tone === "bad" ? "bad" : t.tone === "con" ? "con" : "pro", t: t.t, d: `${t.k}. ${t.act}` });
  }
  if (SP && SP.myAir[0] && SP.thDef.length) {
    const a = SP.myAir[0], b = SP.thDef[SP.thDef.length - 1];
    if (a.v - b.v >= 2) I.push({ w: 1.7 + (a.v - b.v) / 3, tone: "pro", t: `Escanteio na cabeça de ${shortName(a.p.name)}`,
      d: `No alto (cabeceio, impulsão, força e coragem), ${nf(a.v, 1)} contra ${nf(b.v, 1)} do ${shortName(b.p.name)}, o mais fraco deles. Bate fechado na direção dele.` });
  }
  if (SP && SP.thAir[0] && SP.myDef[0] && SP.thAir[0].v - SP.myDef[0].v >= 1.5) {
    const a = SP.thAir[0];
    I.push({ w: 1.7 + (a.v - SP.myDef[0].v) / 3, tone: "bad", t: `Cuidado com ${shortName(a.p.name)} nas bolas paradas`,
      d: `No alto ele tem ${nf(a.v, 1)}; o seu melhor defensor nisso, ${shortName(SP.myDef[0].p.name)}, ${nf(SP.myDef[0].v, 1)}. Ponha ${shortName(SP.myDef[0].p.name)} colado nele nos escanteios.` });
  }
  if (M.mode === "attr" && M.myL != null && M.opL != null && Math.abs(M.myL - M.opL) >= .8) I.push({ w: 1.5 + Math.abs(M.myL - M.opL), tone: M.myL > M.opL ? "pro" : "con",
    t: M.myL > M.opL ? "Seu 11 é melhor nos atributos" : "O 11 deles é melhor nos atributos", d: `Nível médio ${lvText(M.myL)} × ${lvText(M.opL)} nas posições em que cada um joga. ${M.myL > M.opL ? "A reputação não diz tudo: dá para jogar para vencer." : "Compense com organização e bola parada."}` });
  return I.sort((a, b) => b.w - a.w);
}

// ===== Cartões =====
function rxCard(C) {
  const { M, nx, home, O } = C, club = (S.status || {}).club || "Você";
  const I = cxInsights(C).slice(0, 4);
  const w = Math.round(M.pW * 100), d = Math.round(M.pD * 100), l = 100 - w - d;
  const top = M.top[0], base = M.mode === "attr" ? `pelos atributos dos dois 11 prováveis (o olheiro conhece ${M.opN} dos 11 deles), a condição, o ritmo e o mando`
    : M.mode === "fm" ? "pelo que o FM diz dos elencos (mesmo valor), com a condição, o ritmo e o mando; o olheiro conhece poucos titulares deles"
    : "pela reputação dos clubes, com o mando; o olheiro conhece poucos titulares deles";
  const kp = (lbl, a, b, fmt) => a == null && b == null ? "" : `<div class="rx-kp"><small>${lbl}</small><span><b>${a == null ? "–" : fmt(a)}</b><i>×</i><b>${b == null ? "?" : fmt(b)}</b></span>${vsBar(a, b)}</div>`;
  const outN = O ? O.out.length : null;
  return `<section class="card-plain rx">
    <div class="rx-g">
      <div class="rx-m">
        <div class="rx-teams">
          <span class="rx-t">${crest(myClubUid(), "md")}<b>${esc(club)}</b><small>${home ? "em casa" : "fora"}</small></span>
          <span class="rx-sc"><small>placar mais provável</small><b>${top[0]} × ${top[1]}</b><small>depois: ${M.top.slice(1).map(s => `${s[0]}×${s[1]}`).join(", ")}</small></span>
          <span class="rx-t r">${crest(oppClubUid(), "md")}<b>${esc(nx.opponent)}</b><small>${home ? "fora" : "em casa"}</small></span>
        </div>
        <div class="rx-bar" role="img" aria-label="Vitória ${w}%, empate ${d}%, derrota ${l}%"><i class="w" style="flex:${w}"></i><i class="d" style="flex:${d}"></i><i class="l" style="flex:${l}"></i></div>
        <div class="rx-lg"><span><b>${w}%</b> vitória</span><span><b>${d}%</b> empate</span><span><b>${l}%</b> derrota</span></div>
        <p class="rx-v">${esc(w - l >= 25 ? "Você é favorito: jogue para vencer." : w - l >= 8 ? "Leve vantagem sua: o jogo está na sua mão." : l - w >= 25 ? "Eles são favoritos: um empate já é bom resultado." : l - w >= 8 ? "Leve vantagem deles: organização primeiro." : "Jogo parelho: decide no detalhe, na bola parada e no banco.")}</p>
        <div class="rx-kps">
          ${kp("Nível do 11", M.myL, M.opL, v => lvText(v))}
          ${kp("Condição no dia", M.myC, M.opC, v => `${Math.round(v)}%`)}
          ${kp("Ritmo de jogo", M.mySh, M.opSh, v => `${Math.round(v)}%`)}
          ${kp("Desfalques", (C.P ? C.P.xi.filter(s => s.repl).length : 0), outN, v => v)}
        </div>
        <p class="note">Estimativa do Radar ${base}. Gols esperados: ${nf(M.lm, 1)} × ${nf(M.lo, 1)}.</p>
      </div>
      <div class="rx-i"><h3>O que só o Radar mostra</h3>
        ${I.length ? I.map(x => `<div class="rx-in ${x.tone}"><span class="vt dk">${vic(viPick(VI_INS, x.t) || (x.tone === "bad" ? "alert" : "duel"))}</span><span><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span></div>`).join("") : `<p class="muted">Nada fora do normal entre os dois elencos.</p>`}
        <a class="btn sm" href="#adversario">Adversário em detalhe<svg><use href="#i-arrow"/></svg></a>
      </div>
    </div></section>`;
}

function oppXICard(C) {
  const { O, nx } = C; if (!O) return "";
  const base = new Map((S.players || []).map(p => [p.uid, p]));
  const xi = O.xi.map(s => s.p ? { ...s, p: { ...s.p, idx: (base.get(s.p.uid) || {}).idx } } : s);
  const pitch = pitchXI(xi).replace(/ data-open="undefined"/g, "");
  let rows = [
    ...O.out.map(o => `<div class="ox-r"><span class="why pro">Fora</span><span><b>${esc(shortName(o.p.name))}</b> ${esc((PROFILES[o.g] || {}).short || "")} · ${o.p.injured === "True" ? `lesionado${o.p.injDays ? `, ${nDias(o.p.injDays)}` : ""}` : "de férias"}${o.sub ? `; entra ${esc(shortName(o.sub.name))}` : ""}</span></div>`),
  ];
  // titulares deles fora do ideal, agrupados pelo motivo (um por linha ficava repetitivo)
  const tit = O.xi.filter(s => s.p), grp = (lbl, L, f) => L.length ? `<div class="ox-r"><span class="why con">${lbl} · ${L.length}</span><span>${L.map(s => `<b>${esc(shortName(s.p.name))}</b> ${esc(f(s))}`).join(", ")}</span></div>` : "";
  rows.push(grp("Sem ritmo", tit.filter(s => s.p.sharp != null && s.p.sharp >= 0 && s.p.sharp < 70).sort((x, y) => x.p.sharp - y.p.sharp), s => `${Math.round(s.p.sharp)}%`));
  rows.push(grp("Cansados", tit.filter(s => (condOnMatchDay(s.p, C.days) ?? 100) < 90), s => `${Math.round(condOnMatchDay(s.p, C.days))}%`));
  rows.push(grp("Muitos jogos", tit.filter(s => fitOf(s.p, C.days).games >= 3), s => `${fitOf(s.p, C.days).games} em 14 dias`));
  rows.push(grp("Risco de lesão", tit.filter(s => (s.p.injRisk || 0) >= 2), () => "alto"));
  for (let i = rows.length - 1; i >= 0; i--) if (!rows[i]) rows.splice(i, 1);
  return `<div class="card-plain ox"><div class="xi-top"><h2 class="card-title">Escalação provável do ${esc(nx.opponent)}</h2><span class="muted">${esc(O.f)}, a formação que melhor encaixa o elenco deles</span></div>
    <div class="ox-p">${pitch}</div>
    ${rows.length ? `<div class="ox-l" data-fit="1" data-fit-item=".ox-r">${rows.join("")}</div>` : `<p class="note">Todos os titulares deles disponíveis, com condição e ritmo normais.</p>`}
    <p class="note">Nível (1 a 20) pelos atributos que o seu olheiro conhece; vaga com "–" é jogador sem relatório, escolhido pelos minutos.</p></div>`;
}

function duelsCard(C) {
  const { D, O } = C;
  if (!O) return "";
  const body = D.length ? D.slice(0, 6).map(x => {
    const t = duelText(x), a = x.kind === "def" ? x.them : x.me, b = x.kind === "def" ? x.me : x.them;
    const who = (s, mine) => `<button class="du-w${mine ? "" : " th"}" ${mine ? `data-open="${s.p.idx}"` : ""}>${face(s.p, "sm")}<span><b>${esc(shortName(s.p.name))}</b><small>${mine ? "seu" : "deles"} · ${esc(posTag(s))}</small></span></button>`;
    return `<div class="du"><div class="du-h"><span class="why ${t.tone}">${esc(t.tag)}</span><b>${esc(t.t)}</b></div>
      <div class="du-p">${who(a, x.kind !== "def")}<span class="du-vs">${x.kind === "def" ? "ataca" : "contra"}</span>${who(b, x.kind === "def")}</div>
      <div class="du-k">${x.r.rows.slice(0, 3).map(r => `<span class="${(x.kind === "def" ? -r.d : r.d) >= 1 ? "pro" : (x.kind === "def" ? -r.d : r.d) <= -1 ? "con" : ""}">${esc(pairLbl(r))} <b>${nf(r.va, 0)} × ${nf(r.vb, 0)}</b></span>`).join("")}</div>
      <p>${esc(t.act)}</p></div>`;
  }).join("") : `<p class="muted">O olheiro ainda não conhece os titulares deles: sem atributos, não dá para medir os duelos. No FM: Tácticas → Adversário → Ver Relatório da equipa.</p>`;
  return `<div class="card-plain dus"><div class="xi-top"><h2 class="card-title">Duelos que decidem</h2><span class="muted">quem ganha cada confronto pelos atributos</span></div>
    <div class="du-l" data-fit="2" data-fit-item=".du">${body}</div></div>`;
}

function setPieceCard(C) {
  const SP = C.SP; if (!SP) return "";
  const row = ([lbl, fmN, L, k]) => `<div class="sp-r"><span class="sp-k">${esc(lbl)}<small>${esc(fmN)}</small></span>
    <button class="sp-w" data-open="${L[0].p.idx}">${face(L[0].p, "xs")}<b>${esc(shortName(L[0].p.name))}</b><small>${esc(ATTR_PT[k] || k)} ${nf(attr(L[0].p, k), 0)}</small></button>
    <span class="sp-2">${L[1] ? `reserva: ${esc(shortName(L[1].p.name))} (${nf(attr(L[1].p, k), 0)})` : ""}</span></div>`;
  const a = SP.myAir[0], b = SP.thDef[SP.thDef.length - 1], th = SP.thAir[0], md = SP.myDef[0];
  return `<div class="card-plain sp"><div class="xi-top"><h2 class="card-title">Bola parada${C.pen ? " e pênaltis" : ""}</h2><span class="muted">no FM, em Bolas Paradas, com estes nomes</span></div>
    <div class="sp-l" data-fit="3" data-fit-item=".sp-r">${SP.takers.map(row).join("")}</div>
    ${a && b ? `<div class="sp-a"><b>Na área deles</b><p>Mire em ${esc(shortName(a.p.name))} (${nf(a.v, 1)} no alto)${SP.myAir[1] ? ` e ${esc(shortName(SP.myAir[1].p.name))} (${nf(SP.myAir[1].v, 1)})` : ""}. O mais fraco deles no alto: ${esc(shortName(b.p.name))}, ${nf(b.v, 1)}.</p></div>` : ""}
    ${th && md ? `<div class="sp-a"><b>Na sua área</b><p>O mais forte deles no alto é ${esc(shortName(th.p.name))} (${nf(th.v, 1)}): ${esc(shortName(md.p.name))} (${nf(md.v, 1)}) marca ele.</p></div>` : ""}
    ${SP.shoot && SP.shoot.length ? `<div class="sp-a"><b>Se for para os pênaltis</b><ol class="sp-o">${SP.shoot.map(z => `<li>${esc(shortName(z.p.name))} <small>pênalti ${nf(attr(z.p, "PenaltyTaking"), 0)} · compostura ${nf(attr(z.p, "Composure") ?? 0, 0)}</small></li>`).join("")}</ol></div>` : ""}
    <p class="note">Média de cabeceio, impulsão, força e coragem para o jogo aéreo; do lado deles, pelo que o olheiro conhece.</p></div>`;
}

// Roteiro do jogo: o que fazer antes, no primeiro tempo, nas trocas e conforme o placar
function scriptCard(C) {
  const { P, D, O } = C; if (!P) return "";
  let ap = null; try { ap = apNext(); } catch { }
  const a = ap && ap.a;
  const best = D.filter(x => x.kind === "atk" && x.adv >= 1)[0], danger = D.filter(x => x.kind === "def" && x.adv <= -1)[0];
  const rusty = O ? O.xi.filter(s => s.p && ((s.p.sharp != null && s.p.sharp >= 0 && s.p.sharp < 70) || (condOnMatchDay(s.p, C.days) ?? 100) < 90)).length : 0;
  const steps = [];
  steps.push(["Antes", "Na tática", [
    a ? `${a.name}: ${a.fm.join(", ")}.` : "",
    ...(P.marks || []).slice(0, 2).map(m => `${shortName(m.who.name)} cuida de ${shortName(m.t.r.o.name)}.`),
    danger ? `Tácticas → Adversário: Marcação Apertada em ${shortName(danger.them.p.name)}.` : "",
    (P.duties || []).find(d => d[0] === "Pênaltis") ? `Bolas Paradas: pênalti com ${shortName(P.duties.find(d => d[0] === "Pênaltis")[1].p.name)}.` : "",
  ].filter(Boolean)]);
  steps.push(["0'–45'", "Primeiro tempo", [
    a ? a.idea : "",
    best ? `Jogue ${best.where === "área" ? `na área para ${shortName(best.me.p.name)}` : `pela ${best.where}: ${shortName(best.me.p.name)} ganha de ${shortName(best.them.p.name)}`}.` : "",
  ].filter(Boolean)]);
  steps.push(["Intervalo", "Conforme o placar", a ? a.live.map(([w, t]) => `${w}: ${t}`) : []]);
  const subs = (P.subs || []).slice(0, 4);
  if (subs.length) steps.push([`${subs[0].min}'${subs.length > 1 && subs[subs.length - 1].min !== subs[0].min ? `–${subs[subs.length - 1].min}'` : ""}`, "Trocas", subs.map(s => `${s.min}': sai ${shortName(s.out.name)}, entra ${shortName(s.in.name)} (${s.why}).`)]);
  steps.push(["75'+", "Reta final", [
    rusty >= 3 ? `${rusty} titulares deles sem ritmo ou cansados: é a hora de acelerar.` : "",
    a && a.k !== "segurar" ? "Na frente por um gol: Mentalidade Cautelosa e troque quem está cansado na defesa." : "Na frente: mande queimar tempo.",
    "Empatando e precisando vencer: Mentalidade Positiva e um atacante descansado.",
  ].filter(Boolean)]);
  return `<section class="card-plain gs"><div class="xi-top"><h2 class="card-title">Roteiro do jogo</h2><span class="muted">o plano minuto a minuto, com o jeito de jogar ${ap && ap.chosen ? "que você escolheu" : "sugerido"}</span></div>
    <ol class="gs-l">${steps.map(([m, t, L]) => `<li class="gs-s"><span class="gs-t">${vtile({ "Na tática": "board", "Primeiro tempo": "ball", "Conforme o placar": "clock", "Trocas": "swap", "Reta final": "bolt" }[t] || "ball")}<span class="gs-m">${esc(m)}</span></span><b>${esc(t)}</b>${L.map(x => `<p>${esc(x)}</p>`).join("")}</li>`).join("")}</ol></section>`;
}
