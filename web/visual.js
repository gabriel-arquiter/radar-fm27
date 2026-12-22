// ===== Ícones e desenhos do Radar =====
// Um traço só (24×24, 1,7 px), o mesmo dos ícones do menu. Cada desenho mostra um dado: nada aqui é enfeite solto.
const VI = {
  moon: '<path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.4 6.4 0 0 0 9.7 9.7Z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"/><path d="M12 10.5v5M9.5 13h5"/>',
  bolt: '<path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5Z"/>',
  gym: '<path d="M8 12h8M5 8.5v7M8 6.5v11M16 6.5v11M19 8.5v7M2.8 10.8v2.4M21.2 10.8v2.4"/>',
  run: '<circle cx="14.5" cy="4.6" r="1.7"/><path d="m6 10 3.5-2.5 4 1-2.5 5 3.5 2.5-1 5M11 13.5 9.5 17 5 18M13.5 8.5l2 3 3.5.5"/>',
  team: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.4a3 3 0 0 1 0 5.2M17.5 14a5.5 5.5 0 0 1 3 5"/>',
  grow: '<circle cx="9" cy="7.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 9.5-3.8M18 20v-8M14.8 15 18 11.8l3.2 3.2"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="m12 7.5 4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 3.5v4M16 10.4l4-1.3M14.5 15l2.4 3.5M9.5 15l-2.4 3.5M8 10.4 4 9.1"/>',
  goal: '<path d="M3.5 19V6h17v13M3.5 10.5h17M8 6v8.5M12 6v5M16 6v8.5"/><circle cx="12" cy="16.8" r="2.4"/>',
  shield: '<path d="M12 3.2 19 6v5.2c0 4.6-2.9 7.7-7 9.6-4.1-1.9-7-5-7-9.6V6Z"/><path d="m9 11.8 2.2 2.2L15.2 10"/>',
  pass: '<circle cx="5.5" cy="17.5" r="2.3"/><circle cx="12" cy="7" r="2.3"/><circle cx="18.5" cy="16" r="2.3"/><path d="m6.8 15.5 3.9-6.3M13.4 9l3.8 5"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1.8v4M12 18.2v4M1.8 12h4M18.2 12h4"/>',
  board: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="m7 8.5 2.6 2.6M9.6 8.5 7 11.1M13 16.5c3.5 0 3.5-5 .5-5.5M15 9.3 13.2 11l1.8 1.7"/><circle cx="8.3" cy="15.8" r="1.5"/>',
  line: '<path d="M4 18.5h16M4 11h16M8 15.5v-8M5.8 9.2 8 7l2.2 2.2M16 15.5v-8M13.8 9.2 16 7l2.2 2.2" /><path d="M4 4h16" stroke-dasharray="2.5 3"/>',
  press: '<circle cx="12" cy="12" r="2.2"/><path d="M3.5 12H8M6.2 9.8 8.4 12l-2.2 2.2M20.5 12H16M17.8 9.8 15.6 12l2.2 2.2M12 3.5V8M9.8 6.2 12 8.4l2.2-2.2M12 20.5V16M9.8 17.8 12 15.6l2.2 2.2"/>',
  flag: '<path d="M6 21V3.5M6 4.5l10 3.6-10 3.6"/><path d="M3 21h9a6 6 0 0 0-6-5"/>',
  wall: '<path d="M5.5 20v-7M10 20v-7M14.5 20v-7"/><circle cx="5.5" cy="9.5" r="1.7"/><circle cx="10" cy="9.5" r="1.7"/><circle cx="14.5" cy="9.5" r="1.7"/><path d="M20 20c1-7-1-13-6-15.5M14 8V4.4h3.4"/>',
  spot: '<path d="M4 4h16v9.5H4zM8 4v4.5h8V4"/><path d="M8.8 13.5a3.4 3.4 0 0 0 6.4 0"/><circle cx="12" cy="20" r="1.2"/>',
  fwd: '<path d="m5 6 6 6-6 6M12.5 6l6 6-6 6"/>',
  third: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M14.8 5v14M20.5 9h-2.8v6h2.8M5.8 12h5.5M9.3 10l2 2-2 2"/>',
  block: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7.5 8v8M11 8v8"/><path d="M19 12h-4.5M16.3 10.2 14.5 12l1.8 1.8"/>',
  bus: '<rect x="3.5" y="5" width="17" height="12" rx="2.5"/><path d="M3.5 11.5h17M9.5 5v6.5M15 5v6.5"/><circle cx="7.8" cy="18" r="1.8"/><circle cx="16.2" cy="18" r="1.8"/>',
  home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z"/>',
  swap: '<path d="M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.4 2"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4.5M12 17v.01"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  up: '<path d="M3.5 17 9.5 11l3.5 3.5L20.5 7M15 7h5.5v5.5"/>',
  down: '<path d="M3.5 7 9.5 13l3.5-3.5L20.5 17M15 17h5.5v-5.5"/>',
  bat: '<rect x="2.5" y="7.5" width="16.5" height="9" rx="2.5"/><path d="M21.5 10.5v3M6 10.5v3M9.5 10.5v3"/>',
  med: '<rect x="3.5" y="6.5" width="17" height="13" rx="3"/><path d="M9 6.5V4.8A1.3 1.3 0 0 1 10.3 3.5h3.4A1.3 1.3 0 0 1 15 4.8v1.7M12 10v6M9 13h6"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
  doc: '<path d="M6 2.8h8l4 4v14.4H6z"/><path d="M14 2.8v4h4M9 11.5h6"/><path d="M9 17c1.3-2 2-2 2.4-.6s1 1.2 3.6-.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8V7M16 2.8V7"/><path d="m9 15 2.2 2.2 4-4"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8Z"/>',
  shirt: '<path d="M8 4.5 4 6.5l1.5 4.5H8v9h8v-9h2.5L20 6.5l-4-2a4 4 0 0 1-8 0Z"/>',
  pulse: '<path d="M2.5 12.5h4l2.5-6 4 12 2.5-6h6"/>',
  head: '<circle cx="9" cy="14.5" r="4.2"/><path d="M4 21.5c1-1.8 2.8-2.8 5-2.8"/><circle cx="16.8" cy="6.8" r="3"/><path d="m12.5 11.2 1.8-1.8"/>',
  glove: '<path d="M7 20.5v-5L4.5 11a1.5 1.5 0 0 1 2.6-1.4L8 11V5.5a1.4 1.4 0 0 1 2.8 0v-1a1.4 1.4 0 0 1 2.8 0v1a1.4 1.4 0 0 1 2.8 0V8a1.3 1.3 0 0 1 2.6 0v6l-1.5 3v3.5Z"/>',
  brain: '<path d="M12 5.2A3 3 0 0 0 6.6 7 3.3 3.3 0 0 0 5 12.8 3.4 3.4 0 0 0 8 18.4a2.6 2.6 0 0 0 4 1V5.2ZM12 5.2A3 3 0 0 1 17.4 7 3.3 3.3 0 0 1 19 12.8a3.4 3.4 0 0 1-3 5.6 2.6 2.6 0 0 1-4 1"/><path d="M8.6 10.5c1.3 0 2 .7 2 2M15.4 10.5c-1.3 0-2 .7-2 2"/>',
  boot: '<path d="M4 5.5h5.5l1 4.5c3.5 1.2 8.5 1.4 9.5 4v3H4Z"/><path d="M7 17v2.5M12 17v2.5M17 17v2.5M11.5 10.5 10 12M14 11.3 12.7 13"/>',
  duel: '<path d="M2.8 12h6.4M6.6 9.2 9.4 12l-2.8 2.8M21.2 12h-6.4M17.4 9.2 14.6 12l2.8 2.8M12 5v14"/>',
  chart: '<path d="M4 3.5v16.5h16.5"/><path d="M8.5 16v-4M12.5 16V7.5M16.5 16v-6"/>',
  seed: '<path d="M12 21v-8"/><path d="M12 13c0-4 3-6.5 7-6.5 0 4-3 6.5-7 6.5Z"/><path d="M12 15c0-3-2.3-5-5.5-5 0 3 2.3 5 5.5 5Z"/>',
  door: '<path d="M13 3.5H5.5v17H13M9.5 12h11M17 8.5l3.5 3.5-3.5 3.5"/>',
  auto: '<path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4.5V9h4.5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 19.5V15h-4.5"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19.5 7"/>',
  trophy: '<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0ZM7.5 5.5H4c0 3 1 5 3.8 5.2M16.5 5.5H20c0 3-1 5-3.8 5.2M12 14v3.5M8 20.5h8M9.5 17.5h5"/>',
};
document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(VI).map(([k, d]) => `<symbol id="v-${k}" viewBox="0 0 24 24">${d}</symbol>`).join("")}</svg>`);
const vic = (k, cls = "") => `<svg class="vi ${cls}" aria-hidden="true"><use href="#v-${VI[k] ? k : "ball"}"/></svg>`;
// ---------- Abrir a ficha dentro do FM ----------
const fmFind = idx => (S.squad || []).find(x => x.idx === idx) || (S.youth || []).find(x => x.idx === idx) || (S.byIdx && S.byIdx.get(idx)) || null;
const fmGo = (p, cls = "") => p && p.idx != null && p.uid ? `<button type="button" class="fm-go ${cls}" data-fmgo="${p.idx}.${p.uid}" aria-label="Abrir ${esc(p.name)} no FM" title="Abrir a ficha no FM">${vic("ext")}<span>Abrir no FM</span></button>` : "";
async function fmGoClick(b) {
  if (b.dataset.st === "on") return;
  const t = b.querySelector("span"), say = (st, txt) => { b.dataset.st = st; t.textContent = txt; b.title = txt; };
  say("on", "Abrindo…");
  const r = await fetch(`/api/fm/open/${b.dataset.fmgo}`, { cache: "no-store", headers: { "X-Radar": "1" } }).then(x => x.json()).catch(() => ({ ok: false, error: "o FM está fechado" }));
  say(r.ok ? "ok" : "bad", r.ok ? "Aberto no FM" : `Não abriu: ${r.error}`);
  setTimeout(() => say("", "Abrir no FM"), r.ok ? 2500 : 5000);
}
const vtile = (k, tone = "", cls = "") => `<span class="vt ${tone} ${cls}">${vic(k)}</span>`;
const viPick = (map, t) => (map.find(([re]) => re.test(t)) || [])[1];

// ---------- Sessões de treino ----------
const VI_SES = {
  "Rest": "moon", "Recovery": "heart", "Light Conditioning": "run", "Conditioning": "bolt", "Heavy Conditioning": "gym", "Team Bonding": "team", "Individual Development": "grow",
  "Attacking Ball Work": "goal", "Defensive Ball Work": "shield", "Possession Ball Work": "ball", "Passing Style": "pass", "Build Up": "pass", "Chance Creation": "target",
  "In Possession Shape": "board", "Line of Engagement": "line", "Pressing Intensity": "press", "Pressing Trap": "press", "Out Of Possession Shape": "board", "Press Avoidance": "fwd",
  "Ball Progression": "fwd", "Final Third": "third", "Defensive Block": "block", "Defensive Positioning": "shield", "Defensive Engagement": "duel", "Corners": "flag", "Free Kicks": "wall", "Penalties": "spot", "Friendly": "ball", "Match": "ball",
};
const sesIcon = k => VI_SES[k] || "ball";
const sesIconByName = name => /^viagem$/i.test(name || "") ? "bus" : /^não disponível$/i.test(name || "") ? "moon" : sesIcon(tmKey(name || ""));
// carga do dia, de 0 a 10: estimativa do Radar pelo tipo de cada sessão
const SES_LOAD = { "Rest": 0, "Recovery": 0, "Team Bonding": .5, "Light Conditioning": 2, "Conditioning": 4, "Heavy Conditioning": 5, "Pressing Intensity": 3, "Pressing Trap": 3, "Individual Development": 1.5, "Corners": 1, "Free Kicks": 1, "Penalties": 1 };
const dayLoad = names => Math.min(10, (names || []).reduce((s, n) => { const k = tmKey(n || ""); return s + (k ? SES_LOAD[k] ?? 2 : 0); }, 0));
const loadBars = v => { const n = v <= 0 ? 0 : v < 2.5 ? 1 : v < 4.5 ? 2 : v < 6.5 ? 3 : 4; return `<span class="ld l${n}" title="Carga do dia: ${["descanso", "leve", "média", "alta", "muito alta"][n]} (estimativa do Radar)">${[1, 2, 3, 4].map(i => `<i${i <= n ? ' class="on"' : ""}></i>`).join("")}</span>`; };

// ---------- Anel, medidor e campo pequeno ----------
function vring(pct, size = 40, color = "currentColor", inner = "") {
  const r = size / 2 - 3, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<span class="vr" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="bg" cx="${size / 2}" cy="${size / 2}" r="${r}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><span>${inner}</span></span>`;
}
const vmeter = (label, v, max = 20) => v == null ? "" : `<span class="vm"><em>${esc(label)}</em><span><i style="width:${(100 * v / max).toFixed(0)}%;background:${lvColor(v)}"></i></span><b>${nf(v, 0)}</b></span>`;
// onde a posição fica no campo (ataque para a direita), pelo código de posição do FM
const VI_POS = { 1: [4, 13], 4: [11, 21], 8: [11, 5], 16: [10, 13], 32: [16, 22], 64: [16, 4], 128: [16, 13], 256: [22, 21], 512: [22, 5], 1024: [21, 13], 2048: [29, 21], 4096: [29, 5], 8192: [27, 13], 16384: [34, 13] };
const posPitch = mask => { const q = VI_POS[mask] || [20, 13]; return `<svg class="vp" viewBox="0 0 40 26" aria-hidden="true"><rect x=".7" y=".7" width="38.6" height="24.6" rx="4"/><path d="M20 .7v24.6M.7 8h4.6v10H.7M39.3 8h-4.6v10h4.6"/><circle cx="20" cy="13" r="3.6"/><circle class="me" cx="${q[0]}" cy="${q[1]}" r="3.1"/></svg>`; };
const gauge = k => k === "-1" ? vtile("auto", "", "sm") : `<span class="vg g${k}" aria-hidden="true"><i></i><i></i><i></i></span>`;
const VI_FOCUS = { 9: "run", 10: "swap", 11: "gym", 12: "heart", 13: "goal", 14: "target", 15: "ball", 16: "fwd", 17: "press", 18: "shield", 19: "board", 20: "third", 21: "brain", 22: "goal", 23: "pass", 24: "flag", 25: "boot", 26: "duel", 27: "shield", 28: "head", 29: "glove", 30: "glove", 31: "duel", 32: "pass", 5: "flag", 6: "flag", 7: "flag", 8: "flag" };

