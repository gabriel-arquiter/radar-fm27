// ---------- Imagem do pós-jogo para o WhatsApp ----------
// Escudos e placar com os gols, veredito, números lado a lado, o que a partida diz, destaques com foto e o plano × jogo.
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

async function matchImage(m) {
  await document.fonts.ready;
  const mine = m.mine || "home", opp = otherSide(mine);
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const BLUE = css("--blue") || "#2563eb", RED = css("--red") || "#e5484d", GREEN = css("--green") || "#12a150", AMBER = css("--amber") || "#c98a06";
  const sideColor = s => s === mine ? BLUE : RED;
  const W = 1080, P = 64, c = document.createElement("canvas"); c.width = W; c.height = 4200;
  const x = c.getContext("2d"), F = (w, z) => `${w} ${z}px Geist, system-ui, sans-serif`;
  const wrap = (t, font, max) => {
    x.font = font; const out = []; let cur = "";
    for (const w of String(t).split(" ")) { const n = cur ? cur + " " + w : w; if (x.measureText(n).width > max && cur) { out.push(cur); cur = w; } else cur = n; }
    if (cur) out.push(cur); return out;
  };
  const text = (t, X, Y, font, color, align = "left") => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(t, X, Y); x.textAlign = "left"; };
  const box = (X, Y, w, h, r, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); };
  const [cH, cA] = await Promise.all([loadImg(`/img/club/${m.homeUid}`), loadImg(`/img/club/${m.awayUid}`)]);
  x.fillStyle = "#eceef2"; x.fillRect(0, 0, W, c.height);

  // cabeçalho: competição, escudos e placar
  let y = 100;
  text(`${m.comp || "Partida"} · ${m.day ? fmtD(m.day) : ""}`.toUpperCase(), W / 2, y, F(600, 24), BLUE, "center");
  y += 40;
  const crestAt = (img, cx, name) => {
    if (img) { const s = 150, k = Math.min(s / img.width, s / img.height); x.drawImage(img, cx - img.width * k / 2, y + (s - img.height * k) / 2, img.width * k, img.height * k); }
    else { box(cx - 70, y + 5, 140, 140, 40, "#e3e6ec"); text(name.slice(0, 2).toUpperCase(), cx, y + 95, F(650, 48), "#6b7280", "center"); }
    wrap(name, F(650, 34), 300).slice(0, 2).forEach((l, i) => text(l, cx, y + 200 + i * 40, F(650, 34), "#141823", "center"));
  };
  crestAt(cH, 210, nm(m, "home")); crestAt(cA, W - 210, nm(m, "away"));
  text(`${m.homeScore ?? "–"}`, W / 2 - 72, y + 120, F(650, 120), "#141823", "center");
  text("×", W / 2, y + 106, F(400, 56), "#9aa1ae", "center");
  text(`${m.awayScore ?? "–"}`, W / 2 + 72, y + 120, F(650, 120), "#141823", "center");
  y += 250;
  const goals = s => ((m.sides[s] || {}).ev || []).filter(e => e.type === 0).map(e => `${e.time || ""} ${shortName(e.name)}`);
  const gH = goals("home"), gA = goals("away");
  for (let i = 0; i < Math.max(gH.length, gA.length); i++) {
    y += 36;
    if (gH[i]) text(gH[i], 210, y, F(500, 26), "#4b5263", "center");
    if (gA[i]) text(gA[i], W - 210, y, F(500, 26), "#4b5263", "center");
  }

  // veredito
  const R = m.mine ? postMatch(m) : null;
  if (R) {
    y += 44;
    const vc = R.verdict[1] === "good" ? GREEN : R.verdict[1] === "bad" ? RED : R.verdict[1] === "warn" ? AMBER : "#9aa1ae";
    box(P, y, W - 2 * P, 96, 24, "#fff"); box(P, y, 10, 96, 5, vc);
    text(R.verdict[0], P + 36, y + 42, F(650, 30), "#141823");
    text(R.verdict[2], P + 36, y + 78, F(400, 24), "#4b5263");
    y += 96;
  }

  // números lado a lado
  const H_ = m.sides.home || {}, A_ = m.sides.away || {}, pt = s => s.passThirds || {};
  const rows = [["xG", m.homeXg, m.awayXg, 2], ["Chutes", m.homeShots, m.awayShots, 0], ["No alvo", m.homeSot, m.awaySot, 0], ["Posse (%)", m.homePoss, m.awayPoss, 0],
    ["Passes certos", pt(H_).PassCompleted, pt(A_).PassCompleted, 0], ["Passes no terço final", pt(H_).FinalThirdPassesCompleted, pt(A_).FinalThirdPassesCompleted, 0]]
    .filter(r => r[1] != null && r[2] != null);
  if (rows.length) {
    y += 28; const top = y, hh = 96 + rows.length * 74;
    box(P, y, W - 2 * P, hh, 28, "#fff");
    text("Números da partida", P + 36, y + 60, F(650, 30), "#141823");
    y += 84;
    for (const [l, h, a, d] of rows) {
      const f = v => d === 2 ? x2(v) : nf(v, d); y += 36;
      text(f(h), P + 36, y, F(650, 28), "#141823"); text(l, W / 2, y - 2, F(500, 22), "#6b7280", "center"); text(f(a), W - P - 36, y, F(650, 28), "#141823", "right");
      const bw = W - 2 * P - 72, t = (h || 0) + (a || 0) || 1, hw = Math.max(6, bw * (h || 0) / t - 4);
      box(P + 36, y + 14, hw, 10, 5, sideColor("home")); box(P + 36 + hw + 8, y + 14, Math.max(6, bw - hw - 8), 10, 5, sideColor("away"));
      y += 38;
    }
    y = top + hh;
  }

  // o que a partida diz
  const ins = matchInsights(m, mine, opp).filter(i => !/^(Vitória|Derrota|Empate)/.test(i[1])).slice(0, 4);
  if (ins.length) {
    y += 28; const top = y;
    const L = ins.map(([k, t, d]) => ({ k, t: wrap(t, F(600, 26), W - 2 * P - 110), d: wrap(d || "", F(400, 23), W - 2 * P - 110) }));
    const hh = 100 + L.reduce((s, l) => s + l.t.length * 34 + l.d.length * 30 + 22, 0);
    box(P, y, W - 2 * P, hh, 28, "#fff");
    text("O que a partida diz", P + 36, y + 60, F(650, 30), "#141823");
    y += 76;
    for (const l of L) {
      y += 22; box(P + 36, y + 8, 6, l.t.length * 34 + l.d.length * 30 - 4, 3, l.k === "warn" ? AMBER : GREEN);
      l.t.forEach(t => { y += 34; text(t, P + 60, y, F(600, 26), "#141823"); });
      l.d.forEach(t => { y += 30; text(t, P + 60, y, F(400, 23), "#4b5263"); });
    }
    y = top + hh;
  }

  // destaques com foto
  const best = ((m.sides[mine] || {}).lu || []).filter(r => r.rating != null).sort((a, b) => b.rating - a.rating).slice(0, 3);
  if (best.length) {
    y += 28; box(P, y, W - 2 * P, 310, 28, "#fff");
    text("Destaques do seu time", P + 36, y + 60, F(650, 30), "#141823");
    const faces = await Promise.all(best.map(r => loadImg(`/img/face/${r.uid}`)));
    const cw = (W - 2 * P) / 3;
    best.forEach((r, i) => {
      const cx = P + cw * i + cw / 2, cy = y + 160, rad = 54;
      x.save(); x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fillStyle = "#eef0f4"; x.fill(); x.clip();
      if (faces[i]) { const k = Math.max(2 * rad / faces[i].width, 2 * rad / faces[i].height); x.drawImage(faces[i], cx - faces[i].width * k / 2, cy - rad, faces[i].width * k, faces[i].height * k); }
      else text(r.name.split(" ").map(w => w[0]).slice(0, 2).join(""), cx, cy + 12, F(650, 32), "#6b7280", "center");
      x.restore();
      const rc = r.rating >= 7.5 ? GREEN : r.rating >= 7 ? "#5aa83a" : AMBER;
      box(cx + 24, cy + 22, 74, 42, 21, rc); text(nf(r.rating, 1), cx + 61, cy + 52, F(650, 25), "#fff", "center");
      text(shortName(r.name), cx, cy + 104, F(600, 26), "#141823", "center");
    });
    y += 310;
  }

  // plano × jogo
  if (R && R.P) {
    y += 28;
    const ls = R.lessons.slice(0, 3).map(l => wrap(l, F(400, 24), W - 2 * P - 100));
    const hh = 150 + ls.reduce((s, l) => s + l.length * 32 + 12, 0);
    box(P, y, W - 2 * P, hh, 28, "#fff");
    text("Plano × jogo", P + 36, y + 60, F(650, 30), "#141823");
    text(`${R.kept.length}/${R.P.xi.length} titulares do plano · ${R.subsDone.length}/${R.P.subs.length} trocas · ${R.P.mentality || ""}`, P + 36, y + 100, F(500, 23), "#6b7280");
    let yy = y + 112;
    for (const L of ls) { yy += 12; L.forEach((l, i) => { yy += 32; if (!i) { x.fillStyle = BLUE; x.beginPath(); x.arc(P + 44, yy - 8, 5, 0, 7); x.fill(); } text(l, P + 60, yy, F(400, 24), "#2b3140"); }); }
    y += hh;
  }

  y += 70; text("Radar FM27 · analista de desempenho", W / 2, y, F(500, 22), "#9aa1ae", "center"); y += 50;
  const out = document.createElement("canvas"); out.width = W; out.height = y; out.getContext("2d").drawImage(c, 0, 0);
  await deliverCanvas(out, `pos-jogo-${(m.day || "").replace(/-/g, "")}`);
}
