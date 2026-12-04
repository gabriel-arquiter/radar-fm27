// Radar FM27 · Elenco por atributos, time ideal, reforços, treino da semana e finanças.
// Carregado antes do app.js: as funções usam S, attr(), PROFILES etc. só na hora de desenhar.
"use strict";

// ---------- Atributos ----------
const ATTR_PT = {
  Corners: "Escanteios", Crossing: "Cruzamento", Dribbling: "Drible", Finishing: "Finalização", FirstTouch: "Primeiro toque",
  FreeKicks: "Cobrança de falta", Heading: "Cabeceio", LongShots: "Chute de longe", LongThrows: "Lateral longo", Marking: "Marcação",
  Passing: "Passe", PenaltyTaking: "Pênalti", Tackling: "Desarme", Technique: "Técnica", Aggression: "Agressividade",
  Anticipation: "Antecipação", Bravery: "Coragem", Composure: "Compostura", Concentration: "Concentração", Decisions: "Decisões",
  Determination: "Determinação", Flair: "Criatividade", Leadership: "Liderança", Movement: "Movimentação", Positioning: "Posicionamento",
  Teamwork: "Trabalho em equipe", Vision: "Visão de jogo", WorkRate: "Empenho", Acceleration: "Aceleração", Agility: "Agilidade",
  Balance: "Equilíbrio", JumpingReach: "Impulsão", NaturalFitness: "Forma natural", Pace: "Velocidade", Stamina: "Resistência",
  Strength: "Força", AerialReach: "Alcance aéreo", CommandOfArea: "Domínio da área", Communication: "Comunicação",
  Eccentricity: "Excentricidade", Handling: "Jogo de mãos", Kicking: "Reposição com os pés", OneOnOnes: "Um contra um",
  Reflexes: "Reflexos", RushingOut: "Saídas do gol", TendencyToPunch: "Socar a bola", Throwing: "Reposição com as mãos",
};

// Pesos por posição (conhecimento/football-manager-26-27.md, seção 2.3). Velocidade e aceleração valem para todos.
const ROLE_W = {
  GOL: { Reflexes: 3, Handling: 2, OneOnOnes: 2, Positioning: 2, Agility: 1.5, AerialReach: 1.5, CommandOfArea: 1.5, Concentration: 1, Communication: 1, Kicking: 0.5 },
  ZAG: { Marking: 2, Tackling: 2, Positioning: 2, Heading: 2, JumpingReach: 1.5, Strength: 1.5, Anticipation: 1.5, Concentration: 1, Bravery: 1, Pace: 1, Acceleration: 0.5 },
  LAT: { Tackling: 1.5, Positioning: 1.5, WorkRate: 1.5, Stamina: 1.5, Crossing: 1.5, Pace: 1.5, Marking: 1, Concentration: 1, Teamwork: 1, Dribbling: 1, Acceleration: 1 },
  VOL: { Positioning: 2, Anticipation: 2, Tackling: 2, Concentration: 1.5, Decisions: 1.5, Marking: 1.5, Teamwork: 1.5, Passing: 1, Strength: 0.5, Pace: 0.5 },
  MC: { Passing: 2, Stamina: 1.5, WorkRate: 1.5, Decisions: 1.5, Movement: 1, Tackling: 1, Vision: 1, Teamwork: 1, FirstTouch: 1, Pace: 0.5, Acceleration: 0.5 },
  MEI: { Vision: 2, Passing: 2, Technique: 1.5, FirstTouch: 1.5, Decisions: 1.5, Flair: 1, Movement: 1, Anticipation: 1, Dribbling: 1, Composure: 1, Acceleration: 0.5 },
  PON: { Dribbling: 2, Pace: 2, Acceleration: 2, Crossing: 1.5, Technique: 1.5, Agility: 1, Movement: 1, Flair: 1, FirstTouch: 1 },
  CA: { Finishing: 3, Movement: 2, Anticipation: 1.5, Composure: 1.5, FirstTouch: 1.5, Heading: 1, Strength: 1, Pace: 1, Acceleration: 1 },
};

// Nível do jogador numa posição: média ponderada dos atributos-chave, na escala do jogo (1 a 20).
function roleLevel(p, g) {
  const w = ROLE_W[g]; if (!w) return null;
  let s = 0, ws = 0, all = 0;
  for (const [k, wt] of Object.entries(w)) { all += wt; const v = attr(p, k); if (v != null) { s += v * wt; ws += wt; } }
  return ws >= all / 2 ? s / ws : null;
}
// Atributo-chave mais fraco para a posição (peso alto e nota baixa pesam mais).
function weakestKey(p, g) {
  const w = ROLE_W[g]; if (!w) return null;
  let best = null;
  for (const [k, wt] of Object.entries(w)) {
    if (wt < 1) continue;
    const v = attr(p, k); if (v == null) continue;
    const gap = (20 - v) * wt;
    if (!best || gap > best.gap) best = { k, v, gap };
  }
  return best;
}

// ---------- Formações ----------
// x: 0 (seu gol) a 100 (gol deles). y: 0 (lado esquerdo) a 100 (lado direito).
const FORMATIONS = {
  "4-3-3": [["GOL", "", 7, 50], ["LAT", "E", 27, 13], ["ZAG", "", 22, 37], ["ZAG", "", 22, 63], ["LAT", "D", 27, 87],
    ["VOL", "", 42, 50], ["MC", "", 56, 28], ["MC", "", 56, 72], ["PON", "E", 77, 15], ["CA", "", 84, 50], ["PON", "D", 77, 85]],
  "4-2-3-1": [["GOL", "", 7, 50], ["LAT", "E", 27, 13], ["ZAG", "", 22, 37], ["ZAG", "", 22, 63], ["LAT", "D", 27, 87],
    ["VOL", "", 42, 36], ["MC", "", 42, 64], ["PON", "E", 66, 15], ["MEI", "", 64, 50], ["PON", "D", 66, 85], ["CA", "", 85, 50]],
  "4-4-2": [["GOL", "", 7, 50], ["LAT", "E", 27, 13], ["ZAG", "", 22, 37], ["ZAG", "", 22, 63], ["LAT", "D", 27, 87],
    ["PON", "E", 54, 13], ["VOL", "", 49, 38], ["MC", "", 49, 62], ["PON", "D", 54, 87], ["CA", "", 80, 37], ["CA", "", 80, 63]],
  "3-5-2": [["GOL", "", 7, 50], ["ZAG", "", 23, 25], ["ZAG", "", 20, 50], ["ZAG", "", 23, 75], ["LAT", "E", 50, 10],
    ["VOL", "", 40, 50], ["MC", "", 57, 31], ["MC", "", 57, 69], ["LAT", "D", 50, 90], ["CA", "", 80, 37], ["CA", "", 80, 63]],
};
const SLOT_NAME = { GOL: "Goleiro", ZAG: "Zagueiro", LAT: "Lateral", VOL: "Volante", MC: "Meio-campo", MEI: "Meia", PON: "Ponta", CA: "Centroavante" };

// Quanto custa improvisar alguém fora da posição de origem (pontos na escala 1–20).
const ADJ = { "ZAG|LAT": 1.5, "ZAG|VOL": 1.5, "LAT|PON": 2, "LAT|VOL": 2.5, "VOL|MC": .5, "MC|MEI": 1, "MC|PON": 2, "MEI|PON": 1, "MEI|CA": 1.5, "PON|CA": 1.5 };
function outOfPos(from, to) {
  if (from === to) return 0;
  if (from === "GOL" || to === "GOL") return 99;
  return ADJ[`${from}|${to}`] ?? ADJ[`${to}|${from}`] ?? 4;
}
// Lado pela posição do jogo: "D (E)" esquerda, "MO (D)" direita, "(DE)" ambos.
function sideOf(pos) {
  const m = /\(([A-Z]+)\)/.exec(posShort(pos)); if (!m) return "";
  const s = m[1].replace("C", "");
  return s.includes("E") && s.includes("D") ? "ED" : s;
}

// nível do jogador numa vaga, com o desconto de improviso (o número que o Time ideal mostra)
function lvAt(p, g) { if (!p || !p._lv) return null; const r = slotValue(p, [g]); return r ? r.v : p._lv[g] ?? null; }
function slotValue(p, slot) {
  const [g, side] = slot;
  const lv = p._lv[g]; if (lv == null) return null;
  const pen = outOfPos(p.group, g) + (side && p.group === g && sideOf(p.pos) && !sideOf(p.pos).includes(side) ? .5 : 0);
  return pen >= 99 ? null : { v: lv - pen, lv, pen };
}

// Escala o melhor 11: guloso pelo par (jogador, vaga) de maior valor, depois troca enquanto melhorar.
// avail = só quem pode jogar (sem lesionados nem de férias)
// Quem é titular, igual em todas as páginas: os 11 da sua tática no FM (lida em Elenco → Sua tática no FM);
// sem tática lida, o time ideal que o Radar calcula pelos atributos.
function startersOf(sq, xi) {
  const t = (S.tactic || {}).tactic;
  if (t && (t.players || []).length >= 9) {
    const names = new Set(t.players.map(x => fold(x.player)));
    const set = new Set(sq.filter(p => names.has(fold(p.name))));
    if (set.size >= 9) return set;
  }
  return new Set((xi || []).map(s => s.p).filter(Boolean));
}
function bestXI(squad, fname, avail = false, penFn = null) {
  const slots = FORMATIONS[fname];
  const dNext = avail ? daysToMatch((S.status || {}).next || {}) : null;
  const ok = p => (p.injured !== "True" && p.holiday !== "True") || fitOf(p, dNext).st === "back";
  const ps = squad.filter(p => p.group && (!avail || ok(p)));
  for (const p of ps) { p._lv = {}; for (const g of GROUP_ORDER) p._lv[g] = roleLevel(p, g); }
  // empate: prefere o mais novo
  const val = (p, i) => { const r = slotValue(p, slots[i]); return r ? r.v - (p.age || 30) * .002 - (penFn ? penFn(p) : 0) : -99; };
  const pairs = [];
  ps.forEach(p => slots.forEach((_, i) => { const v = val(p, i); if (v > -99) pairs.push([v, p, i]); }));
  pairs.sort((a, b) => b[0] - a[0]);
  const pick = new Array(slots.length).fill(null), used = new Set();
  for (const [, p, i] of pairs) if (!pick[i] && !used.has(p)) { pick[i] = p; used.add(p); }
  for (let round = 0, better = true; better && round < 20; round++) {
    better = false;
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      const a = pick[i], b = pick[j]; if (!a || !b) continue;
      if (val(b, i) + val(a, j) > val(a, i) + val(b, j) + 1e-9) { pick[i] = b; pick[j] = a; better = true; }
    }
    for (let i = 0; i < slots.length; i++) for (const q of ps) {
      if (used.has(q)) continue;
      if (val(q, i) > (pick[i] ? val(pick[i], i) : -99) + 1e-9) { if (pick[i]) used.delete(pick[i]); pick[i] = q; used.add(q); better = true; }
    }
  }
  return slots.map((s, i) => ({ g: s[0], side: s[1], x: s[2], y: s[3], p: pick[i], r: pick[i] ? slotValue(pick[i], s) : null }));
}

const lvColor = v => v == null ? "var(--line-2)" : v >= 14 ? "var(--green)" : v >= 12 ? "var(--lime)" : v >= 10 ? "var(--amber)" : "var(--red)";
const lvText = v => v == null ? "–" : (+v).toFixed(1).replace(".", ",");
const shortName = n => { const s = String(n || "").trim().split(/\s+/); return s.length > 1 && s.join(" ").length > 13 ? s[s.length - 1] : s.join(" "); };

function squadPrepared() {
  const sq = S.squad || [];
  sq.forEach((p, i) => {
    p.idx = p.idx ?? -(i + 1);
    if (!p._lv) { p._lv = {}; for (const g of GROUP_ORDER) p._lv[g] = roleLevel(p, g); }
  });
  return sq;
}

// ---------- Elenco ----------
function pitchXI(xi, mini = false, phase = null) {
  // com bola / sem bola: cada um vai para onde a função dele joga nessa fase, com o nome da função embaixo
  const list = mini ? xi : phaseXI(xi, phase);
  const dots = list.map((s, k) => {
    const lv = s.r ? s.r.v : null, imp = (s.r && s.r.pen >= 1) || s.imp;
    return `<button class="xi-dot${s.p ? "" : " empty"}${imp ? " imp" : ""}${phase && !mini ? " ph" : ""}" data-k="${k}" style="--x:${s.x};--y:${s.y};--c:${lvColor(lv)}" ${s.p ? `data-open="${s.p.idx}"` : ""}
      aria-label="${esc(SLOT_NAME[s.g])}: ${s.p ? esc(s.p.name) + ", nível " + lvText(lv) : "vaga sem jogador"}">
      <span class="xi-av">${s.p ? face(s.p) : `<span class="face"><span class="ini">?</span></span>`}<span class="xi-num">${s.p ? lvText(lv) : "–"}</span></span>
      ${mini ? "" : `<span class="xi-name">${s.p ? esc(shortName(s.p.name)) : "sem jogador"}</span>
      <span class="xi-pos">${phase && s.role ? esc(s.role) : `${esc(PROFILES[s.g].short)}${s.side ? " " + s.side : ""}${imp ? " · improvisado" : ""}`}</span>`}</button>`;
  }).join("");
  return `<div class="xi-pitch${mini ? " mini" : ""}" data-pk="xi">
    <svg class="xi-lines h" viewBox="0 0 1050 680" preserveAspectRatio="none" aria-hidden="true">
      <rect x="2" y="2" width="1046" height="676" rx="10"/><path d="M525 2v676"/><circle cx="525" cy="340" r="91"/>
      <rect x="2" y="138" width="165" height="404"/><rect x="883" y="138" width="165" height="404"/>
      <rect x="2" y="248" width="55" height="184"/><rect x="993" y="248" width="55" height="184"/></svg>
    <svg class="xi-lines v" viewBox="0 0 680 1050" preserveAspectRatio="none" aria-hidden="true">
      <rect x="2" y="2" width="676" height="1046" rx="10"/><path d="M2 525h676"/><circle cx="340" cy="525" r="91"/>
      <rect x="138" y="2" width="404" height="165"/><rect x="138" y="883" width="404" height="165"/>
      <rect x="248" y="2" width="184" height="55"/><rect x="248" y="993" width="184" height="55"/></svg>${dots}</div>`;
}

