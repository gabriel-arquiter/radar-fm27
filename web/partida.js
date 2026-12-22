// ---------- Partidas: análise da última partida (dados do FM) ----------
// Coordenadas do FM, em metros a partir do centro do campo, na direção de ataque de cada time:
// y = comprimento (−52,5 gol próprio, +52,5 gol adversário), x = largura (negativo = esquerda).
const ZONE_PT = {
  SixYardBox: "Pequena área", PenaltyBoxNearSpot: "Marca do pênalti", PenaltyBoxLeftClose: "Área, perto do gol (esq.)", PenaltyBoxRightClose: "Área, perto do gol (dir.)",
  PenaltyBoxLeftCorner: "Área, canto (esq.)", PenaltyBoxRightCorner: "Área, canto (dir.)", OutsideBoxLeftCentral: "Fora da área (esq.)", OutsideBoxRightCentral: "Fora da área (dir.)",
  OutsideBoxFarFromGoal: "Longe do gol", OutsideBoxWideLeft: "Aberto (esq.)", OutsideBoxWideRight: "Aberto (dir.)", OutsideBoxLeftCornerFlag: "Perto da bandeira (esq.)", OutsideBoxRightCornerFlag: "Perto da bandeira (dir.)",
};
// Retângulos aproximados das zonas: [x0, x1, distância do gol 0, distância 1]
const ZONE_RECT = {
  SixYardBox: [-9.16, 9.16, 0, 5.5], PenaltyBoxNearSpot: [-9.16, 9.16, 5.5, 16.5],
  PenaltyBoxLeftClose: [-20.16, -9.16, 0, 8.25], PenaltyBoxRightClose: [9.16, 20.16, 0, 8.25],
  PenaltyBoxLeftCorner: [-20.16, -9.16, 8.25, 16.5], PenaltyBoxRightCorner: [9.16, 20.16, 8.25, 16.5],
  OutsideBoxLeftCentral: [-20.16, 0, 16.5, 30], OutsideBoxRightCentral: [0, 20.16, 16.5, 30], OutsideBoxFarFromGoal: [-20.16, 20.16, 30, 52.5],
  OutsideBoxWideLeft: [-34, -20.16, 16.5, 52.5], OutsideBoxWideRight: [20.16, 34, 16.5, 52.5],
  OutsideBoxLeftCornerFlag: [-34, -20.16, 0, 16.5], OutsideBoxRightCornerFlag: [20.16, 34, 0, 16.5],
};

// Nota 0 = o FM não deu nota (entrou no fim): vira "sem nota".
// Placar corrigido por você: o jogo foi disputado de novo depois de recarregar o save, e o FM já não lista a partida antiga
// para o Radar reler. Vale o placar; o resto (xG, gols, notas) era da versão que não valeu e sai. O original fica no arquivo.
function mtFixed(m) {
  const f = (S.scoreFix || {})[m.day];
  if (!f || f.h == null || f.a == null || (+m.homeScore === +f.h && +m.awayScore === +f.a)) return m;
  return { day: m.day, date: m.date, id: m.id, comp: m.comp, mine: m.mine, home: m.home, away: m.away, homeUid: m.homeUid, awayUid: m.awayUid, homeScore: +f.h, awayScore: +f.a, fixed: true };
}
const mtShown = () => (S.matches || []).filter(m => m.sides || m.fixed);
const mtDay = t => t.closest("[data-mt-day]").dataset.mtDay;
async function mtSaveFix(day, v) {
  const r = await fetch(`/api/kv/placar/set/${encodeURIComponent(day)}/${encodeURIComponent(v ? JSON.stringify(v) : "")}`, { headers: { "X-Radar": "1" } }).catch(() => null);
  if (!r || !r.ok) { flash("Não deu para gravar a correção. Tente de novo."); return; }
  S.scoreFix = { ...(S.scoreFix || {}) }; if (v) S.scoreFix[day] = v; else delete S.scoreFix[day];
  S.matches = cleanMatches(S.matchesRaw || S.matches); mtState().fix = null; render();
}
// true = o clique era da correção de placar
function mtFixClick(t) {
  if (t.closest("[data-mt-fix]")) { mtState().fix = mtDay(t); render(); const i = document.querySelector("[data-mt-fh]"); if (i) i.select(); return true; }
  if (t.closest("[data-mt-fixno]")) { mtState().fix = null; render(); return true; }
  if (t.closest("[data-mt-fixundo]")) { mtSaveFix(mtDay(t), null); return true; }
  if (t.closest("[data-mt-fixok]")) {
    const b = t.closest("[data-mt-day]"), [h, a] = ["fh", "fa"].map(k => b.querySelector(`[data-mt-${k}]`).value.trim());
    if (!/^\d{1,2}$/.test(h) || !/^\d{1,2}$/.test(a)) { flash("Escreva os gols dos dois times."); return true; }
    mtSaveFix(b.dataset.mtDay, { h: +h, a: +a }); return true;
  }
  return false;
}
function mtFixBar(m) {
  if (!m.day) return "";
  if (mtState().fix === m.day) return `<div class="mh-fix" data-mt-day="${esc(m.day)}"><span>Placar certo:</span><label>${esc(nm(m, "home"))} <input data-mt-fh inputmode="numeric" maxlength="2" value="${m.homeScore ?? ""}"></label><i>×</i><label><input data-mt-fa inputmode="numeric" maxlength="2" value="${m.awayScore ?? ""}"> ${esc(nm(m, "away"))}</label>
    <button class="btn sm primary" data-mt-fixok>Salvar</button><button class="btn sm" data-mt-fixno>Cancelar</button></div>`;
  return `<div class="mh-fix" data-mt-day="${esc(m.day)}">${m.fixed ? `<span class="muted">Placar corrigido por você.</span><button class="linklike" data-mt-fix>Mudar</button><button class="linklike" data-mt-fixundo>Desfazer</button>` : `<button class="linklike" data-mt-fix>Placar errado? Corrigir</button>`}</div>`;
}
function cleanMatches(list) {
  if (Array.isArray(list) && !list.some(m => m.fixed)) S.matchesRaw = list;
  // uma partida por data e adversários (leituras antigas gravaram a mesma partida duas vezes)
  const seen = new Map();
  for (const m of list || []) {
    const k = `${m.day || m.date}|${m.home}|${m.away}`, prev = seen.get(k);
    const full = x => /\|\s*\d/.test(String(x.id || ""));
    if (!prev || (!full(prev) && full(m))) seen.set(k, m);
  }
  const out = [...seen.values()].map(mtFixed);
  for (const m of out) for (const sd of Object.values(m.sides || {})) for (const r of sd.lu || []) if (r.rating != null && r.rating <= 0) r.rating = null;
  return out;
}
const x2 = v => v == null ? "–" : (+v).toFixed(2).replace(".", ",");
function mtState() { S.mt = S.mt || { i: 0, side: "mine", pos: "both" }; return S.mt; }
const otherSide = s => s === "home" ? "away" : "home";
const nm = (m, side) => m[side] || (side === "home" ? "Mandante" : "Visitante");

