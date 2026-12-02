// ---------- Ao vivo: o banco de reservas do Radar ----------
// O serviço lê a partida a cada 2 s (/api/live) e guarda um histórico minuto a minuto (hist): placar, xG e
// finalizações acumulados, e a nota, a condição e a vaga de cada jogador. Com isso a tela mostra o que o FM
// não mostra: quem está por cima agora, a tendência de cada jogador, quando cada um chega ao limite físico,
// e no máximo três decisões, cada uma com o que fazer no FM e por quê.

const liveMin = t => { const m = /^(\d+):/.exec(String(t || "")); return m ? +m[1] : 0; };
const LV_PERIOD = { FirstHalf: "1º tempo", HalfTime: "Intervalo", SecondHalf: "2º tempo", FullTime: "Fim de jogo", ExtraTimeFirstHalf: "Prorrogação", ExtraTimeHalfTime: "Intervalo da prorrogação", ExtraTimeSecondHalf: "Prorrogação", Penalties: "Pênaltis" };
const lvCondColor = c => c == null ? "var(--line-2)" : c >= 75 ? "var(--green)" : c >= 62 ? "var(--lime)" : c >= 52 ? "var(--amber)" : "var(--red)";
// selo com texto branco: tons mais escuros (contraste 4,5:1)
const lvRatBadge = r => !r ? "var(--line-2)" : r >= 7.2 ? "#0b7a3b" : r >= 6.8 ? "#4d7a10" : r >= 6.4 ? "#8a5d00" : "#b42334";
const lvRatColor = r => !r ? "var(--line-2)" : r >= 7.2 ? "var(--green)" : r >= 6.8 ? "var(--lime)" : r >= 6.4 ? "var(--amber)" : "var(--red)";
const lvSum = (l, k) => Math.round(100 * l.reduce((a, p) => a + (+p[k] || 0), 0)) / 100;
const LV_DEF = ["ZAG", "LAT", "VOL"];

function livePerson(uid, mine) {
  const pool = mine ? (S.squad || []) : (S.oppRaw || []);
  return pool.find(p => +p.uid === +uid) || null;
}

// Tudo o que a tela precisa, calculado uma vez por leitura
function liveModel(L) {
  const homeMine = L.isHomeTeamHuman !== false, k = homeMine ? "h" : "a", o = homeMine ? "a" : "h";
  const hist = L.hist || [], min = liveMin(L.matchTime), period = L.matchStatePeriod || "";
  const gf = (homeMine ? L.matchHomeScore : L.matchAwayScore) ?? 0, ga = (homeMine ? L.matchAwayScore : L.matchHomeScore) ?? 0;
  const series = uid => hist.map(h => { const v = (h.p || {})[String(Math.round(uid))]; return v ? { m: h.m, r: v[0], c: v[1], t: v[2] } : null; }).filter(Boolean);
  const enrich = (l, mine) => l.map(p => {
    const sq = livePerson(p.uid, mine), s = p.uid != null ? series(p.uid) : [];
    const onPitch = p.tsi != null ? p.tsi >= 0 && p.tsi <= 10 && !p.red : (p.sub === false && !p.subbedOff);
    // tendência: nota de 10' atrás e ritmo de queda da condição nos últimos 15'
    const back = s.filter(x => x.m <= min - 10).pop(), r10 = back && back.r && p.rating ? p.rating - back.r : null;
    const win = s.filter(x => x.m >= min - 15 && x.c != null);
    let drain = null;
    if (win.length >= 4 && win[win.length - 1].m - win[0].m >= 5) drain = (win[0].c - win[win.length - 1].c) / (win[win.length - 1].m - win[0].m);
    const at60 = onPitch && drain > 0.05 && p.cond > 60 ? Math.round(min + (p.cond - 60) / drain) : null;
    const prevT = [...s].reverse().find(x => x.t != null && x.t >= 0);
    return { ...p, sq, g: sq ? (sq.group || groupOf(sq.pos)) : null, onPitch, r10, drain, at60, lastTsi: prevT ? prevT.t : null,
      cameOn: p.subOn || p.inc === 1 ? (p.incMin || p.on || null) : null, wentOff: p.tsi === -1 && p.inc === 2 ? (p.incMin || null) : null };
  });
  const me = enrich(homeMine ? L.home || [] : L.away || [], true), them = enrich(homeMine ? L.away || [] : L.home || [], false);
  // fim de jogo: troca a nota do último retrato pela nota final que a Análise mostra (mesma partida, mesmo placar)
  if (period === "FullTime" || L.ended) {
    const fm = (S.matches || []).find(m => m.home === L.matchHomeTeamName && m.away === L.matchAwayTeamName && +m.homeScore === +(L.matchHomeScore ?? -1) && +m.awayScore === +(L.matchAwayScore ?? -1));
    if (fm) for (const [list, side] of [[me, homeMine ? "home" : "away"], [them, homeMine ? "away" : "home"]]) {
      const lu = ((fm.sides || {})[side] || {}).lu || [];
      for (const p of list) { const r = lu.find(x => +x.uid === +p.uid); if (r) p.rating = r.rating ?? null; }
    }
    if (fm && fm.day) { const d = Math.round((gameDay() - new Date(fm.day + "T00:00")) / 864e5); if (d >= 1) L._oldDay = fm.day; }
  }
  // janelas de tempo: o que cada time fez nos últimos 10 minutos
  const now = hist[hist.length - 1], ago = hist.filter(h => h.m <= min - 10).pop() || hist[0];
  const d = key => now && ago ? Math.round(100 * ((now[key] || 0) - (ago[key] || 0))) / 100 : 0;
  const w10 = { myXg: d(k + "xg"), opXg: d(o + "xg"), mySh: d(k + "sh"), opSh: d(o + "sh") };
  const goals = [];
  for (let i = 1; i < hist.length; i++) {
    if ((hist[i][k + "s"] ?? 0) > (hist[i - 1][k + "s"] ?? 0)) goals.push({ m: hist[i].m, mine: true });
    if ((hist[i][o + "s"] ?? 0) > (hist[i - 1][o + "s"] ?? 0)) goals.push({ m: hist[i].m, mine: false });
  }
  return { L, homeMine, k, o, hist, min, period, gf, ga, diff: gf - ga, me, them, w10, goals,
    pitch: me.filter(p => p.onPitch), bench: me.filter(p => !p.onPitch && !p.cameOn && !p.wentOff && !p.red),
    myXg: lvSum(me, "xg"), opXg: lvSum(them, "xg"), used: me.filter(p => p.cameOn).length,
    ft: period === "FullTime" || !!L.ended, ht: period === "HalfTime", oldDay: L._oldDay || null };
}

