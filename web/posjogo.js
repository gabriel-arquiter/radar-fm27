// ===== Pós-jogo que fecha o ciclo =====
// Depois de cada partida: o que o Radar previu contra o que deu, quem jogou acima ou abaixo do próprio normal
// e o treino da semana que o jogo pede (nomes exatos do FM). O treino entra sozinho no plano da semana seguinte.

const PM_IN_BOX = ["SixYardBox", "PenaltyBoxNearSpot", "PenaltyBoxLeftClose", "PenaltyBoxRightClose"];
function pmShots(side) {
  const z = ((side || {}).shots || {}).zones || {}, n = k => (z[k] || {}).n || 0, x = k => (z[k] || {}).xg || 0;
  const all = Object.keys(z), tot = all.reduce((s, k) => s + n(k), 0);
  const box = PM_IN_BOX.reduce((s, k) => s + n(k), 0), out = all.filter(k => k.startsWith("Outside")).reduce((s, k) => s + n(k), 0);
  const outXg = all.filter(k => k.startsWith("Outside")).reduce((s, k) => s + x(k), 0);
  return { tot, box, out, outXg };
}

// o treino que o jogo pede: [sessão (chave do SESSION), motivo]
function pmTrain(m) {
  if (!m || !m.mine || !m.sides) return [];
  const mine = m.mine, opp = mine === "home" ? "away" : "home", me = m.sides[mine] || {}, th = m.sides[opp] || {};
  const gf = m[mine + "Score"] || 0, xf = m[mine + "Xg"] || 0, xa = m[opp + "Xg"] || 0, sh = m[mine + "Shots"] || 0, poss = m[mine + "Poss"];
  const S1 = pmShots(me), S2 = pmShots(th), out = [];
  const add = (k, why) => { if (!out.some(x => x[0] === k)) out.push([k, why]); };
  if (S1.tot >= 8 && S1.out / S1.tot >= .5) add("Chance Creation", `${S1.out} dos ${S1.tot} chutes saíram de fora da área (xG ${x2(S1.outXg)}): trabalhe a bola até a área`);
  if (xf - gf >= .8) add("Attacking Ball Work", `criou xG ${x2(xf)} e fez ${gf}: falta capricho na finalização`);
  else if (sh >= 8 && xf / sh < .08) add("Attacking Ball Work", `só ${nf(xf / sh, 2)} de xG por chute: chances ruins`);
  if (S2.box >= 5 || xa >= 1.4) add("Defensive Positioning", `eles finalizaram ${S2.box} vezes de dentro da área (xG ${x2(xa)})`);
  const thF = (th.possThirds || {}).FinalThirdPossession, meD = (me.possThirds || {}).DefensiveThirdPossession;
  if (thF != null && meD != null && thF >= 14) add("Defensive Block", `eles ficaram ${thF}% do tempo no seu terço defensivo`);
  if (poss != null && poss < 42) add("Possession Ball Work", `só ${poss}% de posse: o time perdeu a bola cedo demais`);
  return out.slice(0, 3);
}

// nota do jogo contra a média do próprio jogador antes dele (pelo menos 2 jogos para comparar)
function pmForm(m) {
  if (!m || !m.mine || typeof ratingsOf !== "function") return { up: [], down: [] };
  const lu = ((m.sides || {})[m.mine] || {}).lu || [], rows = [];
  for (const r of lu) {
    if (r.rating == null || r.uid == null) continue;
    const prev = ratingsOf(r.uid).filter(x => x.day && m.day && x.day < m.day).slice(-6).map(x => +x.rating).filter(x => x > 0);
    if (prev.length < 2) continue;
    const avg = prev.reduce((a, b) => a + b, 0) / prev.length;
    rows.push({ r, avg, d: r.rating - avg });
  }
  return { up: rows.filter(x => x.d >= .5).sort((a, b) => b.d - a.d).slice(0, 3), down: rows.filter(x => x.d <= -.5).sort((a, b) => a.d - b.d).slice(0, 3) };
}

function pmPred(m) { try { return predScore().find(r => r.m === m) || null; } catch { return null; } }

// bloco extra no cartão "Plano × jogo"
function pmExtra(m) {
  if (!m || !m.mine) return "";
  const P = pmPred(m), F = pmForm(m), T = pmTrain(m), parts = [];
  if (P) parts.push(`<div class="pmx-p ${P.hit ? "good" : "warn"}"><small>O Radar previu</small><b>${esc(PRED_TXT[P.pick])} · ${Math.round(100 * P.p[P.pick])}%${P.p.top ? ` · ${P.p.top[0]}×${P.p.top[1]}` : ""}</b><span>${P.exact ? "Acertou o placar exato." : P.hit ? "Acertou o resultado." : `Errou: o ${esc(PRED_TXT[P.real])} tinha ${Math.round(100 * P.prob)}%.`}</span></div>`);
  const sq = squadPrepared(), idxOf = u => { const q = sq.find(p => p.uid === u); return q ? q.idx : null; };
  const who = x => { const i = idxOf(x.r.uid), n = esc(shortName(x.r.name)); return `${i != null ? `<button class="link" data-open="${i}">${n}</button>` : n} ${nf(x.r.rating, 1)} <small>(normal ${nf(x.avg, 1)})</small>`; };
  if (F.up.length || F.down.length) parts.push(`<div class="pmx-f">${F.up.length ? `<p><span class="why pro">Acima do normal</span> ${F.up.map(who).join(" · ")}</p>` : ""}${F.down.length ? `<p><span class="why con">Abaixo do normal</span> ${F.down.map(who).join(" · ")}</p>` : ""}</div>`);
  if (T.length) parts.push(`<div class="pmx-t"><h3>O treino que este jogo pede</h3>${T.map(([k, why]) => `<p><b>${esc(FM_NAME[k] || k)}</b> <span>${esc(why)}.</span></p>`).join("")}
    <p class="pmx-fm"><em>No FM</em>Treino → Visão Geral · já está no plano da semana em <a href="#treino">Treino</a></p></div>`);
  return parts.length ? `<div class="pmx">${parts.join("")}</div>` : "";
}

// a partida mais recente, se foi há no máximo 7 dias (para o plano de treino e o Hoje)
function pmRecent(maxDays = 7) {
  const m = (S.matches || []).find(x => x.mine && x.sides && x.day); if (!m) return null;
  const d = dayDiff(m.day, `${gameDay().getFullYear()}-${String(gameDay().getMonth() + 1).padStart(2, "0")}-${String(gameDay().getDate()).padStart(2, "0")}`);
  return d >= 0 && d <= maxDays ? m : null;
}