// Campo inteiro deitado, em metros (105 × 68), ataque para a direita.
function pitchH(inner, cls = "") {
  return `<svg class="mpitch ${cls}" viewBox="-2 -2 109 72" role="img">
    <rect x="0" y="0" width="105" height="68" rx="1.2" class="pf"/>
    <g class="pl"><rect x="0" y="0" width="105" height="68" rx="1.2"/><path d="M52.5 0V68"/><circle cx="52.5" cy="34" r="9.15"/>
      <rect x="0" y="13.84" width="16.5" height="40.32"/><rect x="88.5" y="13.84" width="16.5" height="40.32"/>
      <rect x="0" y="24.84" width="5.5" height="18.32"/><rect x="99.5" y="24.84" width="5.5" height="18.32"/></g>
    ${inner}</svg>`;
}
// Campo em pé (celular): ataque para cima.
function pitchV(inner, cls = "") {
  return `<svg class="mpitch v ${cls}" viewBox="-2 -2 72 109" role="img">
    <rect x="0" y="0" width="68" height="105" rx="1.2" class="pf"/>
    <g class="pl"><rect x="0" y="0" width="68" height="105" rx="1.2"/><path d="M0 52.5H68"/><circle cx="34" cy="52.5" r="9.15"/>
      <rect x="13.84" y="0" width="40.32" height="16.5"/><rect x="13.84" y="88.5" width="40.32" height="16.5"/>
      <rect x="24.84" y="0" width="18.32" height="5.5"/><rect x="24.84" y="99.5" width="18.32" height="5.5"/></g>
    ${inner}</svg>`;
}
const PX = y => y + 52.5, PY = x => x + 34;
// posição na tela: deitado (ataque para a direita) ou em pé (ataque para cima)
const toXY = v => v ? (r => [r.x + 34, 52.5 - r.y]) : (r => [r.y + 52.5, r.x + 34]);

// Rede de passes: jogadores na posição média com a bola, linhas pela frequência da tabela de passes.
// Devolve o campo e os destaques (duplas que mais tocaram, quem mais passou).
const sqIdx = uid => { const p = (S.squad || []).find(q => q.uid === uid); return p ? p.idx : null; };
function passNetwork(sd, mineSide, v = false) {
  const P = toXY(v), k = v ? 1.4 : 1;
  const pos = new Map((sd.ai && sd.ai.length ? sd.ai : sd.ac || []).filter(r => r.x != null).map(r => [r.uid, r]));
  const pm = (sd.pm || []).filter(r => pos.has(r.uid));
  if (!pm.length) return { svg: `<p class="note">O FM não trouxe a rede de passes desta partida.</p>`, pairs: [], top: [] };
  const maxP = Math.max(...pm.map(r => r.passes || 0), 1);
  const pair = new Map();
  for (const a of pm) for (const c of a.to || []) {
    if (!pos.has(c.uid) || !c.w) continue;
    const k = [a.uid, c.uid].sort().join("|");
    pair.set(k, (pair.get(k) || 0) + c.w);
  }
  const maxW = Math.max(...pair.values(), .01);
  const ranked = [...pair].sort((a, b) => b[1] - a[1]), strong = new Set(ranked.slice(0, 3).map(x => x[0]));
  const lines = [...pair].sort((a, b) => a[1] - b[1]).map(([key, w]) => {
    const [u1, u2] = key.split("|").map(Number), [ax, ay] = P(pos.get(u1)), [bx, by] = P(pos.get(u2)), A = pos.get(u1), B = pos.get(u2), t = w / maxW;
    return `<line class="${strong.has(key) ? "top" : ""}" x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke-width="${(.3 + t * 1.6).toFixed(2)}" stroke-opacity="${(.18 + t * .62).toFixed(2)}"><title>${esc(A.name)} ↔ ${esc(B.name)}</title></line>`;
  }).join("");
  // rótulos: embaixo do jogador; se bater em outro, tenta em cima, depois à direita e à esquerda
  const placed = [], boxes = pm.map(r => { const [cx, cy] = P(pos.get(r.uid)); return { cx, cy, rr: 1.7 + 1.5 * (r.passes || 0) / maxP }; });
  const hit = b => placed.some(o => Math.abs(o.x - b.x) < (o.w + b.w) / 2 + .4 && Math.abs(o.y - b.y) < 2.7 * k)
    || boxes.some(n => Math.abs(n.cx - b.x) < b.w / 2 + n.rr && Math.abs(n.cy - (b.y - .6 * k)) < n.rr + .9 * k);
  const nodes = pm.map((r, i) => {
    const { cx, cy, rr } = boxes[i], label = shortName(r.name), w = (label.length * .95 + .6) * k;
    const opts = [{ x: cx, y: cy + rr + 2.4 * k }, { x: cx, y: cy - rr - 1 }, { x: cx + rr + .6 + w / 2, y: cy + .7 * k }, { x: cx - rr - .6 - w / 2, y: cy + .7 * k }];
    const pick = opts.find(o => !hit({ x: o.x, y: o.y, w })) || opts[0];
    placed.push({ x: pick.x, y: pick.y, w });
    const idx = mineSide ? sqIdx(r.uid) : null;
    return `<g class="pn${idx != null ? " link" : ""}" ${idx != null ? `data-open="${idx}"` : ""}><circle cx="${cx}" cy="${cy}" r="${rr.toFixed(2)}"><title>${esc(r.name)}: ${r.passes ?? "–"} passes, ${r.pct ?? "–"}% certos</title></circle>
      <text x="${cx}" y="${cy + .75}" class="pn-n">${pos.get(r.uid).num ?? ""}</text><text x="${pick.x.toFixed(2)}" y="${pick.y.toFixed(2)}" class="pn-l">${esc(label)}</text></g>`;
  }).join("");
  const pairs = ranked.slice(0, 3).map(([k]) => k.split("|").map(u => pos.get(+u).name));
  const top = pm.slice().sort((a, b) => (b.passes || 0) - (a.passes || 0)).slice(0, 3);
  const inner = `<g class="pnet">${lines}</g>${nodes}`;
  return { svg: v ? pitchV(inner) : pitchH(inner), pairs, top };
}

