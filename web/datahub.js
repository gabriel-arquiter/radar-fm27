// erros ao carregar a página, para o autoteste
window.RADAR_ERR = []; window.addEventListener("error", e => { if (e.message && RADAR_ERR.length < 20) RADAR_ERR.push(e.message); });
// "1 dia" / "3 dias"
// Nota (0 a 100) e nível (1 a 20) são escalas diferentes; siglas de estatística em português
const GLOSS = `<p class="note gloss"><b>Índice</b> (0 a 100): quanto o jogador rende em estatística comparado com quem joga a mesma posição; 80 = melhor que 80% deles. <b>Nota</b> (1 a 10): a nota do FM em cada jogo. <b>Nível</b> (1 a 20): a média dos atributos-chave da posição, na escala do FM. <b>xG</b>: gols esperados pelas chances; <b>npxG</b>: o mesmo sem pênaltis; <b>xA</b>: assistências esperadas (o xG das chances que ele criou); <b>/90</b>: por 90 minutos jogados.</p>`;
const nDias = n => `${n} dia${n == 1 ? "" : "s"}`;
// Radar FM27 · Data Hub: gráficos de dispersão interativos (jogadores e times), no estilo do Data Hub do FM.
"use strict";

// Catálogo de métricas: [rótulo, menor é melhor, rótulo curto]
const METRICS = {
  NonPenaltyExpectedGoalsPer90: ["npxG/90", false, "npxG"], ExpectedGoalsPer90: ["xG/90", false, "xG"],
  ExpectedAssistsPer90: ["xA/90", false, "xA"], GoalsPer90: ["Gols/90", false, "gols"], ShotsPer90: ["Chutes/90", false, "chutes"],
  ShotsOnTargetPer90: ["Chutes no alvo/90", false, "chutes no alvo"], ExpectedGoalsPerShot: ["xG por chute", false, "xG por chute"],
  KeyPassesPer90: ["Passes decisivos/90", false, "passes decisivos"], ChancesCreatedPer90: ["Chances criadas/90", false, "chances criadas"],
  ProgressivePassesPer90: ["Passes progressivos/90", false, "passes progressivos"], PassCompletionPercentage: ["% passes certos", false, "acerto de passe"],
  DribblesMadePer90: ["Dribles/90", false, "dribles"], CrossesCompletedPer90: ["Cruzamentos certos/90", false, "cruzamentos"],
  PressuresCompletedPer90: ["Pressões certas/90", false, "pressões"], TacklesCompletedPer90: ["Desarmes/90", false, "desarmes"],
  TackleCompletionPercentage: ["% desarmes certos", false, "acerto de desarme"], InterceptionsPer90: ["Interceptações/90", false, "interceptações"],
  PossessionWonPer90: ["Posses ganhas/90", false, "posses ganhas"], PossessionLostPer90: ["Perdas de posse/90", true, "perdas de posse"],
  HeadersCompletedPer90: ["Cabeceios ganhos/90", false, "cabeceios ganhos"], HeaderCompletionPercentage: ["% cabeceios ganhos", false, "acerto no alto"],
  ClearancesPer90: ["Cortes/90", false, "cortes"], BlocksPer90: ["Bloqueios/90", false, "bloqueios"],
  DistanceRanPer90: ["Distância/90 (km)", false, "distância"], SprintsPer90: ["Piques/90", false, "piques"],
  ExpectedGoalsPreventedPer90: ["Gols evitados/90", false, "gols evitados"], TotalExpectedSavePercentage: ["% defesas esperada", false, "defesas"],
  score: ["Índice Radar", false, "índice"], wage: ["Salário", true, "salário"], age: ["Idade", true, "idade"], rating: ["Nota média", false, "nota média"],
};
const ml = k => (METRICS[k] || [k])[0];
const mshort = k => (METRICS[k] || [k, false, k])[2];
const minv = k => !!(METRICS[k] || [])[1];

