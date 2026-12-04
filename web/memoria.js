// ===== Memória de cada adversário =====
// Tudo o que já aconteceu contra este time, das partidas que o Radar leu (ficam guardadas no PC, sem limite):
// retrospecto, o último jogo, quem marcou contra você, de onde eles finalizaram, quem rendeu do seu lado,
// o que o Radar previu e a lição para o próximo encontro.

function rvMatches(name) {
  if (!name) return [];
  return (S.matches || []).filter(m => m.mine && m.sides && (m.home === name || m.away === name)).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : 0);
}

function rvMemory(name) {
  const ms = rvMatches(name); if (!ms.length) return null;
  const rows = ms.map(m => {
    const me = m.mine, op = me === "home" ? "away" : "home", sd = m.sides || {};
    return { m, gf: m[me + "Score"] ?? 0, ga: m[op + "Score"] ?? 0, xf: m[me + "Xg"] || 0, xa: m[op + "Xg"] || 0, mine: sd[me] || {}, them: sd[op] || {}, S2: pmShots(sd[op]) };
  });
  const n = rows.length, w = rows.filter(r => r.gf > r.ga).length, d = rows.filter(r => r.gf === r.ga).length, l = n - w - d;
  const sum = k => rows.reduce((s, r) => s + r[k], 0);
  // quem marcou contra você (nome pelo time titular deles)
  const sc = new Map();
  for (const r of rows) for (const e of (r.them.ev || []).filter(e => e.type === 0)) {
    const lu = (r.them.lu || []).find(x => x.uid === e.uid); const k = e.uid ?? (lu && lu.name); if (k == null) continue;
    const c = sc.get(k) || { name: lu ? lu.name : "?", n: 0 }; c.n++; if (lu) c.name = lu.name; sc.set(k, c);
  }
  const scorers = [...sc.values()].sort((a, b) => b.n - a.n);
  // os melhores deles por nota média (pelo menos 1 jogo)
  const th = new Map();
  for (const r of rows) for (const x of r.them.lu || []) { if (x.rating == null) continue; const c = th.get(x.uid) || { name: x.name, rs: [] }; c.rs.push(x.rating); th.set(x.uid, c); }
  const theirBest = [...th.values()].map(c => ({ ...c, avg: c.rs.reduce((a, b) => a + b, 0) / c.rs.length })).filter(c => c.avg >= 7.2).sort((a, b) => b.avg - a.avg).slice(0, 2);
  // do seu lado: quem rende contra eles
  const mi = new Map();
  for (const r of rows) for (const x of r.mine.lu || []) { if (x.rating == null) continue; const c = mi.get(x.uid) || { uid: x.uid, name: x.name, rs: [] }; c.rs.push(x.rating); mi.set(x.uid, c); }
  const myBest = [...mi.values()].map(c => ({ ...c, avg: c.rs.reduce((a, b) => a + b, 0) / c.rs.length })).filter(c => c.avg >= 7).sort((a, b) => b.avg - a.avg).slice(0, 2);
  // de onde eles finalizaram (todas as partidas)
  const box = rows.reduce((s, r) => s + r.S2.box, 0), tot = rows.reduce((s, r) => s + r.S2.tot, 0);
  const last = rows[0];
  let pr = null; try { pr = predScore().find(x => x.m === last.m) || null; } catch { }
  // a lição: o que muda para o próximo encontro
  const lessons = [];
  if (sum("xa") > sum("xf") * 1.3 && sum("xa") - sum("xf") >= .6) lessons.push(["bad", "Eles te dominaram", `Criaram xG ${x2(sum("xa") / n)} por jogo contra ${x2(sum("xf") / n)} seu. Comece mais compacto e saia em velocidade.`]);
  else if (sum("xf") > sum("xa") * 1.3 && sum("gf") <= sum("ga")) lessons.push(["warn", "Você foi melhor e não ganhou", `xG ${x2(sum("xf") / n)} × ${x2(sum("xa") / n)} por jogo e o placar não acompanhou. Mantenha o plano; o detalhe é a finalização.`]);
  else if (sum("xf") > sum("xa") * 1.3) lessons.push(["pro", "O plano funcionou", `Você criou mais (xG ${x2(sum("xf") / n)} × ${x2(sum("xa") / n)} por jogo). Repita a abordagem.`]);
  if (tot >= 6 && box / tot >= .6) lessons.push(["warn", "Eles chegam na área", `${box} das ${tot} finalizações deles saíram de dentro da área. Linha defensiva mais baixa e marcação de perto no centroavante.`]);
  else if (tot >= 6 && box / tot <= .35) lessons.push(["pro", "Eles chutam de longe", `Só ${box} das ${tot} finalizações deles foram de dentro da área. Deixe chutar de fora e feche o meio.`]);
  if (scorers.length && scorers[0].n >= 2) lessons.push(["bad", `Marque ${scorers[0].name}`, `Fez ${scorers[0].n} gols contra você.`]);
  else if (theirBest.length) lessons.push(["warn", `Cuidado com ${theirBest[0].name}`, `Nota média ${rt1(theirBest[0].avg)} contra você.`]);
  return { rows, n, w, d, l, gf: sum("gf"), ga: sum("ga"), xf: sum("xf"), xa: sum("xa"), scorers, theirBest, myBest, box, tot, last, pr, lessons };
}

