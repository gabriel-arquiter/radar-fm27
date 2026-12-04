// ---------- Como jogar: abordagens contra cada adversário, mata-mata e o plano dos próximos 5 jogos ----------
// O Radar avalia cada jeito de jogar ("faz sentido dominar o jogo contra esse time?") pela força dos dois times,
// o mando, o estilo e a idade do adversário, a velocidade dos setores, o cansaço e o placar da ida no mata-mata.
// A escolha fica guardada por jogo e manda no treino da semana, no plano de jogo e no pós-jogo.

// Nomes do FM conferidos no lang.bin do FM27 (pt-PT): Mentalidade Positiva/Equilibrada/Cautelosa,
// Linha Defensiva Mais Alta/Mais Baixa, Linha de Pressão Mais Alta/Mais Baixa, Contra-ataque.
const APPROACHES = [
  { k: "dominar", name: "Dominar o jogo", short: "Dominar", ment: "Positiva", base: 50,
    idea: "Ficar com a bola, empurrar o adversário para trás e criar com paciência.",
    fm: ["Mentalidade Positiva", "Linha Defensiva Mais Alta", "Linha de Pressão Mais Alta"],
    train: [["Possession Ball Work", "ficar com a bola contra um bloco fechado"], ["Chance Creation", "criar chances contra uma defesa recuada"]],
    live: [["Se sair atrás", "Mentalidade Ofensiva e mais gente chegando na área."], ["Na frente", "Mentalidade Equilibrada: continue com a bola, sem pressa."]] },
  { k: "pressao", name: "Pressão alta", short: "Pressão alta", ment: "Positiva", base: 48,
    idea: "Roubar a bola perto da área deles e finalizar rápido.",
    fm: ["Mentalidade Positiva", "Linha de Pressão Mais Alta", "Linha Defensiva Mais Alta"],
    train: [["Pressing Intensity", "fôlego e intensidade para pressionar o jogo todo"], ["Pressing Trap", "armar a pressão para roubar na saída de bola deles"]],
    live: [["Se sair atrás", "Mantenha a pressão e troque os pontas e o centroavante por quem está descansado."], ["Depois dos 70 minutos", "Linha de Pressão Mais Baixa: o time cansa, e pressão sem fôlego abre buracos."]] },
  { k: "equilibrado", name: "Equilibrado", short: "Equilibrado", ment: "Equilibrada", base: 55,
    idea: "Sem se expor nem recuar: decidir nos detalhes, na bola parada e no banco.",
    fm: ["Mentalidade Equilibrada"],
    train: [["In Possession Shape", "organização com a bola"], ["Corners", "bola parada, que decide jogo parelho"]],
    live: [["Se sair atrás", "Mentalidade Positiva."], ["Na frente no fim", "Mentalidade Cautelosa nos últimos 15 minutos."]] },
  { k: "contra", name: "Bloco médio e contra-ataque", short: "Contra-ataque", ment: "Equilibrada", base: 50,
    idea: "Deixar a bola com eles, fechar o meio e sair rápido quando recuperar.",
    fm: ["Mentalidade Equilibrada", "Contra-ataque", "Linha de Pressão Mais Baixa"],
    train: [["Ball Progression", "levar a bola rápido ao ataque depois de recuperar"], ["Out Of Possession Shape", "formação compacta sem a bola"]],
    live: [["Se sair atrás", "Mentalidade Positiva e Linha de Pressão Mais Alta: esperar já não basta."], ["Na frente", "Fique como está: eles vão se abrir, e o contra-ataque rende ainda mais."]] },
  { k: "segurar", name: "Fechar e segurar", short: "Segurar", ment: "Cautelosa", base: 40,
    idea: "Bloco baixo e compacto: o objetivo é não levar gol. Na frente no placar, mande queimar tempo.",
    fm: ["Mentalidade Cautelosa", "Linha Defensiva Mais Baixa", "Linha de Pressão Mais Baixa"],
    train: [["Defensive Block", "bloco baixo e compacto"], ["Defensive Positioning", "linha de defesa bem posicionada"]],
    live: [["Se sair atrás", "Mentalidade Equilibrada com Contra-ataque: segurar já não serve."], ["Na frente", "Mande queimar tempo e troque quem está cansado na defesa."]] },
];