// Posição média com e sem a bola, ligadas por uma linha.
function positionsMap(sd, v = false) {
  const P = toXY(v);
  const ai = new Map((sd.ai || []).filter(r => r.x != null).map(r => [r.uid, r])), ao = new Map((sd.ao || []).filter(r => r.x != null).map(r => [r.uid, r]));
  const uids = [...new Set([...ai.keys(), ...ao.keys()])];
  if (!uids.length) return { svg: `<p class="note">Sem posições médias nesta partida.</p>`, txt: "" };
  // nome embaixo do jogador; se bater em outro nome, vai para cima
  const placed = [], lab = (x, y, t) => { const w = t.length * .95 + .6, opts = [y + 4.1, y - 2.6, y + 6.6, y - 5.1];
    const yy = opts.find(v => !placed.some(o => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - v) < 2.2)) ?? opts[0]; placed.push({ x, y: yy, w }); return yy; };
  const g = uids.map(u => {
    const a = ai.get(u), o = ao.get(u), r = a || o;
    return `<g class="pp"><title>${esc(r.name)}${a ? ` · com a bola: ${nf(a.y + 52.5, 0)} m do próprio gol` : ""}${o ? ` · sem a bola: ${nf(o.y + 52.5, 0)} m` : ""}</title>
      ${a && o ? `<line x1="${P(o)[0]}" y1="${P(o)[1]}" x2="${P(a)[0]}" y2="${P(a)[1]}"/>` : ""}
      ${o ? `<circle class="out" cx="${P(o)[0]}" cy="${P(o)[1]}" r="1.9"/>` : ""}
      ${a ? `<circle class="in" cx="${P(a)[0]}" cy="${P(a)[1]}" r="1.9"/><text x="${P(a)[0]}" y="${P(a)[1] + .7}">${r.num ?? ""}</text><text class="pp-l" x="${P(a)[0]}" y="${lab(P(a)[0], P(a)[1], shortName(r.name))}">${esc(shortName(r.name))}</text>` : ""}</g>`;
  }).join("");
  // bloco: média dos jogadores de linha (sem o goleiro, o mais recuado)
  const outfield = m => [...m.values()].sort((a, b) => a.y - b.y).slice(1);
  const mean = (arr, f) => arr.reduce((s, r) => s + f(r), 0) / (arr.length || 1);
  const spread = arr => Math.max(...arr.map(r => r.x)) - Math.min(...arr.map(r => r.x));
  let txt = "";
  if (ai.size > 3 && ao.size > 3) {
    const I = outfield(ai), O = outfield(ao), dy = mean(I, r => r.y) - mean(O, r => r.y), dw = spread(I) - spread(O);
    const lineI = Math.min(...I.map(r => r.y)) + 52.5, lineO = Math.min(...O.map(r => r.y)) + 52.5;
    txt = `Com a bola o time sobe ${nf(Math.abs(dy), 0)} m${dy < 0 ? " a menos" : ""} e ${dw >= 0 ? "abre" : "fecha"} ${nf(Math.abs(dw), 0)} m na largura. A última linha fica a ${nf(lineO, 0)} m do próprio gol sem a bola e a ${nf(lineI, 0)} m com ela.`;
  }
  return { svg: v ? pitchV(g, "pos") : pitchH(g, "pos"), txt };
}

// Mapa de chutes por zona (meio-campo de ataque, gol no topo).
function shotZones(sd, color) {
  const z = (sd.shots || {}).zones || {}, maxXg = Math.max(...Object.values(z).map(v => v.xg || 0), .05);
  const D = 36;   // mostra até 36 m do gol (as zonas mais longe são cortadas)
  const rects = Object.entries(ZONE_RECT).map(([k, [x0, x1, d0, d1]]) => {
    d1 = Math.min(d1, D);
    const v = z[k] || { n: 0, xg: 0 }, t = (v.xg || 0) / maxXg;
    return `<g class="sz"><rect x="${x0 + 34}" y="${d0}" width="${x1 - x0}" height="${d1 - d0}" fill="${color}" fill-opacity="${v.n ? (.1 + .7 * t).toFixed(2) : 0}"><title>${ZONE_PT[k]}: ${v.n} chute${v.n === 1 ? "" : "s"}, xG ${nf(v.xg, 2)}</title></rect>
      ${v.n ? `<text x="${(x0 + x1) / 2 + 34}" y="${(d0 + d1) / 2 + 1}">${v.n}</text>` : ""}</g>`;
  }).join("");
  return `<svg class="mpitch half" viewBox="-1 -2.6 70 ${D + 3.6}" role="img">
    <rect x="0" y="0" width="68" height="${D}" class="pf"/>${rects}
    <g class="pl"><path d="M0 ${D}V0H68V${D}"/><rect x="13.84" y="0" width="40.32" height="16.5"/><rect x="24.84" y="0" width="18.32" height="5.5"/>
      <path d="M26.7 16.5a9.15 9.15 0 0 0 14.6 0"/><path d="M30.34 0v-2h7.32v2" class="goal"/></g></svg>`;
}

// Códigos de PlayerEvents na escalação: 4 amarelo, 5 vermelho, 6 entrou, 7 saiu.
function evIcons(codes) {
  return (codes || []).map(c => c === 4 ? `<i class="cd-y" title="Cartão amarelo"></i>` : c === 5 ? `<i class="cd-r" title="Cartão vermelho"></i>`
    : c === 6 ? `<i class="ev-in" title="Entrou">▲</i>` : c === 7 ? `<i class="ev-out" title="Saiu">▼</i>` : "").join("");
}
// Um item por gol daquele lado. O FM junta os gols do mesmo jogador numa linha só ("5', 42'") e marca pênalti ("pen") e gol contra ("a.g.") à parte.
function goalsOf(sd) {
  return ((sd || {}).ev || []).filter(e => e.type >= 0 && e.type <= 2).flatMap(e => String(e.time || "").replace(/a\.g\.|pen/g, "").split(",").map((t, i) => ({ ...e, time: t.trim(), pen: e.type === 2, og: e.type === 1, ...(i ? { name2: null, uid2: null } : {}) })));
}
const goalTag = g => g.og ? " (contra)" : g.pen ? " (pên.)" : "";
function goalsList(m, side) {
  const ev = goalsOf((m.sides || {})[side]);
  return ev.map(e => `<span class="gl"><b>${esc(e.time || "")}</b> ${esc(shortName(e.name))}${goalTag(e)}${e.name2 ? ` <small>(${esc(shortName(e.name2))})</small>` : ""}</span>`).join("");
}
function cardsLine(m, side) {
  const lu = ((m.sides || {})[side] || {}).lu || [];
  const y = lu.filter(r => (r.ev || []).includes(4)), rd = lu.filter(r => (r.ev || []).includes(5)), subs = lu.filter(r => (r.ev || []).includes(6));
  return [y.length ? `<span><i class="cd-y"></i>${y.map(r => esc(shortName(r.name))).join(", ")}</span>` : "",
    rd.length ? `<span><i class="cd-r"></i>${rd.map(r => esc(shortName(r.name))).join(", ")}</span>` : "",
    subs.length ? `<span>${subs.length} substituiç${subs.length === 1 ? "ão" : "ões"}</span>` : ""].filter(Boolean).join(" · ");
}