// ---------- Fases do jogo em teia ----------
const VI_UNIT = [[/criar/i, "target"], [/finaliz/i, "goal"], [/defend/i, "shield"], [/press/i, "press"], [/sair|saída/i, "pass"]];
// Teia que só aparece quando sobra altura embaixo do campo (ver .fillw no style.css)
function fillWeb(xi) {
  const U = unitScores(xi || []), w = phaseWeb(U);
  return w ? `<div class="fillw"><div class="fillw-in"><h3 class="sub-title">Força por fase deste time</h3>${w}${unitBars(UNITS.map(u => U.find(x => x.key === u.key)).filter(Boolean))}</div></div>` : "";
}
// xG a favor (azul) e contra (cinza), jogo a jogo, do mais antigo ao mais novo
function xgGames(R) {
  const mx = Math.max(1, ...R.map(r => Math.max(r.xf, r.xa)));
  if (!R.some(r => r.xf || r.xa)) return "";
  return `<div class="xgg" role="img" aria-label="${esc(R.map(r => `${r.opp}: xG ${x2(r.xf)} a ${x2(r.xa)}`).join("; "))}"><div class="xgg-b">${R.map(r => `<span><i class="f" style="height:${(100 * r.xf / mx).toFixed(1)}%"><b>${nf(r.xf, 1)}</b></i><i style="height:${(100 * r.xa / mx).toFixed(1)}%"><b>${nf(r.xa, 1)}</b></i></span>`).join("")}</div>
    <p><i class="f"></i>xG que você criou <i></i>xG que cedeu</p></div>`;
}
function phaseWeb(units) {
  const U = UNITS.map(u => units.find(x => x.key === u.key)).filter(Boolean), n = U.length; if (n < 3) return "";
  const at = (i, r) => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; }, poly = f => U.map((u, i) => at(i, f(u)).map(v => v.toFixed(1)).join(",")).join(" ");
  const lo = Math.min(...U.map(u => u.v));
  return `<div class="pw"><svg viewBox="0 0 100 100" role="img" aria-label="${esc(U.map(u => `${u.name} ${lvText(u.v)}`).join(", "))}">
      ${[9, 18, 27, 36].map(r => `<polygon class="g" points="${poly(() => r)}"/>`).join("")}${U.map((u, i) => { const q = at(i, 36); return `<path class="g" d="M50 50L${q[0].toFixed(1)} ${q[1].toFixed(1)}"/>`; }).join("")}
      <polygon class="a" points="${poly(u => 36 * Math.min(1, u.v / 20))}"/>${U.map((u, i) => { const q = at(i, 36 * Math.min(1, u.v / 20)); return `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="1.6" style="fill:${lvColor(u.v)}"/>`; }).join("")}</svg>
    ${U.map((u, i) => { const q = at(i, 46); return `<span class="pw-l${u.v === lo ? " lo" : ""}" style="left:${q[0].toFixed(1)}%;top:${q[1].toFixed(1)}%;--c:${lvColor(u.v)}">${vic(viPick(VI_UNIT, u.name) || "ball")}<span><b>${lvText(u.v)}</b><small>${esc(u.name)}</small></span></span>`; }).join("")}</div>`;
}