// Elenco em ordem: no time ideal primeiro, depois reservas por posição.
function weakSlots(xi) {
  const filled = xi.filter(s => s.r);
  const avg = filled.reduce((a, s) => a + s.r.v, 0) / (filled.length || 1);
  const out = xi.map((s, i) => ({ ...s, i, gap: s.r ? avg - s.r.v : 99 }))
    .filter(s => !s.p || s.r.pen >= 1 || s.gap >= 1.2)
    .sort((a, b) => b.gap - a.gap);
  // uma recomendação por posição
  const seen = new Set();
  return { avg, list: out.filter(s => !seen.has(s.g) && seen.add(s.g)) };
}

function reinforcements(g, cap) {
  if (!S.players.length) return [];
  return scoreGroup(g, 900, true).filter(p => !p.mine && (p.age ?? 99) <= 30 && (p.wage ?? 0) > 0 && p.wage <= cap && p.score >= 60 && (S.f.home === false || fromHome(p)))
    .sort((a, b) => b.cb - a.cb || b.score - a.score).slice(0, 6);
}

function depthCard(g, sq, xiSet) {
  const nat = sq.filter(p => p.group === g).sort((a, b) => (b._lv[g] ?? 0) - (a._lv[g] ?? 0));
  const alt = sq.filter(p => p.group !== g && p.group && outOfPos(p.group, g) <= 2 && p._lv[g] != null)
    .map(p => ({ p, v: p._lv[g] - outOfPos(p.group, g) })).sort((a, b) => b.v - a.v)[0];
  const flag = !nat.length ? ["Nenhum de origem", "bad"] : nat.length === 1 ? ["Só um jogador", "warn"] : null;
  return `<div class="depth">
    <div class="depth-h"><span class="badge-pos sm">${PROFILES[g].short}</span><b>${esc(PROFILES[g].name)}</b>${flag ? `<span class="flag ${flag[1]}">${flag[0]}</span>` : `<span class="muted">${nat.length}</span>`}</div>
    ${nat.map(p => `<button class="depth-r" data-open="${p.idx}"><span class="dn">${face(p, "xs")}${esc(p.name)}${p.injured === "True" ? ` <small class="inj">lesionado</small>` : xiSet.has(p) ? "" : ` <small>reserva</small>`}</span>
      <span class="lvbar"><i style="width:${((p._lv[g] ?? 0) * 5).toFixed(0)}%;background:${lvColor(p._lv[g])}"></i></span><b>${lvText(p._lv[g])}</b></button>`).join("")}
    ${alt ? `<p class="note">Improviso: ${esc(alt.p.name)} (${esc(PROFILES[alt.p.group].short)}), nível ${lvText(alt.v)} já descontada a adaptação.</p>` : ""}
  </div>`;
}

function pageSquad() {
  const sq = squadPrepared().slice().sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  const st = S.status;
  if (!sq.length) return `<section class="hero"><div>${hero("elenco", "")}</div></section>${noDataState()}`;
  for (const p of sq) {
    const scored = p.group && p.minutes > 0 && S.players.length ? scoreGroup(p.group, 0, false).find(x => x.uid === p.uid) : null;
    p.score = scored ? scored.score : null; p.pcts = scored ? scored.pcts : null; p.scoredAs = p.group;
  }
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname, true), xiSet = startersOf(sq, xi);
  const { avg, list: weak } = weakSlots(xi);
  const dN = daysToMatch(st.next || {}), outNow = sq.filter(p => (p.injured === "True" || p.holiday === "True") && fitOf(p, dN).st !== "back");
  const ages = sq.map(p => p.age).filter(Boolean);
  const kp = `<div class="kpis">
    ${kpi("Jogadores", sq.length, st.club ? esc(st.club) : "")}
    ${kpi("Nível do time ideal", lvText(avg), "média de 1 a 20")}
    ${kpi("Idade média", nf(ages.reduce((a, b) => a + b, 0) / (ages.length || 1), 1), "anos")}
  </div>`;
  const cap = Math.max(...sq.map(p => p.wage || 0), 1);
  const w0 = weak[0];
  const reinf = w0 ? reinforcements(w0.g, cap) : [];
  const weakCard = `<div class="card-plain tips weak">
    <h2 class="card-title">Onde reforçar</h2>
    ${weak.length ? weak.slice(0, 3).map(s => `<div class="tip"><b>${esc(SLOT_NAME[s.g])}${s.side ? (s.side === "E" ? " pela esquerda" : " pela direita") : ""}</b>
      <p>${!s.p ? "Ninguém do elenco consegue jogar nessa vaga." : s.r.pen >= 1
        ? `${esc(s.p.name)} joga improvisado (de origem é ${esc(PROFILES[s.p.group].name.toLowerCase())}): nível ${lvText(s.r.v)} contra ${lvText(avg)} da média do time.`
        : `${esc(s.p.name)} tem nível ${lvText(s.r.v)}, abaixo da média do time (${lvText(avg)}).`}</p></div>`).join("")
      : `<div class="tip"><b>Time equilibrado</b><p>Nenhuma vaga fica muito abaixo da média do time nesta formação.</p></div>`}
    ${w0 ? `<h3 class="sub-title">Sugestões para ${esc(SLOT_NAME[w0.g].toLowerCase())}</h3>
      ${reinf.length ? `<div class="mini-ps" data-fit="2" data-fit-quiet>${reinf.map(p => `<button class="mini-p" data-open="${p.idx}">${face(p, "sm")}<span class="mp-t"><b>${esc(p.name)}</b><small>${esc(p.club || "Sem clube")} · ${p.age} anos · ${money(p.wage)}</small></span>${ring(p.score, 48)}</button>`).join("")}</div>`
        : `<p class="note">Sem jogadores com nota 60+ até ${money(cap)}${S.players.length ? "" : " (a base ainda não foi lida)"}.</p>`}
      <button class="btn" data-reinforce="${w0.g}" data-cap="${cap}">Ver mais no Ranking<svg><use href="#i-arrow"/></svg></button>
      <p class="note">Até 30 anos, salário até ${money(cap)} (o maior do seu elenco), ordenados por custo-benefício.</p>` : ""}
  </div>`;
  const pitchCard = `<div class="card-plain xi-card">
    <div class="xi-top"><h2 class="card-title">Time ideal pelos atributos</h2>
      <div class="seg" aria-label="Formação">${Object.keys(FORMATIONS).map(f => `<button data-formation="${f}" class="${f === fname ? "on" : ""}">${f}</button>`).join("")}</div></div>
    <div class="ph-bar">${phaseSeg()}</div>
    ${pitchXI(xi, false, S.phase)}
    ${phaseNote(xi)}
    <p class="note">Número = nível na posição, de 1 a 20, pelos atributos-chave dela. Improvisar perde pontos. Toque num jogador para ver os detalhes.${outNow.length ? ` <b class="out-note">Fora: ${outNow.map(p => `${esc(p.name)} (${p.injured === "True" ? `lesionado${p.injDays ? `, ${nDias(p.injDays)}` : ""}` : "férias"})`).join(", ")}.</b>` : ""}</p>
  </div>`;
  const nKnown = sq.filter(p => p._lv[p.group] != null).length;
  const T = (S.tactic || {}).tactic, tXI = T && (T.players || []).length >= 9;
  // profundidade: posição com menos de 2 jogadores de nível perto do titular
  const slotsOf = g => FORMATIONS[fname].filter(s => s[0] === g).length;
  const thin = GROUP_ORDER.filter(g => slotsOf(g) && sq.filter(p => p.injured !== "True" && (p.group === g || (roleLevel(p, g) ?? 0) >= avg * .9)).length < slotsOf(g) + 1);
  // média dos seus 11 no FM, cada um na vaga da tática (com bola)
  const tacLv = tXI ? (T.players || []).map(x => { const q = squadByName(x.player), g = x.ip && slotGroup(x.ip.slot); return q && g ? roleLevel(q, g) : null; }).filter(v => v != null) : [];
  const tacAvg = tacLv.length >= 9 ? tacLv.reduce((a, b) => a + b, 0) / tacLv.length : null;
  const ans = answerStrip([
    { k: "Reforce", tone: w0 ? "warn" : "ok", v: w0 ? `${esc(SLOT_NAME[w0.g])}${w0.side ? (w0.side === "E" ? " pela esquerda" : " pela direita") : ""}` : "Nenhuma vaga fraca",
      why: w0 ? (!w0.p ? "Ninguém do elenco joga nessa vaga." : `${esc(shortName(w0.p.name))} tem nível ${lvText(w0.r.v)}, contra ${lvText(avg)} da média do time.${reinf[0] ? ` Melhor opção no orçamento: ${esc(reinf[0].name)} (índice ${Math.round(reinf[0].score)}).` : ""}`) : "Nenhuma vaga fica muito abaixo da média do time." },
    { k: "Nível do time", tone: "nt", v: `${lvText(avg)} de 20`, why: `Média do time ideal pelos atributos no ${fname} (troque a formação no campo abaixo).${tacAvg != null ? ` Seus 11 no FM, nas vagas da sua tática, têm nível ${lvText(tacAvg)}.` : ""} ${sq.length} jogadores, ${nf(ages.reduce((a, b) => a + b, 0) / (ages.length || 1), 1)} anos de média.` },
    { k: "Elenco curto", tone: thin.length ? "warn" : "ok", v: thin.length ? thin.map(g => esc((PROFILES[g] || {}).short || g)).join(", ") : "Nenhuma posição",
      why: thin.length ? "Pouca gente para revezar nessas posições: uma lesão e alguém joga improvisado. Veja a profundidade abaixo." : "Toda posição tem reserva." },
  ]);
  return `<section class="hero"><div>${hero("elenco", `${nKnown} jogadores lidos do seu save${tXI ? ` · tática ${esc(T.name || "")}` : ""}`)}</div></section>
    ${elTabs()}${ans}<div style="margin-bottom:16px">${tacticCard()}</div><div class="xi-grid">${pitchCard}${weakCard}</div>
    ${foldSec("el-depth", "Profundidade por posição", `<div class="depths">${GROUP_ORDER.map(g => depthCard(g, sq, xiSet)).join("")}</div>`, "quem joga e quem está atrás em cada posição")}
    ${foldSec("el-roles", "Funções que os atributos pedem", rolesCard(xi, fname), "para o time ideal, independente da sua tática")}
    ${foldSec("el-all", `Todos os jogadores (${sq.length})`, `<div class="cards">${sq.map(p => playerCard(p, null, { noHide: true, squad: true })).join("")}</div>`)}`;
}

// ---------- Treino da semana ----------
const SESSION = {
  "Rest": ["Descanso", "rec"], "Recovery": ["Recuperação", "rec"], "Light Conditioning": ["Físico leve", "fis"],
  "Conditioning": ["Físico", "fis"], "Heavy Conditioning": ["Físico pesado", "fis"],
  "Team Bonding": ["Integração do grupo", "ext"], "Individual Development": ["Desenvolvimento individual", "dev"],
  "Attacking Ball Work": ["Trabalho de bola ofensivo", "dev"], "Defensive Ball Work": ["Trabalho de bola defensivo", "dev"],
  "Possession Ball Work": ["Trabalho de posse", "dev"],
  "Passing Style": ["Estilo de passe", "tat"], "Build Up": ["Saída de bola", "tat"], "Chance Creation": ["Criação de chances", "tat"],
  "In Possession Shape": ["Organização com bola", "tat"], "Line of Engagement": ["Altura da marcação", "tat"],
  "Pressing Intensity": ["Intensidade da pressão", "tat"], "Pressing Trap": ["Armadilha de pressão", "tat"],
  "Out Of Possession Shape": ["Organização sem bola", "tat"],
  "Press Avoidance": ["Fugir da pressão", "jogo"], "Ball Progression": ["Progressão com bola", "jogo"], "Final Third": ["Último terço", "jogo"],
  "Defensive Block": ["Bloco defensivo", "jogo"], "Defensive Positioning": ["Posicionamento defensivo", "jogo"],
  "Defensive Engagement": ["Encaixe defensivo", "jogo"], "Corners": ["Escanteios", "jogo"], "Free Kicks": ["Faltas", "jogo"],
  "Penalties": ["Pênaltis", "jogo"], "Friendly": ["Amistoso", "match"], "Match": ["Jogo", "match"],
};
// Nome exato que aparece no Calendário do FM (para comparar com a semana do jogo e para você achar na lista)
const FM_NAME = {
  "Rest": "Descanso", "Recovery": "Recuperação", "Light Conditioning": "Treino físico ligeiro", "Conditioning": "Condição física",
  "Heavy Conditioning": "Treino físico pesado", "Individual Development": "Desenvolvimento individual",
  "Attacking Ball Work": "Trabalho ofensivo com bola", "Defensive Ball Work": "Trabalho defensivo com bola", "Possession Ball Work": "Trabalho com posse da bola",
  "Passing Style": "Estilo de passe", "Build Up": "Construção", "Chance Creation": "Criação de Oportunidades", "In Possession Shape": "Formação com posse de bola",
  "Line of Engagement": "Linha de pressão", "Pressing Intensity": "Intensidade da pressão", "Pressing Trap": "Armadilha de pressão",
  "Out Of Possession Shape": "Formação sem posse de bola", "Ball Progression": "Progressão com bola", "Defensive Positioning": "Posicionamento defensivo",
  "Corners": "Cantos", "Match": "Jogo", "Friendly": "Jogo",
  "Team Bonding": "Coesão da equipa", "Press Avoidance": "Evitar fazer pressão", "Final Third": "Terço final", "Defensive Block": "Bloco defensivo",
  "Defensive Engagement": "Compromisso defensivo", "Free Kicks": "Livres", "Penalties": "Penáltis",
};
const fmName = k => FM_NAME[k] || (SESSION[k] || [k])[0];
const normS = t => fold(t).replace(/[^a-z]/g, "");