// Por que o placar ficou abaixo do xG: pontaria (chutes no alvo) ou o goleiro deles.
// 16 no alvo em 28 finalizações não é "faltou finalizar": é o goleiro adversário pegando.
function finishRead(m, mine) {
  const opp = mine === "home" ? "away" : "home", s = ((m.sides || {})[mine] || {}).shots || {};
  const n = s.ShotAttempts ?? m[mine + "Shots"], on = s.ShotsOnTarget ?? m[mine + "Sot"];
  if (!n || on == null) return "";
  const O = (m.sides || {})[opp] || {}, gkA = (O.ac || []).slice().sort((a, b) => a.y - b.y)[0];
  const gk = gkA ? (O.lu || []).find(r => r.uid === gkA.uid) : null;
  const gkTxt = gk ? `${shortName(gk.name)}${gk.rating ? ` (nota ${r1(gk.rating)})` : ""}` : "";
  const q = s.ExpectedGoals != null ? s.ExpectedGoals / n : null;
  if (on / n >= 0.4) return `Pontaria não faltou: ${on} de ${n} finalizações foram no alvo e pararam no goleiro deles${gkTxt ? `, ${gkTxt}` : ""}.${q != null && q < 0.1 ? ` Eram chutes defensáveis (${x2(q)} de xG por chute): chegue mais perto antes de finalizar.` : " Repita o jogo: com essa produção os gols vêm."}`;
  if (on / n < 0.3) return `Faltou pontaria: só ${on} de ${n} finalizações no alvo.`;
  return `${on} de ${n} finalizações no alvo, pontaria normal${gkTxt ? `; o goleiro deles, ${gkTxt}, fez a diferença` : ""}.`;
}

// Leituras automáticas da partida.
function matchInsights(m, mine, opp) {
  const I = [], M = m.sides[mine], O = m.sides[opp], ms = M.shots || {}, os = O.shots || {};
  const gm = m[mine + "Score"], go = m[opp + "Score"], xm = m[mine + "Xg"], xo = m[opp + "Xg"];
  if (gm != null && xm != null) {
    const res = gm > go ? "Vitória" : gm < go ? "Derrota" : "Empate";
    const fair = (gm - go) * (xm - xo) > 0 || (gm === go && Math.abs(xm - xo) < .4);
    I.push([fair ? "ok" : "warn", `${res} ${fair ? "coerente com o xG" : "contra o que o xG indica"}`,
      `xG ${x2(xm)} × ${x2(xo)}. ${fair ? "O placar refletiu as chances criadas." : gm > go ? "O time aproveitou melhor as chances do que o normal; não conte com isso sempre."
      : gm < go ? `O time criou o suficiente para vencer. ${finishRead(m, mine)}`
      : xm > xo ? `O time criou mais e merecia vencer. ${finishRead(m, mine)}` : "O adversário criou mais; o empate saiu barato."}`]);
  }
  const pm_ = ms.ShotAttempts ? ms.ExpectedGoals / ms.ShotAttempts : null, po_ = os.ShotAttempts ? os.ExpectedGoals / os.ShotAttempts : null;
  if (pm_ != null && po_ != null) { const low = lowShotQ(pm_, po_);
    I.push([low ? "warn" : "ok", `Qualidade das chances: ${x2(pm_)} xG por chute`, `${ms.ShotAttempts} chutes nossos contra ${os.ShotAttempts} deles (${x2(po_)} por chute). ${low ? "Muitos chutes de baixa qualidade: vale trabalhar infiltração e jogadas até a área." : pm_ >= po_ ? "Chances melhores que as deles." : "Qualidade das chances parecida com a deles."}`]); }
  const z = ms.zones || {}, zs = Object.entries(z).filter(([, v]) => v.n), out = zs.filter(([k]) => /^Outside/.test(k)).reduce((a, [, v]) => a + v.n, 0);
  if (ms.ShotAttempts) {
    const big = zs.sort((a, b) => b[1].n - a[1].n)[0];
    const many = out / ms.ShotAttempts > .45;
    // titulares do jogo que chutam muito e têm Remates de Longe baixo: candidatos a "Rematar Menos"
    const lsh = many ? (M.lu || []).map(r => (S.squad || []).find(q => q.uid === r.uid)).filter(q => q && q.group !== "GOL" && attr(q, "LongShots") != null && attr(q, "LongShots") <= 10 && (q.ShotsPer90 || 0) >= 1.5)
      .sort((a, b) => (b.ShotsPer90 || 0) - (a.ShotsPer90 || 0)).slice(0, 3) : [];
    I.push([many ? "warn" : "ok", `${out} de ${ms.ShotAttempts} chutes de fora da área`, `${big ? `A zona mais usada foi ${ZONE_PT[big[0]].toLowerCase()} (${big[1].n} chutes, xG ${nf(big[1].xg, 2)}). ` : ""}${lsh.length ? `No FM: Instruções de Jogador → Remates: Rematar Menos para ${lsh.map(q => `${shortName(q.name)} (Remates de Longe ${attr(q, "LongShots")}, ${nf(q.ShotsPer90, 1)} chutes por jogo)`).join(", ")}.` : many ? "Peça mais toques antes de finalizar: chute de fora quase nunca vira gol." : ""}`]);
  }
  const ft = s => ((s.passThirds || {}).FinalThirdPassesCompleted);
  if (ft(M) != null && ft(O) != null) I.push([ft(M) >= ft(O) ? "ok" : "warn", `Passes no terço final: ${ft(M)} × ${ft(O)}`, ft(M) >= ft(O) ? "O time chegou mais vezes perto da área com a bola." : "O adversário trocou mais passes perto da nossa área."]);
  const lu = (M.lu || []).filter(r => r.rating != null), subs = lu.filter(r => (r.ev || []).includes(6)), starters = lu.filter(r => !(r.ev || []).includes(6));
  if (subs.length && starters.length) {
    const as = subs.reduce((a, r) => a + r.rating, 0) / subs.length, at = starters.reduce((a, r) => a + r.rating, 0) / starters.length;
    I.push([as >= at - .1 ? "ok" : "warn", `Quem entrou: nota ${nf(as, 1)} (titulares ${nf(at, 1)})`, as >= at - .1 ? "As trocas mantiveram o nível." : "Quem entrou rendeu abaixo dos titulares."]);
  }
  const goals = goalsOf(M).filter(e => e.name2);
  if (goals.length) I.push(["ok", "Participação nos gols", goals.map(e => `${shortName(e.name)} (passe de ${shortName(e.name2)})`).join(", ") + "."]);
  return I;
}

function statRows(m) {
  const H = m.sides.home, A = m.sides.away, pt = s => (s.passThirds || {}), po = s => (s.possThirds || {});
  const rows = [
    ["Gols", m.homeScore, m.awayScore, 0], ["xG (gols esperados)", m.homeXg, m.awayXg, 2], ["Chutes", ((m.sides.home || {}).shots || {}).ShotAttempts ?? m.homeShots, ((m.sides.away || {}).shots || {}).ShotAttempts ?? m.awayShots, 0],
    ["No alvo", m.homeSot, m.awaySot, 0], ["Posse de bola (%)", m.homePoss, m.awayPoss, 0],
    ["Passes certos", pt(H).PassCompleted, pt(A).PassCompleted, 0], ["Passes certos no terço final", pt(H).FinalThirdPassesCompleted, pt(A).FinalThirdPassesCompleted, 0],
    ["Posse no terço final (%)", po(H).FinalThirdPossession, po(A).FinalThirdPossession, 0],
  ].filter(r => r[1] != null && r[2] != null);
  return rows.map(([l, h, a, d]) => { const f = v => d === 2 ? x2(v) : nf(v, d); return `<div class="ms-r"><b class="h">${f(h)}</b><span class="ms-l">${l}</span><b class="a">${f(a)}</b>
    <span class="ms-bar"><i class="h" style="flex:${h || 0.0001}"></i><i class="a" style="flex:${a || 0.0001}"></i></span></div>`; }).join("");
}