// ---------- Jeito de jogar desenhado: onde o time fica (azul) e para onde vai ----------
const AP_DRAW = {
  dominar: [[38, 78], "M44 13h38M44 31h38", [[40, 10], [40, 34], [52, 22], [64, 8], [64, 36], [74, 22]]],
  pressao: [[46, 90], "M60 12l17 5M60 32l17-5M62 22h14", [[48, 12], [48, 32], [60, 22], [70, 8], [70, 36], [82, 22]]],
  equilibrado: [[26, 66], "M48 22h24", [[28, 12], [28, 32], [42, 22], [54, 9], [54, 35], [62, 22]]],
  contra: [[18, 50], "M40 12C56 5 70 8 84 16M40 32c16 7 30 4 44-4", [[20, 12], [20, 32], [31, 22], [40, 12], [40, 32], [48, 22]]],
  segurar: [[8, 36], "M62 12H44M62 32H44", [[11, 9], [11, 18], [11, 27], [11, 36], [26, 14], [26, 30]]],
};
function apPitch(k, cls = "") {
  const D = AP_DRAW[k]; if (!D) return "";
  return `<svg class="apx ${k === "segurar" ? "def " : ""}${cls}" viewBox="0 0 100 44" aria-hidden="true"><rect class="f" x=".6" y=".6" width="98.8" height="42.8" rx="5"/><path class="l" d="M50 .6v42.8M.6 12h9v20h-9M99.4 12h-9v20h9"/><circle class="l" cx="50" cy="22" r="7"/>
    <rect class="z" x="${D[0][0]}" y="3" width="${D[0][1] - D[0][0]}" height="38" rx="5"/>${D[2].map(p => `<circle class="p" cx="${p[0]}" cy="${p[1]}" r="2.4"/>`).join("")}<path class="w" d="${D[1]}" marker-end="url(#apm)"/></svg>`;
}
document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><marker id="apm" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M1 1l5 3-5 3" fill="none" stroke="#14161b" stroke-width="1.6"/></marker></defs></svg>`);