// Semana do FM (status.training.week: dia + 3 sessões, segunda a domingo) x plano do Radar, dia a dia.
// sessões que o FM põe sozinho e o Radar não troca
const FM_FIXED = /^(jogo|viagem)$/i;
function trainingDiff(plan) {
  const tr = S.status.training || {}, wk = tr.week || [];
  S.trainChanges = [];
  if (wk.length < 28) return "";
  const base = gameDay(), dow = (base.getDay() + 6) % 7;   // 0 = segunda
  const rows = [], fmAt = {}, iso = i => { const d = new Date(base); d.setDate(d.getDate() + i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  for (let i = 0; dow + i < 7 && i < plan.length; i++) {
    // o calendário lido na tela de treino vale mais que o resumo da semana (que o FM só atualiza depois)
    const live = (S.trainCal || {})[iso(i)];
    const fmS = live && live.every(Boolean) ? live : wk.slice((dow + i) * 4 + 1, (dow + i) * 4 + 4), rd = plan[i][1];
    fmS.forEach((s, j) => { if (s) fmAt[`${iso(i)}.${j}`] = s; });
    // dia de jogo não se mexe: a sessão "Jogo" fica fora das trocas (e da contagem)
    // dia de jogo não se mexe: o FM monta jogo e viagem sozinho; "Viagem" em outro dia também é do FM
    const game = rd.includes("Match") || fmS.some(x => /^jogo$/i.test(x || ""));
    const ch = game ? [] : rd.map((k, j) => ({ j, from: fmS[j] || "–", to: fmName(k), date: iso(i) })).filter(x => normS(x.from) !== normS(x.to) && !FM_FIXED.test(x.from) && !FM_FIXED.test(x.to));
    rows.push({ label: plan[i][0], fmS, rd, ch, game });
  }
  const n = rows.reduce((a, r) => a + r.ch.length, 0);
  // o que dá para o Radar trocar sozinho no FM (dia de jogo fica como está)
  S.trainChanges = rows.flatMap(r => r.ch).map(c => ({ date: c.date, slot: c.j, name: c.to, from: c.from, key: `${c.date}.${c.j}` }));
  S.trainOff = S.trainOff || new Set();
  const chosen = S.trainChanges.filter(c => !S.trainOff.has(c.key));
  if (S.trainUndo && !(S.trainRun && S.trainRun.state === "aplicando")) {
    const keep = S.trainUndo.filter(c => { const now = fmAt[`${c.date}.${c.slot}`]; return now == null || normS(now) === normS(c.name); });
    if (keep.length !== S.trainUndo.length) {
      S.trainUndo = keep.length ? keep : null; if (!keep.length) S.trainUndoAt = null;
      if (keep.length) localStorage.setItem("radar.trainUndo", JSON.stringify({ at: S.trainUndoAt, club: S.status.club, list: keep })); else localStorage.removeItem("radar.trainUndo");
    }
  }
  return `<div class="card-plain tdiff"><div class="xi-top"><h2 class="card-title">No FM × o que o Radar sugere</h2>
      <span class="muted">${n ? `${n} troca${n === 1 ? "" : "s"} até domingo` : "sua semana já está igual à sugestão"}</span></div>
    ${rows.map(r => `<div class="td-r${r.ch.length ? "" : " same"}"><div class="td-d">${r.label.split(" · ").map((x, i) => i ? `<small>${esc(x)}</small>` : `<b>${esc(x)}</b>`).join("")}</div>
      <div class="td-s">${r.ch.length ? r.ch.map(c => { const k = `${c.date}.${c.j}`, on = !S.trainOff.has(k); return `<label class="td-c${on ? "" : " off"}"><input type="checkbox" data-swap="${k}"${on ? " checked" : ""} aria-label="Trocar a sessão ${c.j + 1}: ${esc(c.from)} por ${esc(c.to)}"><small>Sessão ${c.j + 1}</small><span class="td-from">${esc(c.from)}</span><i>→</i><b>${abbrLong(esc(c.to))}</b></label>`; }).join("") : r.game ? `<span class="muted">dia de jogo: o FM cuida das sessões (${r.fmS.filter(Boolean).map(esc).join(" · ")})</span>` : `<span class="muted">igual ao plano: ${r.fmS.map(esc).join(" · ")}</span>`}</div></div>`).join("")}
    ${S.trainChanges.length ? (S.trainConfirm ? `<div class="tr-apply confirm" role="alertdialog" aria-label="Confirmar troca de sessões"><b>Trocar ${chosen.length} ${chosen.length === 1 ? "sessão" : "sessões"} no FM?</b>
        <span class="muted">${nDias([...new Set(chosen.map(c => c.date))].length)}, dia de jogo não muda. Depois dá para desfazer.</span>
        <button class="btn primary" data-train-go${chosen.length ? "" : " disabled"}>Sim, trocar</button><button class="btn" data-train-cancel>Cancelar</button></div>`
      : `<div class="tr-apply"><button class="btn primary writes" data-train-apply${S.trainRun && S.trainRun.state === "aplicando" || !chosen.length || S.status.live ? " disabled" : ""}>Aplicar ${chosen.length} no FM</button>
      <span class="muted">${S.status.live ? "<b>Termine o jogo no FM para aplicar.</b> " : ""}<span class="writes-tag">Altera o seu save</span> Desmarque o que não quiser. Deixe o FM aberto em Treino → Visão Geral; o Radar troca pelos botões do próprio jogo.</span></div>`) : ""}
    ${S.trainUndo && S.trainUndo.length && !(S.trainRun && S.trainRun.state === "aplicando") ? `<div class="tr-apply"><button class="btn" data-train-undo>Desfazer a última aplicação (${S.trainUndo.length})</button><span class="muted">Aplicada em ${esc(S.trainUndoAt || "")}: ${[...new Set(S.trainUndo.map(c => fmtD(c.date).slice(0, 5)))].join(", ")}. Volta essas sessões para o que estavam antes.</span></div>` : ""}
    <div class="tr-run">${trainRunHtml()}</div>
    <p class="note">Leitura da semana que está no FM agora (Treino → Visão Geral → Plano de treinos). Para repetir na semana seguinte, use Copiar e Colar do próprio FM.</p></div>`;
}
function trainRunHtml() {
  const r = S.trainRun; if (!r) return "";
  const head = r.state === "aplicando" ? `Aplicando no FM… ${(r.done || 0) + (r.skipped || 0) + (r.failed || 0)} de ${r.total || "?"}`
    : r.state === "concluído" ? (r.done ? `Pronto: ${r.done} ${r.done === 1 ? "sessão trocada" : "sessões trocadas"} no FM.` : "Nada a trocar: o FM já está com essas sessões.")
    : r.state === "concluído com falhas" ? `${r.done} trocada${r.done === 1 ? "" : "s"}, ${r.failed} não ${r.failed === 1 ? "foi" : "foram"}.` : (r.log || [])[0] || "Não deu para aplicar.";
  const items = (r.log || []).slice(["aplicando", "concluído", "concluído com falhas"].includes(r.state) ? 0 : 1);
  return `<div class="tr-st ${r.state === "aplicando" ? "on" : r.failed || r.state === "erro" ? "bad" : "ok"}"><b>${esc(head)}</b>${items.length ? `<ul>${items.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</div>`;
}
async function applyTraining(undo = false) {
  const list = undo ? (S.trainUndo || []).map(c => ({ ...c, name: c.from, from: c.name })) : (S.trainChanges || []).filter(c => !(S.trainOff || new Set()).has(c.key));
  if (!list.length || (S.trainRun && S.trainRun.state === "aplicando")) return;
  S.trainConfirm = false;
  const show = () => { const el = document.querySelector(".tr-run"); if (el) el.innerHTML = trainRunHtml(); const b = document.querySelector("[data-train-apply]"); if (b) b.disabled = S.trainRun.state === "aplicando"; };
  const st0 = await getJson("/api/train/status").catch(() => ({ id: -1 }));
  const req = list.map(c => `${c.date}.${c.slot}.${c.name}`).join("|");
  const r = await fetch("/api/train/apply/" + encodeURIComponent(req), { cache: "no-store", headers: { "X-Radar": "1" } }).then(x => x.json()).catch(() => null);
  if (!r || !r.ok) { S.trainRun = { state: "erro", log: [r && r.error ? `O Radar ${r.error}.` : "Não consegui falar com o Radar."] }; show(); return; }
  S.trainRun = { state: "aplicando", total: list.length, done: 0, log: [] }; show();
  for (const t0 = Date.now(); Date.now() - t0 < 180000;) {
    await new Promise(res => setTimeout(res, 700));
    const st = await getJson("/api/train/status").catch(() => null);
    if (!st || (st.id === st0.id && st.state !== "aplicando")) continue;   // ainda não começou
    S.trainRun = st; show();
    if (st.state !== "aplicando") {
      // o que o FM fez com cada sessão, pelo registro: ✓ trocou, = já estava, ✗ não aceitou, – pulou (o ✗ da conferência final vem depois do ✓)
      const mark = {}, key = c => `${c.date.slice(5)}.${c.slot}`;
      (st.log || []).forEach(l => { const m = /^([✓✗=–])\s(\d\d)\/(\d\d) sessão (\d)/.exec(l); if (m) mark[`${m[3]}-${m[2]}.${m[4] - 1}`] = m[1]; });
      if (undo) { S.trainUndo = (S.trainUndo || []).filter(c => !/[✓=]/.test(mark[key(c)] || "")); if (!S.trainUndo.length) S.trainUndo = S.trainUndoAt = null; }
      else {
        const did = list.filter(c => mark[key(c)] === "✓" && c.from && !/^[–-]$/.test(c.from));
        if (did.length) { S.trainUndo = did; S.trainUndoAt = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); }
      }
      // guardado no navegador: o "Desfazer" continua lá depois de recarregar a página
      if (S.trainUndo && S.trainUndo.length) localStorage.setItem("radar.trainUndo", JSON.stringify({ at: S.trainUndoAt, club: S.status.club, list: S.trainUndo })); else localStorage.removeItem("radar.trainUndo");
      if (st.cal) S.trainCal = st.cal; render(); break; }
  }
  if (S.trainRun.state === "aplicando") { S.trainRun = { ...S.trainRun, state: "erro", log: ["O FM não respondeu a tempo. Confira o calendário no jogo."] }; show(); }
}

const CAT_NAME = { tat: "Entendimento tático", jogo: "Preparação de jogo", dev: "Desenvolvimento", fis: "Físico", rec: "Recuperação", ext: "Extracampo", match: "Jogo" };

function daysToMatch(nx) {
  // jogo rolando agora: é hoje
  if (S.status && S.status.live && nx && nx.opponent) return 0;
  // data do calendário (o texto "Amanhã" do FM pode estar velho); jogo contra o mesmo adversário mais próximo a partir de hoje
  const club = S.status && S.status.club, g = gameDay();
  const f = ((S.league || {}).fixtures || []).filter(f => f.day && nx && nx.opponent && (f.home === nx.opponent || f.away === nx.opponent) && (f.home === club || f.away === club))
    .map(f => Math.round((fromIso(f.day) - g) / 864e5)).filter(d => d >= 0).sort((a, b) => a - b)[0];
  if (f != null) return f;
  const w = String(nx.when || "").toLowerCase();
  if (/hoje/.test(w)) return 0;
  if (/amanh/.test(w)) return 1;
  const m = /(\d+)\s*dia/.exec(w); return m ? +m[1] : null;
}

// Pontos fortes e fracos do time ideal, por unidade (média dos atributos 1 a 20).
const UNITS = [
  { key: "def", name: "Defender a área", groups: ["ZAG", "LAT", "VOL"], attrs: ["Marking", "Tackling", "Positioning", "Concentration"], tat: "Out Of Possession Shape", ball: "Defensive Ball Work" },
  { key: "build", name: "Sair jogando", groups: ["ZAG", "VOL", "MC", "MEI"], attrs: ["Passing", "FirstTouch", "Decisions", "Composure"], tat: "Build Up", ball: "Possession Ball Work" },
  { key: "create", name: "Criar chances", groups: ["MEI", "PON", "MC"], attrs: ["Vision", "Passing", "Technique", "Dribbling"], tat: "Chance Creation", ball: "Attacking Ball Work" },
  { key: "finish", name: "Finalizar", groups: ["CA", "PON", "MEI"], attrs: ["Finishing", "Movement", "Composure", "Anticipation"], tat: "In Possession Shape", ball: "Attacking Ball Work" },
  { key: "press", name: "Pressionar", groups: ["VOL", "MC", "MEI", "PON", "CA"], attrs: ["WorkRate", "Stamina", "Teamwork", "Aggression"], tat: "Pressing Intensity", ball: "Defensive Ball Work" },
];
// o seu time de verdade: os 11 da tática lida no FM, cada um na vaga dele; sem tática lida, o time ideal
function trainXI(sq, xi) {
  const t = (S.tactic || {}).tactic;
  if (t && (t.players || []).length >= 9) {
    const by = new Map(sq.map(p => [p.uid || p.name, p]));
    const L = (t.players || []).map(x => { const q = squadByName(x.player); return { p: q ? by.get(q.uid || q.name) : null, g: x.ip && slotGroup(x.ip.slot) }; }).filter(s => s.p && s.g);
    if (L.length >= 9) return L;
  }
  return xi;
}
function unitScores(xiPlayers) {
  return UNITS.map(u => {
    const ps = xiPlayers.filter(s => u.groups.includes(s.g) && s.p).map(s => s.p);
    const vals = ps.flatMap(p => u.attrs.map(k => attr(p, k))).filter(v => v != null);
    return { ...u, v: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
  }).filter(u => u.v != null).sort((a, b) => a.v - b.v);
}

// Preparação de jogo a partir da leitura do adversário.
function matchPrepFor(tips, nx) {
  const out = [];
  const add = (s, why) => { if (!out.some(x => x[0] === s)) out.push([s, why]); };
  let ap = null; try { ap = apNext(); } catch (e) { console.warn("abordagem", e); }
  if (ap && ap.a) for (const [s, w] of ap.a.train) add(s, `${ap.a.name} (${ap.chosen ? "sua escolha" : "sugestão do Radar"}) pede ${w}`);
  // o último jogo (até 7 dias) também pede treino: o que deu errado nele entra logo depois da abordagem
  try { const lm = typeof pmRecent === "function" ? pmRecent(7) : null; if (lm) for (const [s, w] of pmTrain(lm).slice(0, 2)) add(s, `no último jogo ${w}`); } catch (e) { console.warn("pós-jogo", e); }
  for (const [t] of tips) {
    if (t === "Cuidado atrás") add("Defensive Positioning", "os atacantes deles são mais rápidos que a sua defesa");
    if (t === "Ataque nas costas") add("Ball Progression", "seus atacantes ganham na velocidade: treine a bola rápida nas costas");
    if (t === "Pressão na saída") add("Defensive Engagement", "o meio deles erra passes: treine o bote na saída de bola");
    if (t === "Bola no chão") add("Final Third", "a defesa deles cabeceia bem: treine tabelas e passe rasteiro na área");
  }
  const a = +nx.myRep || 0, b = +nx.opponentRep || 0;
  if (ap && ap.a) { /* a abordagem já cobre a diferença de força */ }
  else if (b > a * 1.15) add("Defensive Block", "o adversário tem reputação maior: prepare o bloco defensivo");
  else if (a > b * 1.15) add("Final Third", "você é favorito: treine como furar uma defesa fechada");
  add("Corners", "bola parada decide jogos equilibrados");
  add("Free Kicks", "segunda prioridade de bola parada");
  return out;
}

// Tipo de semana, o mesmo no Treino e no Hoje:
// "off" = intertemporada (estreia oficial a mais de 6 semanas: técnico, tático e desenvolvimento, carga física moderada),
// "pre" = pré-temporada (até 6 semanas antes da estreia, ou sem jogo perto) e "match" = semana de jogo.
function trainMode(nx) {
  const firstReal = ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo).find(x => !x.friendly && (x.days == null || x.days >= 0));
  const dReal = firstReal ? firstReal.days : null, days = daysToMatch(nx);
  const calm = days == null || days > 10 || (isFriendly(nx.competition) && dReal != null && dReal > 21);
  const mode = !calm ? "match" : dReal != null && dReal > 42 ? "off" : "pre";
  let preStart = null; if (firstReal && firstReal.d) { preStart = new Date(firstReal.d); preStart.setDate(preStart.getDate() - 42); }
  return { mode, days, dReal, firstReal, preStart };
}

// pen: 2 = volta do mata-mata (pênaltis na véspera e dois dias antes), 1 = copa em jogo único (na véspera), 0 = sem pênaltis
function weekPlan(mode, tat, prep, pen, days) {
  const T1 = tat[0] || "Build Up", T2 = tat[1] || "Out Of Possession Shape";
  const P = prep.map(x => x[0]);
  const P1 = P[0] || "Defensive Positioning", P2 = P[1] || "Corners";
  const P3 = P.find(x => x !== P1 && x !== P2) || "Free Kicks";
  // os próximos 7 dias a partir de hoje (data do jogo), com a contagem até a partida
  const base = gameDay(), WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const lab = (i, tag) => { const d = new Date(base); d.setDate(d.getDate() + i); return `${i === 0 ? "Hoje" : WD[d.getDay()]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}${tag ? " · " + tag : ""}`; };
  // Jogos de verdade na semana (amistosos e oficiais marcados no FM) e a última partida jogada, em dias a partir de hoje.
  const dayOf = iso => { const [y, m, dd] = String(iso || "").split("-").map(Number); return y ? Math.round((new Date(y, m - 1, dd) - base) / 864e5) : null; };
  const games = new Map();
  for (const f of (S.league || {}).fixtures || []) { const k = dayOf(f.day); if (k != null) games.set(k, /amig/i.test(f.comp || "") ? "Amistoso" : "Jogo"); }
  if (mode === "match" && days != null && !games.has(days)) games.set(days, "Jogo");
  for (const m of S.matches || []) { const k = dayOf(m.day); if (k != null && k < 0) games.set(k, "Jogo"); }
  const out = [];
  for (let i = 0; i < 7; i++) {
    let ss, tag = "";
    if (mode === "off") {
      // intertemporada: técnico e tático, desenvolvimento individual, físico moderado, fim de semana livre
      const dd = new Date(base); dd.setDate(dd.getDate() + i);
      ss = [[T1, "Individual Development", "Rest"], ["Conditioning", "Possession Ball Work", "Individual Development"], [T2, "Attacking Ball Work", "Rest"],
        ["Light Conditioning", "Defensive Ball Work", "Individual Development"], [T1, "Possession Ball Work", "Team Bonding"], ["Rest", "Rest", "Rest"], ["Rest", "Rest", "Rest"]][(dd.getDay() + 6) % 7];
    } else if (mode === "pre") {
      // grade por dia da semana (segunda a domingo): carga no começo, sábado leve, domingo de folga
      const dd = new Date(base); dd.setDate(dd.getDate() + i);
      ss = [["Conditioning", T1, "Team Bonding"], ["Heavy Conditioning", "Possession Ball Work", "Rest"], [T2, "Conditioning", "Individual Development"],
        ["Light Conditioning", T1, "Team Bonding"], ["Attacking Ball Work", "Defensive Ball Work", "Individual Development"], ["Light Conditioning", "Possession Ball Work", "Rest"], ["Rest", "Rest", "Rest"]][(dd.getDay() + 6) % 7];
    } else {
      const d = days - i;
      if (d === 1) { ss = [P3, pen ? "Penalties" : "Rest", "Rest"]; tag = "D-1"; }
      else if (d === 2) { ss = [P2, P2 === "Corners" ? "Free Kicks" : "Corners", pen === 2 ? "Penalties" : "Rest"]; tag = "D-2"; }
      else if (d === 3) { ss = [P1, "Defensive Ball Work", "Team Bonding"]; tag = "D-3"; }
      else if (d === 4) { ss = [T2, "Possession Ball Work", "Light Conditioning"]; tag = "D-4"; }
      else if (d > 4) { ss = d % 2 ? ["Conditioning", T1, "Individual Development"] : [T2, "Attacking Ball Work", "Rest"]; tag = `D-${d}`; }
      else { ss = ["Conditioning", T1, "Individual Development"]; tag = d < 0 ? `D+${-d}` : ""; }
    }
    // dia de jogo, e Recuperação só no dia seguinte a um jogo (o FM não aceita em outro dia)
    if (mode !== "match" && games.has(i + 1) && !games.has(i) && !games.has(i - 1)) { ss = ["Light Conditioning", T1, "Rest"]; tag = "véspera"; }
    if (games.has(i)) { ss = ["Rest", "Match", "Rest"]; tag = games.get(i); }
    else if (games.has(i - 1)) { ss = ["Recovery", "Rest", ss[2] === "Rest" ? "Rest" : "Individual Development"]; tag = tag ? tag + " · após o jogo" : "após o jogo"; }
    else ss = ss.map(x => x === "Recovery" ? "Rest" : x);
    out.push([lab(i, mode !== "match" && !games.has(i) && !games.has(i - 1) && tag !== "véspera" ? "" : tag), ss]);
  }
  return out;
}
// palavra longa demais para a coluna do celular: abreviada lá ("Desenvolvimento" → "Desenv.")
const abbrLong = t => t.replace(/\S{14,}/g, w => `<span class="lw">${w}</span><span class="sw">${w.slice(0, 6)}.</span>`);
function sessionPill(s) {
  const [pt, cat] = SESSION[s] || [s, "dev"];
  const nm = abbrLong(esc(fmName(s)));
  return `<div class="sess ${cat}"><b title="${esc(fmName(s))}">${nm}</b>${cat === "match" || normS(pt) === normS(fmName(s)) ? "" : `<small>${esc(pt)}</small>`}</div>`;
}

function pageTraining() {
  // "Desfazer" guardado de antes de recarregar a página (só do mesmo clube)
  if (!S._undoLoaded && S.status.club) { S._undoLoaded = 1; if (savedUndo && savedUndo.club === S.status.club && !S.trainUndo) { S.trainUndo = savedUndo.list; S.trainUndoAt = savedUndo.at; } }
  const sq = squadPrepared(), nx = S.status.next || {};
  if (!sq.length) return `<section class="hero"><div>${hero("treino", "")}</div></section>${noDataState()}`;
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi0 = bestXI(sq, fname, true), xi = trainXI(sq, xi0), fromFM = xi !== xi0, tName = ((S.tactic || {}).tactic || {}).name || "";
  const units = unitScores(xi);
  const tat = [...new Set(units.map(u => u.tat))];
  const { mode, days, dReal, firstReal, preStart } = trainMode(nx);
  const preD = preStart ? fmtD(`${preStart.getFullYear()}-${String(preStart.getMonth() + 1).padStart(2, "0")}-${String(preStart.getDate()).padStart(2, "0")}`).slice(0, 5) : "";
  const realTxt = firstReal ? `${fmtD(firstReal.f.day).slice(0, 5)}, ${esc(firstReal.opp)}` : "";
  const tips = nx.opponent ? rivalTips(sq, S.opp || [], nx) : [];
  const prep = matchPrepFor(tips, nx);
  const pen = penaltyWeek(), xN = apNextFx(), tN = xN ? tieInfo(xN, apFixtures()) : null;
  let apW = null; try { apW = apNext(); } catch { }
  const plan = weekPlan(mode, tat, prep, pen, days);
  const old = sq.filter(p => (p.age || 0) >= 32), young = sq.filter(p => (p.age || 99) <= 23);
  const lowFit = sq.filter(p => { const v = attr(p, "NaturalFitness"); return v != null && v <= 9; });
  const indiv = xi.filter(s => s.p).map(s => ({ s, w: weakestKey(s.p, s.g) })).filter(x => x.w).sort((a, b) => b.w.gap - a.w.gap);
  const lead = mode === "off"
    ? `Próximo jogo oficial em ${nDias(dReal)} (${realTxt}). Até ${preD} é intertemporada: treino técnico e tático, desenvolvimento individual e carga física moderada, para o elenco evoluir sem acumular desgaste. A pré-temporada começa em ${preD}, 6 semanas antes da estreia, com carga física e de 4 a 6 amistosos. Até lá, um amistoso a cada duas semanas segura o ritmo de jogo (Portal → Calendário).`
    : mode === "pre"
    ? `${days != null ? `Próximo jogo em ${nDias(days)}${isFriendly(nx.competition) ? ` (amistoso${nx.opponent ? ` contra o ${esc(nx.opponent)}` : ""})` : ""}` : "Sem jogo marcado"}${dReal != null && dReal > 21 ? ` e estreia oficial em ${nDias(dReal)}` : ""}: semana de pré-temporada, com base física e entrosamento. O amistoso entra como jogo de ritmo, sem preparação específica. Marque um amistoso por semana no FM (Portal → Calendário) para dar ritmo.`
    : `Semana de jogo contra o ${esc(nx.opponent)}: a preparação segue ${apW && apW.a ? `o jeito de jogar ${apW.chosen ? "que você escolheu" : "sugerido"}, ${esc(apW.a.name)} (mude em Próximo jogo → Resumo)` : "o que o Radar leu do adversário"}${pen === 2 ? ", e o time treina pênaltis: a volta do mata-mata pode acabar neles" : ""}.`;
  const kp = `<div class="kpis">
    ${kpi("Próximo jogo", days == null ? "–" : days === 0 ? (S.status.live ? "Agora" : "Hoje") : days, days == null ? "sem data" : days === 0 ? (S.status.live ? "em andamento" : "dia de jogo") : days === 1 ? "dia" : "dias")}
    ${kpi("Fase mais fraca", units[0] ? `<span class="kv-txt">${esc(units[0].name)}</span>` : "–", units[0] ? `média ${lvText(units[0].v)} de 20` : "")}
    ${(S.status.training || {}).avg ? kpi("Nota média nos treinos", nf(+S.status.training.avg, 2), "do elenco, avaliada pelo FM", null, `Média das notas de treino que o FM dá ao elenco (escala até 10). ${(S.status.training.month || "").trim()}`) : kpi("Veteranos (31+)", old.length, "pedem carga física mais leve")}
  </div>`;
  const planS = plan.flatMap(([, ss]) => ss), inPlan = new Set(planS.map(s => (SESSION[s] || [0, "dev"])[1]));
  const fisS = planS.find(s => (SESSION[s] || [])[1] === "fis");
  const gridTip = mode === "off"
    ? `Sem "${fmName("Heavy Conditioning")}" agora: com ${nDias(dReal)} até a estreia, carga pesada só gasta o elenco e aumenta o risco de lesão. Ela volta na pré-temporada, a partir de ${preD}. O fim de semana fica livre; num sábado com amistoso, o Radar já põe véspera leve e recuperação depois.`
    : mode === "pre"
    ? (planS.includes("Heavy Conditioning") ? (dReal != null && dReal <= 14 ? `Faltam ${nDias(dReal)} para a estreia: já nesta semana troque "${fmName("Heavy Conditioning")}" por "${fmName("Conditioning")}" e aumente o tático.` : `A carga pesada é para agora${dReal != null ? `, com ${nDias(dReal)} até a estreia` : ""}. Nas duas últimas semanas antes dela, troque "${fmName("Heavy Conditioning")}" por "${fmName("Conditioning")}" e aumente o tático.`) : "Nas duas últimas semanas antes da estreia, aumente o tático.")
    : `Se houver dois jogos na semana, ${fisS ? `troque "${esc(fmName(fisS))}" por "${fmName("Recovery")}" e ` : ""}corte uma sessão tática.`;
  const grid = `<div class="card-plain week">
    <div class="xi-top"><h2 class="card-title">Plano do Radar: ${mode === "off" ? "semana de intertemporada" : mode === "pre" ? "semana de pré-temporada" : "semana do jogo"}</h2>
      <div class="legend">${["tat", "jogo", "dev", "fis", "rec", "ext", "match"].filter(c => inPlan.has(c)).map(c => `<span><i class="lg ${c}"></i>${CAT_NAME[c]}</span>`).join("")}</div></div>
    <div class="wk"><div class="wk-h"></div><div class="wk-h">Sessão 1</div><div class="wk-h">Sessão 2</div><div class="wk-h">Sessão 3</div>
      ${plan.map(([d, ss]) => `<div class="wk-d">${d.split(" · ").map((x, i) => i ? `<small>${esc(x)}</small>` : `<b>${esc(x)}</b>`).join("")}</div>${ss.map(sessionPill).join("")}`).join("")}</div>
    <p class="note">Nome da sessão como está no FM (Treino → Visão Geral → Plano de treinos) e, embaixo, o que ela trabalha em português. ${gridTip}</p>
  </div>`;
  const why = `<div class="card-plain tips">
    <h2 class="card-title">Por que essas sessões</h2>
    ${units.slice(0, 2).map(u => `<div class="tip"><b>${esc(SESSION[u.tat][0])} <span class="muted">· no FM: ${esc(fmName(u.tat))}</span></b><p>${esc(u.name)} é o ponto mais fraco ${fromFM ? "do seu time no FM" : "do time ideal"} (média ${lvText(u.v)} em ${u.attrs.map(k => ATTR_PT[k].toLowerCase()).join(", ")}).</p></div>`).join("")}
    ${mode === "match" ? prep.slice(0, 2).map(([s, w]) => `<div class="tip"><b>${esc(SESSION[s][0])} <span class="muted">· no FM: ${esc(fmName(s))}</span></b><p>Preparação de jogo: ${esc(w)}.</p></div>`).join("")
      : mode === "off" ? `<div class="tip"><b>Desenvolvimento individual <span class="muted">· no FM: Desenvolvimento individual</span></b><p>Sem jogo, o treino rende mais em atributo: é a melhor época para evoluir o elenco${young.length ? `, principalmente os jovens (${young.slice(0, 4).map(p => esc(shortName(p.name))).join(", ")})` : ""}. Confira o foco de cada um em Treino → Treino Individual.</p></div>`
      : `<div class="tip"><b>Integração do grupo <span class="muted">· no FM: Coesão da equipa</span></b><p>Na pré-temporada a coesão sobe rápido e ajuda quem chegou agora.</p></div>`}
    ${mode === "match" && pen && xN ? `<div class="tip"><b>Pênaltis <span class="muted">· no FM: ${esc(fmName("Penalties"))}</span></b><p>${esc(tieText(tN, xN))}</p></div>` : ""}
    ${lowFit.length ? `<div class="tip"><b>Carga com cuidado</b><p>${lowFit.map(p => esc(p.name)).join(", ")} ${lowFit.length === 1 ? "tem" : "têm"} forma natural baixa: ponha a intensidade em Metade quando a condição cair.</p></div>` : ""}
  </div>`;
  const units5 = `<div class="card-plain grow"><h2 class="card-title">${fromFM ? "Seu time" : "O time ideal"} por fase do jogo</h2>
    <div class="grow-in">${units.slice().sort((a, b) => b.v - a.v).map(u => `<div class="unit"><span>${esc(u.name)}</span><span class="lvbar"><i style="width:${(u.v * 5).toFixed(0)}%;background:${lvColor(u.v)}"></i></span><b>${lvText(u.v)}</b></div>`).join("")}</div>
    <p class="note">Média dos atributos (1 a 20) ${fromFM ? `dos 11 da sua tática no FM${tName ? ` (${esc(tName)})` : ""}` : `de quem está no time ideal em ${esc(fname)}`}, nas posições que fazem cada fase.</p></div>`;
  const indivCard = `<div class="card-plain"><h2 class="card-title">Treino individual</h2>
    <div class="inds">${indiv.map(({ s, w }) => `<button class="ind" data-open="${s.p.idx}">${face(s.p, "sm")}
      <span class="ind-t"><b>${esc(s.p.name)}</b><small>${esc(PROFILES[s.g].name)}</small></span>
      <span class="ind-f"><small>foco extra</small><b>${esc(ATTR_PT[w.k])}</b><span class="ind-v">${nf(w.v, 0)}<i style="width:${(w.v * 5).toFixed(0)}%;background:${lvColor(w.v)}"></i></span></span></button>`).join("")}</div>
    <p class="note">O atributo-chave mais fraco de cada titular ${fromFM ? "da sua tática no FM" : "do time ideal"} para a vaga em que ele joga. Configure em Treino → Treino Individual.${young.length ? ` Para ${young.slice(0, 5).map(p => esc(shortName(p.name))).join(", ")}${young.length > 5 ? ` e mais ${young.length - 5}` : ""} (até 23 anos), priorize desenvolvimento individual.` : ""}</p></div>`;
  return `<section class="hero"><div>${hero("treino", lead)}</div>${kp}</section>
    ${trainingDiff(plan)}
    ${grid}
    <div class="home-grid train-grid">${why}${units5}</div>
    <h2 class="section-title">Por jogador</h2>${indivCard}`;
}

// ---------- Finanças ----------
function pageMoney() {
  const sq = squadPrepared();
  if (!sq.length) return `<section class="hero"><div>${hero("financas", "")}</div></section>${noDataState()}`;
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname), xiSet = startersOf(sq, xi);
  const total = sq.reduce((s, p) => s + (p.wage || 0), 0);
  const byWage = sq.slice().sort((a, b) => (b.wage || 0) - (a.wage || 0));
  const top3 = byWage.slice(0, 3).reduce((s, p) => s + (p.wage || 0), 0);
  const wages = sq.map(p => p.wage || 0).sort((a, b) => a - b), median = wages[Math.floor(wages.length / 2)] || 0;
  const lv = p => lvAt(p, tacSlotOf(p) || p.group);
  const kp = `<div class="kpis">
    ${kpi(`Folha ${moneyAdj()}`, moneyKpi(total * moneyK()), `${moneyYear(total).replace("/ano", "")} no ano`)}
    ${kpi("Valor do elenco", moneyKpi(sq.reduce((a, p) => a + (p.val || 0), 0)), "meio das faixas de valor do FM")}
    ${kpi("Três maiores salários", `${Math.round(100 * top3 / (total || 1))}<sup>%</sup>`, "da folha")}
  </div>`;
  const bars = `<div class="card-plain" data-fit="3" data-fit-item=".wrow"><h2 class="card-title">Quem pesa na folha</h2>
    ${byWage.map(p => `<button class="wrow" data-open="${p.idx}"><span class="dn">${esc(p.name)} <small>${esc(posLbl(p))}${xiSet.has(p) ? "" : " · reserva"}</small></span>
      <span class="lvbar"><i style="width:${(100 * (p.wage || 0) / (byWage[0].wage || 1)).toFixed(1)}%"></i></span>
      <b>${money(p.wage, false)}</b><span class="muted pc-of">${Math.round(100 * (p.wage || 0) / (total || 1))}%</span>
      <span class="lvchip" style="--c:${lvColor(lv(p))}">${lvText(lv(p))}</span></button>`).join("")}
    <p class="note">Salário por ${moneyPer()}, parte da folha e, na bolinha, o nível (1 a 20) na vaga em que joga na sua tática; reserva, na posição de origem.</p></div>`;
  // Alertas
  const starterLv = {};
  for (const s of xi) if (s.p && s.r) starterLv[s.g] = Math.max(starterLv[s.g] ?? 0, s.r.lv);
  const A = [];
  for (const p of sq) {
    const w = p.wage || 0, l = lv(p), starter = xiSet.has(p);
    if ((p.age || 0) >= 31 && w >= median * 2 && (!starter || (l != null && l < 11)))
      A.push(["sell", p, "Venda ou não renove", `${p.age} anos, ${money(w)}${starter ? `, nível ${lvText(l)}` : " e fora da sua escalação"}. Libera ${moneyYear(w)}.`]);
    else if (!starter && w >= median * 1.5 && w > 0 && !(l != null && l >= (starterLv[p.group] ?? 99) - 1))
      A.push(["sell", p, "Reserva caro", `Fora do time ideal e ganha ${money(w)}, ${nf(w / (median || 1), 1)} vezes o salário mediano do elenco.`]);
  }
  // Titular veterano: a mesma sucessão do Mercado (herdeiro do elenco; de fora, no Mercado)
  const fNext = isFriendly(((S.status || {}).next || {}).competition);
  for (const h of successionList(xi).reverse())
    A.unshift(["age", h.p, "Sucessão", `${h.p.age} anos e titular. ${h.inH ? `No elenco: ${h.inH.name} (${h.inH.age} anos, nível ${lvText(lvAt(h.inH, h.g))} na vaga${heirGap(h)})${fNext ? ", que já está no plano do amistoso em Próximo jogo" : ""}.` : `No elenco, ${heirNone(h)}.`} De fora: Mercado → Sucessão.`]);
  const renew = renewList(xi);
  const alerts = `<div class="card-plain tips" data-fit="3" data-fit-item=".tip"><h2 class="card-title">Alertas</h2>
    ${renew.length ? (() => { const first = renew.slice().sort((a, b) => a.end - b.end)[0], open6 = plusMonths(first.end, -6), soon = open6 <= gameDay();
      return `<div class="tip alert renew"><b>${soon ? "Renove já" : "Renove até " + fmtDate(open6)}: ${renew.length} titular${renew.length === 1 ? "" : "es"} no auge (até 31 anos)</b>
      <p>${renew.map(p => `<button class="link" data-open="${p.idx}">${esc(p.name)}</button> (${esc(p.contractEnd)})`).join(", ")}. ${soon ? "Já estão nos últimos 6 meses de contrato: outros clubes podem oferecer pré-contrato." : `A partir de ${fmtDate(open6)} entram nos últimos 6 meses, quando outros clubes podem oferecer pré-contrato.`}</p></div>`; })() : ""}
    ${A.length ? A.map(([k, p, t, d]) => `<div class="tip alert ${k}"><b>${esc(t)}: <button class="link" data-open="${p.idx}">${esc(p.name)}</button></b><p>${esc(d)}</p></div>`).join("")
      : renew.length ? "" : `<div class="tip"><b>Sem alertas</b><p>Nenhum salário fora da curva para o que o jogador rende.</p></div>`}</div>`;
  // Contratos por data de fim
  const groups = new Map();
  for (const p of sq.slice().sort((a, b) => (a.end || 0) - (b.end || 0))) {
    const k = p.contractEnd && p.contractEnd !== "N/D" ? p.contractEnd : "sem data";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  const contracts = `<div class="card-plain"><h2 class="card-title">Contratos</h2>
    ${[...groups].map(([d, ps]) => `<div class="cgroup"><div class="cg-h"><b>${esc(d)}</b><span class="muted">${ps.length} jogador${ps.length === 1 ? "" : "es"} · ${money(ps.reduce((s, p) => s + (p.wage || 0), 0))}</span></div>
      <div class="chips">${ps.map(p => `<button class="chip${xiSet.has(p) ? " dark" : ""}" data-open="${p.idx}">${esc(p.name)}</button>`).join("")}</div></div>`).join("")}
    <p class="note">Escuro = está no time ideal. No Brasil, a partir de 6 meses do fim o jogador pode assinar com outro clube.</p></div>`;
  const pts = sq.filter(p => lv(p) != null).map(p => ({ x: Math.max(p.wage || 0, 1), y: lv(p), idx: p.idx, img: p.uid ? `/img/face/${p.uid}` : "", ini: initials(p.name),
    label: p.name, short: shortName(p.name), sub: `${p.age} anos · ${esc(posLbl(p, true))}${xiSet.has(p) ? " · titular" : " · reserva"}`, hl: 0 }));
  // salário em escala log: 58 e 2.119 cabem no mesmo gráfico
  const logPts = pts.map(p => ({ ...p, x: Math.log10(p.x), rawX: p.x }));
  SC_FMT.fin = (k, v) => k === "x" ? money(Math.pow(10, v)) : lvText(v);
  const chart = `<div class="card-plain fin-sc"><div class="hub-title"><h2 class="card-title">Salário x nível</h2>
      <span class="muted">passe o mouse num jogador</span></div>
    ${scatter("finsc", logPts, { kx: "_wagelog", ky: "_lv", xl: `Salário por ${moneyPer()} (escala log)`, yl: "Nível na posição (1 a 20)", labels: true, quads: ["Barato e bom", "Caro e bom", "Barato e fraco", "Caro para o que rende"], fmt: "fin" })}
    <p class="note">Linhas na mediana do elenco. Embaixo à direita estão os salários que mais pesam para o que o jogador rende.</p></div>`;
  return `<section class="hero"><div>${hero("financas", "Folha salarial do elenco, contratos e quem vale a pena vender ou renovar.")}</div>${kp}</section>
    <div class="fin-grid">${chart}${alerts}</div>
    <div class="fin-grid b">${bars}${contracts}</div>
    ${financeTrend(sq)}
    ${payrollSim(sq)}`;
}

// ---------- Início: resumo do seu time ----------
function homeTeam() {
  const sq = squadPrepared(); if (!sq.length) return "";
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname, true), { avg, list: weak } = weakSlots(xi);
  const cap = Math.max(...sq.map(p => p.wage || 0), 1), w0 = weak[0];
  const r = w0 && S.players.length ? reinforcements(w0.g, cap)[0] : null;
  const units = unitScores(trainXI(sq, xi)), nx = S.status.next || {}, days = daysToMatch(nx);
  const total = sq.reduce((a, p) => a + (p.wage || 0), 0), top = sq.slice().sort((a, b) => (b.wage || 0) - (a.wage || 0))[0];
  const card = (href, k, v, sub, extra = "") => `<a class="hcard" href="${href}"><span class="round sm corner" aria-hidden="true"><svg><use href="#i-arrow"/></svg></span>
    <span class="k">${k}</span><b class="v">${v}</b><span class="s">${sub}</span>${extra}</a>`;
  return `<h2 class="section-title">Seu time</h2><div class="hcards">
    <a class="hcard xi" href="#elenco"><span class="round sm corner" aria-hidden="true"><svg><use href="#i-arrow"/></svg></span>
      <span class="k">Time ideal · ${esc(fname)}</span><b class="v">${lvText(avg)}</b><span class="s">nível médio, de 1 a 20</span>${pitchXI(xi, true)}</a>
    ${card("#elenco", "Onde reforçar", w0 ? esc(SLOT_NAME[w0.g]) : "Equilibrado", w0 ? (w0.p ? `${esc(w0.p.name)} joga ${w0.r.pen >= 1 ? "improvisado" : "abaixo da média"}` : "vaga sem jogador") : "nenhuma vaga muito abaixo",
      r ? `<span class="hc-p">${face(r, "sm")}<span><b>${esc(r.name)}</b><small>${esc(r.club || "")} · índice ${Math.round(r.score)}</small></span></span>` : "")}
    ${card("#treino", days != null && days <= 10 ? "Semana de jogo" : "Pré-temporada", units[0] ? esc(SESSION[units[0].tat][0]) : "–", units[0] ? `${esc(units[0].name)} é o ponto mais fraco (${lvText(units[0].v)})` : "",
      `<span class="hc-tags">${[...new Set(units.slice(0, 2).map(u => u.tat))].map(t => `<span class="chip">${esc(SESSION[t] ? SESSION[t][0] : t)}</span>`).join("")}</span>`)}
    ${card("#financas", `Folha ${moneyAdj()}`, moneyKpi(total * moneyK()), top ? `${esc(top.name)} leva ${Math.round(100 * (top.wage || 0) / (total || 1))}% da folha` : "",
      `<span class="hc-bar">${sq.slice().sort((a, b) => (b.wage || 0) - (a.wage || 0)).slice(0, 5).map(p => `<i style="flex:${p.wage || 0}" title="${esc(p.name)}"></i>`).join("")}<i class="rest" style="flex:${Math.max(0, total - sq.slice().sort((a, b) => (b.wage || 0) - (a.wage || 0)).slice(0, 5).reduce((a, p) => a + (p.wage || 0), 0))}"></i></span>`)}
    ${(() => {
      if (!sq.some(p => p.cond != null)) return S.players.length ? card("#datahub", "Data Hub", "Compare", "jogadores e times em gráficos de dispersão, com rosto e escudo") : "";
      const F = sq.map(p => fitOf(p, days)), ac = avgOf(F, "cond"), as = avgOf(F, "sharp"), out = F.filter(f => ["out", "hol"].includes(f.st)).length, back = F.filter(f => f.st === "back").length, warn = F.filter(f => ["rest", "tired", "risk"].includes(f.st)).length;
      return card("#condicao", "Condição do elenco", `${Math.round(ac)}%`, `ritmo de jogo médio ${Math.round(as)}% · ${out ? `${out} fora do jogo` : back ? `ninguém fora; ${back} volta${back === 1 ? "" : "m"} a tempo` : "ninguém lesionado"}${warn ? ` · ${warn} pedindo cuidado` : ""}`,
        `<span class="hc-dots">${sq.map((p, i) => `<i style="background:${FIT_ST[F[i].st][1]}" title="${esc(p.name)}: ${esc(FIT_ST[F[i].st][0])}"></i>`).join("")}</span>`);
    })()}
  </div>`;
}

// ---------- Condição e carga ----------
// Valores do próprio FM: condição e ritmo de jogo em %, desgaste (valor interno; negativo = descansado),
// jogos nos últimos 14 dias e risco de lesão (0 baixo, 1 médio, 2 alto, 3 muito alto).
const FIT_ST = {
  out: ["Lesionado", "var(--red)"], rest: ["Poupe", "var(--red)"], tired: ["Atenção à condição", "var(--amber)"], rec: ["Recuperando", "var(--blue)"],
  risk: ["Risco de lesão", "var(--amber)"], sharp: ["Precisa de minutos", "var(--amber)"], hol: ["De férias", "var(--ink-3)"], ok: ["Pronto", "var(--green)"], back: ["Volta a tempo", "var(--blue)"],
};
const FIT_ORDER = ["out", "rest", "tired", "risk", "rec", "sharp", "hol", "back", "ok"];
const RISK_TXT = ["Baixo", "Médio", "Alto", "Muito alto"];
const condColor = v => v == null ? "var(--line-2)" : v >= 95 ? "var(--green)" : v >= 90 ? "var(--lime)" : v >= 80 ? "var(--amber)" : "var(--red)";
const sharpColor = v => v == null ? "var(--line-2)" : v >= 85 ? "var(--green)" : v >= 70 ? "var(--lime)" : v >= 55 ? "var(--amber)" : "var(--red)";
const fatText = v => v == null ? "–" : v <= 0 ? "Descansado" : v < 250 ? "Normal" : v < 500 ? "Acumulando" : "Alto";
const fatColor = v => v == null ? "var(--line-2)" : v <= 0 ? "var(--green)" : v < 250 ? "var(--lime)" : v < 500 ? "var(--amber)" : "var(--red)";
const riskColor = v => !v ? "var(--green)" : v === 1 ? "var(--amber)" : "var(--red)";
const pct = v => v == null ? "–" : `${Math.round(v)}%`;
// days = dias até o próximo jogo: condição baixa com tempo para recuperar não é alerta.
function fitOf(p, days) {
  const ok = v => v != null && v >= 0 ? v : null;
  const f = { cond: ok(p.cond), sharp: ok(p.sharp), fat: p.fatigue, load: p.load ?? 0, risk: p.injRisk ?? 0, out: p.injured === "True", hol: p.holiday === "True" };
  const m = /\((\d+)\/(\d+) minutos\)/.exec(p.loadText || "");
  f.min = m ? +m[1] : null;
  const g = /^(\d+) jogo/.exec(p.loadText || ""); f.games = g ? +g[1] : null;
  const near = days != null && days <= 3;
  // longe do jogo (mais de uma semana), condição de 65% para cima volta sozinha: conta como pronto
  const far = days == null || days > 7;
  // lesão ou férias que acabam antes do jogo (com 3 dias de folga): volta a tempo
  if (days != null && days > 7 && ((f.out && p.injDays && +p.injDays < days - 3) || (f.hol && !f.out))) { f.st = "back"; return f; }
  f.st = f.out ? "out" : f.hol ? "hol" : far && f.cond != null && f.cond >= 65 ? (f.risk >= 2 ? "risk" : f.sharp != null && f.sharp < 70 ? "sharp" : "ok")
    : f.cond != null && f.cond < 80 ? (near ? "rest" : "rec") : f.cond != null && f.cond < 90 ? (near ? "tired" : "rec")
    : f.risk >= 2 ? "risk" : f.sharp != null && f.sharp < 70 ? "sharp" : f.risk >= 1 ? "risk" : "ok";
  return f;
}
const avgOf = (arr, k) => { const v = arr.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

// Legenda "Como o Radar classifica": as mesmas faixas do fitOf, que mudam com a distância do jogo
// vaga de cada jogador na sua tática no FM (com bola), guardada enquanto a tática lida for a mesma
let _slotCache = null;
function tacSlotOf(p) {
  const t = (S.tactic || {}).tactic;
  if (!p || !t || (t.players || []).length < 9) return null;
  if (!_slotCache || _slotCache.t !== t) {
    const m = new Map();
    for (const x of t.players || []) { const q = squadByName(x.player), g = x.ip && slotGroup(x.ip.slot); if (q && g) m.set(q.uid || q.name, g); }
    _slotCache = { t, m };
  }
  return _slotCache.m.get(p.uid || p.name) || null;
}
// "ZAG → VOL": posição de origem e a vaga em que joga na sua tática (só a origem quando é a mesma)
function posLbl(p, long) {
  const nm = g => (PROFILES[g] || {})[long ? "name" : "short"] || "";
  const g = tacSlotOf(p);
  return g && g !== p.group ? `${nm(p.group)} → ${nm(g)}` : nm(p.group);
}
// titulares (do FM, se a tática foi lida) com 32+ anos e o herdeiro do elenco: mais novo, fora do time, maior nível na vaga
function successionList(xi) {
  const sq = S.squad || []; if (!sq.length) return [];
  const set = startersOf(sq, xi), used = new Set();
  return [...set].filter(p => (p.age || 0) >= 32).sort((a, b) => b.age - a.age).map(p => {
    const g = tacSlotOf(p) || p.group, vLv = lvAt(p, g);
    const best = sq.filter(q => q !== p && !set.has(q) && !used.has(q) && (q.age || 99) <= p.age - 5 && lvAt(q, g) != null).sort((a, b) => lvAt(b, g) - lvAt(a, g))[0] || null;
    // herdeiro só quem chega perto do titular (até 1,5 abaixo na vaga); senão, o melhor fica como referência
    const inH = best && (vLv == null || lvAt(best, g) >= vLv - 1.5) ? best : null;
    if (inH) used.add(inH);
    return { p, g, inH, vLv, near: inH ? null : best };
  });
}
// texto do herdeiro: nível na vaga e a distância para o titular (Folha e Mercado dizem a mesma coisa)
function heirGap(h) {
  if (!h.inH || h.vLv == null) return "";
  const d = h.vLv - lvAt(h.inH, h.g);
  return d >= 0.15 ? `, ${lvText(d)} abaixo de ${shortName(h.p.name)}` : `, já no nível de ${shortName(h.p.name)}`;
}
function heirNone(h) {
  return h.near ? `ninguém mais novo chega perto: o melhor é ${shortName(h.near.name)}, nível ${lvText(lvAt(h.near, h.g))} contra ${lvText(h.vLv)} de ${shortName(h.p.name)}` : "ninguém mais novo joga nessa vaga";
}
// titulares no auge (até 31 anos) com contrato no último ano: renovar, não substituir
function renewList(xi) {
  const sq = S.squad || [], set = startersOf(sq, xi);
  return [...set].filter(p => (p.age || 99) < 32 && p.end && p.end <= plusMonths(gameDay(), 12)).sort((a, b) => a.end - b.end);
}
function fitRules(days) {
  const far = days == null || days > 7, near = days != null && days <= 3;
  const L = far ? [
    ["var(--green)", "Volta a tempo: lesão ou férias que acabam até 3 dias antes do jogo"],
    ["var(--blue)", "Recuperando: condição abaixo de 65% (com mais de uma semana até o jogo, de 65% para cima ela volta sozinha)"],
    ["var(--amber)", "Risco de lesão: avaliação alta do FM (a média só pesa na semana do jogo)"],
    ["var(--amber)", "Precisa de minutos: ritmo de jogo abaixo de 70%"],
    ["var(--green)", "Pronto: condição de 65% para cima e nenhum dos casos acima"],
  ] : near ? [
    ["var(--red)", "Poupe: condição abaixo de 80%"],
    ["var(--amber)", "Atenção: condição entre 80% e 89%"],
    ["var(--amber)", "Risco de lesão: avaliação média ou alta do FM"],
    ["var(--amber)", "Precisa de minutos: ritmo de jogo abaixo de 70%"],
    ["var(--green)", "Pronto: condição de 90% para cima e nenhum dos casos acima"],
  ] : [
    ["var(--blue)", "Recuperando: condição abaixo de 90% (ainda dá tempo até o jogo)"],
    ["var(--amber)", "Risco de lesão: avaliação média ou alta do FM"],
    ["var(--amber)", "Precisa de minutos: ritmo de jogo abaixo de 70%"],
    ["var(--green)", "Pronto: condição de 90% para cima e nenhum dos casos acima"],
  ];
  return `<div class="fit-rules"><b>Como o Radar classifica${days != null ? ` (jogo em ${nDias(days)})` : ""}</b>${L.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("")}</div>`;
}
function fitnessTips(sq, xi, F, nx) {
  const days = daysToMatch(nx), xiSet = startersOf(sq, xi), T = [];
  const free = q => !xiSet.has(q) && !["out", "hol", "rest"].includes(F.get(q).st);
  const usedSub = new Set();
  const sub = s => { const r = sq.filter(q => free(q) && !usedSub.has(q)).map(q => ({ q, v: q._lv[s.g] })).filter(x => x.v != null).sort((a, b) => b.v - a.v)[0]; if (r) usedSub.add(r.q); return r; };
  for (const s of xi) {
    if (!s.p) continue;
    const f = F.get(s.p);
    if (!["out", "hol", "rest", "tired"].includes(f.st)) continue;
    const r = sub(s);
    const why = f.out ? `lesionado${s.p.injury ? ` (${s.p.injury.toLowerCase()})` : ""}${s.p.injDays ? `, volta em ${s.p.injDays} dia${s.p.injDays == 1 ? "" : "s"}` : ""}`
      : f.hol ? "de férias" : `condição ${pct(f.cond)}`;
    T.push(["sell", f.out || f.hol ? "Fora" : f.st === "rest" ? "Poupe" : "Pense em poupar", s.p,
      `Titular (${SLOT_NAME[s.g].toLowerCase()}), ${why}. ${r ? `${r.q.name} entra com nível ${lvText(r.v)} na posição.` : "Ninguém livre no elenco joga nessa posição."}`]);
  }
  const lowS = sq.filter(p => F.get(p).sharp != null && F.get(p).sharp < 70 && !F.get(p).out);
  if (lowS.length >= 6) {
    const a = Math.round(avgOf(lowS.map(p => F.get(p)), "sharp"));
    T.push(["", `Ritmo de jogo baixo em ${lowS.length} jogadores (média ${a}%)`, null,
      days == null || days > 14 ? "Normal na pré-temporada. Marque 3 ou 4 amistosos antes da estreia e dê de 45 a 60 minutos a cada titular: o ritmo sobe jogando, não treinando."
        : `${days === 1 ? "Falta" : "Faltam"} ${nDias(days)}: dê minutos em amistoso ou no time B a quem está abaixo de 70% antes de escalar.`]);
  } else if (lowS.length) T.push(["", `Precisam de minutos: ${lowS.length}`, null, `${lowS.map(p => `${shortName(p.name)} (${pct(F.get(p).sharp)}${xiSet.has(p) ? ", titular" : ""})`).join(", ")}. Ritmo de jogo abaixo de 70%: amistoso ou time B.`]);
  // risco de lesão: um aviso por nível, com os nomes (em vez de uma linha igual por jogador)
  // longe do jogo, só o risco alto ou maior vira aviso
  for (let lv = 3; lv >= (days == null || days > 7 ? 2 : 1); lv--) {
    const ps = sq.filter(p => Math.min(3, F.get(p).risk) === lv && !F.get(p).out);
    if (!ps.length) continue;
    const reasons = [...new Set(ps.map(p => (p.injReason || "").toLowerCase()).filter(Boolean))].slice(0, 2);
    T.push([lv >= 2 ? "sell" : "", `Risco de lesão ${RISK_TXT[lv].toLowerCase()}: ${ps.length} jogador${ps.length === 1 ? "" : "es"}`, null,
      `${ps.map(p => shortName(p.name)).join(", ")}. ${reasons.length ? `Fator principal: ${reasons.join("; ")}. ` : ""}Intensidade de treino Metade para eles (Treino → Intensidade de Treino) ou um dia de descanso.`]);
  }
  const recXI = xi.filter(s => s.p && F.get(s.p).st === "rec").map(s => s.p);
  if (recXI.length) T.unshift(["", `Recuperando: ${recXI.length} titular${recXI.length === 1 ? "" : "es"}`, null,
    `${recXI.map(p => `${shortName(p.name)} (${pct(F.get(p).cond)})`).join(", ")}. Com ${nDias(days)} até o jogo, treino leve deve trazê-los de volta a 90% ou mais; reavalie na véspera.`]);
  const tiredXI = xi.filter(s => s.p && F.get(s.p).fat >= 250).map(s => s.p);
  if (tiredXI.length) T.push(["", "Desgaste acumulado", null, `${tiredXI.map(p => p.name).join(", ")}: um dia de descanso na semana (Treino → Visão Geral → Plano de treinos, sessão Descanso) evita queda de rendimento.`]);
  return T;
}

function pageFitness() {
  const sq = squadPrepared(), nx = S.status.next || {};
  const head = lead => `<section class="hero"><div>${hero("condicao", lead)}</div>`;
  if (!sq.length) return `${head("")}</section>${noDataState()}`;
  if (!sq.some(p => p.cond != null)) return `${head("")}</section>${stateCard("Lendo a condição do elenco", "O Radar relê o elenco em alguns segundos. Se não aparecer, atualize o plugin do Radar.")}`;
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname), xiSet = startersOf(sq, xi);
  const days = daysToMatch(nx);
  const F = new Map(sq.map(p => [p, fitOf(p, days)])), all = [...F.values()];
  const out = sq.filter(p => ["out", "hol"].includes(F.get(p).st)), backs = sq.filter(p => F.get(p).st === "back");
  const ac = avgOf(all, "cond"), as = avgOf(all, "sharp"), lowS = all.filter(f => f.sharp != null && f.sharp < 70).length;
  const kp = `<div class="kpis">
    ${kpi("Condição média", `${Math.round(ac)}<sup>%</sup>`, "100% = totalmente descansado")}
    ${kpi("Ritmo de jogo médio", `${Math.round(as)}<sup>%</sup>`, lowS ? `${lowS} abaixo de 70%` : "todos acima de 70%")}
    ${kpi("Fora do jogo", out.length, out.length ? out.map(p => esc(shortName(p.name))).join(", ") : backs.length ? `ninguém; volta a tempo: ${backs.map(p => esc(shortName(p.name))).join(", ")}` : "ninguém lesionado")}
  </div>`;
  const tips = fitnessTips(sq, xi, F, nx);
  const tipCard = `<div class="card-plain tips fit-tips"><h2 class="card-title">${nx.opponent ? `Para o jogo contra o ${esc(nx.opponent)}` : "Para o próximo jogo"}</h2>
    ${days != null ? `<p class="fit-when">${days === 0 ? "Hoje" : `Em ${days} dia${days === 1 ? "" : "s"}`}${nx.competition ? ` · ${esc(nx.competition)}` : ""}</p>` : ""}
    ${(() => { const cnt = FIT_ORDER.map(k => [k, all.filter(f => f.st === k).length]).filter(x => x[1]);
      return `<div class="fit-dist"><span class="fd-bar">${cnt.map(([k, n]) => `<i style="flex:${n};background:${FIT_ST[k][1]}"></i>`).join("")}</span>
        <span class="fd-lg">${cnt.map(([k, n]) => `<span><i style="background:${FIT_ST[k][1]}"></i>${esc(FIT_ST[k][0])} <b>${n}</b></span>`).join("")}</span></div>`; })()}
    ${tips.length ? tips.map(([k, t, p, d]) => `<div class="tip alert ${k}"><b>${esc(t)}${p ? `: <button class="link" data-open="${p.idx}">${esc(p.name)}</button>` : ""}</b><p>${esc(d)}</p></div>`).join("")
      : `<div class="tip"><b>Elenco pronto</b><p>Ninguém do time ideal com condição baixa, lesão ou falta de ritmo.</p></div>`}
    ${fitRules(days)}</div>`;
  const pts = sq.filter(p => F.get(p).cond != null && F.get(p).sharp != null).map(p => ({ x: F.get(p).sharp, y: F.get(p).cond, idx: p.idx,
    img: p.uid ? `/img/face/${p.uid}` : "", ini: initials(p.name), label: p.name, short: shortName(p.name),
    sub: `${esc(posLbl(p, true))}${xiSet.has(p) ? " · titular" : " · reserva"} · ${esc(FIT_ST[F.get(p).st][0].toLowerCase())}`, hl: 0 }));
  SC_FMT.fit = (k, v) => pct(v);
  const minX = Math.min(...pts.map(p => p.x)), minY = Math.min(...pts.map(p => p.y));
  const chart = `<div class="card-plain fin-sc"><div class="hub-title"><h2 class="card-title">Condição x ritmo de jogo</h2><span class="muted">passe o mouse num jogador</span></div>
    ${scatter("fitsc", pts, { kx: "sharp", ky: "cond", xl: "Ritmo de jogo (%)", yl: "Condição física (%)", labels: true, fmt: "fit",
      quads: ["Descansado, mas sem ritmo", "Pronto para jogar", "Cansado e sem ritmo", "Com ritmo, mas cansado"],
      mx: 70, my: 90, spread: true, xr: [Math.min(40, Math.floor(minX / 10) * 10), 100], yr: [Math.min(70, Math.floor(minY / 10) * 10), 102] })}
    <p class="note">Linhas em 90% de condição e 70% de ritmo. Abaixo de 90% de condição o jogador rende menos e se machuca mais.</p></div>`;
  const rows = sq.slice().sort((a, b) => FIT_ORDER.indexOf(F.get(a).st) - FIT_ORDER.indexOf(F.get(b).st) || (xiSet.has(b) - xiSet.has(a))
    || GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  const bar = (v, c, t) => `<span class="ft-m"><b>${pct(v)}</b><span class="lvbar"><i style="width:${Math.max(0, Math.min(100, v || 0))}%;background:${c}"></i></span>${t ? `<small>${esc(t)}</small>` : ""}</span>`;
  const table = `<div class="card-plain"><h2 class="card-title">Elenco</h2>
    <div class="ft"><div class="ft-h"><span>Jogador</span><span>Condição</span><span>Ritmo de jogo</span><span>Desgaste</span><span>Últimos 14 dias</span><span>Risco de lesão</span><span>Situação</span></div>
    ${rows.map(p => { const f = F.get(p), st = FIT_ST[f.st]; return `<button class="ft-r" data-open="${p.idx}">
      <span class="ft-p">${face(p, "sm")}<span><b>${esc(p.name)}</b><small>${esc(posLbl(p) || p.pos || "")}${xiSet.has(p) ? " · titular" : ""}</small></span></span>
      <span data-l="Condição">${bar(f.cond, condColor(f.cond), p.condText)}</span>
      <span data-l="Ritmo">${bar(f.sharp, sharpColor(f.sharp), p.sharpText)}</span>
      <span data-l="Desgaste"><span class="ft-c" style="--c:${fatColor(f.fat)}">${fatText(f.fat)}</span></span>
      <span data-l="14 dias" class="ft-l"><b>${f.games ?? 0} jogo${f.games === 1 ? "" : "s"}</b><small>${f.min != null ? `${nint(f.min)} min em 14 dias` : "em 14 dias"}</small></span>
      <span data-l="Risco"><span class="ft-c" style="--c:${f.out ? "var(--red)" : riskColor(f.risk)}">${f.out ? `Lesionado${p.injDays ? ` · ${p.injDays} d` : ""}` : RISK_TXT[Math.min(3, f.risk)]}</span></span>
      <span data-l="Situação"><span class="ft-s" style="--c:${st[1]}">${esc(st[0])}</span></span></button>`; }).join("")}</div>
    <p class="note">Condição, ritmo, risco e lesões são os valores do FM, relidos a cada dia de jogo. Desgaste é o cansaço acumulado de semanas: só cai com descanso.</p></div>`;
  return `${head("Condição física, ritmo de jogo e risco de lesão do elenco, lidos do FM e atualizados a cada dia do jogo.")}${kp}</section>
    ${elTabs()}<div class="fin-grid">${chart}${tipCard}</div>
    ${table}`;
}

// ---------- Abas do Elenco ----------
const EL_TABS = [["elenco", "Time ideal"], ["condicao", "Condição"], ["minutagem", "Minutagem"], ["evolucao", "Evolução"]];
const elTabs = () => groupTabs();

// ---------- Evolução dos atributos ----------
// O Radar guarda os atributos do elenco sempre que algum muda (e condição/ritmo de cada dia de jogo): /api/history.
const fmtD = d => d ? d.split("-").reverse().join("/") : "–";
const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const asPlayer = a => Object.fromEntries(Object.entries(a || {}).map(([k, v]) => ["a" + k, v]));
function histOf(p) {
  const h = S.hist && S.hist.players && p.uid ? S.hist.players[String(p.uid)] : null;
  if (!h || !h.attrs || !h.attrs.length) return null;
  const snaps = h.attrs.map(x => ({ d: x.d, p: asPlayer(x.a) }));
  const g = p.group;
  const lv = snaps.map(x => ({ d: x.d, v: roleLevel(x.p, g) }));
  const first = snaps[0].p, cur = snaps[snaps.length - 1].p;
  // só mudança de verdade: valor exato nos dois lados (faixa de olheiro vira meio ponto e não conta) e
  // atributo que importa para a posição (atributo de goleiro só no goleiro, e o contrário)
  const GK_ONLY = new Set(["AerialReach", "CommandOfArea", "Communication", "Eccentricity", "Handling", "Kicking", "OneOnOnes", "Reflexes", "RushingOut", "TendencyToPunch", "Throwing"]);
  const real = (k, a, b) => a != null && b != null && a !== b && Number.isInteger(a) && Number.isInteger(b) && (g === "GOL" ? true : !GK_ONLY.has(k));
  const diffs = Object.keys(ATTR_PT).map(k => [k, attr(first, k), attr(cur, k)]).filter(([k, a, b]) => real(k, a, b)).map(([k, a, b]) => ({ k, a, b, d: b - a }));
  // mudanças entre fotos seguidas (para a lista de mudanças recentes)
  const events = [];
  for (let i = 1; i < snaps.length; i++) {
    const ch = Object.keys(ATTR_PT).map(k => [k, attr(snaps[i - 1].p, k), attr(snaps[i].p, k)]).filter(([k, a, b]) => real(k, a, b)).map(([k, a, b]) => ({ k, a, b }));
    if (ch.length) events.push({ d: snaps[i].d, ch });
  }
  return { h, snaps, lv, diffs, events, dLv: lv.length > 1 && lv[0].v != null && lv[lv.length - 1].v != null ? lv[lv.length - 1].v - lv[0].v : 0 };
}
function spark(vals, w = 120, h = 32, color = "var(--blue)") {
  const v = vals.filter(x => x != null);
  if (v.length < 2) return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M2 ${h / 2}H${w - 2}" stroke="var(--line-2)" stroke-dasharray="3 4"/></svg>`;
  const lo = Math.min(...v), hi = Math.max(...v), r = (hi - lo) || 1;
  const pts = v.map((x, i) => [2 + (w - 4) * i / (v.length - 1), h - 3 - (h - 6) * (x - lo) / r]);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M${pts.map(p => p.map(n => n.toFixed(1)).join(" ")).join("L")}" stroke="${color}"/><circle cx="${pts[pts.length - 1][0].toFixed(1)}" cy="${pts[pts.length - 1][1].toFixed(1)}" r="2.6" fill="${color}"/></svg>`;
}
const delta = (d, digits = 1) => d > 0 ? `<span class="dl up">+${nf(d, digits)}</span>` : d < 0 ? `<span class="dl down">−${nf(-d, digits)}</span>` : `<span class="dl">0</span>`;

// Linhas da média do elenco ao longo dos dias (condição e ritmo de jogo).
function fitTimeline(days) {
  if (days.length < 2) return "";
  const lo = Math.min(50, Math.floor(Math.min(...days.map(d => Math.min(d.c, d.s))) / 25) * 25);
  const W = innerWidth < 760 ? 440 : 1300, H = 220, x = i => 44 + (W - 60) * i / (days.length - 1), y = v => 12 + (H - 52) * (1 - (v - lo) / (100 - lo));
  const line = (k, c) => `<path d="M${days.map((d, i) => `${x(i).toFixed(1)} ${y(d[k]).toFixed(1)}`).join("L")}" stroke="${c}" fill="none" stroke-width="2.2"/>`;
  const ticks = [0, Math.floor((days.length - 1) / 2), days.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  return `<div class="card-plain"><h2 class="card-title">Condição e ritmo do elenco, dia a dia</h2>
    <svg class="tl" viewBox="0 0 ${W} ${H}" role="img" aria-label="Média do elenco por dia">
      ${[100, 75, 50, 25, 0].filter(v => v >= lo).map(v => `<path d="M44 ${y(v)}H${W - 12}" stroke="var(--line)"/><text x="36" y="${y(v) + 4}" text-anchor="end">${v}%</text>`).join("")}
      ${ticks.map(i => `<text x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"}">${fmtD(days[i].d).slice(0, 5)}</text>`).join("")}
      ${line("c", "var(--green)")}${line("s", "var(--amber)")}</svg>
    <div class="legend"><span><i class="lg" style="background:var(--green)"></i>Condição média</span><span><i class="lg" style="background:var(--amber)"></i>Ritmo de jogo médio</span></div></div>`;
}

function pageEvolution() {
  const sq = squadPrepared(), H = S.hist;
  const head = (lead, kp = "") => `<section class="hero"><div>${hero("evolucao", lead)}</div>${kp}</section>${elTabs()}`;
  if (!sq.length) return head("") + noDataState();
  if (!H || !H.since) return head("") + stateCard("Começando o registro", "O Radar guarda os atributos do elenco a cada dia do jogo. Atualize o plugin do Radar se esta mensagem continuar.");
  const rows = sq.map(p => ({ p, e: histOf(p) })).filter(x => x.e);
  const span = dayDiff(H.since, H.today);
  const ups = rows.reduce((a, x) => a + x.e.diffs.filter(d => d.d > 0).length, 0), downs = rows.reduce((a, x) => a + x.e.diffs.filter(d => d.d < 0).length, 0);
  const kp = `<div class="kpis">
    ${kpi("Registrando desde", fmtD(H.since).slice(0, 5), span ? `${span} dia${span === 1 ? "" : "s"} de jogo` : "hoje é o primeiro dia")}
    ${kpi("Atributos que subiram", ups, "desde o início do registro")}
    ${kpi("Atributos que caíram", downs, "desde o início do registro")}
  </div>`;
  const lead = "Atributos de cada jogador ao longo do tempo, registrados pelo Radar a cada dia do jogo.";
  // média diária do elenco atual
  const byDay = new Map();
  for (const { e } of rows) for (const d of e.h.days || []) {
    if (d.c == null || d.c < 0) continue;
    const t = byDay.get(d.d) || { d: d.d, c: 0, s: 0, n: 0 }; t.c += d.c; t.s += d.s || 0; t.n++; byDay.set(d.d, t);
  }
  const days = [...byDay.values()].sort((a, b) => a.d < b.d ? -1 : 1).map(t => ({ d: t.d, c: t.c / t.n, s: t.s / t.n }));
  // o que esperar (vale desde o primeiro dia)
  const young = sq.filter(p => (p.age || 99) <= 23).sort((a, b) => a.age - b.age), old = sq.filter(p => (p.age || 0) >= 31).sort((a, b) => b.age - a.age);
  const expect = `<div class="card-plain tips"><h2 class="card-title">O que esperar</h2>
    <div class="tip"><b>Até 23 anos: ${young.length ? young.map(p => `<button class="link" data-open="${p.idx}">${esc(shortName(p.name))}</button>`).join(", ") : "ninguém no elenco"}</b>
      <p>É a idade em que os atributos mais sobem. Minutos em jogo e treino bem avaliado aceleram; reserva sem jogar cresce devagar.</p></div>
    <div class="tip"><b>31 anos ou mais: ${old.length ? old.map(p => `<button class="link" data-open="${p.idx}">${esc(shortName(p.name))} (${p.age})</button>`).join(", ") : "ninguém no elenco"}</b>
      <p>Velocidade, aceleração e resistência costumam cair primeiro. O Radar avisa aqui quando cair.</p></div>
    <div class="tip"><b>Ritmo das mudanças</b><p>O FM mexe nos atributos aos poucos, em geral de semanas em semanas. Cada vez que você avançar dias no jogo, o Radar compara com a foto anterior.</p></div></div>`;
  if (!rows.some(x => x.e.events.length)) {
    const base = `<div class="card-plain"><h2 class="card-title">Linha de base · ${fmtD(H.since)}</h2>
      <p class="note" style="margin:-4px 0 12px">Primeira foto dos atributos. As mudanças aparecem aqui conforme os dias passam no jogo.</p>
      <div class="ev">${rows.slice().sort((a, b) => GROUP_ORDER.indexOf(a.p.group) - GROUP_ORDER.indexOf(b.p.group)).map(({ p }) => `<button class="ev-r" data-open="${p.idx}">
        <span class="ft-p">${face(p, "sm")}<span><b>${esc(p.name)}</b><small>${esc((PROFILES[p.group] || {}).short || "")} · ${p.age} anos</small></span></span>
        <span class="lvchip" style="--c:${lvColor(p._lv[p.group])}">${lvText(p._lv[p.group])}</span></button>`).join("")}</div></div>`;
    return head(lead, kp) + `<div class="fin-grid astart">${base}<div class="stack">${expect}${youthCard(sq)}${ratingsTimeline(sq)}</div></div>${fitTimeline(days)}`;
  }
  const ranked = rows.slice().sort((a, b) => b.e.dLv - a.e.dLv || b.e.diffs.length - a.e.diffs.length);
  const table = `<div class="card-plain"><h2 class="card-title">Quem mais evoluiu</h2>
    <div class="ev wide"><div class="ev-h"><span>Jogador</span><span>Nível na posição</span><span>Nível desde ${fmtD(H.since).slice(0, 5)}</span><span>Atributos que subiram</span><span>Atributos que caíram</span></div>
    ${ranked.map(({ p, e }) => { const up = e.diffs.filter(d => d.d > 0), dn = e.diffs.filter(d => d.d < 0); return `<button class="ev-r" data-open="${p.idx}">
      <span class="ft-p">${face(p, "sm")}<span><b>${esc(p.name)}</b><small>${esc((PROFILES[p.group] || {}).short || "")} · ${p.age} anos</small></span></span>
      <span class="ev-lv"><b>${lvText(p._lv[p.group])}</b>${spark(e.lv.map(x => x.v), 110, 30, e.dLv < 0 ? "var(--red)" : "var(--blue)")}</span>
      <span>${delta(e.dLv, 2)}</span>
      <span class="ev-c up" data-l="Subiram" title="${esc(up.map(d => `${ATTR_PT[d.k]} ${d.a}→${d.b}`).join(", "))}">${up.length ? up.slice(0, 3).map(d => esc(ATTR_PT[d.k])).join(", ") + (up.length > 3 ? ` e mais ${up.length - 3}` : "") : "–"}</span>
      <span class="ev-c down" data-l="Caíram" title="${esc(dn.map(d => `${ATTR_PT[d.k]} ${d.a}→${d.b}`).join(", "))}">${dn.length ? dn.slice(0, 3).map(d => esc(ATTR_PT[d.k])).join(", ") + (dn.length > 3 ? ` e mais ${dn.length - 3}` : "") : "–"}</span></button>`; }).join("")}</div>
    <p class="note">Nível = média ponderada dos atributos-chave da posição de origem (1 a 20). A linha mostra o nível em cada foto registrada.</p></div>`;
  const feed = rows.flatMap(({ p, e }) => e.events.map(ev => ({ p, ...ev }))).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 14);
  const feedCard = `<div class="card-plain tips"><h2 class="card-title">Mudanças recentes</h2>
    ${feed.length ? feed.map(ev => `<div class="tip ev-f"><b>${fmtD(ev.d).slice(0, 5)} · <button class="link" data-open="${ev.p.idx}">${esc(ev.p.name)}</button></b>
      <p>${ev.ch.map(c => `<span class="ev-ch ${c.b > c.a ? "up" : "down"}">${esc(ATTR_PT[c.k])} ${c.a}→${c.b}</span>`).join("")}</p></div>`).join("") : `<div class="tip"><b>Sem mudanças ainda</b></div>`}</div>`;
  return head(lead, kp) + `<div class="fin-grid">${table}${feedCard}</div>${fitTimeline(days)}<div class="home-grid astart" style="margin-top:16px"><div class="stack">${expect}${youthCard(sq)}</div>${ratingsTimeline(sq)}</div>`;
}

// Bloco da ficha: o que mudou desde o início do registro.
function evoBlock(p) {
  const e = histOf(p);
  if (!e || e.snaps.length < 2) return "";
  return `<h3 class="sub-title">Evolução desde ${fmtD(e.snaps[0].d)}</h3>
    <div class="unit"><span>Variação do nível de ${esc((PROFILES[p.group] || {}).name || "").toLowerCase()}</span>${spark(e.lv.map(x => x.v), 120, 28)}<b>${delta(e.dLv, 2)}</b></div>
    <div class="chips" style="margin-top:8px">${e.diffs.length ? e.diffs.sort((a, b) => b.d - a.d).map(d => `<span class="chip ${d.d > 0 ? "up" : "down"}">${esc(ATTR_PT[d.k])} <b>${d.a}→${d.b}</b></span>`).join("") : `<span class="muted">Nenhum atributo mudou.</span>`}</div>`;
}

// Ficha: notas nos últimos jogos.
function matchBlock(p) {
  if (!S.matches) return "";
  const r = ratingsOf(p.uid);
  if (!r.length) return "";
  const avg = r.reduce((a, x) => a + x.rating, 0) / r.length;
  return `<h3 class="sub-title">Notas nos jogos lidos pelo Radar <small class="muted">(inclui amistosos; nota do FM, de 1 a 10)</small></h3>
    <div class="unit"><span>Média em ${r.length} jogo${r.length === 1 ? "" : "s"} com nota</span>${spark(r.map(x => x.rating), 120, 28, rtColor(avg))}<b>${rt1(avg)}</b></div>
    <div class="rt-list">${r.slice(-6).reverse().map(x => `<span><small>${fmtD(x.day).slice(0, 5)} · ${esc(x.opp || "")}</small><i style="--c:${rtColor(x.rating)}">${rt1(x.rating)}</i>${x.goals ? `<b class="ev-g">${"●".repeat(x.goals)}</b>` : ""}</span>`).join("")}</div>`;
}

// Evolução: nota de cada jogador ao longo das partidas.
function ratingsTimeline(sq) {
  const rows = sq.map(p => ({ p, r: ratingsOf(p.uid) })).filter(x => x.r.length);
  if (!rows.length) return "";
  rows.forEach(x => x.avg = x.r.reduce((a, y) => a + y.rating, 0) / x.r.length);
  rows.sort((a, b) => b.avg - a.avg);
  return `<div class="card-plain"><h2 class="card-title">Notas nos jogos</h2>
    <div class="ev" data-fit="5">${rows.map(({ p, r, avg }) => `<button class="ev-r three" data-open="${p.idx}">
      <span class="ft-p">${face(p, "sm")}<span><b>${esc(p.name)}</b><small>${r.length} jogo${r.length === 1 ? "" : "s"} com nota${(() => { const n = readGames(p); return n > r.length ? ` de ${n} lidos` : ""; })()}</small></span></span>
      ${spark(r.map(x => x.rating), 110, 30, rtColor(avg))}<span class="lvchip" style="--c:${rtColor(avg)}">${rt1(avg)}</span></button>`).join("")}</div>
    <p class="note">Média das notas do FM em cada partida lida pelo Radar; a linha mostra a sequência.</p></div>`;
}

// ---------- Finanças ao longo do tempo ----------
// Do histórico diário (/api/history): folha e valor somados por dia, entradas e saídas do elenco,
// e o que acontece com a folha quando os contratos vencem.
function financeTrend(sq) {
  const H = S.hist, c = moneyCfg(), K = c.rate * c.weeks;
  const byDay = new Map();
  const players = H && H.players ? Object.values(H.players) : [];
  for (const ph of players) for (const d of ph.days || []) {
    if (d.w == null) continue;
    const t = byDay.get(d.d) || { d: d.d, w: 0, v: 0 }; t.w += d.w * K; t.v += d.v || 0; byDay.set(d.d, t);
  }
  const days = [...byDay.values()].sort((a, b) => a.d < b.d ? -1 : 1);
  const line = (key, color, lo, hi, W, Hh, x) => `<path d="M${days.map((d, i) => `${x(i).toFixed(1)} ${(8 + (Hh - 40) * (1 - (d[key] - lo) / ((hi - lo) || 1))).toFixed(1)}`).join("L")}" stroke="${color}" fill="none" stroke-width="2.4"/>`;
  let chart;
  if (days.length >= 2) {
    // largura do desenho perto da largura real do cartão: texto legível e altura que não some no celular
    const W = innerWidth < 760 ? 440 : innerWidth < 1180 ? 1000 : 680, Hh = 200, x = i => 20 + (W - 40) * i / (days.length - 1);
    const f = days[0], l = days[days.length - 1];
    const dw = l.w - f.w, dv = l.v - f.v;
    chart = `<svg class="tl" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Folha e valor por dia">
      ${line("w", "var(--blue)", Math.min(...days.map(d => d.w)) * .95, Math.max(...days.map(d => d.w)) * 1.05, W, Hh, x)}
      ${line("v", "var(--amber)", Math.min(...days.map(d => d.v)) * .95, Math.max(...days.map(d => d.v)) * 1.05, W, Hh, x)}
      ${[0, days.length - 1].map(i => `<text x="${x(i)}" y="${Hh - 6}" text-anchor="${i ? "end" : "start"}">${fmtD(days[i].d).slice(0, 5)}</text>`).join("")}</svg>
      <div class="legend"><span><i class="lg" style="background:var(--blue)"></i>Folha ${moneyAdj()}: ${moneyAmt(l.w)} (${dw >= 0 ? "+" : "−"}${moneyAmt(Math.abs(dw))} desde ${fmtD(f.d).slice(0, 5)})</span>
        <span><i class="lg" style="background:var(--amber)"></i>Valor do elenco: ${moneyAmt(l.v)} (${dv >= 0 ? "+" : "−"}${moneyAmt(Math.abs(dv))})</span></div>`;
  } else chart = `<p class="note">O Radar começou a guardar folha e valor hoje: a linha aparece conforme os dias passam no jogo.</p>`;
  // entradas e saídas (pelo histórico do elenco)
  const moves = [];
  // só conta quem ficou pelo menos 3 dias (jogador da base relacionado só no dia do jogo não é contratação)
  if (H && H.since) for (const ph of players) {
    const ds = ph.days || [];
    if (ds.length < 3) continue;
    if (ds[0].d > H.since) moves.push({ d: ds[0].d, t: "in", name: ph.name, w: (ds.find(x => x.w != null) || {}).w });
    if (ph.last && dayDiff(ph.last, H.today) >= 3) moves.push({ d: ph.last, t: "out", name: ph.name, w: (ds.filter(x => x.w != null).pop() || {}).w });
  }
  moves.sort((a, b) => a.d < b.d ? 1 : -1);
  // contratos que vencem: quanto sai da folha
  const in6 = sq.filter(p => p.end && p.end <= plusMonths(gameDay(), 6)), in12 = sq.filter(p => p.end && p.end <= plusMonths(gameDay(), 12));
  const sumW = l => l.reduce((a, p) => a + (p.wage || 0), 0), total = sumW(sq) || 1;
  const exp = `<div class="tip"><b>Vencem em até 6 meses: ${in6.length} contrato${in6.length === 1 ? "" : "s"}</b><p>${in6.length ? `${money(sumW(in6))} da folha (${Math.round(100 * sumW(in6) / total)}%). Sem renovar, a folha cai para ${money(total - sumW(in6))}.` : "Nenhum."}</p></div>
    <div class="tip"><b>Vencem em até 12 meses: ${in12.length}</b><p>${in12.length ? `${money(sumW(in12))} (${Math.round(100 * sumW(in12) / total)}% da folha). ${in12.length === sq.length ? "O elenco inteiro vence junto: planeje renovações aos poucos para não perder todos de uma vez." : ""}` : "Nenhum."}</p></div>`;
  return `<h2 class="section-title">Ao longo do tempo</h2>
    <div class="fin-grid astart">
      <div class="card-plain"><h2 class="card-title">Folha e valor do elenco</h2>${chart}</div>
      <div class="card-plain tips" data-fit="2" data-fit-item=".tip.mv"><h2 class="card-title">Movimentos e contratos</h2>
        ${moves.length ? moves.slice(0, 12).map(m => `<div class="tip mv"><b>${m.t === "in" ? "Chegou" : "Saiu"}: ${esc(m.name)}</b><p>${fmtD(m.d)}${m.w ? ` · ${m.t === "in" ? "+" : "−"}${money(m.w)} na folha` : ""}</p></div>`).join("") : `<div class="tip"><b>Sem entradas ou saídas</b><p>Desde ${fmtD(H && H.since)}, o elenco é o mesmo.</p></div>`}
        ${exp}</div>
    </div>`;
}