function ratingsCard(m, side, split) {
  const all = (m.sides[side] || {}).lu || [];
  const lu = all.filter(r => r.rating != null).sort((a, b) => b.rating - a.rating), nr = all.filter(r => r.rating == null);
  if (!lu.length) return "";
  const sq = new Map((S.squad || []).map(p => [p.uid, p]));
  const praise = lu.filter(r => r.rating >= 7.3).slice(0, 3), crit = lu.filter(r => r.rating < 6.5);
  const row = r => { const p = sq.get(r.uid) || { name: r.name, uid: r.uid }; const c = r.rating >= 7.3 ? "var(--green)" : r.rating >= 6.8 ? "var(--lime)" : r.rating >= 6.5 ? "var(--amber)" : "var(--red)";
    return `<${p.idx != null ? `button data-open="${p.idx}"` : "div"} class="rt-r">${face(p, "sm")}<span class="rt-n">${esc(r.name)}${evIcons(r.ev)}${goalsOf(m.sides[side]).filter(e => !e.og && e.uid === r.uid).map(() => `<i class="ev-g" title="Gol">●</i>`).join("")}</span>
      <span class="lvbar"><i style="width:${Math.max(4, (r.rating - 5) / 4 * 100).toFixed(0)}%;background:${c}"></i></span><b>${r.rating.toFixed(1).replace(".", ",")}</b></${p.idx != null ? "button" : "div"}>`; };
  return `<div class="card-plain${split ? " xgr-card" : ""}"><h2 class="card-title">Notas</h2>
    <div class="rt">${lu.map(row).join("")}${nr.map(r => { const p = (S.squad || []).find(q => q.uid === r.uid) || { name: r.name, uid: r.uid };
      return `<div class="rt-r nr">${face(p, "sm")}<span class="rt-n">${esc(r.name)}${evIcons(r.ev)}</span><span class="muted">sem nota (pouco tempo em campo)</span><b>–</b></div>`; }).join("")}</div>
    ${split ? "" : rtTips(m, praise, crit)}</div>`;
}
function rtTips(m, praise, crit) {
  return praise.length || crit.length ? `<div class="tips rt-tips">
      ${praise.length ? `<div class="tip alert renew"><b>Elogie: ${praise.map(r => esc(shortName(r.name))).join(", ")}</b><p>Nota ${praise.map(r => r.rating.toFixed(1).replace(".", ",")).join(" e ")}. Um elogio sobe a moral e a confiança. No FM: ficha do jogador, opção Elogiar.</p></div>` : ""}
      ${crit.length ? `<div class="tip alert sell"><b>Cobre: ${crit.map(r => esc(shortName(r.name))).join(", ")}</b><p>Nota abaixo de 6,5. ${m.comp && /amist|amig/i.test(m.comp) ? "Em amistoso, prefira uma cobrança leve: a moral pesa mais que o resultado." : "Uma cobrança pode reagir; evite com quem já está com moral baixa."} No FM: ficha do jogador, opção Criticar.</p></div>` : ""}
    </div>` : "";
}

// Notas de um jogador nas partidas lidas (lado do seu time), da mais antiga para a mais recente.
function ratingsOf(uid) {
  return (S.matches || []).filter(m => m.sides && m.mine).map(m => {
    const r = ((m.sides[m.mine] || {}).lu || []).find(x => x.uid === uid);
    return r && r.rating != null ? { day: m.day, opp: m.mine === "home" ? m.away : m.home, comp: m.comp, rating: r.rating, ev: r.ev || [], goals: goalsOf(m.sides[m.mine]).filter(e => !e.og && e.uid === uid).length } : null;
  }).filter(Boolean).sort((a, b) => (a.day || "") < (b.day || "") ? -1 : 1);
}
const rt1 = v => v == null ? "–" : v.toFixed(1).replace(".", ",");
const rtColor = v => v >= 7.3 ? "var(--green)" : v >= 6.8 ? "var(--lime)" : v >= 6.5 ? "var(--amber)" : "var(--red)";