// ---------- Ícone de cada assunto ----------
const VI_LANCE = [[/^reforço|^reforce|vaga mais fraca|elenco curto/i, "shirt"], [/alvo|compre|leve de graça|quem não joga custa|folha/i, "money"], [/renov|contrato/i, "doc"], [/lesão|^fora/i, "med"], [/ritmo|dê minutos|amistoso/i, "clock"],
  [/condição|carga|poupe/i, "bat"], [/fase|nível/i, "chart"], [/treino individual|desenvolva/i, "grow"], [/semana/i, "cal"], [/subindo|promova|subir|pronto/i, "up"], [/caindo|venda/i, "down"], [/jovem|promessa|base/i, "seed"], [/rodízio|troca/i, "swap"], [/sem espaço|empreste/i, "door"],
  [/cuidado/i, "alert"], [/vantagem/i, "bolt"], [/falta saber|observ/i, "eye"], [/finaliza/i, "goal"], [/goleiro/i, "glove"], [/escale/i, "shirt"], [/previs/i, "target"], [/últimos/i, "chart"], [/^contra/i, "duel"]];
function lanceIcon(i) {
  const t = { pro: "#4ade80", warn: "#fbbf24", bad: "#f87171", risk: "#f87171" }[i.tone] || "#60a5fa", ic = vic(viPick(VI_LANCE, i.k) || "target");
  const n = String(i.n ?? ""), num = parseFloat(n.replace(",", "."));
  // número que é uma fatia de um total vira anel em volta do ícone
  const f = /%/.test(n) ? num / 100 : /fase mais fraca|vaga mais fraca/i.test(i.k) ? num / 20 : /^reforço|alvo/i.test(i.k) ? num / 100 : null;
  const p = i.open != null && (S.byIdx && S.byIdx.get && S.byIdx.get(+i.open) || (S.squad || []).find(q => q.idx === i.open));
  if (p && p.name) return f != null ? vring(f, 48, t, face(p, "")) : `<span class="vf" style="--c:${t}">${face(p, "")}</span>`;
  return f != null && f <= 1 ? vring(f, 48, t, ic) : `<span class="vt dk">${ic}</span>`;
}
const VI_TODO = [[/lembrete/i, "clock"], [/próximo jogo/i, "shirt"], [/time/i, "swap"], [/forma|evolu/i, "down"], [/contrato/i, "doc"], [/pré-temporada/i, "cal"], [/treino/i, "bolt"], [/advers/i, "eye"], [/mercado/i, "star"], [/anális/i, "chart"]];
// as pessoas de quem o aviso fala: o código delas já vem no id do item
const todoFaces = x => { const ids = String(x.id).split("-").slice(1).filter(v => /^\d{5,}$/.test(v)); return ids.map(u => (S.squad || []).find(p => String(p.uid) === u)).filter(Boolean); };
function todoMark(x) {
  const P = todoFaces(x), k = /^(fora|risco)/.test(x.id) ? "med" : /^(poupe|cansado)/.test(x.id) ? "bat" : /^ritmo/.test(x.id) ? "clock" : /^sobe/.test(x.id) ? "up" : viPick(VI_TODO, x.area) || "check", tone = x.tone === "note" ? "nt" : x.tone;
  return P.length === 1 ? `<span class="vbd">${face(P[0], "")}${vtile(k, tone, "xs")}</span>` : vtile(k, tone, "lg");
}
const faceStack = (P, n = 6) => `<span class="fst">${P.slice(0, n).map(p => `<span title="${esc(p.name)}">${face(p, "xs")}</span>`).join("")}${P.length > n ? `<em>+${P.length - n}</em>` : ""}</span>`;
const VI_DEC = { renew: "doc", promote: "up", soon: "clock", sell: "money", loan: "door", dev: "seed", core: "shirt", cover: "swap", expire: "clock", bench: "team" };
// quanto falta de contrato, em meses (barra de até 3 anos)
function contractBar(p) {
  const e = p.end instanceof Date ? p.end : (m => m && new Date(+m[3], m[2] - 1, +m[1]))(/^(\d+)\/(\d+)\/(\d{4})$/.exec(p.contractEnd || "")); if (!e || isNaN(e)) return "";
  const m = Math.max(0, (e - gameDay()) / 2629800000);
  return `<span class="cb" title="${Math.round(m)} meses de contrato"><i style="width:${Math.max(5, Math.min(100, 100 * m / 36)).toFixed(0)}%;background:${m <= 6 ? "var(--red)" : m <= 12 ? "var(--amber)" : "var(--green)"}"></i></span>`;
}
const vsBar = (a, b) => a == null || b == null || !(+a + +b) ? "" : `<span class="vsb" aria-hidden="true"><i style="flex:${+a}"></i><i style="flex:${+b}"></i></span>`;
const VI_INS = [[/escanteio|bolas paradas/i, "flag"], [/não joga/i, "med"], [/sem ritmo|cansad/i, "bat"], [/olheiro/i, "eye"], [/atributos/i, "chart"]];