// ===== Escolha guardada por jogo (adversário|dia) =====
const apStoreKey = () => `radar.approach.${(S.status && S.status.club) || ""}`;
function apLoad() { try { return JSON.parse(localStorage.getItem(apStoreKey()) || "{}") || {}; } catch { return {}; } }
function apSet(fk, k) {
  const o = apLoad(), old = isoDay(new Date(gameDay() - 60 * 864e5));
  if (k) o[fk] = k; else delete o[fk];
  for (const key of Object.keys(o)) if ((key.split("|")[1] || "") < old) delete o[key];
  localStorage.setItem(apStoreKey(), JSON.stringify(o));
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-ap-fx]"); if (!b) return;
  apSet(b.dataset.apFx, b.dataset.ap || ""); render();
});

// ===== Jogos =====
const apFixtures = () => ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo).filter(x => x.d && (x.days == null || x.days >= 0));
function apNextFx() {
  const nx = (S.status || {}).next || {}; if (!nx.opponent) return null;
  const dN = daysToMatch(nx), x = apFixtures().find(y => y.opp === nx.opponent && (dN == null || y.days == null || Math.abs(y.days - dN) <= 1));
  if (x) return x;
  // sem o jogo no calendário lido: monta pelo que o FM diz do próximo jogo
  const a = +nx.myRep || 0, b = +nx.opponentRep || 0, home = /casa/i.test(nx.where || ""), d = gameDay();
  if (dN != null) d.setDate(d.getDate() + dN);
  return { f: { day: isoDay(d) }, home, opp: nx.opponent, oppUid: null, r: a ? b / a * (home ? .9 : 1.1) : 1, diff: ["", ""], d, days: dN, comp: nx.competition || "", friendly: isFriendly(nx.competition) };
}
const apKey = x => `${x.opp}|${x.f.day}`;
// último jogo antes de uma data: o anterior do calendário ou a última partida lida
const lastPlayed = d => (S.matches || []).filter(m => m.mine && m.day).map(m => fromIso(m.day)).filter(z => z < d).sort((a, b) => b - a)[0] || null;

// ===== Mata-mata =====
const isCup = c => /copa|taça|taca|cup|torneio|troféu|trofeu/i.test(c || "");
// Ida e volta: mesmo adversário, mesma competição, mandos trocados, até 3 semanas de distância.
// leg 1 = ida, leg 2 = volta (first = placar da ida, se já jogada), leg 0 = jogo de copa sem par (pode ser mata-mata em jogo único).
function tieInfo(x, all) {
  if (!x || x.friendly || !x.d) return null;
  const W = 21 * 864e5;
  const past = (S.matches || []).filter(m => m.mine && m.day && m.comp === x.comp && (m.home === x.opp || m.away === x.opp) && (m.mine === "home") !== x.home)
    .map(m => ({ m, d: fromIso(m.day) })).filter(z => z.d < x.d && x.d - z.d <= W).sort((a, b) => b.d - a.d)[0];
  if (past) {
    const m = past.m, th = m.mine === "home" ? "away" : "home", a = m[m.mine + "Score"], b = m[th + "Score"];
    if (a != null && b != null) return { leg: 2, first: [a, b], lead: a - b, firstDay: m.day, firstHome: m.mine === "home" };
  }
  const o = (all || []).find(y => y !== x && y.opp === x.opp && y.comp === x.comp && y.home !== x.home && y.d && Math.abs(y.d - x.d) <= W && +y.d !== +x.d);
  if (o) return o.d < x.d ? { leg: 2, first: null, firstDay: o.f.day, firstHome: o.home } : { leg: 1, secondDay: o.f.day, secondHome: o.home };
  return isCup(x.comp) ? { leg: 0 } : null;
}
function tieText(T, x) {
  if (!T) return "";
  const club = (S.status || {}).club || "Você";
  if (T.leg === 1) return `Jogo de ida; a volta é ${T.secondHome ? "em casa" : "fora"}, em ${fmtD(T.secondDay).slice(0, 5)}. Este jogo não vai para os pênaltis, mas o placar vale para a volta.`;
  if (T.leg === 2 && !T.first) return `Jogo de volta (a ida é em ${fmtD(T.firstDay).slice(0, 5)}). Se o agregado empatar, a vaga vai para os pênaltis: o Radar põe Penáltis no treino dessa semana.`;
  if (T.leg === 2) {
    const [a, b] = T.first, n = T.lead;
    return `Ida: ${club} ${a}×${b} ${x.opp}. ${n > 0 ? `O empate classifica; perder por ${n} leva aos pênaltis; por ${n + 1} ou mais, elimina.` : n < 0 ? `Precisa vencer por ${-n + 1} para passar; vencer por ${-n} leva aos pênaltis.` : "Quem vencer passa; outro empate leva aos pênaltis."} Conta sem o gol fora como desempate.`;
  }
  return "Jogo de copa: se for mata-mata em jogo único, o empate leva aos pênaltis.";
}
// Pênaltis no treino: 2 = volta do mata-mata (dois dias), 1 = jogo de copa sem par, 0 = ida ou jogo de pontos corridos
function penaltyWeek() {
  const x = apNextFx(); if (!x || x.friendly) return 0;
  const T = tieInfo(x, apFixtures());
  return !T ? 0 : T.leg === 2 ? 2 : T.leg === 0 ? 1 : 0;
}