function seasonView(all) {
  const st = mtState(), ms = all.filter(m => m.mine && (st.scope !== "oficial" || !/amist|amig/i.test(m.comp || "")));
  const scopeSeg = `<div class="seg" aria-label="Jogos">${[["all", "Todos os jogos"], ["oficial", "Só oficiais"]].map(([k, l]) => `<button data-mt-scope="${k}" class="${(st.scope || "all") === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  if (!ms.length) return `<div class="xi-top" style="margin:0 4px 14px">${scopeSeg}</div>` + stateCard("Sem jogos nesse filtro", "Ainda não há partidas oficiais lidas. Elas entram aqui sozinhas quando a temporada começar.");
  const g = m => ({ f: m[m.mine + "Score"] || 0, a: m[(m.mine === "home" ? "away" : "home") + "Score"] || 0, xf: m[m.mine + "Xg"] || 0, xa: m[(m.mine === "home" ? "away" : "home") + "Xg"] || 0 });
  const rows = ms.map(m => ({ m, ...g(m) })).sort((a, b) => (a.m.day || "") < (b.m.day || "") ? -1 : 1);
  const W = rows.filter(r => r.f > r.a).length, D = rows.filter(r => r.f === r.a).length, Lo = rows.filter(r => r.f < r.a).length;
  // placar corrigido conta em V/E/D e gols, mas não tem xG
  const rx = rows.filter(r => !r.m.fixed), nx = rx.length || 1, sum = (k, L = rows) => L.reduce((a, r) => a + r[k], 0), n = rows.length, over = sum("f", rx) - sum("xf", rx);
  const kp = `<div class="kpis kpis4">
    ${kpi("Jogos", n, `${W}V · ${D}E · ${Lo}D`)}
    ${kpi("Gols", `${sum("f")}<sup> </sup>×<sup> </sup>${sum("a")}`, "feitos × sofridos")}
    ${kpi("xG por jogo", `${nf(sum("xf", rx) / nx, 2)}`, `sofrido ${nf(sum("xa", rx) / nx, 2)}`)}
    ${kpi("Gols − xG", `${over >= 0 ? "+" : "−"}${nf(Math.abs(over), 1)}`, over >= 0 ? "finalizando acima do esperado" : "finalizando abaixo do esperado")}
  </div>`;
  // notas por jogador
  const per = new Map();
  for (const { m } of rx) for (const r of ((m.sides[m.mine] || {}).lu || [])) {
    if (r.rating == null) continue;
    const t = per.get(r.uid) || { uid: r.uid, name: r.name, list: [], goals: 0, ass: 0, starts: 0 };
    t.list.push(r.rating); if (!(r.ev || []).includes(6)) t.starts++;
    t.goals += goalsOf(m.sides[m.mine]).filter(e => !e.og && e.uid === r.uid).length;
    t.ass += goalsOf(m.sides[m.mine]).filter(e => e.uid2 === r.uid).length;
    per.set(r.uid, t);
  }
  // xG feito e sofrido por jogo
  const mx = Math.max(...rows.map(r => Math.max(r.xf, r.xa)), 1);
  const chart = `<div class="card-plain xgr-card"><h2 class="card-title">xG feito e sofrido, jogo a jogo</h2>
    <div class="xgr">${rx.slice(-Math.max(10, per.size)).reverse().map(r => { const o = r.m.mine === "home" ? "away" : "home"; return `<div class="xgr-r" title="${esc(r.m[o])}: ${r.f}×${r.a}, xG ${nf(r.xf, 2)} × ${nf(r.xa, 2)}">
      ${crest(r.m[o + "Uid"], "xs")}<span class="xgr-n"><b>${esc(r.m[o] || "")}</b><small>${esc([r.m.day ? fmtD(r.m.day).slice(0, 5) : "", compPt(r.m.comp)].filter(Boolean).join(" · "))}</small></span>
      <b class="xgr-s ${r.f > r.a ? "w" : r.f < r.a ? "l" : "d"}">${r.f}×${r.a}</b>
      <span class="xgr-b"><span><i style="width:${(100 * r.xf / mx).toFixed(1)}%"></i><small>${rt1(r.xf)}</small></span><span class="a"><i style="width:${(100 * r.xa / mx).toFixed(1)}%"></i><small>${rt1(r.xa)}</small></span></span></div>`; }).join("")}</div>
    <div class="legend"><span><i class="lg" style="background:var(--blue)"></i>xG feito</span><span><i class="lg" style="background:var(--red);opacity:.75"></i>xG sofrido</span></div></div>`;
  const pl = [...per.values()].map(t => ({ ...t, avg: t.list.reduce((a, b) => a + b, 0) / t.list.length })).sort((a, b) => b.avg - a.avg);
  const sqm = new Map((S.squad || []).map(p => [p.uid, p]));
  const table = `<div class="card-plain"><h2 class="card-title">Notas na temporada</h2>
    <div class="ev wide sn"><div class="ev-h"><span>Jogador</span><span>Média</span><span>Jogos</span><span>Gols · assist.</span><span>Últimos jogos</span></div>
    ${pl.map(t => { const p = sqm.get(t.uid) || { name: t.name, uid: t.uid }; return `<${p.idx != null ? `button data-open="${p.idx}"` : "div"} class="ev-r">
      <span class="ft-p">${face(p, "sm")}<span><b>${esc(t.name)}</b><small>${esc(posLbl(p))}</small></span></span>
      <span><span class="lvchip" style="--c:${rtColor(t.avg)}">${rt1(t.avg)}</span></span>
      <span>${t.list.length}${t.starts < t.list.length ? ` <small class="muted">(${t.list.length - t.starts} saindo do banco)</small>` : ""}</span>
      <span>${t.goals} · ${t.ass}</span>
      <span class="rt-chips">${t.list.slice(-5).map(v => `<i style="--c:${rtColor(v)}">${rt1(v)}</i>`).join("")}</span></${p.idx != null ? "button" : "div"}>`; }).join("")}</div>
    <p class="note">Média das notas do FM em ${n} jogo${n === 1 ? "" : "s"}. ${n < 5 ? "Com poucos jogos a média ainda oscila bastante." : ""}</p></div>`;
  return `<div class="xi-top" style="margin:0 4px 14px">${scopeSeg}</div>${kp}<div class="fin-grid" style="margin-top:16px">${table}${chart}</div>`;
}