// ---------- Títulos, números e abas: o ícone entra depois que a tela é montada ----------
const VI_TITLE = [[/antes de continuar/i, "check"], [/forma recente|notas|plano × jogo|em cada número/i, "chart"], [/o que a partida diz/i, "brain"], [/oportunidade|compre|observados/i, "star"], [/venda|folha|salário/i, "money"], [/sucess|trocas|rodízio|banco/i, "swap"], [/mês de treino|próximos|agenda/i, "cal"], [/por que essas/i, "brain"], [/fase do jogo/i, "target"],
  [/treino individual/i, "grow"], [/escala|quem joga|seus 11|time em campo|reforçar|elenco$/i, "shirt"], [/duelo|quem parar|confronto|última vez/i, "duel"], [/bola parada/i, "flag"], [/roteiro|plano de jogo|tática|como jogar|funções|onde cada|posição média|time ideal/i, "board"], [/rede de passes/i, "pass"], [/minutos|rodízio/i, "clock"],
  [/condição|para o jogo/i, "bat"], [/jovens|base/i, "seed"], [/evolu|mudanças|esperar/i, "up"], [/contratos|movimentos/i, "doc"], [/alertas|avisos/i, "alert"], [/chutes|onde atacar/i, "goal"], [/tabela|liga/i, "trophy"], [/o que fazer|por cima/i, "bolt"], [/adversário|como o /i, "eye"], [/números|atributos|xg/i, "chart"]];