// ===== Leitura do próximo adversário (guardada até mudar o jogo ou os dados) =====
function apNextCtx() {
  const nx = (S.status || {}).next || {}, sq = squadPrepared();
  const key = `${nx.opponent}|${S.status.squadRev}|${(S.opp || []).length}|${(S.players || []).length}|${S.status.gameDate}|${S.formation}`;
  if (S._apCtx && S._apCtx.key === key) return S._apCtx;
  let A = null, tips = new Set(), tired = 0;
  try { if ((S.opp || []).length) { A = oppAnalysis(nx, S.opp); tips = new Set(rivalTips(sq, S.opp, nx).map(t => t[0])); } } catch (e) { console.warn("abordagem", e); }
  const days = daysToMatch(nx);
  try { if (days != null && days <= 7) { const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3"; tired = trainXI(sq, bestXI(sq, fname, true)).filter(s => s.p && ["rest", "tired"].includes(fitOf(s.p, days).st)).length; } } catch { }
  return (S._apCtx = { key, A, tips, tired });
}

// ===== Nota de cada abordagem =====
function apEval(x, o = {}) {
  const sc = {}, why = {}, facts = [];
  for (const a of APPROACHES) { sc[a.k] = a.base; why[a.k] = []; }
  const add = (k, v, t) => { sc[k] += v; why[k].push([v, t]); };
  const opp = x.opp, lvM = o.lv && o.lv.my != null && o.lv.op != null, even = !lvM && o.isNext && fmEven();
  const lr = lvM ? -(o.lv.my - o.lv.op) * .25 : even ? 0 : Math.log2(Math.max(.05, x.r || 1));
  // força: no próximo jogo, o nível dos dois 11 prováveis (quando o olheiro conhece os titulares deles);
  // senão, o que o FM diz dos elencos ou a reputação com o mando
  if (lvM) facts.push([lr >= .2 ? "con" : lr <= -.2 ? "pro" : "", lr >= .2 ? `11 deles mais forte: nível ${lvText(o.lv.op)} × ${lvText(o.lv.my)} do seu` : lr <= -.2 ? `Seu 11 mais forte: nível ${lvText(o.lv.my)} × ${lvText(o.lv.op)}` : `11 de nível parecido: ${lvText(o.lv.my)} × ${lvText(o.lv.op)}`]);
  else if (even) facts.push(["", "O FM diz que os elencos se equivalem"]);
  else if (lr >= .2) facts.push(["con", `${opp} mais forte: reputação ${nf(x.r, 1)}× a sua, com o mando`]);
  else if (lr <= -.2) facts.push(["pro", `Você é favorito: reputação ${nf(1 / x.r, 1)}× a deles, com o mando`]);
  else facts.push(["", "Times de nível parecido"]);
  facts.push(["", x.home ? "Em casa" : "Fora de casa"]);
  if (lr >= .6) {
    add("dominar", -26, `${opp} é bem mais forte: para ficar com a bola contra ele, seu time precisaria de mais qualidade`);
    add("pressao", -12, "Pressionar alto um time melhor deixa espaço nas costas da sua defesa");
    add("contra", 18, "Contra um time mais forte, deixar a bola com ele e sair rápido é o jeito mais comum de pontuar");
    add("segurar", 20, "O bloco baixo tira o espaço de um adversário mais forte");
    add("equilibrado", -5, "Jogar de igual para igual contra um time mais forte expõe a defesa");
  } else if (lr >= .2) {
    add("dominar", -12, `${opp} é um pouco mais forte: ficar com a bola é arriscado`);
    add("contra", 12, "Um pouco abaixo deles: o contra-ataque aproveita quando eles se adiantam");
    add("segurar", 6, "Fechar bem dá segurança contra um time um pouco melhor");
  } else if (lr <= -.6) {
    add("dominar", 24, "Você é bem mais forte: eles vão se fechar, e quem tem a bola decide o jogo");
    add("pressao", 12, "Pressionar um time mais fraco rouba a bola perto da área deles");
    add("contra", -14, "O contra-ataque pede que eles venham para cima, e o time mais fraco costuma se fechar");
    add("segurar", -26, "Recuar contra um time mais fraco joga fora a sua vantagem");
  } else if (lr <= -.2) {
    add("dominar", 12, "Você é um pouco mais forte: ficar com a bola faz sentido");
    add("pressao", 6, "Pressionar ajuda a impor a diferença de nível");
    add("segurar", -12, "Recuar contra um time mais fraco desperdiça a vantagem");
  } else add("equilibrado", 6, "Times de nível parecido: o jogo se decide nos detalhes");
  if (x.home) { add("dominar", 4, "Em casa, dá para ficar mais com a bola"); add("pressao", 3, "Em casa, dá para pressionar mais"); }
  else add("contra", 4, "Fora, o dono do campo costuma vir para cima: sobra espaço para o contra-ataque");
  // leitura do adversário (só no próximo jogo, que tem elenco e estatística)
  const A = o.A, tips = o.tips || new Set();
  if (A && A.avgAge != null && A.avgAge < 20) {
    facts.push(["pro", `Time de base: ${nf(A.avgAge, 1)} anos de média`]);
    add("pressao", 15, `Time de base (${nf(A.avgAge, 1)} anos de média): jovens erram mais sob pressão e cansam no fim`);
    add("dominar", 5, "Time jovem sofre contra quem fica com a bola");
  }
  const st = new Set(((A || {}).style || []).map(s => s[0]));
  if (st.has("Pressiona alto")) { add("contra", 8, "Eles pressionam alto: sobra espaço nas costas deles"); add("dominar", -6, "Eles pressionam alto: trocar passes perto da sua área é arriscado"); }
  if (st.has("Perde muitas bolas")) add("pressao", 10, "Eles perdem muitas bolas: a pressão rouba perto da área");
  if (st.has("Erra passes")) add("pressao", 8, "Eles erram passes: pressione a saída de bola");
  if (st.has("Cria muito perigo")) { add("segurar", 6, "Eles criam muito perigo: compactar ajuda"); add("pressao", -6, "Eles criam muito perigo: linha alta dá espaço a eles"); }
  if (st.has("Cria pouco")) { add("dominar", 8, "Eles criam pouco: dá para adiantar a linha e ficar com a bola"); add("segurar", -6, "Eles criam pouco: recuar só os convida a atacar"); }
  if (st.has("Pressiona pouco")) add("dominar", 8, "Eles pressionam pouco: haverá tempo para trocar passes");
  if (tips.has("Ataque nas costas")) add("contra", 12, "Seus atacantes são mais rápidos que a defesa deles: bola nas costas");
  if (tips.has("Cuidado atrás")) { add("dominar", -8, "Os atacantes deles são rápidos: linha alta deixa espaço nas costas"); add("pressao", -10, "Os atacantes deles são rápidos: pressão alta com linha alta é perigosa"); add("segurar", 6, "Linha baixa anula a velocidade dos atacantes deles"); }
  if (tips.has("Pressão na saída")) add("pressao", 10, "O meio deles passa pior que o seu: pressione a saída");
  if (tips.has("Segundo tempo")) add("pressao", 4, "Seu meio tem mais fôlego que o deles");
  if (o.tired >= 3) add("pressao", -12, `${o.tired} titulares com condição baixa: pressão alta pede fôlego`);
  if (o.restDays != null && o.restDays <= 3) add("pressao", -8, `Só ${nDias(o.restDays)} depois do jogo anterior: pressão alta cansa`);
  // mata-mata
  const T = tieInfo(x, o.all || []);
  if (T && T.leg === 2 && T.first) {
    const n = T.lead;
    facts.push([n > 0 ? "pro" : n < 0 ? "con" : "", `Volta · ida ${T.first[0]}×${T.first[1]}`]);
    if (n > 0) { add("segurar", 12, `Vantagem de ${n} no agregado: o empate classifica`); add("contra", 10, "Com vantagem, deixe eles virem e saia no contra-ataque"); add("dominar", -10, "Com vantagem, não precisa se expor"); add("pressao", -6, "Pressão alta com vantagem abre espaço à toa"); }
    else if (n < 0) { add("dominar", 14, `Precisa tirar ${-n} gol${-n > 1 ? "s" : ""} de diferença: tem que ficar com a bola`); add("pressao", 12, "Atrás no agregado: pressione para roubar perto da área"); add("segurar", -30, "Atrás no agregado, segurar elimina você"); add("contra", -14, "Atrás no agregado, só esperar o adversário não basta"); }
    else add("equilibrado", 4, "Agregado empatado: quem vencer passa");
  } else if (T && T.leg === 2) facts.push(["", "Volta do mata-mata"]);
  else if (T && T.leg === 1) {
    facts.push(["", "Ida do mata-mata"]);
    if (!x.home) add("contra", 6, "Ida fora: um resultado curto deixa a decisão para a volta em casa");
    else add("dominar", 4, "Ida em casa: abra vantagem para levar à volta");
  }
  if (x.friendly) facts.push(["", "Amistoso: bom para testar o jeito de jogar da estreia"]);
  const list = APPROACHES.map(a => {
    const s = Math.max(5, Math.min(95, sc[a.k]));
    const ws = why[a.k].filter(w => Math.abs(w[0]) >= 4).sort((p, q) => Math.abs(q[0]) - Math.abs(p[0]));
    return { ...a, s, why: ws };
  });
  const rec = list.slice().sort((a, b) => b.s - a.s)[0].k;
  for (const a of list) a.verdict = a.k === rec ? ["Recomendado", "rec"] : a.s >= 48 ? ["Faz sentido", "pro"] : a.s >= 34 ? ["Arriscado", "con"] : ["Não recomendado", "bad"];
  return { x, list, rec, facts, T, key: apKey(x) };
}
// a abordagem do próximo jogo: a sua escolha ou a sugestão do Radar
function apNext() {
  const x = apNextFx(); if (!x) return null;
  const all = apFixtures(), prev = lastPlayed(x.d);
  let lv = null; try { const C = cxData(); if (C && C.M.mode === "attr") lv = { my: C.M.myL, op: C.M.opL }; } catch { }
  const E = apEval(x, { isNext: true, all, restDays: prev ? Math.round((x.d - prev) / 864e5) : null, lv, ...apNextCtx() });
  const mine = apLoad()[E.key], k = mine && E.list.some(a => a.k === mine) ? mine : E.rec;
  return { E, a: E.list.find(a => a.k === k), chosen: !!mine && k === mine };
}

// ===== Cartão: como jogar contra o próximo adversário =====
function approachCard() {
  const P = apNext(); if (!P) return "";
  const { E, a: sel, chosen } = P, rec = E.list.find(a => a.k === E.rec);
  const opt = a => `<button class="ap-o${a.k === sel.k ? " on" : ""}" data-ap="${a.k}" data-ap-fx="${esc(E.key)}" aria-pressed="${a.k === sel.k}">
      <span class="ap-n"><b>${esc(a.name)}</b><small>${esc(a.why[0] ? a.why[0][1] : a.idea)}</small></span><span class="why ${a.verdict[1]}">${a.verdict[0]}</span></button>`;
  const pen = E.T && (E.T.leg === 2 || E.T.leg === 0) && !E.x.friendly;
  const train = [...sel.train.map(([s, w]) => `<span class="ap-chip" title="${esc(w)}">${esc(fmName(s))}</span>`), ...(pen ? [`<span class="ap-chip pen" title="Volta do mata-mata: pode acabar nos pênaltis">${esc(fmName("Penalties"))}</span>`] : [])].join("");
  const ws = sel.why.slice(0, 4);
  return `<section class="card-plain ap">
    <div class="xi-top"><h2 class="card-title">Como jogar contra o ${esc(E.x.opp)}</h2><span class="muted">o Radar diz se cada jeito de jogar faz sentido; escolha o seu e o treino da semana segue</span></div>
    <div class="ap-facts">${E.facts.map(([t, f]) => `<span class="why ${t}">${esc(f)}</span>`).join("")}</div>
    ${E.T && E.T.leg ? `<div class="al ${E.T.leg === 2 ? "warn" : ""} ap-tie"><i></i><span><b>${E.T.leg === 2 ? "Volta do mata-mata" : "Ida do mata-mata"}</b><small>${esc(tieText(E.T, E.x))}</small></span></div>` : ""}
    <div class="ap-g">
      <div class="ap-l" role="group" aria-label="Jeito de jogar">${E.list.map(opt).join("")}</div>
      <div class="ap-d">
        <div class="ap-dh"><b>${esc(sel.name)}</b><span class="why ${sel.verdict[1]}">${sel.verdict[0]}</span><small>${chosen ? "sua escolha" : "sugestão do Radar"}</small></div>
        <p>${esc(sel.idea)}</p>
        ${ws.length ? `<ul class="ap-why">${ws.map(([v, t]) => `<li class="${v > 0 ? "pro" : "con"}">${esc(t)}.</li>`).join("")}</ul>` : `<p class="muted">Nada forte a favor nem contra: depende mais do seu elenco do que do adversário.</p>`}
        <div class="ap-sec"><small>No FM, na tática</small><div class="ap-chips">${sel.fm.map(f => `<span class="ap-chip">${esc(f)}</span>`).join("")}</div></div>
        <div class="ap-sec"><small>${E.x.friendly ? "No treino (na semana de um jogo oficial)" : "No treino desta semana"}</small><div class="ap-chips">${train}</div></div>
        <div class="ap-sec"><small>Durante o jogo</small><dl class="ap-live">${sel.live.map(([w, t]) => `<dt>${esc(w)}</dt><dd>${esc(t)}</dd>`).join("")}</dl></div>
        ${chosen && sel.k !== rec.k ? `<button class="linklike ap-back" data-ap="" data-ap-fx="${esc(E.key)}">Voltar à sugestão do Radar (${esc(rec.name)})</button>` : ""}
      </div>
    </div></section>`;
}

// por que o Radar sugere: o motivo mais forte e a leitura de força (com o mando)
function recWhy(E) {
  const r = E.list.find(z => z.k === E.rec), w = r && r.why[0];
  return w ? `. <span class="muted">Por quê: ${esc(w[1].replace(/^./, c => c.toLowerCase()))}${E.facts[0] ? ` (${esc(E.facts[0][1].replace(/^./, c => c.toLowerCase()))})` : ""}.</span>` : "";
}

// ===== Cartão: planejamento dos próximos 5 jogos =====
function plan5Card() {
  const all = apFixtures(), fx = all.slice(0, 5); if (!fx.length) return "";
  const store = apLoad(), nX = apNextFx(), nKey = nX ? apKey(nX) : "";
  const rows = fx.map((x, i) => {
    const isNext = apKey(x) === nKey;
    const prevD = i ? fx[i - 1].d : lastPlayed(x.d), restDays = prevD ? Math.round((x.d - prevD) / 864e5) : null;
    const nextX = fx[i + 1], gapNext = nextX ? Math.round((nextX.d - x.d) / 864e5) : null;
    const E = isNext ? apNext().E : apEval(x, { isNext, all, restDays });
    const mine = store[E.key], k = mine && E.list.some(a => a.k === mine) ? mine : E.rec, a = E.list.find(z => z.k === k), T = E.T;
    const rot = x.friendly ? "Rode o elenco: minutos para reservas e para quem está sem ritmo. Sem preparação específica no treino."
      : restDays != null && restDays <= 3 ? `${nDias(restDays)} depois do jogo anterior: troque quem jogou 90 minutos.`
      : nextX && !nextX.friendly && gapNext != null && gapNext <= 4 && nextX.r > x.r * 1.25 ? `Poupe titulares: ${nextX.opp}, mais difícil, vem ${nDias(gapNext)} depois.`
      : T && T.leg === 2 ? "Força máxima: o jogo decide a vaga."
      : "Time titular.";
    const pen = T && (T.leg === 2 || T.leg === 0);
    const tr = x.friendly ? "Sem preparação específica: o amistoso entra como jogo de ritmo."
      : `${a.train.map(([s]) => fmName(s)).join(", ")}${pen ? `, ${fmName("Penalties")}` : ""}${restDays != null && restDays <= 3 ? `; semana curta, ${fmName("Recovery")} no lugar do físico` : ""}.`;
    const chips = E.list.map(z => `<button class="p5-c${z.k === k ? " on" : ""}${z.k === E.rec ? " rec" : ""}" data-ap="${z.k}" data-ap-fx="${esc(E.key)}" aria-pressed="${z.k === k}" title="${esc(`${z.verdict[0]}${z.why[0] ? `: ${z.why[0][1]}` : ""}`)}">${esc(z.short)}</button>`).join("");
    const legTag = T && T.leg === 1 ? " · ida" : T && T.leg === 2 ? " · volta" : "";
    return `<div class="p5-r${isNext ? " nx" : ""}">
      <span class="cal-d"><b>${fmtD(x.f.day).slice(0, 5)}</b><small>${WEEKDAY[x.d.getDay()]}${x.days != null ? ` · ${x.days <= 0 ? "hoje" : x.days === 1 ? "amanhã" : `em ${x.days} dias`}` : ""}</small></span>
      <span class="cal-o">${crest(x.oppUid, "xs")}<span><b>${esc(x.opp)}</b><small>${x.home ? "Casa" : "Fora"} · ${esc(compPt(x.comp))}${legTag}</small></span></span>
      <span class="why ${x.diff[1] === "good" ? "pro" : x.diff[1] === "bad" ? "bad" : x.diff[1] === "warn" ? "con" : ""}">${x.diff[0] || "–"}</span>
      <div class="p5-ch" role="group" aria-label="Jeito de jogar contra ${esc(x.opp)}">${chips}</div>
      <div class="p5-x"><span><b>${esc(a.name)}</b> · ${a.k === E.rec ? "sugestão do Radar" : `sua escolha; o Radar sugere ${esc(E.list.find(z => z.k === E.rec).short.toLowerCase())}`}${a.verdict[1] === "bad" || a.verdict[1] === "con" ? ` (${a.verdict[0].toLowerCase()})` : ""}${recWhy(E)}</span>
        <span><b>Rodízio</b> ${esc(rot)}</span>${x.friendly ? "" : `<span><b>Treino</b> ${esc(tr)}</span>`}${T && T.leg ? `<span class="p5-tie"><b>${T.leg === 1 ? "Ida" : "Volta"}</b> ${esc(tieText(T, x))}</span>` : ""}</div></div>`;
  }).join("");
  const tips = calendarTips(all);
  return `<div class="card-plain cal p5"><div class="xi-top"><h2 class="card-title">Próximos ${fx.length} jogos: como jogar e como preparar</h2><span class="muted"><i class="p5-dot"></i>sugestão do Radar · toque para escolher; os jogos depois do próximo usam reputação, mando, descanso e mata-mata</span></div>
    ${rows}
    ${tips.length ? `<div class="cal-tips">${tips.map(([k, t, d]) => `<div class="al ${k === "bad" ? "bad" : k === "warn" ? "warn" : ""}"><i></i><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`).join("")}</div>` : ""}</div>`;
}