// cartão "Da última vez" (Adversário e Próximo jogo)
function rvCard(name) {
  const R = rvMemory(name); if (!R) return "";
  const L = R.last, res = L.gf > L.ga ? ["pro", "Vitória"] : L.gf < L.ga ? ["con", "Derrota"] : ["", "Empate"];
  const fair = L.xf - L.xa >= .5 ? "jogando melhor" : L.xa - L.xf >= .5 ? "jogando pior" : "num jogo parelho";
  const idxOf = u => { const q = (S.squad || []).find(p => p.uid === u); return q ? q.idx : null; };
  const who = c => { const i = idxOf(c.uid); return i != null ? `<button class="link" data-open="${i}">${esc(shortName(c.name))}</button>` : esc(shortName(c.name)); };
  const train = pmTrain(L.m).slice(0, 1)[0];
  return `<div class="card-plain tips rv"><h2 class="card-title">Da última vez contra o ${esc(name)}</h2>
    <div class="rv-top"><span class="rv-sc"><b>${L.gf}×${L.ga}</b><small>${fmtD(L.m.day)} · ${esc(L.m.comp || "")}</small></span>
      <span class="rv-tx"><span class="why ${res[0]}">${res[1]}</span> ${fair}: xG ${x2(L.xf)} × ${x2(L.xa)}.${R.pr ? ` O Radar previu ${esc(PRED_TXT[R.pr.pick])} (${Math.round(100 * R.pr.p[R.pr.pick])}%)${R.pr.hit ? " e acertou" : ""}.` : ""}</span></div>
    ${R.n > 1 ? `<p class="rv-rec"><b>${R.w}V ${R.d}E ${R.l}D</b> em ${R.n} jogos · gols ${R.gf}×${R.ga} · xG ${x2(R.xf)}×${x2(R.xa)}</p>` : ""}
    ${R.lessons.map(([t, h, d]) => `<div class="tip"><b><span class="why ${t === "pro" ? "pro" : "con"}">${esc(h)}</span></b><p>${esc(d)}</p></div>`).join("")}
    ${R.myBest.length ? `<div class="tip"><b>Rendeu contra eles</b><p>${R.myBest.map(c => `${who(c)} ${rt1(c.avg)}`).join(" · ")}: escale de novo.</p></div>` : ""}
    ${train ? `<div class="tip"><b>O jogo pediu</b><p>${esc(FM_NAME[train[0]] || train[0])}: ${esc(train[1])}.</p></div>` : ""}
  </div>`;
}

// lance para a faixa do topo (Adversário e Próximo jogo)
function rvLance(name) {
  const R = rvMemory(name); if (!R) return null;
  const L = R.last, top = R.lessons[0];
  return { k: "Da última vez", tone: top ? (top[0] === "pro" ? "pro" : top[0] === "bad" ? "bad" : "warn") : "nt", n: `${L.gf}×${L.ga}`, v: top ? esc(top[1]) : `xG ${x2(L.xf)} × ${x2(L.xa)}`, why: top ? top[2] : `${fmtD(L.m.day)}: ${R.n > 1 ? `${R.w}V ${R.d}E ${R.l}D em ${R.n} jogos.` : "o único jogo lido contra eles."}`, go: "#adversario" };
}