const VI_KPI = [[/próximo jogo/i, "cal"], [/fraca|avaliados|passam/i, "target"], [/treino/i, "bolt"], [/condição/i, "bat"], [/ritmo|registrando/i, "clock"], [/^fora/i, "med"], [/folha|valor|salár/i, "money"], [/subiram|prontos/i, "up"], [/caíram/i, "down"], [/jogos/i, "cal"], [/titulares|time ideal/i, "shirt"], [/sem jogar/i, "door"], [/base|jove|promessa/i, "seed"], [/índice|melhor/i, "star"], [/gols/i, "goal"], [/xg/i, "chart"], [/idade|jogadores|veteranos/i, "team"], [/atributos|estat/i, "eye"]];
const VI_TAB = { proximo: "shirt", adversario: "eye", condicao: "bat", minutagem: "swap", elenco: "board", decisoes: "check", evolucao: "up", base: "seed", academia: "trophy", financeiro: "bat", criador: "shirt", jornal: "doc", recomendados: "check", financas: "money", partidas: "chart", liga: "trophy", datahub: "target", mercado: "star", emprestimos: "swap", olheiro: "eye", moneyball: "chart", contratos: "doc", jovens: "seed", observados: "star" };
function decorate(v) {
  for (const h of v.querySelectorAll(".card-title")) if (!h.querySelector(".vi")) { const k = viPick(VI_TITLE, h.textContent.trim()); if (k) h.insertAdjacentHTML("afterbegin", vic(k, "ti-ic")); }
  for (const c of v.querySelectorAll(".kpi")) if (!c.querySelector(".round, .vt")) { const l = (c.querySelector(".kpi-label") || c).cloneNode(true); l.querySelectorAll(".info").forEach(x => x.remove()); const k = viPick(VI_KPI, l.textContent.trim()); if (k) { c.classList.add("has-ic"); c.insertAdjacentHTML("beforeend", vtile(k)); } }
  for (const h of v.querySelectorAll(".state > h3")) if (!h.parentNode.querySelector(".st-ic")) h.insertAdjacentHTML("beforebegin", `<span class="st-ic">${vic(/jogo|partida/i.test(h.textContent) ? "ball" : /liga/i.test(h.textContent) ? "trophy" : /conect|carreg|lendo/i.test(h.textContent) ? "pulse" : "eye")}</span>`);
  for (const a of v.querySelectorAll(".subtabs a[href^='#']")) if (!a.querySelector("svg")) { const k = VI_TAB[a.getAttribute("href").slice(1)]; if (k) a.insertAdjacentHTML("afterbegin", vic(k)); }
}

// Hoje: as cinco fases em barras e a vaga fraca marcada no campo
const VI_GRP = { GOL: 1, ZAG: 16, LAT: 4, VOL: 128, MC: 1024, MEI: 8192, PON: 2048, CA: 16384 };
const unitBars = units => `<span class="ub">${units.map(u => `<span title="${esc(u.name)}: ${lvText(u.v)} de 20">${vic(viPick(VI_UNIT, u.name) || "ball")}<em>${esc(u.name)}</em><span><i style="width:${Math.round(u.v * 5)}%;background:${lvColor(u.v)}"></i></span><b>${lvText(u.v)}</b></span>`).join("")}</span>`;