// Gráficos prontos, como os cartões do Data Hub do jogo.
const HUB_PRESETS = {
  players: [
    ["finish", "Finalização", "NonPenaltyExpectedGoalsPer90", "GoalsPer90"],
    ["shoot", "Volume de chute", "ShotsPer90", "ExpectedGoalsPerShot"],
    ["create", "Criação", "KeyPassesPer90", "ExpectedAssistsPer90"],
    ["prog", "Progressão", "ProgressivePassesPer90", "DribblesMadePer90"],
    ["pass", "Passe", "ProgressivePassesPer90", "PassCompletionPercentage"],
    ["press", "Pressão", "PressuresCompletedPer90", "PossessionWonPer90"],
    ["def", "Defesa", "TacklesCompletedPer90", "InterceptionsPer90"],
    ["air", "Jogo aéreo", "HeadersCompletedPer90", "HeaderCompletionPercentage"],
    ["phys", "Físico", "SprintsPer90", "DistanceRanPer90"],
    ["gk", "Goleiros", "TotalExpectedSavePercentage", "ExpectedGoalsPreventedPer90"],
    ["value", "Custo x nota", "wage", "score"],
  ],
  teams: [
    ["atk", "Ataque", "ShotsPer90", "NonPenaltyExpectedGoalsPer90"],
    ["create", "Criação", "KeyPassesPer90", "ExpectedAssistsPer90"],
    ["prog", "Progressão", "ProgressivePassesPer90", "DribblesMadePer90"],
    ["poss", "Posse", "PassCompletionPercentage", "PossessionLostPer90"],
    ["press", "Pressão", "PressuresCompletedPer90", "PossessionWonPer90"],
    ["def", "Defesa", "TacklesCompletedPer90", "InterceptionsPer90"],
    ["air", "Jogo aéreo", "HeadersCompletedPer90", "CrossesCompletedPer90"],
    ["phys", "Físico", "SprintsPer90", "DistanceRanPer90"],
  ],
};
const TEAM_METRICS = ["NonPenaltyExpectedGoalsPer90", "ExpectedAssistsPer90", "ShotsPer90", "KeyPassesPer90", "ChancesCreatedPer90",
  "ProgressivePassesPer90", "PassCompletionPercentage", "DribblesMadePer90", "CrossesCompletedPer90", "PressuresCompletedPer90",
  "TacklesCompletedPer90", "InterceptionsPer90", "PossessionWonPer90", "PossessionLostPer90", "HeadersCompletedPer90",
  "ClearancesPer90", "DistanceRanPer90", "SprintsPer90", "GoalsPer90"];

function median(vals) { const s = vals.filter(v => v != null && !Number.isNaN(v)).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; }
function quant(vals, q) { const s = vals.filter(v => v != null && !Number.isNaN(v)).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))] : 0; }
function fmtM(k, v) {
  if (v == null || Number.isNaN(+v)) return "–";
  if (k === "wage") return money(v);
  if (k === "age" || k === "score") return nf(v, 0);
  if (k === "rating") return nf(v, 2);
  if (k === "DistanceRanPer90") return nf(v, 1);
  return fm(k, v);
}