function pageMatches() {
  squadPrepared();   // ids do elenco (clique abre a ficha)
  const head = `<section class="hero"><div>${hero("partidas", "Análise de cada partida do seu time com os dados do próprio FM: xG, chutes por zona, rede de passes, posição média e notas.")}</div></section>`;
  const ms = mtShown();
  if (!ms.length) return head + stateCard("Nenhuma partida lida ainda", "Jogue uma partida (pode ser amistoso). O Radar lê a análise sozinho quando o jogo termina.");
  const st = mtState();
  const views = `<div class="seg mt-views" aria-label="Ver">${[["match", "Partida"], ["season", "Temporada"]].map(([k, l]) => `<button data-mt-view="${k}" class="${(st.view || "match") === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  if (st.view === "season") return head + views + seasonView(ms);
  const m = ms[Math.min(st.i, ms.length - 1)];
  const mine = m.mine || "home", opp = otherSide(mine), side = st.side === "opp" ? opp : mine;
  const date = m.day ? fmtD(m.day) : "";
  const res = m.mine ? (m[mine + "Score"] > m[opp + "Score"] ? "Vitória" : m[mine + "Score"] < m[opp + "Score"] ? "Derrota" : "Empate") : "";
  const pick = ms.length > 1 ? matchPicker(ms, st.i) : "";
  const header = `<div class="card-plain mh">
    <div class="mh-t"><span class="mh-team">${crest(m.homeUid, "lg")}<b>${esc(nm(m, "home"))}</b></span>
      <span class="mh-score">${m.homeScore ?? "–"}<i>×</i>${m.awayScore ?? "–"}</span>
      <span class="mh-team a"><b>${esc(nm(m, "away"))}</b>${crest(m.awayUid, "lg")}</span></div>
    ${mtFixBar(m)}
    <div class="mh-g"><span class="h"><span class="mob">${crest(m.homeUid, "xs")}</span>${goalsList(m, "home")}</span><span class="a"><span class="mob">${crest(m.awayUid, "xs")}</span>${goalsList(m, "away")}</span></div>
    <div class="mh-sub">${[res, compPt(m.comp), date].filter(Boolean).map(esc).join(" · ")}${m.fixed ? "" : ` · xG ${x2(m.homeXg)} × ${x2(m.awayXg)}`}</div>
    <div class="mh-c"><span class="h">${cardsLine(m, "home")}</span><span class="a">${cardsLine(m, "away")}</span></div>
    ${m.summary ? `<p class="mh-sum"><small>Leitura do FM sobre as zonas de ação</small>${esc(m.summary.trim().replace(/\s*\n+\s*/g, " "))}</p>` : ""}</div>`;
  if (m.fixed) return `${head}${views}${pick}${header}<p class="note" style="margin:14px 8px 0">O Radar tinha lido outra versão deste jogo (acontece quando o save é recarregado e a partida é disputada de novo). Os gols, o xG e as notas eram daquela versão e saíram das contas. O placar conta em vitórias, derrotas e gols.</p>`;
  const stats = `<div class="card-plain"><h2 class="card-title">Números da partida</h2>
    <div class="ms-h"><span>${esc(nm(m, "home"))}</span><span>${esc(nm(m, "away"))}</span></div>${statRows(m)}</div>`;
  const seg = `<div class="seg" aria-label="Time">${[["mine", nm(m, mine)], ["opp", nm(m, opp)]].map(([k, l]) => `<button data-mt-side="${k}" class="${st.side === k ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`;
  const sd = m.sides[side] || {};
  const pos = positionsMap(sd), pn = passNetwork(sd, side === mine), posV = positionsMap(sd, true), pnV = passNetwork(sd, side === mine, true);
  const net = `<div class="card-plain"><div class="xi-top"><h2 class="card-title">Rede de passes</h2>${seg}</div>
    <div class="pitch-h">${pn.svg}</div><div class="pitch-v">${pnV.svg}</div>
    ${pn.pairs.length ? `<div class="pn-hi"><div><small>Duplas que mais tocaram</small>${pn.pairs.map(([a, b]) => `<span>${esc(shortName(a))} ↔ ${esc(shortName(b))}</span>`).join("")}</div>
      <div><small>Quem mais passou</small>${pn.top.map(r => `<span>${esc(shortName(r.name))} <b>${r.passes ?? "–"}</b> <small>${r.pct ?? "–"}% certos</small></span>`).join("")}</div></div>` : ""}
    <p class="note">Cada jogador na posição média com a bola; o tamanho mostra quantos passes deu e a linha, quanto as duplas trocaram passes. As três linhas mais fortes ficam em destaque. Passe o mouse para ver os números${side === mine ? " ou clique para abrir a ficha" : ""}. <span class="pitch-h">Ataque para a direita.</span><span class="pitch-v">Ataque para cima.</span></p></div>`;
  const thirds = s => { const p = m.sides[s].possThirds || {}, t = (p.DefensiveThirdPossession || 0) + (p.MiddleThirdPossession || 0) + (p.FinalThirdPossession || 0) || 1;
    return `<div class="th-r"><span>${esc(nm(m, s))}</span><span class="th-bar">${[["DefensiveThirdPossession", "defesa"], ["MiddleThirdPossession", "meio"], ["FinalThirdPossession", "ataque"]].map(([k, l]) => `<i style="flex:${p[k] || 0}" title="${l}: ${p[k] ?? 0}%">${Math.round(100 * (p[k] || 0) / t)}%</i>`).join("")}</span></div>`; };
  const posCard = `<div class="card-plain"><div class="xi-top"><h2 class="card-title">Posição média</h2>${seg}</div>
    <div class="pitch-h">${pos.svg}</div><div class="pitch-v">${posV.svg}</div>
    <div class="legend"><span><i class="lg in"></i>Com a bola</span><span><i class="lg out"></i>Sem a bola</span></div>
    ${pos.txt ? `<p class="note">${esc(pos.txt)}</p>` : ""}
    <h3 class="sub-title">Onde cada time teve a bola</h3>${thirds(mine)}${thirds(opp)}
    <p class="note">Parte da posse de cada time no próprio terço defensivo, no meio e no terço de ataque.</p></div>`;
  const sh = s => { const x = m.sides[s].shots || {}; return `<div class="sz-c"><div class="sz-h">${crest(m[s + "Uid"], "xs")}<b>${esc(nm(m, s))}</b><span class="muted">${x.ShotAttempts ?? 0} chutes · ${x.ShotsOnTarget ?? 0} no alvo · xG ${x2(x.ExpectedGoals)}</span></div>
    ${shotZones(m.sides[s], s === mine ? "var(--blue)" : "var(--red)")}</div>`; };
  const shots = `<div class="card-plain"><h2 class="card-title">Chutes por zona</h2>
    <div class="sz-g">${sh(mine)}${sh(opp)}</div>
    <p class="note">Cor mais forte = mais xG saindo daquela zona; o número é a quantidade de chutes. O FM agrupa os chutes por zona; os contornos são aproximados.</p></div>`;
  const ins = matchInsights(m, mine, opp);
  const insCard = ins.length ? `<div class="card-plain tips"><h2 class="card-title">O que a partida diz</h2>
    ${ins.map(([k, t, d]) => `<div class="tip alert ${k === "warn" ? "" : "renew"}"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("")}</div>` : "";
  // amistoso antigo: o FM já apagou passes, posições e zonas. Sem mapas, e a conversa com o elenco vai para a coluna dos números.
  const bare = ![mine, opp].some(s => ["pm", "ac", "ai"].some(k => ((m.sides[s] || {})[k] || []).length));
  if (bare) {
    const lu = ((m.sides[mine] || {}).lu || []).filter(r => r.rating != null).sort((a, b) => b.rating - a.rating);
    const talk = rtTips(m, lu.filter(r => r.rating >= 7.3).slice(0, 3), lu.filter(r => r.rating < 6.5));
    return `${head}${views}${pick}${header}<div class="pm-wrap">${postMatchCard(m)}</div>
    <div class="fin-grid"><div class="stack">${stats}${insCard}${talk ? `<div class="card-plain"><h2 class="card-title">Conversa com o elenco</h2>${talk}</div>` : ""}</div>${ratingsCard(m, mine, true)}</div>
    <p class="note" style="margin:14px 8px 0">Sem rede de passes, posição média e chutes por zona: o FM já não guardava esses dados quando o Radar recuperou este jogo.</p>`;
  }
  return `${head}${views}${pick}${header}<div class="pm-wrap">${postMatchCard(m)}</div>
    <div class="fin-grid"><div class="stack">${stats}${insCard}</div>${ratingsCard(m, mine)}</div>
    ${foldSec("pt-maps", "Mapas da partida", `<div class="fin-grid b">${net}${posCard}</div><div style="margin-top:16px">${shots}</div>`, "rede de passes, posição média e chutes por zona")}`;
}

// Lista de partidas: abre, filtra (busca e competição), anda com as setas e fecha com Esc ou clique fora
function mtClose(pop) { pop.hidden = true; const b = pop.previousElementSibling; if (b) b.setAttribute("aria-expanded", "false"); }
function mtOpen(pop) {
  pop.hidden = false; pop.previousElementSibling.setAttribute("aria-expanded", "true");
  const on = pop.querySelector(".mt-row.on"); if (on) on.scrollIntoView({ block: "nearest" });
  (pop.querySelector("[data-mt-q]") || on || pop.querySelector(".mt-row")).focus();
}
function mtFilter(pop) {
  const q = fold((pop.querySelector("[data-mt-q]") || {}).value || "").trim().split(/\s+/).filter(Boolean), c = pop.dataset.c || "";
  let n = 0;
  for (const r of pop.querySelectorAll(".mt-row")) { const ok = (!c || r.dataset.mtC === c) && q.every(t => r.dataset.mtK.includes(t)); r.hidden = !ok; n += ok; }
  const filtered = q.length || c;
  pop.querySelectorAll(".mt-m").forEach(m => { m.hidden = !!filtered; });
  pop.querySelector(".mt-none").hidden = n > 0;
}
document.addEventListener("click", e => {
  const t = e.target, btn = t.closest("[data-mt-open]");
  for (const p of document.querySelectorAll(".mt-pop:not([hidden])")) if (!p.contains(t) && p.previousElementSibling !== btn) mtClose(p);
  if (btn) { const pop = btn.nextElementSibling; if (pop.hidden) mtOpen(pop); else mtClose(pop); return; }
  const chip = t.closest("[data-mt-chip]");
  if (chip) { const pop = chip.closest(".mt-pop"); pop.dataset.c = chip.dataset.mtChip; pop.querySelectorAll("[data-mt-chip]").forEach(x => x.setAttribute("aria-pressed", String(x === chip))); mtFilter(pop); }
});
document.addEventListener("input", e => { const q = e.target.closest && e.target.closest("[data-mt-q]"); if (q) mtFilter(q.closest(".mt-pop")); });
document.addEventListener("keydown", e => {
  const wrap = e.target.closest && e.target.closest(".mt-pick"); if (!wrap) return;
  const pop = wrap.querySelector(".mt-pop");
  if (e.key === "Escape" && !pop.hidden) { e.preventDefault(); mtClose(pop); wrap.querySelector("[data-mt-open]").focus(); }
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault(); if (pop.hidden) { mtOpen(pop); return; }
    const rows = [...pop.querySelectorAll(".mt-row")].filter(r => !r.hidden); if (!rows.length) return;
    const i = rows.indexOf(document.activeElement), d = e.key === "ArrowDown" ? 1 : -1;
    rows[i < 0 ? (d > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, i + d))].focus();
  } else if (e.key === "Enter" && e.target.matches("[data-mt-q]")) { const r = [...pop.querySelectorAll(".mt-row")].find(x => !x.hidden); if (r) { e.preventDefault(); r.click(); } }
});

// Seletor de partidas: setas, lista própria (escudo, placar, xG, busca e competição) e a forma recente. Mesmo tamanho com 2 ou 200 jogos.
function matchPicker(ms, cur) {
  const res = x => { const a = x[x.mine + "Score"], b = x[otherSide(x.mine) + "Score"]; return a == null || b == null ? "" : a > b ? "V" : a < b ? "D" : "E"; };
  const label = x => `${x.day ? fmtD(x.day) : ""} · ${x.mine === "away" ? "fora, " : ""}${x.mine === "home" ? x.away : x.home} ${x[x.mine + "Score"] ?? ""}×${x[otherSide(x.mine) + "Score"] ?? ""}`;
  const opp = x => x.mine === "home" ? x.away : x.home, os = x => otherSide(x.mine);
  const sc = x => `${x[x.mine + "Score"] ?? ""}×${x[os(x) + "Score"] ?? ""}`, cp = x => compPt(x.comp) || "Outras";
  const comps = [...new Set(ms.map(cp))], c = ms[cur];
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  let lastM = "";
  const rows = ms.map((x, i) => {
    const d = x.day ? new Date(x.day + "T12:00:00") : null, mk = d ? `${MES[d.getMonth()]} ${d.getFullYear()}` : "";
    const head = mk && mk !== lastM ? `<div class="mt-m">${mk}</div>` : ""; lastM = mk || lastM;
    return `${head}<button type="button" role="option" class="mt-row${i === cur ? " on" : ""}" aria-selected="${i === cur}" data-mt-i="${i}" data-mt-c="${esc(cp(x))}" data-mt-k="${esc(fold(`${opp(x)} ${cp(x)} ${x.mine === "home" ? "casa" : "fora"}`))}">
      <span class="fr ${res(x)}">${res(x) || "–"}</span>
      <span class="mt-d">${d ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}` : ""}<small>${d ? ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()] : ""}</small></span>
      <span class="mt-o">${crest(x[os(x) + "Uid"], "xs")}<span><b>${esc(opp(x))}</b><small>${x.mine === "home" ? "Casa" : "Fora"} · ${esc(cp(x))}</small></span></span>
      <span class="mt-sx"><b>${sc(x)}</b><small>${x.fixed ? "corrigido" : `xG ${x2(x[x.mine + "Xg"] || 0)} × ${x2(x[os(x) + "Xg"] || 0)}`}</small></span></button>`;
  }).join("");
  const pickHtml = `<div class="mt-pick">
    <button type="button" class="mt-cur" data-mt-open aria-haspopup="listbox" aria-expanded="false" aria-label="Escolher partida: ${esc(label(c))}">
      <span class="fr ${res(c)}">${res(c) || "–"}</span>
      <span class="mt-o">${crest(c[os(c) + "Uid"], "xs")}<span><b>${esc(opp(c))} ${sc(c)}</b><small>${c.day ? fmtD(c.day) : ""} · ${c.mine === "home" ? "Casa" : "Fora"} · ${esc(cp(c))}</small></span></span><svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"><path d="M6 9l6 6 6-6"/></svg></button>
    <div class="mt-pop" hidden>
      ${ms.length > 6 || comps.length > 1 ? `<div class="mt-pop-h">${ms.length > 6 ? `<input type="search" data-mt-q placeholder="Buscar adversário ou competição" aria-label="Buscar partida">` : ""}
        ${comps.length > 1 ? `<div class="mt-chips"><button type="button" class="chip-toggle" data-mt-chip="" aria-pressed="true">Todas (${ms.length})</button>${comps.map(k => `<button type="button" class="chip-toggle" data-mt-chip="${esc(k)}" aria-pressed="false">${esc(k)} (${ms.filter(x => cp(x) === k).length})</button>`).join("")}</div>` : ""}</div>` : ""}
      <div class="mt-list" role="listbox" aria-label="Partidas lidas">${rows}<p class="mt-none" hidden>Nenhuma partida com esse nome.</p></div>
    </div></div>`;
  const older = Math.min(cur + 1, ms.length - 1), newer = Math.max(cur - 1, 0);
  const form = ms.slice(0, 10).map((x, i) => [x, i]).reverse();
  return `<div class="mt-nav">
    <button class="round sm" data-mt-i="${older}" ${cur >= ms.length - 1 ? "disabled" : ""} aria-label="Partida anterior"><svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"><path d="M15 6l-6 6 6 6"/></svg></button>
    ${pickHtml}
    <button class="round sm" data-mt-i="${newer}" ${cur <= 0 ? "disabled" : ""} aria-label="Próxima partida"><svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"><path d="M9 6l6 6-6 6"/></svg></button>
    <i class="mt-br"></i>
    <span class="mt-form" aria-label="Últimos resultados, do mais antigo ao mais recente">${form.map(([x, i]) => `<button data-mt-i="${i}" class="fr ${res(x)}${i === cur ? " on" : ""}" title="${esc(label(x))}">${res(x) || "–"}</button>`).join("")}</span>
    <span class="muted mt-n">${ms.length} partidas lidas</span></div>`;
}