const lvName = p => esc(shortName(p.name));
// melhor reserva para a vaga do jogador (mesma posição ou vizinha), pelo nível na posição e a condição
function lvSubFor(M, p) {
  if (!p.g) return null;
  return M.bench.filter(b => b.sq && (b.g === p.g || (NEAR[p.g] || []).includes(b.g)))
    .map(b => ({ b, lv: roleLevel(b.sq, p.g) ?? 0 })).sort((a, z) => z.lv - a.lv || (z.b.cond ?? 0) - (a.b.cond ?? 0))[0] || null;
}
const lvSwap = (M, p) => { const s = lvSubFor(M, p); return s ? { how: `Táticas → Substituições: ${lvName(p)} sai, ${esc(shortName(s.b.name))} entra`, who: `${esc(shortName(s.b.name))} (nível ${lvText(s.lv)} na posição, ${Math.round(s.b.cond ?? 100)}% de condição)` } : null; };

// Decisões: cada candidata tem prioridade; a tela mostra as 3 maiores e o resto em "Outros sinais"
function liveDecisions(M) {
  const out = [], { min, diff, pitch, them, w10 } = M;
  const add = (score, tone, title, how, why) => out.push({ score, tone, title, how, why });
  if (M.ft) return out;
  for (const p of pitch) {
    const sw = lvSwap(M, p);
    if (p.injury) add(100, "risk", `Tirar ${lvName(p)}: lesionado`, sw ? sw.how : "Táticas → Substituições (não há reserva da posição: improvise)", `Jogar lesionado agrava a lesão.${sw ? ` Entra ${sw.who}.` : ""}`);
    else if ((p.cond ?? 100) < 55) add(90, "risk", `Trocar ${lvName(p)}: esgotado (${Math.round(p.cond)}%)`, sw ? sw.how : "Táticas → Substituições", `Abaixo de 55% o rendimento cai e o risco de lesão sobe.${sw ? ` Entra ${sw.who}.` : ""}`);
    else if (p.at60 != null && p.at60 - min <= 12 && min >= 50) add(70 - (p.at60 - min), "warn", `Preparar a troca de ${lvName(p)}`, sw ? sw.how.replace("Táticas → Substituições", "Aquecer e trocar") : "Aquecer um reserva", `Perde ${nf(p.drain, 1)}% de condição por minuto: chega a 60% por volta dos ${p.at60}' (agora ${Math.round(p.cond)}%).${sw ? ` Melhor opção: ${sw.who}.` : ""}`);
    if (p.yellow && !p.red && LV_DEF.includes(p.g)) {
      const threat = them.filter(t => t.onPitch && t.g !== "GOL" && t !== them[0] && ["CA", "PON", "MEI"].includes(t.g)).sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
      add(55 + (min >= 60 ? 10 : 0), "warn", `${lvName(p)} amarelado: tirar o risco`, `Instruções de Jogador de ${lvName(p)} → Desarme: mais contido${sw ? `, ou ${sw.how.replace("Táticas → Substituições: ", "")}` : ""}`, `Defensor com amarelo${threat ? ` contra ${lvName(threat)} (nota ${r1(threat.rating)})` : ""}: um carrinho e o time fica com 10.`);
    }
    if (min >= 30 && p.rating && p.rating < 6.5 && p.r10 != null && p.r10 <= -0.2) add(50, "warn", `${lvName(p)} caindo (${r1(p.rating)}, ${nf(p.r10, 1)} em 10')`, sw ? sw.how : "Mude a função dele ou troque", `${esc(p.perf || "")}${sw ? ` Opção: ${sw.who}.` : ""}`);
  }
  // quem está por cima agora
  if (min >= 15 && w10.opXg - w10.myXg >= 0.35) add(65, "risk", "Eles estão por cima nos últimos 10'", "Táticas → Mentalidade um passo mais cautelosa, ou baixe a linha de pressão", `xG nos últimos 10': ${nf(w10.opXg, 2)} deles × ${nf(w10.myXg, 2)} seus; finalizações ${w10.opSh} × ${w10.mySh}.`);
  else if (min >= 15 && w10.myXg - w10.opXg >= 0.35 && diff <= 0) add(35, "ok", "Você está por cima: não mexa", "Mantenha a tática; grito de incentivo se quiser", `xG nos últimos 10': ${nf(w10.myXg, 2)} × ${nf(w10.opXg, 2)}; finalizações ${w10.mySh} × ${w10.opSh}. O gol tende a sair.`);
  // placar e tempo
  const atk = M.bench.filter(b => b.sq && (b.g === "CA" || b.g === "PON" || b.g === "MEI")).sort((a, b) => (roleLevel(b.sq, b.g) ?? 0) - (roleLevel(a.sq, a.g) ?? 0))[0];
  const weakest = pitch.filter(p => ["VOL", "LAT"].includes(p.g)).sort((a, b) => (a.rating || 9) - (b.rating || 9))[0];
  if (diff < 0 && min >= 60) add(75 + Math.min(15, min - 60), "risk", `Perdendo aos ${min}': atacar`, `Táticas → Mentalidade mais ofensiva${atk && weakest ? `; ${lvName(weakest)} sai, ${lvName(atk)} entra` : ""}`, `Faltam ${Math.max(0, 90 - min)} minutos e o xG do jogo está ${nf(M.myXg, 2)} × ${nf(M.opXg, 2)}.`);
  if (diff === 1 && min >= 75) add(60, "warn", `Segurar o ${M.gf}×${M.ga}`, "Táticas → Mentalidade cautelosa; troque um atacante cansado por um volante", `Faltam ${Math.max(0, 90 - min)} minutos${w10.opXg > w10.myXg ? `, e eles cresceram nos últimos 10' (xG ${x2(w10.opXg)} × ${x2(w10.myXg)})` : ""}.`);
  // adversário: onde atacar e quem anular
  for (const t of them.filter(t => t.onPitch && LV_DEF.includes(t.g) && (t.cond ?? 100) < 62).slice(0, 1))
    add(45, "ok", `Atacar em cima de ${lvName(t)} (${Math.round(t.cond)}%)`, "Instruções de Jogador do seu ponta/ala desse lado → Fintar mais; cruze por ali", `${esc((PROFILES[t.g] || {}).name || "Defensor")} deles sem fôlego${t.at60 ? `, abaixo de 60% aos ${t.at60}'` : ""}.`);
  for (const t of them.filter(t => t.onPitch && t.yellow && LV_DEF.includes(t.g)).slice(0, 1))
    add(42, "ok", `${lvName(t)} deles tem amarelo`, "Seu jogador mais driblador para cima dele (Fintar mais)", "Ele não pode chegar forte: cada drible vira falta ou espaço.");
  const danger = them.filter(t => t.onPitch && t.g !== "GOL" && t !== them[0]).map(t => ({ t, s: (t.xg || 0) * 3 + (t.kp || 0) * 0.5 + (t.chances || 0) * 0.5 + Math.max(0, (t.rating || 0) - 6.8) * 2 })).sort((a, b) => b.s - a.s)[0];
  if (danger && min >= 15 && danger.s >= 1.2) {
    const mark = pitch.filter(p => p.g === (danger.t.g === "CA" ? "ZAG" : danger.t.g === "PON" ? "LAT" : "VOL")).sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
    add(48, "warn", `Anular ${lvName(danger.t)}`, `Instruções de Adversário → ${lvName(danger.t)}: marcação apertada${mark ? ` (por ${lvName(mark)})` : ""} e pressão mais forte`, `Nota ${r1(danger.t.rating)}, xG ${nf(danger.t.xg || 0, 2)}, ${danger.t.kp || 0} passe${danger.t.kp === 1 ? "" : "s"} decisivo${danger.t.kp === 1 ? "" : "s"}, ${danger.t.chances || 0} chance${danger.t.chances === 1 ? "" : "s"} criada${danger.t.chances === 1 ? "" : "s"}.`);
  }
  if (M.ht) {
    const talk = M.diff > 0 ? "cobrança leve (não relaxar)" : M.diff < 0 ? (M.myXg >= M.opXg ? "incentivo (vocês criam mais)" : "cobrança (eles estão melhores)") : M.myXg > M.opXg + 0.2 ? "incentivo (o time está melhor)" : M.opXg > M.myXg + 0.2 ? "cobrança (eles criaram mais)" : "calma (jogo parelho)";
    add(80, "nt", "Preleção do intervalo", `Tom de ${talk}`, `Placar ${M.gf}×${M.ga}, xG ${x2(M.myXg)} × ${x2(M.opXg)}.`);
  }
  return out.sort((a, b) => b.score - a.score);
}

// Fim de jogo: resumo (resultado contra o xG, gols, destaques, desgaste, cartões)
function liveSummary(M) {
  const { me, them, gf, ga, diff, myXg: mx, opXg: ox } = M, out = [];
  const ms = lvSum(me, "shots"), mot = lvSum(me, "sot"), os = lvSum(them, "shots");
  const gk = them.find(p => p.g === "GOL") || them[0];
  const why = ms && mot / ms >= 0.4 ? `pontaria houve (${mot} no alvo em ${ms} finalizações): parou no goleiro deles${gk && gk.rating ? `, ${lvName(gk)} (nota ${r1(gk.rating)})` : ""}` : `faltou pontaria (${mot} no alvo em ${ms} finalizações)`;
  const luck = diff < 0 && mx > ox + 0.3 ? `Você criou mais (xG ${x2(mx)} × ${x2(ox)}) e perdeu: ${why}. O plano de jogo funcionou.` : diff > 0 && ox > mx + 0.3 ? `Vitória com o adversário criando mais (xG ${x2(ox)} × ${x2(mx)}): ajuste a defesa antes do próximo jogo.` : `xG ${x2(mx)} × ${x2(ox)}, finalizações ${ms} × ${os}: o placar acompanhou o que cada time criou.`;
  const scorers = me.filter(p => p.goals > 0).map(p => `${lvName(p)}${p.goals > 1 ? ` (${p.goals})` : ""}`);
  out.push({ tone: diff > 0 ? "ok" : diff < 0 ? "risk" : "nt", title: `${diff > 0 ? "Vitória" : diff < 0 ? "Derrota" : "Empate"}: ${gf}×${ga}`, why: `${luck}${scorers.length ? ` Gols: ${scorers.join(", ")}.` : ""}` });
  const rated = me.filter(p => (p.onPitch || p.wentOff) && p.rating).sort((a, b) => b.rating - a.rating);
  if (rated.length) out.push({ tone: "nt", title: `Melhor: ${lvName(rated[0])} (${r1(rated[0].rating)})`, why: `Abaixo: ${rated.slice(-3).reverse().map(p => `${lvName(p)} (${r1(p.rating)})`).join(", ")}.` });
  const tired = me.filter(p => (p.onPitch || p.wentOff) && (p.cond ?? 100) < 70).sort((a, b) => a.cond - b.cond);
  if (tired.length && !M.oldDay) out.push({ tone: "warn", title: `${tired.length} terminaram abaixo de 70%`, why: `${tired.map(p => `${lvName(p)} ${Math.round(p.cond)}%`).join(", ")}. Depois do jogo, um dia de Recuperação: a aba Treino já monta isso.` });
  const booked = me.filter(p => p.yellow || p.red);
  if (booked.length) out.push({ tone: "nt", title: `Cartões: ${booked.length}`, why: `${booked.map(p => `${lvName(p)}${p.red ? " (vermelho)" : ""}`).join(", ")}. Em jogo oficial, confira suspensões.` });
  return out;
}

// Gráfico: xG acumulado dos dois times, minuto a minuto, com os gols marcados
function liveChart(M) {
  const H = M.hist; if (H.length < 2) return `<p class="note">O gráfico aparece depois dos primeiros minutos de jogo.</p>`;
  const W = 600, Ht = 170, maxM = Math.max(90, M.min, H[H.length - 1].m), maxX = Math.max(1, ...H.map(h => Math.max(h[M.k + "xg"] || 0, h[M.o + "xg"] || 0))) * 1.1;
  const X = m => 30 + (W - 74) * m / maxM, Y = v => Ht - 22 - (Ht - 40) * v / maxX;
  const line = key => H.map((h, i) => `${i ? "L" : "M"}${X(h.m).toFixed(1)},${Y(h[key] || 0).toFixed(1)}`).join("");
  const gm = M.goals.map(g => { const h = H.find(x => x.m === g.m) || H[H.length - 1], v = h[(g.mine ? M.k : M.o) + "xg"] || 0; return `<circle cx="${X(g.m)}" cy="${Y(v)}" r="5" class="${g.mine ? "g-me" : "g-op"}"/><text x="${X(g.m)}" y="${Y(v) - 9}" text-anchor="middle" class="g-t">${g.m}'</text>`; }).join("");
  const ticks = [0, 15, 30, 45, 60, 75, 90].filter(t => t <= maxM).map(t => `<line x1="${X(t)}" x2="${X(t)}" y1="12" y2="${Ht - 22}" class="tk"/><text x="${X(t)}" y="${Ht - 6}" text-anchor="middle">${t}'</text>`).join("");
  const last = H[H.length - 1];
  return `<svg class="lv-chart" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="xG acumulado por minuto">
    ${ticks}${M.ft ? "" : `<rect x="${X(Math.max(0, M.min - 10))}" y="12" width="${Math.max(0, X(M.min) - X(Math.max(0, M.min - 10)))}" height="${Ht - 34}" class="win"/>`}
    <path d="${line(M.o + "xg")}" class="l-op"/><path d="${line(M.k + "xg")}" class="l-me"/>${gm}
    <text x="${X(last.m) + 4}" y="${Y(last[M.k + "xg"] || 0) + 4}" class="v-me">${x2(last[M.k + "xg"] || 0)}</text>
    <text x="${X(last.m) + 4}" y="${Y(last[M.o + "xg"] || 0) + 4}" class="v-op">${x2(last[M.o + "xg"] || 0)}</text></svg>`;
}

// Campo com o seu time na tática lida do FM: anel = condição, número = nota
function livePitch(M) {
  const t = (S.tactic || {}).tactic; if (!t || !(t.players || []).length) return "";
  const pos = new Map((t.players || []).filter(x => x.ip).map(x => [fold(x.player), x.ip]));
  // quem entrou herda a posição de quem ocupava a mesma vaga do time em campo
  const bySlot = new Map(M.me.filter(p => p.lastTsi != null && pos.has(fold(p.name))).map(p => [p.lastTsi, pos.get(fold(p.name))]));
  // sem posição lida: vaga livre do 4-3-3 da posição de origem (ou a vaga livre mais próxima)
  const placed = M.pitch.map(p => pos.get(fold(p.name)) || (p.tsi != null ? bySlot.get(p.tsi) : null));
  const taken = placed.filter(Boolean).map(d => [(1 - d.y) * 100, d.x * 100]);
  const free = FORMATIONS["4-3-3"].map(s => ({ g: s[0], x: s[2], y: s[3] })).filter(s => !taken.some(([x, y]) => Math.hypot(x - s.x, y - s.y) < 12));
  const dots = M.pitch.map((p, i) => {
    let d = placed[i], approx = false, x, y;
    if (d) { x = Math.max(5, Math.min(95, (1 - d.y) * 100)); y = Math.max(6, Math.min(94, d.x * 100)); }
    else { const g = p.sq && p.sq.group, k = Math.max(0, free.findIndex(s => s.g === g)), s = free.splice(k, 1)[0]; if (!s) return ""; x = s.x; y = s.y; approx = true; }
    const flag = p.injury ? "lesão" : (p.cond ?? 100) < 55 ? "esgotado" : p.at60 && p.at60 - M.min <= 12 ? `60% aos ${p.at60}'` : p.yellow ? "amarelo" : "";
    return `<button class="xi-dot lv-pd${approx ? " approx" : ""}" title="${approx ? "Posição aproximada: jogador fora da tática lida" : ""}" style="--x:${x};--y:${y};--c:${lvCondColor(p.cond)}" ${p.sq ? `data-open="${p.sq.idx}"` : ""} aria-label="${esc(p.name)}: condição ${Math.round(p.cond ?? 0)}%, nota ${p.rating ? r1(p.rating) : "–"}">
      <span class="xi-av">${p.sq ? face(p.sq) : `<span class="face"><span class="ini">?</span></span>`}<span class="xi-num${p.rating ? "" : " none"}" style="background:${lvRatBadge(p.rating)}">${p.rating ? r1(p.rating) : "–"}</span></span>
      <span class="xi-name">${lvName(p)}</span>
      <span class="xi-pos">${Math.round(p.cond ?? 0)}%${flag ? ` · ${esc(flag)}` : ""}</span></button>`;
  }).join("");
  return `<div class="xi-pitch lv-pitch" data-pk="live">
    <svg class="xi-lines h" viewBox="0 0 1050 680" preserveAspectRatio="none" aria-hidden="true">
      <rect x="2" y="2" width="1046" height="676" rx="10"/><path d="M525 2v676"/><circle cx="525" cy="340" r="91"/>
      <rect x="2" y="138" width="165" height="404"/><rect x="883" y="138" width="165" height="404"/></svg>
    <svg class="xi-lines v" viewBox="0 0 680 1050" preserveAspectRatio="none" aria-hidden="true">
      <rect x="2" y="2" width="676" height="1046" rx="10"/><path d="M2 525h676"/><circle cx="340" cy="525" r="91"/>
      <rect x="138" y="2" width="404" height="165"/><rect x="138" y="883" width="404" height="165"/></svg>${dots}</div>`;
}

// Tabela com os números de cada jogador (ordenável pelo título da coluna)
const LV_COLS = [["rating", "Nota"], ["r10", "10'"], ["cond", "Cond."], ["at60", "60% aos"], ["xg", "xG"], ["shots", "Chutes"], ["kp", "P. dec."], ["passPct", "Passe %"], ["tackles", "Desarmes"], ["int", "Interc."], ["lost", "Perdas"], ["won", "Recup."], ["press", "Pressões"], ["dist", "Km"]];
function liveTable(M, list) {
  const cols = M.ft ? LV_COLS.filter(([k]) => k !== "r10" && k !== "at60") : LV_COLS;
  const sk = S.lvSort || "rating", dir = S.lvDir || -1;
  const val = (p, k) => p[k] == null ? -1e9 * dir : +p[k];
  const rows = list.filter(p => p.onPitch || p.wentOff || p.cameOn).sort((a, b) => (b.onPitch - a.onPitch) || dir * (val(a, sk) - val(b, sk)));
  const cell = (p, k) => {
    const v = p[k];
    if (k === "rating") return `<td><span class="lv-rt" style="--c:${lvRatColor(v)}">${v ? r1(v) : "–"}</span></td>`;
    if (k === "r10") { const r = v == null ? null : Math.round(v * 10) / 10; return `<td class="${r == null ? "" : r >= 0.1 ? "up" : r <= -0.1 ? "dn" : ""}">${r == null ? "–" : r === 0 ? "0,0" : (r > 0 ? "+" : "") + r1(r)}</td>`; }
    if (k === "cond") return `<td><span class="lv-c"><i style="width:${Math.max(0, Math.min(100, v ?? 0))}%;background:${lvCondColor(v)}"></i><b>${v != null ? Math.round(v) + "%" : "–"}</b></span></td>`;
    if (k === "at60") return `<td>${v ? `${v}'` : "–"}</td>`;
    if (k === "xg") return `<td>${v ? nf(v, 2) : "–"}</td>`;
    if (k === "passPct") return `<td>${p.passes ? Math.round(v) + "%" : "–"}</td>`;
    if (k === "dist") return `<td>${v ? nf(v, 1) : "–"}</td>`;
    return `<td>${v ?? "–"}</td>`;
  };
  return `<div class="lv-tw"><table class="lv-t"><thead><tr><th>Jogador</th>${cols.map(([k, l]) => `<th><button data-lvsort="${k}" class="${sk === k ? "on" : ""}">${l}${sk === k ? (dir < 0 ? " ↓" : " ↑") : ""}</button></th>`).join("")}</tr></thead>
    <tbody>${rows.map(p => `<tr class="${p.onPitch ? "" : "off"}"><td class="lv-n">${p.sq ? `<button class="md-p" data-open="${p.sq.idx}">${face(p.sq, "xs")}<span>${lvName(p)}</span></button>` : `<span>${lvName(p)}</span>`}${p.yellow ? `<i class="lvcard y"></i>` : ""}${p.red ? `<i class="lvcard r"></i>` : ""}${p.injury ? `<i class="inj">+</i>` : ""}${p.cameOn ? `<small class="lv-in">▲${p.cameOn}'</small>` : ""}${p.wentOff ? `<small class="lv-out">▼${p.wentOff}'</small>` : ""}</td>${cols.map(([k]) => cell(p, k)).join("")}</tr>`).join("")}</tbody></table></div>`;
}

// Sem jogo agora: o último jogo lido, com o link para a análise
function lvLastMatch() {
  const m = (S.matches || []).filter(x => x.sides && x.mine)[0]; if (!m) return "";
  const me = m.mine, op = me === "home" ? "away" : "home", a = m[me + "Score"], b = m[op + "Score"];
  const res = a > b ? "Vitória" : a < b ? "Derrota" : "Empate";
  return `<a class="card-plain lv-last" href="#partidas"><small>Último jogo</small><b>${res} ${a}×${b} contra o ${esc(me === "home" ? m.away : m.home)}</b><span class="muted">${[compPt(m.comp), m.day ? fmtD(m.day) : ""].filter(Boolean).map(esc).join(" · ")} · xG ${x2(m[me + "Xg"] || 0)} × ${x2(m[op + "Xg"] || 0)}</span><span class="btn">Ver a análise<svg><use href="#i-arrow"/></svg></span></a>`;
}
function pageLive() {
  const L = S.live || {};
  if (!S.live && ((S.status && S.status.live) || !S._liveTried)) { S._liveTried = 1; getJson("/api/live").then(d => { S.live = d; if (S.page === "aovivo") render(); }).catch(() => {}); return `<section class="hero"><div>${hero("aovivo", "")}</div></section>${stateCard("Carregando o jogo…", "Lendo placar, tempo e jogadores no FM.")}`; }
  if (!L.live && !L.ended && L.matchStatePeriod !== "FullTime") return `<section class="hero"><div>${hero("aovivo", "Durante a partida no FM, esta tela vira o seu banco de reservas: quem está por cima, quem vai cansar e quando, e as decisões do momento.")}</div></section>
    ${stateCard("Nenhum jogo agora", "Comece uma partida no FM (oficial ou amistoso). O Radar percebe sozinho e esta tela atualiza a cada 2 segundos.")}
    ${lvLastMatch()}`;
  const M = liveModel(L), hUid = L["homeTeam.UniqueId"], aUid = L["awayTeam.UniqueId"];
  const top = M.w10.myXg - M.w10.opXg, mood = M.hist.length < 3 || M.ft ? "" : top >= 0.15 ? `<span class="lv-mood me">Últimos 10': você por cima</span>` : top <= -0.15 ? `<span class="lv-mood op">Últimos 10': eles por cima</span>` : `<span class="lv-mood">Últimos 10': equilibrado</span>`;
  const bar = `<div class="card-plain lv-bar">
    <div class="lv-team">${hUid ? crest(hUid) : ""}<b>${esc(L.matchHomeTeamName || "")}</b></div>
    <div class="lv-mid"><div class="lv-num">${L.matchHomeScore ?? 0}<span>×</span>${L.matchAwayScore ?? 0}</div>
      <div class="lv-clock">${M.ft ? "Fim de jogo" : `<i class="lv-dot on"></i>${esc(L.matchTime || "")} · ${esc(LV_PERIOD[M.period] || M.period)}`}</div></div>
    <div class="lv-team r">${aUid ? crest(aUid) : ""}<b>${esc(L.matchAwayTeamName || "")}</b></div>
    <div class="lv-kpis"><span><b>${x2(M.myXg)}</b> × ${x2(M.opXg)}<small>xG</small></span><span><b>${lvSum(M.me, "shots")}</b> × ${lvSum(M.them, "shots")}<small>finalizações</small></span><span><b>${lvSum(M.me, "sot")}</b> × ${lvSum(M.them, "sot")}<small>no alvo</small></span><span><b>${M.used}</b><small>trocas feitas</small></span>${mood}</div></div>`;
  const dec = M.ft ? liveSummary(M) : liveDecisions(M), main = M.ft ? dec : dec.slice(0, 3), rest = M.ft ? [] : dec.slice(3);
  const card = (x, big) => `<div class="lv-d ${x.tone}${big ? " lv-big" : ""}"><b>${x.title}</b>${x.how ? `<span class="lv-how">${x.how}</span>` : ""}<p>${x.why}</p></div>`;
  const decHtml = `<div class="card-plain lv-dec"><h2 class="card-title">${M.ft ? "Resumo do jogo" : "Decida agora"}</h2>
    ${main.length ? main.map(x => card(x, true)).join("") : `<div class="lv-d ok lv-big"><b>Nada a mexer agora</b><p>Ninguém perto do limite físico, sem cartão perigoso e nenhum time dominando os últimos 10 minutos. O Radar avisa aqui quando mudar.</p></div>`}
    ${rest.length ? `<details class="lv-more"><summary>Outros sinais (${rest.length})</summary>${rest.map(x => card(x, false)).join("")}</details>` : ""}</div>`;
  const meName = esc(M.homeMine ? L.matchHomeTeamName : L.matchAwayTeamName), opName = esc(M.homeMine ? L.matchAwayTeamName : L.matchHomeTeamName);
  const chart = `<div class="card-plain lv-mom"><div class="xi-top"><h2 class="card-title">Quem está por cima</h2><span class="lv-leg"><i class="me"></i>${meName} <i class="op"></i>${opName}</span></div>
    ${liveChart(M)}
    ${M.ft ? "" : `<div class="lv-w10"><span><small>xG nos últimos 10'</small><b>${nf(M.w10.myXg, 2)} × ${nf(M.w10.opXg, 2)}</b></span><span><small>Finalizações nos últimos 10'</small><b>${M.w10.mySh} × ${M.w10.opSh}</b></span></div>`}</div>`;
  const watch = M.pitch.filter(p => p.at60 || (p.cond ?? 100) < 70 || p.yellow || (p.r10 != null && p.r10 <= -0.2)).sort((a, b) => (a.at60 || 999) - (b.at60 || 999) || (a.cond ?? 100) - (b.cond ?? 100)).slice(0, 6);
  const pitchHtml = livePitch(M);
  const pitchCard = `<div class="card-plain lv-pc"><div class="xi-top"><h2 class="card-title">Seu time em campo</h2><span class="muted">anel = condição · número = nota</span></div>
    ${pitchHtml || `<p class="note">Leia a tática em Elenco → Sua tática no FM para ver o time no campo com as posições do FM.</p>`}
    ${watch.length && !M.ft ? `<div class="lv-watch"><small>De olho</small>${watch.map(p => `<span class="lv-wch"><b>${lvName(p)}</b> ${Math.round(p.cond ?? 0)}%${p.at60 ? ` → 60% aos ${p.at60}'` : ""}${p.r10 != null && p.r10 <= -0.2 ? ` · nota ${nf(p.r10, 1)} em 10'` : ""}${p.yellow ? " · amarelo" : ""}</span>`).join("")}</div>` : ""}</div>`;
  const oppThreat = M.them.filter(t => t.onPitch && t.g !== "GOL" && t !== M.them[0]).sort((a, b) => ((b.xg || 0) * 3 + (b.kp || 0) * 0.5 + (b.rating || 0) / 3) - ((a.xg || 0) * 3 + (a.kp || 0) * 0.5 + (a.rating || 0) / 3)).slice(0, 3);
  const oppWeak = M.them.filter(t => t.onPitch && LV_DEF.includes(t.g) && ((t.cond ?? 100) < 70 || t.yellow)).slice(0, 3);
  const oppCard = `<div class="card-plain lv-opp"><h2 class="card-title">${opName}</h2>
    <h3 class="sub-title">Mais perigosos</h3>${oppThreat.map(t => `<div class="lv-o"><b>${lvName(t)}</b><span>nota ${t.rating ? r1(t.rating) : "–"} · xG ${nf(t.xg || 0, 2)} · ${t.kp || 0} passe${t.kp === 1 ? "" : "s"} decisivo${t.kp === 1 ? "" : "s"} · ${t.chances || 0} chance${t.chances === 1 ? "" : "s"}</span></div>`).join("")}
    <h3 class="sub-title">Onde atacar</h3>${oppWeak.length ? oppWeak.map(t => `<div class="lv-o"><b>${lvName(t)}</b><span>${esc((PROFILES[t.g] || {}).short || "")} · ${Math.round(t.cond ?? 0)}%${t.yellow ? " · amarelo" : ""}</span></div>`).join("") : `<p class="note">${M.ft ? "Nenhum defensor deles terminou cansado ou amarelado." : "Nenhum defensor deles cansado ou amarelado ainda."}</p>`}</div>`;
  return `<section class="hero lv-hero"><div>${hero("aovivo", M.oldDay ? `Último jogo, de ${fmtD(M.oldDay).slice(0, 5)}. O resumo fica aqui até a próxima partida.` : M.ft ? "Jogo encerrado. O resumo fica aqui até a próxima partida." : "Atualiza a cada 2 segundos. As decisões mudam conforme o jogo.")}</div></section>
    ${bar}
    <div class="lv-grid">${decHtml}${chart}</div>
    <div class="lv-grid b">${pitchCard}${oppCard}</div>
    <div class="card-plain"><div class="xi-top"><h2 class="card-title">Números do seu time</h2><span class="muted">clique no título da coluna para ordenar</span></div>${liveTable(M, M.me)}</div>
    <div class="card-plain" style="margin-top:16px"><h2 class="card-title">Números do ${opName}</h2>${liveTable(M, M.them)}</div>`;
}