// ---------- Gráfico de dispersão ----------
// pts: { x, y, idx?, img?, ini, label, sub, hl (0 normal, 1 meu, 2 observado), key }
const SC = new Map(), SC_FMT = {};
function scatter(id, pts, o) {
  SC.set(id, { pts, o });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const pad = (lo, hi) => { const d = (hi - lo) || Math.abs(hi) || 1; return [lo - d * .06, hi + d * .06]; };
  let [x0, x1] = pad(quant(xs, .01), quant(xs, .99)), [y0, y1] = pad(quant(ys, .01), quant(ys, .99));
  if (o.xr) [x0, x1] = o.xr;
  if (o.yr) [y0, y1] = o.yr;
  if (o.ix) [x0, x1] = [x1, x0];
  if (o.iy) [y0, y1] = [y1, y0];
  const px = v => Math.max(0, Math.min(100, 100 * (v - x0) / (x1 - x0))), py = v => Math.max(0, Math.min(100, 100 * (v - y0) / (y1 - y0)));
  const mx = px(o.mx ?? median(xs)), my = py(o.my ?? median(ys));
  const seen = new Map();
  const dots = pts.map((p, i) => {
    let l = px(p.x), t = 100 - py(p.y);
    // pontos idênticos: afasta um pouco para os dois aparecerem
    const k = `${l.toFixed(1)}|${t.toFixed(1)}`, n = seen.get(k) || 0; seen.set(k, n + 1);
    if (n) { l = Math.min(100, l + 4 * n); t = Math.min(100, t + 3 * n); }
    return { p, i, l, t };
  });
  // Muitos pontos no mesmo lugar (ex.: elenco inteiro com 100% de condição): afasta os rostos sem sair muito do lugar.
  if (o.spread) for (let it = 0; it < 120; it++) for (let a = 0; a < dots.length; a++) for (let b = a + 1; b < dots.length; b++) {
    const A = dots[a], B = dots[b], W = 7, H = 3.7, D = 34;
    let dx = (B.l - A.l) * W, dy = (B.t - A.t) * H, d = Math.hypot(dx, dy);
    if (d >= D) continue;
    if (d < .01) { dx = Math.cos(a * 2.4 + b); dy = Math.sin(a * 2.4 + b); d = 1; }
    const m = (D - d) / 2 / d;
    A.l = Math.max(0, Math.min(100, A.l - dx * m / W)); A.t = Math.max(0, Math.min(100, A.t - dy * m / H));
    B.l = Math.max(0, Math.min(100, B.l + dx * m / W)); B.t = Math.max(0, Math.min(100, B.t + dy * m / H));
  }
  const html = dots
    .sort((a, b) => a.p.hl - b.p.hl)
    .map(({ p, i, l, t }) => `<button class="sc-dot${p.hl === 1 ? " me" : p.hl === 2 ? " wt" : ""}${o.big ? " crestdot" : ""}" style="left:${l.toFixed(2)}%;top:${t.toFixed(2)}%" data-sc="${id}" data-i="${i}" ${p.idx != null ? `data-open="${p.idx}"` : ""} aria-label="${esc(p.label)}">
      <span class="sc-av"><span>${esc(p.ini)}</span>${p.img ? `<img src="${p.img}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
      ${p.hl || o.labels || p.lbl ? `<span class="sc-lbl">${esc(p.short || p.label)}</span>` : ""}</button>`).join("");
  const q = o.quads || [];
  return `<div class="sc" id="${id}">
    <div class="sc-y">${esc(o.yl)}</div>
    <div class="sc-plot">
      ${q.length ? `<span class="sc-q tl">${esc(q[0])}</span><span class="sc-q tr good">${esc(q[1])}</span><span class="sc-q bl bad">${esc(q[2])}</span><span class="sc-q br">${esc(q[3])}</span>` : ""}
      <div class="sc-area"><i class="sc-mx" style="left:${mx.toFixed(2)}%"></i><i class="sc-my" style="top:${(100 - my).toFixed(2)}%"></i>
      ${html}</div>
      <div class="sc-tip hidden"></div>
    </div>
    <div class="sc-x">${esc(o.xl)}</div>
  </div>`;
}
function quadsFor(kx, ky) {
  const X = mshort(kx), Y = mshort(ky);
  const more = k => minv(k) ? "menos" : "mais", less = k => minv(k) ? "mais" : "menos";
  return [`${cap1(more(ky))} ${Y}, ${less(kx)} ${X}`, `${cap1(more(ky))} ${Y} e ${more(kx)} ${X}`, `${cap1(less(ky))} ${Y} e ${less(kx)} ${X}`, `${cap1(less(ky))} ${Y}, ${more(kx)} ${X}`];
}
const cap1 = s => s[0].toUpperCase() + s.slice(1);

function showTip(dot) {
  const sc = SC.get(dot.dataset.sc); if (!sc) return;
  const p = sc.pts[+dot.dataset.i], tip = dot.closest(".sc-plot").querySelector(".sc-tip");
  tip.innerHTML = `<div class="tp-h"><span class="sc-av lg"><span>${esc(p.ini)}</span>${p.img ? `<img src="${p.img}" alt="" onerror="this.remove()">` : ""}</span>
      <div><b>${esc(p.label)}</b><small>${p.sub}</small></div></div>
    <div class="tp-v"><span>${esc(sc.o.xl)}<b>${sc.o.fmt ? SC_FMT[sc.o.fmt]("x", p.x) : fmtM(sc.o.kx, p.x)}</b></span><span>${esc(sc.o.yl)}<b>${sc.o.fmt ? SC_FMT[sc.o.fmt]("y", p.y) : fmtM(sc.o.ky, p.y)}</b></span></div>`;
  tip.classList.remove("hidden");
  const plot = dot.closest(".sc-plot").getBoundingClientRect(), r = dot.getBoundingClientRect();
  const left = r.left - plot.left + r.width / 2, top = r.top - plot.top;
  tip.style.left = Math.min(Math.max(left - 150, 4), plot.width - 304) + "px";
  tip.style.top = (top > 150 ? top - tip.offsetHeight - 8 : top + r.height + 8) + "px";
}
function hideTip(dot) { dot.closest(".sc-plot")?.querySelector(".sc-tip")?.classList.add("hidden"); }

// ---------- Agregação por time ----------
const teamCache = new Map();
const divKey = p => p.divUid ? "u" + p.divUid : "n" + (p.division || "");
// Times de uma divisão. Só conta quem tem estatística completa; exige ~10 jogos de minutos somados.
function teamsOf(key) {
  const ck = key + "|" + S.loadedAt;
  if (teamCache.has(ck)) return teamCache.get(ck);
  const by = new Map();
  for (const p of baseIndex().byDiv.get(key) || []) {
    if (!by.has(p.club)) by.set(p.club, { name: p.club, clubUid: p.clubUid, mins: 0, n: 0, s: {}, mine: false });
    const t = by.get(p.club); t.mins += p.minutes; t.n++; if (p.mine) t.mine = true; if (!t.clubUid && p.clubUid) t.clubUid = p.clubUid;
    for (const k of TEAM_METRICS) t.s[k] = (t.s[k] || 0) + (p[k] || 0) * p.minutes;
  }
  const out = [...by.values()].filter(t => t.mins >= 11 * 90 * 10).map(t => {
    const r = { name: t.name, clubUid: t.clubUid, mine: t.mine, n: t.n, games: Math.round(t.mins / 990) };
    // por jogo: média ponderada pelos minutos do que cada um faz por 90, vezes 11 em campo (porcentagens: só a média)
    for (const k of TEAM_METRICS) r[k] = /Percentage/.test(k) ? t.s[k] / t.mins : t.s[k] / t.mins * 11;
    return r;
  });
  teamCache.set(ck, out);
  return out;
}
// Divisões com times suficientes. Nomes repetidos ("1ª Divisão") ganham o país mais comum entre os jogadores.
function divisionsList() {
  if (S._divs && S._divs.at === S.loadedAt) return S._divs.list;
  const c = new Map();
  for (const p of S.players) {
    if (!p.division || !(p.minutes > 0)) continue;
    const k = divKey(p);
    if (!c.has(k)) c.set(k, { key: k, name: p.division, n: 0, nat: new Map(), reps: [] });
    const d = c.get(k); d.n++; d.nat.set(p.nation, (d.nat.get(p.nation) || 0) + 1); if (p.wage > 0) d.reps.push(p.wage);
  }
  const list = [...c.values()].filter(d => d.n >= 150).sort((a, b) => b.n - a.n);
  const names = new Map(); for (const d of list) names.set(d.name, (names.get(d.name) || 0) + 1);
  for (const d of list) d.label = names.get(d.name) > 1 || !d.key.startsWith("u") ? `${d.name}${names.get(d.name) > 1 ? " · " + [...d.nat].sort((a, b) => b[1] - a[1])[0][0] : ""}` : d.name;
  // país = nacionalidade mais comum na liga; força = salário médio dos 50 mais bem pagos
  for (const d of list) {
    d.country = ([...d.nat].sort((a, b) => b[1] - a[1])[0] || [""])[0] || "";
    const r = (d.reps || []).sort((a, b) => b - a).slice(0, 50);
    d.rep = r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0;
    d.name0 = d.name;
    delete d.reps;
  }
  S._divs = { at: S.loadedAt, list };
  return list;
}

// ---------- Página ----------
function hubState() {
  const h = S.hub || (S.hub = Object.assign({ mode: "players", preset: "finish", group: S.f.profile, scope: "top", div: "", kx: "", ky: "" }, saved.hub || {}));
  return h;
}

// Seletor de liga: busca por nome ou país; sua liga e as principais no topo; o resto agrupado por país.
const fold = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function divPicker(field, selKey, list, myKey) {
  const sel = list.find(d => d.key === selKey) || list[0];
  if (!sel) return "";
  const row = d => `<button class="dp-row${d.key === sel.key ? " on" : ""}" data-dp-pick="${field}" data-key="${esc(d.key)}" data-s="${esc(fold(d.name0 + " " + d.country))}">
    <span>${esc(d.name0)}</span><small>${esc(d.country)}</small></button>`;
  const top = list.slice().sort((a, b) => b.rep - a.rep).slice(0, 12);
  const byC = new Map();
  for (const d of list) { if (!byC.has(d.country)) byC.set(d.country, []); byC.get(d.country).push(d); }
  const countries = [...byC].sort((a, b) => a[0].localeCompare(b[0], "pt"));
  const mine = list.find(d => d.key === myKey);
  return `<div class="dp" data-dp="${field}">
    <button class="pill sel dp-btn" data-dp-open="${field}" aria-haspopup="listbox"><span class="k">Liga</span><b>${esc(sel.name0)}</b><small>${esc(sel.country)}</small></button>
    <div class="dp-pop" role="listbox">
      <label class="dp-search"><svg><use href="#i-search"/></svg><input type="search" placeholder="Buscar liga ou país (ex.: Inglaterra, Série B)" data-dp-q autocomplete="off"></label>
      <div class="dp-list">
        ${mine ? `<div class="dp-sec" data-sec data-fixed><h4>Sua liga</h4>${row(mine)}</div>` : ""}
        <div class="dp-sec" data-sec data-fixed><h4>Principais ligas</h4>${top.map(row).join("")}</div>
        ${countries.map(([c, ds]) => `<div class="dp-sec" data-sec data-c="${esc(fold(c))}"><h4>${esc(c || "Outras")}</h4>${ds.sort((a, b) => b.rep - a.rep).map(row).join("")}</div>`).join("")}
        <p class="dp-none muted" hidden>Nenhuma liga com esse nome.</p>
      </div>
    </div></div>`;
}
function dpFilter(input) {
  const pop = input.closest(".dp-pop"), q = fold(input.value).trim().split(/\s+/).filter(Boolean);
  let any = false;
  pop.querySelectorAll("[data-sec]").forEach(sec => {
    // na busca, "Sua liga" e "Principais" saem; o resultado aparece no país de cada liga
    const skip = q.length && sec.hasAttribute("data-fixed");
    let n = 0;
    sec.querySelectorAll(".dp-row").forEach(r => {
      const ok = !skip && q.every(w => r.dataset.s.includes(w));
      r.hidden = !ok; if (ok) n++;
    });
    sec.hidden = !n; if (n) any = true;
  });
  pop.querySelector(".dp-none").hidden = any;
}

function pageHub() {
  const h = hubState();
  if (!S.players.length) return `<section class="hero"><div>${hero("datahub", "")}</div></section>${noDataState()}`;
  const presets = HUB_PRESETS[h.mode];
  let pr = presets.find(p => p[0] === h.preset) || presets[0];
  if (h.mode === "players" && h.group === "GOL" && !["gk", "value", "pass"].includes(pr[0])) { pr = presets.find(p => p[0] === "gk"); h.kx = h.ky = null; }
  // saiu do goleiro: as medidas de goleiro não servem para jogador de linha
  if (h.mode === "players" && h.group !== "GOL" && pr[0] === "gk") { pr = presets[0]; h.preset = pr[0]; h.kx = h.ky = null; }
  const kx = h.kx || pr[2], ky = h.ky || pr[3];
  const mySq = S.squad.find(p => p.division) || {}, myDiv = mySq.division || "", myDivKey = divKey(mySq);
  const divs = divisionsList();
  const metricOpts = (sel, list) => list.map(k => `<option value="${k}"${k === sel ? " selected" : ""}>${esc(ml(k))}</option>`).join("");
  let pts, title, sideHtml, medX, medY, pool;
  if (h.mode === "players") {
    const g = h.group, prof = PROFILES[g];
    pool = scoreGroup(g, 900, true);
    medX = median(pool.map(p => p[kx])); medY = median(pool.map(p => p[ky]));
    let show;
    if (h.scope === "div") { const d = h.pdiv || myDivKey, dl = (divs.find(x => x.key === d) || {}).label || myDiv; show = pool.filter(p => divKey(p) === d); title = `${dl || "Divisão"} · ${prof.plural}`; }
    else if (h.scope === "watch") { show = pool.filter(p => S.watch.has(keyOf(p))); title = `Seus observados · ${prof.plural}`; }
    else { show = pool.slice().sort((a, b) => b.score - a.score).slice(0, 120); title = `Os 120 melhores ${prof.plural} do mundo`; }
    const extra = pool.filter(p => (p.mine || S.watch.has(keyOf(p))) && !show.includes(p));
    show = show.concat(extra).slice(0, 400);
    // linhas na mediana de quem aparece no gráfico (como o Data Hub do jogo faz com a divisão)
    if (show.length >= 8) { medX = median(show.map(p => p[kx])); medY = median(show.map(p => p[ky])); }
    // nome escrito nos 10 melhores do gráfico (e nos seus e observados); os outros ficam só com o rosto
    const top10 = new Set(show.slice().sort((a, b) => b.score - a.score).slice(0, 10));
    pts = show.map(p => ({ lbl: top10.has(p), x: p[kx] ?? 0, y: p[ky] ?? 0, idx: p.idx, img: p.uid ? `/img/face/${p.uid}` : "", ini: initials(p.name), label: p.name, short: shortName(p.name),
      sub: `${p.age} anos · ${esc(p.club || "Sem clube")}${p.clubUid ? ` <img class="crest xs" src="/img/club/${p.clubUid}" alt="" onerror="this.remove()">` : ""}`, hl: p.mine ? 1 : S.watch.has(keyOf(p)) ? 2 : 0 }));
    // destaque: quem está acima das duas medianas (no sentido bom)
    const good = (p, k, m) => minv(k) ? p[k] <= m : p[k] >= m;
    const both = show.filter(p => good(p, kx, medX) && good(p, ky, medY));
    const mine = show.filter(p => p.mine);
    const lead = both.slice().sort((a, b) => b.score - a.score).slice(0, 4);
    sideHtml = `<div class="hub-side">
      <div class="hs-block"><span class="k">Comparando com</span><b>${nint(pool.length)} ${prof.plural}</b><small>com 900+ minutos e estatística completa. As linhas cruzadas são a mediana de quem aparece no gráfico.</small></div>
      <div class="hs-block"><span class="k">No quadrante bom</span><b>${both.length} de ${show.length}</b><small>acima da mediana nas duas medidas</small></div>
      ${lead.length ? `<div class="hs-block"><span class="k">Destaques</span>${lead.map(p => `<button class="hs-p" data-open="${p.idx}">${face(p, "xs")}<span>${esc(p.name)}</span><b>${Math.round(p.score)}</b></button>`).join("")}</div>` : ""}
      ${mine.length ? `<div class="hs-block"><span class="k">Seu elenco</span>${mine.map(p => `<p>${esc(p.name)}: ${good(p, kx, medX) ? "acima" : "abaixo"} em ${esc(mshort(kx))}, ${good(p, ky, medY) ? "acima" : "abaixo"} em ${esc(mshort(ky))}.</p>`).join("")}</div>`
        : `<div class="hs-block"><span class="k">Seu elenco</span><p class="muted">Nenhum ${prof.name.toLowerCase()} seu com 900+ minutos nesta medida.</p></div>`}
    </div>`;
  } else {
    const ok = d => d && teamsOf(d.key).length >= 6;
    // sem dados da sua divisão: a liga com o nível de salários mais perto do seu
    const myW = S.squad.map(p => p.wage || 0).filter(Boolean).sort((a, b) => b - a).slice(0, 15), myRep = myW.length ? myW.reduce((a, b) => a + b, 0) / myW.length : 0;
    // (o país pela nacionalidade engana: uma liga pequena com muitos estrangeiros vira "do seu país"); só ligas com 16+ times
    const near = divs.filter(d => ok(d) && teamsOf(d.key).length >= 16 && d.rep > 0).map(d => ({ d, s: myRep ? Math.abs(Math.log(d.rep / myRep)) : 0 })).sort((a, b) => a.s - b.s)[0];
    const dd = divs.find(x => x.key === h.tdiv && ok(x)) || divs.find(x => x.key === myDivKey && ok(x)) || (near && near.d) || divs[0];
    const teams = dd ? teamsOf(dd.key) : [];
    pool = teams; h._tdiv = dd && dd.key;
    medX = median(teams.map(t => t[kx])); medY = median(teams.map(t => t[ky]));
    title = `${dd ? dd.label + (dd.country && !dd.label.includes(dd.country) ? ` (${dd.country})` : "") : "Divisão"} · ${teams.length} times${dd && dd.key !== myDivKey ? " (nível de salários parecido com o seu; a sua divisão ainda não tem dados)" : ""}`;
    pts = teams.map(t => ({ x: t[kx], y: t[ky], img: t.clubUid ? `/img/club/${t.clubUid}` : "", ini: initials(t.name), label: t.name, short: t.name, sub: `${t.n} jogadores · cerca de ${t.games} jogos`, hl: t.mine ? 1 : 0 }));
    const rank = k => teams.slice().sort((a, b) => minv(k) ? a[k] - b[k] : b[k] - a[k]);
    sideHtml = `<div class="hub-side">
      <div class="hs-block"><span class="k">Como é calculado</span><small>Soma do que cada jogador faz por 90 minutos, ponderada pelos minutos dele, como se fossem 11 em campo. Porcentagens são a média ponderada.</small></div>
      <div class="hs-block"><span class="k">Mais ${esc(mshort(ky))}</span>${rank(ky).slice(0, 3).map((t, i) => `<p>${i + 1}. ${esc(t.name)} <b>${fmtM(ky, t[ky])}</b></p>`).join("")}</div>
      <div class="hs-block"><span class="k">Mais ${esc(mshort(kx))}</span>${rank(kx).slice(0, 3).map((t, i) => `<p>${i + 1}. ${esc(t.name)} <b>${fmtM(kx, t[kx])}</b></p>`).join("")}</div>
      ${teams.some(t => !t.clubUid) ? `<p class="note">Escudos aparecem depois de atualizar a base (botão no canto superior direito).</p>` : ""}
    </div>`;
  }
  const allKeys = h.mode === "players" ? Object.keys(METRICS) : TEAM_METRICS;
  const controls = `<div class="filterbar hub-ctl">
    <div class="seg" aria-label="Comparar">${[["players", "Jogadores"], ["teams", "Times"]].map(([k, l]) => `<button data-hub-mode="${k}" class="${h.mode === k ? "on" : ""}">${l}</button>`).join("")}</div>
    ${h.mode === "players" ? `<label class="pill sel profile"><select data-hub="group" aria-label="Posição">${GROUP_ORDER.map(g => `<option value="${g}"${h.group === g ? " selected" : ""}>${PROFILES[g].name}</option>`).join("")}</select></label>
      <div class="seg" aria-label="Quem aparece">${[["top", "Top 120"], ["div", "Uma divisão"], ["watch", "Observados"]].map(([k, l]) => `<button data-hub-scope="${k}" class="${h.scope === k ? "on" : ""}">${l}</button>`).join("")}</div>` : ""}
    ${h.mode === "teams" ? divPicker("tdiv", h._tdiv, divs.filter(d => teamsOf(d.key).length >= 6), myDivKey) : ""}
    ${h.mode === "players" && h.scope === "div" ? divPicker("pdiv", h.pdiv || myDivKey, divs, myDivKey) : ""}
    <span class="spacer"></span>
    <label class="pill"><span class="k">X</span><select data-hub="kx">${metricOpts(kx, allKeys)}</select></label>
    <label class="pill"><span class="k">Y</span><select data-hub="ky">${metricOpts(ky, allKeys)}</select></label>
  </div>
  <div class="hub-presets">${presets.filter(p => h.mode === "teams" || h.group === "GOL" ? true : p[0] !== "gk").map(p => `<button class="chip-toggle" data-hub-preset="${p[0]}" aria-pressed="${!h.kx && p === pr}">${p[1]}</button>`).join("")}</div>`;
  const chart = pts.length ? scatter("hubsc", pts, { kx, ky, xl: ml(kx), yl: ml(ky), ix: minv(kx), iy: minv(ky), mx: medX, my: medY, quads: quadsFor(kx, ky), big: h.mode === "teams", labels: h.mode === "teams" })
    : stateCard("Ninguém para mostrar", h.scope === "watch" ? "Marque jogadores com a estrela para compará-los aqui." : "Troque a divisão ou a posição.");
  return `<section class="hero"><div>${hero("datahub", "Compare jogadores e times em duas medidas ao mesmo tempo. Passe o mouse num ponto para ver os números e clique para abrir o jogador.")}</div></section>
    ${controls}
    <div class="hub">
      <div class="card-plain hub-chart"><div class="hub-title"><h2 class="card-title">${esc(title)}</h2>
        <div class="legend"><span><i style="background:var(--blue)"></i>seu elenco</span><span><i style="background:var(--amber)"></i>observados</span>${minv(kx) || minv(ky) ? `<span class="muted">eixo invertido onde menor é melhor: o bom fica sempre em cima e à direita</span>` : ""}</div></div>
        ${chart}</div>
      ${sideHtml}
    </div>${GLOSS}`;
}

// Gráficos com poucos pontos: afasta rostos que se cobrem (em pixels) e põe cada nome à direita ou à esquerda,
// onde não bate em outro rosto nem em outro nome; se não couber, o nome só aparece ao passar o mouse.
function declutter() {
  const hit = (r, k, m = 2) => r.left < k.right + m && r.right > k.left - m && r.top < k.bottom + 1 && r.bottom > k.top - 1;
  for (const sc of document.querySelectorAll(".sc")) {
    const area = sc.querySelector(".sc-area"), plot = sc.querySelector(".sc-plot"); if (!area || !plot) continue;
    const A = area.getBoundingClientRect(), dots = [...sc.querySelectorAll(".sc-dot")];
    if (dots.length <= 60 && A.width && !sc.dataset.sep) {
      sc.dataset.sep = "1";
      const P = dots.map(d => { const r = d.querySelector(".sc-av").getBoundingClientRect(); return { d, x: r.left + r.width / 2 - A.left, y: r.top + r.height / 2 - A.top, R: r.width / 2 + 2 }; });
      for (let it = 0; it < 80; it++) {
        let moved = false;
        for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
          const p = P[a], q = P[b]; let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); const need = p.R + q.R;
          if (d >= need) continue;
          if (d < .01) { dx = Math.cos(a + b); dy = Math.sin(a + b); d = 1; }
          const m = (need - d) / 2 / d; p.x -= dx * m; p.y -= dy * m; q.x += dx * m; q.y += dy * m; moved = true;
        }
        if (!moved) break;
      }
      for (const p of P) {
        p.d.style.left = (100 * Math.max(0, Math.min(A.width, p.x)) / A.width).toFixed(2) + "%";
        p.d.style.top = (100 * Math.max(0, Math.min(A.height, p.y)) / A.height).toFixed(2) + "%";
      }
    }
    const B = plot.getBoundingClientRect(), avs = [...sc.querySelectorAll(".sc-av")].map(el => ({ el, r: el.getBoundingClientRect() }));
    const kept = [];
    for (const el of [...sc.querySelectorAll(".sc-lbl")].reverse()) {
      el.classList.remove("hid", "l");
      const own = el.parentElement.querySelector(".sc-av");
      const ok = () => { const r = el.getBoundingClientRect(); return r.right <= B.right - 4 && r.left >= B.left + 4 && !kept.some(k => hit(r, k)) && !avs.some(a => a.el !== own && hit(r, a.r, 0)) ? r : null; };
      let r = ok();
      if (!r) { el.classList.add("l"); r = ok(); }
      if (r) kept.push(r); else { el.classList.remove("l"); el.classList.add("hid"); }
    }
  }
}
window.addEventListener("resize", () => requestAnimationFrame(declutter));

// Cartões lado a lado terminam na mesma linha: a lista marcada com data-fit (no cartão mais comprido) mostra só os
// itens que cabem na altura do vizinho, e "Ver todos" abre o resto. Em uma coluna (celular) mostra tudo.
// data-fit = mínimo de itens; data-fit-item = seletor dos itens; data-fit-quiet = corta sem botão.
function fitPairs() {
  const lists = [...document.querySelectorAll("#view [data-fit]")].filter(l => !l.dataset.fitOpen);
  const itemsOf = l => [...l.children].filter(x => x.matches(l.dataset.fitItem || "*"));
  for (const l of lists) { l.style.display = ""; itemsOf(l).forEach(x => x.style.display = ""); if (l._fitBtn) l._fitBtn.remove(); l._fitBtn = null; }
  for (const l of lists) {
    let cell = l.closest(".card-plain"); if (!cell) continue;
    if (cell.parentElement.classList.contains("stack")) cell = cell.parentElement;
    const grid = cell.parentElement; if (getComputedStyle(grid).display !== "grid") continue;
    const top = cell.getBoundingClientRect().top;
    const sibs = [...grid.children].filter(s => s !== cell && s.offsetHeight && Math.abs(s.getBoundingClientRect().top - top) < 8);
    if (!sibs.length) continue;
    grid.style.alignItems = "start";
    const target = Math.max(...sibs.map(s => s.offsetHeight)), items = itemsOf(l), min = l.dataset.fit === "0" ? 0 : +l.dataset.fit || 3;
    if (cell.offsetHeight > target + 2 && items.length > min) {
      let btn = null;
      if (!("fitQuiet" in l.dataset)) {
        btn = document.createElement("button"); btn.type = "button"; btn.className = "btn sm fit-more"; btn.textContent = `Ver todos (${items.length})`;
        const note = l.matches(".card-plain") ? l.querySelector(":scope > .note:last-child") : null;
        if (note) note.before(btn); else if (l.matches(".card-plain")) l.append(btn); else l.after(btn);
        btn.onclick = () => { l.dataset.fitOpen = 1; items.forEach(x => x.style.display = ""); btn.remove(); };
        l._fitBtn = btn;
      }
      let shown = items.length;
      while (cell.offsetHeight > target + 2 && shown > min) items[--shown].style.display = "none";
      if (shown === items.length && btn) { btn.remove(); l._fitBtn = null; }
    }
    grid.style.alignItems = "";
  }
}
let fitT = 0;
window.addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(fitPairs, 150); });
