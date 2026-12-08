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

// setor de cada um pelo que faz neste jogo: a posição na formação do FM; sem ela, lateral de origem que joga por dentro
// conta como volante ou zagueiro (posição média)
const lvPlayed = (g, p, min) => p.tsi >= 0 && lvSpot(p) ? lvSpot(p).g : g === "LAT" && min >= 10 && p.ax != null && p.ay != null && Math.abs(p.ax) < 8 ? (p.ay < -12 ? "ZAG" : "VOL") : g;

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
    const t60 = onPitch && drain > 0.05 && p.cond > 60 ? Math.round(min + (p.cond - 60) / drain) : null, at60 = t60 != null && t60 <= 95 ? t60 : null;
    const prevT = [...s].reverse().find(x => x.t != null && x.t >= 0);
    const rr = mine && p.uid != null && typeof ratingsOf === "function" ? ratingsOf(+p.uid).slice(-8).map(r => +r.rating).filter(x => x > 0) : [];
    const avg = rr.length >= 3 ? rr.reduce((a, b) => a + b, 0) / rr.length : null;
    return { ...p, sq, avg, nAvg: rr.length, g: lvPlayed(sq ? (sq.group || groupOf(sq.pos)) : null, p, min), onPitch, r10, drain, at60, lastTsi: prevT ? prevT.t : null,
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
  // cada gol no primeiro minuto em que o placar chegou a ele (na repetição o FM volta o placar e ele "acontece" de novo)
  for (const [key, n, mine] of [[k + "s", gf, true], [o + "s", ga, false]]) for (let g = 1; g <= n; g++) { const h = hist.find(x => (x[key] ?? 0) >= g); if (h) goals.push({ m: h.m, mine }); }
  goals.sort((a, b) => a.m - b.m);
  // trocas e paradas já gastas. O minuto vem de quem entrou ou saiu (num cartão depois, o FM troca o minuto pelo do cartão)
  const used = me.filter(p => p.cameOn || p.subOn).length, wins = new Set(me.filter(p => (p.inc === 1 && p.subOn) || p.wentOff).map(p => p.incMin).filter(m => m && m !== 45 && m !== 46)).size;
  const free = isFriendly(L["competition.Name"]), canSub = free || (used < LV_SUBS && (wins < LV_WIN || period === "HalfTime"));
  return { L, wins, free, canSub, homeMine, k, o, hist, min, period, gf, ga, diff: gf - ga, me, them, w10, goals,
    pitch: me.filter(p => p.onPitch), bench: me.filter(p => !p.onPitch && !p.cameOn && !p.wentOff && !p.red),
    myXg: lvSum(me, "xg"), opXg: lvSum(them, "xg"), used,
    // jogo resolvido a seu favor: só interessam poupar, lesão e cartão
    done: (gf - ga >= 3 && min >= 55) || (gf - ga >= 2 && min >= 80),
    ft: period === "FullTime" || !!L.ended, ht: period === "HalfTime", oldDay: L._oldDay || null };
}

const lvName = p => esc(shortName(p.name));
// melhor reserva para a vaga do jogador (mesma posição ou vizinha), pelo nível na posição e a condição
function lvSubFor(M, p) {
  if (!p.g || !M.canSub) return null;
  return M.bench.filter(b => b.sq && (b.g === p.g || (NEAR[p.g] || []).includes(b.g)))
    .map(b => ({ b, lv: roleLevel(b.sq, p.g) ?? 0 })).sort((a, z) => z.lv - a.lv || (z.b.cond ?? 0) - (a.b.cond ?? 0))[0] || null;
}
const lvSwap = (M, p) => { const s = lvSubFor(M, p); return s ? { how: `Substituições: ${lvName(p)} sai, ${esc(shortName(s.b.name))} entra`, who: `${esc(shortName(s.b.name))} (nível ${lvText(s.lv)} na posição, ${Math.round(s.b.cond ?? 100)}% de condição)` } : null; };

// Decisões: cada candidata tem prioridade; a tela mostra as 3 maiores e o resto em "Outros sinais"
// quem marca esse adversário: o do setor que joga do lado dele (a direita deles é a sua esquerda)
const lvMarker = (M, t) => M.pitch.filter(p => p.g === (t.g === "CA" ? "ZAG" : t.g === "PON" ? "LAT" : "VOL"))
  .sort((a, b) => t.ax != null && a.ax != null && b.ax != null ? Math.abs(a.ax + t.ax) - Math.abs(b.ax + t.ax) : (b.rating || 0) - (a.rating || 0)).filter(p => t.ax == null || p.ax == null || Math.abs(p.ax + t.ax) <= 14)[0];
function liveDecisions(M) {
  const out = [], { min, diff, pitch, them, w10 } = M;
  const add = (score, tone, title, how, why, n) => out.push({ score, tone, title, how, why, n });
  if (M.ft) return out;
  for (const p of pitch) {
    const sw = lvSwap(M, p);
    // sem trocas (ou sem paradas): nada de sugerir substituição, só o que ainda dá para fazer
    if (!M.canSub && (p.injury || (p.cond ?? 100) < 55)) add(p.injury ? 72 : 46, "warn", `${lvName(p)} ${p.injury ? "lesionado" : `esgotado (${Math.round(p.cond)}%)`}, sem trocas`, "Tácticas → dê a ele uma função de menos corrida", p.injury ? "As trocas acabaram. Se a lesão for séria, é melhor terminar com 10." : "As trocas acabaram: proteja o lado dele.");
    else if (p.injury) add(100, "risk", `Tirar ${lvName(p)}: lesionado`, sw ? sw.how : "Substituições (não há reserva da posição: improvise)", `Jogar lesionado agrava a lesão.${sw ? ` Entra ${sw.who}.` : ""}`);
    else if ((p.cond ?? 100) < 55) add(90, "risk", `Trocar ${lvName(p)}: esgotado (${Math.round(p.cond)}%)`, sw ? sw.how : "Substituições", `Abaixo de 55% o rendimento cai e o risco de lesão sobe.${sw ? ` Entra ${sw.who}.` : ""}`);
    else if (M.canSub && p.at60 != null && p.at60 - min <= 12 && min >= 50 && min <= 84) add(70 - (p.at60 - min), "warn", `Preparar a troca de ${lvName(p)}`, sw ? sw.how.replace("Substituições", "Aquecer e trocar") : "Aquecer um reserva", `Perde ${nf(p.drain, 1)}% de condição por minuto: chega a 60% por volta dos ${p.at60}' (agora ${Math.round(p.cond)}%).${sw ? ` Melhor opção: ${sw.who}.` : ""}`);
    if (p.yellow && !p.red && LV_DEF.includes(p.g)) {
      const threat = them.filter(t => t.onPitch && t.g !== "GOL" && t !== them[0] && ["CA", "PON", "MEI"].includes(t.g)).sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
      add(55 + (min >= 60 ? 10 : 0), "warn", `${lvName(p)} amarelado: tirar o risco`, `Instruções de Jogador de ${lvName(p)} → Desarme: Evitar Grandes Desarmes${sw ? `, ou ${sw.how.replace("Substituições: ", "")}` : ""}`, `Defensor com amarelo${threat ? ` contra ${lvName(threat)} (nota ${r1(threat.rating)})` : ""}: um carrinho e o time fica com 10.`);
    }
    // goleiro e quem acabou de entrar ficam fora: trocar por causa da nota gasta uma substituição à toa
    const alt = M.canSub ? "Mude a função dele ou troque" : "Mude a função dele";
    if (min >= 30 && p.tsi !== 0 && !p.subOn && p.rating && p.rating < 6.5 && p.r10 != null && p.r10 <= -0.2) add(50, "warn", `${lvName(p)} caindo (${r1(p.rating)}, ${nf(p.r10, 1)} em 10')`, sw ? sw.how : alt, `${esc(p.perf || "")}${sw ? ` Opção: ${sw.who}.` : ""}`);
    else if (min >= 55 && p.rating && p.avg != null && p.rating < 6.7 && p.rating - p.avg <= -0.6 && !p.injury && !p.cameOn && (p.cond ?? 100) >= 55)
      add(47, "warn", `${lvName(p)} abaixo do normal (${r1(p.rating)})`, sw ? sw.how : alt, `A média dele nos últimos ${p.nAvg} jogos é ${r1(p.avg)}: hoje está ${nf(p.avg - p.rating, 1)} abaixo.${sw ? ` Opção: ${sw.who}.` : ""}`);
  }
  // quem está por cima agora
  if (min >= 15 && w10.opXg - w10.myXg >= 0.35) add(65, "risk", "Eles estão por cima nos últimos 10'", "Tácticas → Mentalidade um passo mais cautelosa, ou baixe a linha de pressão", `xG nos últimos 10': ${nf(w10.opXg, 2)} deles × ${nf(w10.myXg, 2)} seus; finalizações ${w10.opSh} × ${w10.mySh}.`, `xG deles ${x2(w10.opXg)}, seu ${x2(w10.myXg)}.`);
  else if (min >= 15 && w10.myXg - w10.opXg >= 0.35 && diff <= 0) add(35, "ok", "Você está por cima: não mexa", "Mantenha a tática; grito de incentivo se quiser", `xG nos últimos 10': ${nf(w10.myXg, 2)} × ${nf(w10.opXg, 2)}; finalizações ${w10.mySh} × ${w10.opSh}. O gol tende a sair.`);
  // placar e tempo
  const atk = M.bench.filter(b => b.sq && (b.g === "CA" || b.g === "PON" || b.g === "MEI")).sort((a, b) => (roleLevel(b.sq, b.g) ?? 0) - (roleLevel(a.sq, a.g) ?? 0))[0];
  const weakest = pitch.filter(p => ["VOL", "LAT"].includes(p.g)).sort((a, b) => (a.rating || 9) - (b.rating || 9))[0];
  if (diff < 0 && min >= 60) add(75 + Math.min(15, min - 60), "risk", `Perdendo aos ${min}': atacar`, `Tácticas → Mentalidade mais ofensiva${M.canSub && atk && weakest ? `; ${lvName(weakest)} sai, ${lvName(atk)} entra` : ""}`, `Faltam ${Math.max(0, 90 - min)} minutos e o xG do jogo está ${nf(M.myXg, 2)} × ${nf(M.opXg, 2)}.`);
  if (diff === 1 && min >= 75) add(60, "warn", `Segurar o ${M.gf}×${M.ga}`, `Tácticas → Mentalidade cautelosa${M.canSub ? "; troque um atacante cansado por um volante" : ""}`, `Faltam ${Math.max(0, 90 - min)} minutos${w10.opXg > w10.myXg ? `, e eles cresceram nos últimos 10' (xG ${x2(w10.opXg)} × ${x2(w10.myXg)})` : ""}.`);
  // adversário: onde atacar e quem anular
  for (const t of them.filter(t => t.onPitch && LV_DEF.includes(t.g) && (t.cond ?? 100) < 62).slice(0, 1))
    add(45, "ok", `Atacar em cima de ${lvName(t)} (${Math.round(t.cond)}%)`, "Instruções de Jogador do seu ponta/ala desse lado → Frequência da Finta: Fintar Mais; ataque por ali", `${esc((PROFILES[t.g] || {}).name || "Defensor")} deles sem fôlego${t.at60 ? `, abaixo de 60% aos ${t.at60}'` : ""}.`);
  for (const t of them.filter(t => t.onPitch && t.yellow && LV_DEF.includes(t.g)).slice(0, 1))
    add(42, "ok", `${lvName(t)} deles tem amarelo`, "Seu jogador mais driblador para cima dele (Fintar Mais)", "Ele não pode chegar forte: cada drible vira falta ou espaço.");
  const danger = them.filter(t => t.onPitch && t.g !== "GOL" && t !== them[0]).map(t => ({ t, s: (t.xg || 0) * 3 + (t.kp || 0) * 0.5 + (t.chances || 0) * 0.5 + Math.max(0, (t.rating || 0) - 6.8) * 2 })).sort((a, b) => b.s - a.s)[0];
  if (danger && min >= 15 && danger.s >= 1.2) {
    const mark = lvMarker(M, danger.t);
    add(48, "warn", `Anular ${lvName(danger.t)}`, `Tácticas → Adversário → ${lvName(danger.t)}: Marcar sempre apertadamente e Pressionar sempre${mark ? ` (quem marca: ${lvName(mark)})` : ""}`, `Nota ${r1(danger.t.rating)}, xG ${nf(danger.t.xg || 0, 2)}, ${danger.t.kp || 0} passe${danger.t.kp === 1 ? "" : "s"} decisivo${danger.t.kp === 1 ? "" : "s"}, ${danger.t.chances || 0} chance${danger.t.chances === 1 ? "" : "s"} criada${danger.t.chances === 1 ? "" : "s"}.`);
  }
  if (M.ht) {
    const talk = M.diff > 0 ? "cobrança leve (não relaxar)" : M.diff < 0 ? (M.myXg >= M.opXg ? "incentivo (vocês criam mais)" : "cobrança (eles estão melhores)") : M.myXg > M.opXg + 0.2 ? "incentivo (o time está melhor)" : M.opXg > M.myXg + 0.2 ? "cobrança (eles criaram mais)" : "calma (jogo parelho)";
    add(80, "nt", "Preleção do intervalo", `Tom de ${talk}`, `Placar ${M.gf}×${M.ga}, xG ${x2(M.myXg)} × ${x2(M.opXg)}.`);
  }
  try { out.push(...liveInsights(M)); } catch (e) { console.warn("leituras", e); }
  const keep = x => x.score >= 88 || ["poupar", "banco", "amarelos"].includes(x.id) || /^(Preparar a troca|Preleção)|amarelado/.test(x.title);
  return (M.done ? out.filter(keep) : out).sort((a, b) => b.score - a.score);
}

// Plano de trocas: quem sai, quem entra e em que parada. Regra de jogo oficial: 5 trocas em 3 paradas,
// e trocar no intervalo não gasta parada. A ordem vem do físico (quem chega primeiro a 60%) e da nota.
const LV_SUBS = 5, LV_WIN = 3;
function lvSubPlan(M) {
  const { min } = M, first = M.period === "FirstHalf" || M.ht;
  const wins = M.wins;
  const subsLeft = M.free ? M.bench.length : Math.max(0, LV_SUBS - M.used), winLeft = M.free ? 9 : Math.max(0, LV_WIN - wins), need = [];
  for (const p of M.pitch) {
    const c = p.cond ?? 100; let at = null, why = "";
    // goleiro e quem acabou de entrar só saem por lesão ou esgotamento
    if ((p.g === "GOL" || p.cameOn) && !p.injury && c >= 55) continue;
    if (p.injury) { at = min; why = "lesionado"; }
    else if (c < 55) { at = min; why = `${Math.round(c)}% de condição`; }
    else if (p.at60 != null) { at = Math.max(min, p.at60 - 2); why = `chega a 60% de condição aos ${p.at60}'`; }
    else if (min >= 25 && p.rating && p.avg != null && p.rating - p.avg <= -0.6) { at = Math.max(min, 60); why = `nota ${r1(p.rating)}, média ${r1(p.avg)}`; }
    else if (min >= 25 && p.rating && p.rating < 6.3) { at = Math.max(min, 60); why = `nota ${r1(p.rating)}`; }
    else if (p.yellow && LV_DEF.includes(p.g)) { at = Math.max(min, 65); why = "defensor com amarelo"; }
    else if (min >= 60 && c < 66) { at = Math.max(min, 70); why = `${Math.round(c)}% de condição`; }
    if (at == null || at > 86) continue;
    need.push({ p, at, why, now: !!p.injury || c < 55, ht: first && !p.injury && c >= 55 && at <= 55 });
  }
  need.sort((a, b) => b.now - a.now || a.at - b.at);
  const taken = new Set(), rows = [];
  for (const n of need.slice(0, subsLeft)) {
    const s = M.bench.filter(b => b.sq && !taken.has(b) && (b.g === n.p.g || (NEAR[n.p.g] || []).includes(b.g)))
      .map(b => ({ b, lv: roleLevel(b.sq, n.p.g) ?? 0 })).sort((a, z) => z.lv - a.lv || (z.b.cond ?? 0) - (a.b.cond ?? 0))[0] || null;
    if (s) taken.add(s.b);
    rows.push({ ...n, sub: s });
  }
  // paradas: trocas a até 6 minutos uma da outra saem juntas; acima do limite, juntam na última parada possível
  const ht = rows.filter(r => r.ht), wn = rows.filter(r => !r.ht).sort((a, b) => a.at - b.at), groups = [];
  for (const r of wn) { const g = groups[groups.length - 1]; if (g && r.at - g.at <= 6) g.rows.push(r); else groups.push({ at: r.at, rows: [r] }); }
  while (groups.length > Math.max(1, winLeft)) { const g = groups.pop(); groups[groups.length - 1].rows.push(...g.rows); }
  return { subsLeft, winLeft, wins, over: winLeft === 0 && groups.length > 0, groups: [...(ht.length ? [{ ht: true, rows: ht }] : []), ...groups], extra: Math.max(0, need.length - subsLeft) };
}
function lvPlanCard(M) {
  if (M.ft) return "";
  const P = lvSubPlan(M), n = (k, a, b) => `${k} ${k === 1 ? a : b}`;
  const when = g => g.ht ? "Intervalo" : g.at <= M.min + 1 ? "Agora" : `Aos ${g.at}'`;
  const body = !P.subsLeft || !M.canSub ? `<p class="note">${P.subsLeft ? "As 3 paradas já foram usadas" : "Sem trocas restantes"}. Se alguém cansar, mude a função dele para uma de menos corrida.</p>`
    : !P.groups.length ? `<p class="note">Nenhuma troca precisa ser planejada agora: ninguém perto de 60% de condição, sem lesão e sem nota bem abaixo da média. O plano muda sozinho se isso mudar.</p>`
    : P.groups.map(g => `<div class="lv-pl"><span class="lv-pl-t${g.ht ? " ht" : g.at <= M.min + 1 ? " now" : ""}">${when(g)}</span><div class="lv-pl-r">${g.rows.map(r => `<p><b>${lvName(r.p)}</b> sai${r.sub ? `, <b>${esc(shortName(r.sub.b.name))}</b> entra` : ", sem reserva da posição no banco"}<small>${esc(r.why)}${r.sub ? ` · ${esc(shortName(r.sub.b.name))}: nível ${lvText(r.sub.lv)} na posição, ${Math.round(r.sub.b.cond ?? 100)}%` : ""}</small></p>`).join("")}</div></div>`).join("");
  return `<div class="card-plain lv-plan"><div class="xi-top"><h2 class="card-title">Plano de trocas</h2><span class="muted">${M.free ? "amistoso: sem limite de 5" : `${n(P.subsLeft, "troca", "trocas")} e ${n(P.winLeft, "parada", "paradas")} restantes`}</span></div>
    ${body}
    ${P.over && M.canSub ? `<p class="note">As 3 paradas já foram usadas: faça estas trocas agora, no intervalo.</p>` : ""}${P.extra ? `<p class="note">Mais ${n(P.extra, "jogador cansando", "jogadores cansando")} do que trocas restantes: os outros seguram com a função de menos corrida.</p>` : ""}
    <p class="note lv-pl-rule">Jogo oficial: 5 trocas em 3 paradas. Trocar no intervalo não gasta parada. No FM: Substituições.</p></div>`;
}

// Banco: quem pode entrar, com a vaga em que rende mais e a condição
function lvBenchCard(M) {
  if (M.ft) return "";
  const rows = M.bench.filter(b => b.sq).map(b => { const g = b.g || b.sq.group, lv = roleLevel(b.sq, g); return { b, g, lv }; }).sort((a, z) => (z.lv ?? 0) - (a.lv ?? 0));
  if (!rows.length) return "";
  return `<div class="card-plain lv-bench"><h2 class="card-title">Banco</h2>${rows.map(r => `<button class="lv-o lv-bn" data-open="${r.b.sq.idx}"><b>${lvName(r.b)}</b><span>${esc((PROFILES[r.g] || {}).short || "")} · nível ${lvText(r.lv)} · ${Math.round(r.b.cond ?? 100)}%${r.b.avg != null ? ` · média ${r1(r.b.avg)}` : ""}</span></button>`).join("")}</div>`;
}

// Alerta: decisão urgente nova (vermelha) toca um som e pisca o título da aba, em qualquer página do Radar
const LV_SND = "radar.lvSound";
let lvAudio = null;
const lvSoundOn = () => localStorage.getItem(LV_SND) !== "0";
function lvBeep() {
  try {
    lvAudio = lvAudio || new (window.AudioContext || window.webkitAudioContext)();
    if (lvAudio.state === "suspended") lvAudio.resume();
    const t = lvAudio.currentTime;
    [[0, 784], [0.2, 988]].forEach(([d, f]) => { const o = lvAudio.createOscillator(), g = lvAudio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.22, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18); o.connect(g).connect(lvAudio.destination); o.start(t + d); o.stop(t + d + 0.2); });
  } catch { }
}
// o navegador só libera o som depois de um clique na página: o primeiro clique destrava
document.addEventListener("pointerdown", () => { if (lvSoundOn() && (!lvAudio || lvAudio.state === "suspended")) { try { lvAudio = lvAudio || new (window.AudioContext || window.webkitAudioContext)(); lvAudio.resume(); } catch { } } }, { passive: true });
function lvFlash(txt) {
  clearInterval(S._lvFl); const base = S._lvTitle || (S._lvTitle = document.title); let n = 0;
  S._lvFl = setInterval(() => { document.title = n++ % 2 ? base : `⚠ ${txt}`; if (n > 15 || document.hasFocus()) { clearInterval(S._lvFl); document.title = base; } }, 900);
}
const LV_OVER = "Eles estão por cima nos últimos";
const lvKeyOf = t => String(t).replace(/<[^>]+>/g, "").replace(/[\d,.%'()×]+/g, "").trim();
// Avisos no Windows: vão para a central de notificações (com o FM em tela cheia, o balão fica atrás do jogo)
const LV_NTF = "radar.lvNotify";
const lvNotifyOn = () => localStorage.getItem(LV_NTF) === "1" && "Notification" in window && Notification.permission === "granted";
function lvNotify(title, body, tag) {
  if (!lvNotifyOn() || (document.hasFocus() && !document.hidden)) return;
  try { const n = new Notification(title, { body, tag: tag || title, icon: "icon-192.png", silent: lvSoundOn() }); n.onclick = () => { window.focus(); location.hash = "aovivo"; n.close(); }; } catch { }
}
function lvToggleNotify() {
  if (!("Notification" in window)) return;
  if (localStorage.getItem(LV_NTF) === "1") { localStorage.setItem(LV_NTF, "0"); render(); return; }
  Notification.requestPermission().then(p => { localStorage.setItem(LV_NTF, p === "granted" ? "1" : "0"); render();
    if (p === "granted") try { new Notification("Radar FM27", { body: "Avisos ligados: o Radar chama você durante a partida.", icon: "icon-192.png" }); } catch { } });
}
// botões de som e de aviso no Windows (também antes do jogo, para deixar ligado)
function lvAlertBtns() {
  const snd = lvSoundOn(), ntf = localStorage.getItem(LV_NTF) === "1", can = "Notification" in window, den = can && Notification.permission === "denied";
  const ovl = lvOverlayOn(), ovs = (S.status || {}).overlay || "", ovOff = /^desligado/.test(ovs);
  return `<div class="lv-btns"><button class="btn sm lv-snd${ovl && !ovOff ? " on" : ""}" data-lvovl aria-pressed="${ovl}" title="${ovOff ? esc(`Aviso dentro do FM ${ovs}. Reinstale o Radar para tentar de novo.`) : "Mostra o aviso num cartão pequeno no canto da tela do FM, por alguns segundos. Feche no × se quiser. Toque para ligar ou desligar (ao ligar, aparece um aviso de teste no FM)."}"><i class="lv-dot${ovl && !ovOff ? " on" : ""}"></i>${ovOff ? "Aviso no FM indisponível" : "Aviso no FM"}</button>${ovl && !ovOff ? `<button class="btn sm lv-snd lv-pos" data-lvpos title="Canto da tela do FM onde o aviso aparece. Toque para mudar (aparece um teste no jogo).">Canto: ${LV_CORNER[lvPos()]}</button>` : ""}<button class="btn sm lv-snd${snd ? " on" : ""}" data-lvsnd aria-pressed="${snd}"><i class="lv-dot${snd ? " on" : ""}"></i>${snd ? "Som ligado" : "Ligar som"}</button><button class="btn sm lv-snd${lvTipsOn() ? " on" : ""}" data-lvtips aria-pressed="${lvTipsOn()}" title="Leituras do auxiliar técnico e do analista durante o jogo, uma de cada vez. Desligado, ficam só gol, intervalo e urgência."><i class="lv-dot${lvTipsOn() ? " on" : ""}"></i>Auxiliar e analista</button>${can ? `<button class="btn sm lv-snd${ntf && !den ? " on" : ""}" data-lvntf aria-pressed="${ntf}"${den ? ' title="O navegador bloqueou: libere as notificações do 127.0.0.1 nas configurações do site"' : ' title="Manda o aviso para o Windows quando o cartão dentro do FM não aparece. Com o cartão funcionando, sai só ele, para não repetir."'}><i class="lv-dot${ntf && !den ? " on" : ""}"></i>${den ? "Avisos bloqueados no navegador" : "Reserva no Windows"}</button>` : ""}</div>`;
}
// O aviso do Windows sai sempre na tela principal, e o FM em tela cheia fica por cima dele: ele só aparece quando
// o FM perde o foco. Por isso o aviso também aparece grande na própria janela do Radar (a segunda tela, sempre à vista).
function lvToast(title, body, tone) {
  let box = document.getElementById("lvToasts");
  if (!box) { box = document.createElement("div"); box.id = "lvToasts"; box.className = "lv-toasts"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "assertive"); document.body.append(box); }
  const t = document.createElement("div"), now = new Date();
  t.className = `lv-toast lv-t-${tone || "bad"}`;
  t.innerHTML = `<button class="lv-tx" aria-label="Fechar aviso">×</button><b>${esc(title)}</b>${body ? `<span>${esc(body)}</span>` : ""}<small>${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} · toque para abrir o Ao vivo</small>`;
  t.addEventListener("click", e => { t.remove(); if (!e.target.closest(".lv-tx") && S.page !== "aovivo") location.hash = "aovivo"; });
  box.prepend(t);
  while (box.children.length > 3) box.lastElementChild.remove();
  setTimeout(() => t.remove(), 90000);
  // a borda da janela pisca algumas vezes, para chamar o olho de canto
  const EDGE = ["lv-alerting", "lv-e-good", "lv-e-bad", "lv-e-info"];
  document.body.classList.remove(...EDGE); void document.body.offsetWidth;
  document.body.classList.add("lv-alerting", `lv-e-${tone || "bad"}`); clearTimeout(S._lvEdge); S._lvEdge = setTimeout(() => document.body.classList.remove(...EDGE), 6000);
}
// Aviso dentro do FM: o plugin desenha um cartão pequeno num canto da tela do jogo por alguns segundos (ligado de saída),
// com o som dele. Só o × do cartão recebe clique.
const LV_POS = "radar.lvOvPos", LV_CORNER = { tr: "em cima, à direita", tl: "em cima, à esquerda", br: "embaixo, à direita", bl: "embaixo, à esquerda" };
const lvPos = () => LV_CORNER[localStorage.getItem(LV_POS)] ? localStorage.getItem(LV_POS) : "tr";
const lvTest = () => lvOverlay("Aviso do Radar neste canto", "Gol, intervalo e decisão urgente aparecem aqui. Some sozinho, ou feche no ×.", "info", myClubUid() ? `club.${myClubUid()}` : "");
const LV_OVL = "radar.lvOverlay";
const lvOverlayOn = () => localStorage.getItem(LV_OVL) !== "0";
function lvOverlay(title, body, tone, img) {
  if (!lvOverlayOn()) return Promise.resolve(null);
  const seg = x => encodeURIComponent(String(x || " ").replace(/\//g, "∕").slice(0, 180)) || "%20";
  return fetch(`/api/overlay/${tone || "bad"}/${seg(title)}/${seg(body)}/${lvPos()}.${lvSoundOn() ? 1 : 0}${img ? "." + img : ""}`, { headers: { "X-Radar": "1" } }).then(r => r.ok ? r.json() : null).catch(() => null);
}
function lvToggleOverlay() {
  const on = !lvOverlayOn(); localStorage.setItem(LV_OVL, on ? "1" : "0"); render();
  if (on) lvTest().then(r => { if (r && !r.ok) alert(`O aviso dentro do FM está ${r.state}.`); });
}
// Várias telas do Radar abertas (janela, navegador, aba esquecida): cada aviso sai uma vez só, pela primeira que pedir
const LV_ME = Math.random().toString(36).slice(2, 10);
const radarClaim = (key, secs, who) => fetch(`/api/claim/${encodeURIComponent(String(key).replace(/\//g, "-")).slice(0, 200)}/${secs}/${who || Math.random().toString(36).slice(2, 10)}`, { cache: "no-store", headers: { "X-Radar": "1" } }).then(r => r.ok ? r.json() : null).then(r => !r || r.first !== false).catch(() => true);
// jogador sem foto no pacote: vai o escudo do seu time
const lvImg = async img => !/^face\./.test(img || "") || await fetch(`/img/face/${img.slice(5)}`).then(r => r.ok).catch(() => false) ? img : myClubUid() ? `club.${myClubUid()}` : "";
// O placar do FM volta atrás durante a repetição do gol e zera por um instante na volta do intervalo. Vale o maior já visto;
// só desce (gol anulado) se continuar menor depois de 2 minutos de jogo e 40 segundos de relógio. Devolve true enquanto não bate.
function lvSettle(L) {
  if (!L || L.matchHomeScore == null || L.matchAwayScore == null) return false;
  if (L._raw) return L._replay;
  const id = `${L.matchHomeTeamName}|${L.matchAwayTeamName}`, h = +L.matchHomeScore, a = +L.matchAwayScore, sec = s => String(s || "").split(":").reduce((x, y) => x * 60 + +y, 0);
  let T = S._lvTop; if (!T || T.id !== id || (L.matchStatePeriod === "KickOff" && L.live)) T = S._lvTop = { id, h, a, off: 0, low: null };
  L._raw = true; L._replay = false;
  if (L.ended || L.matchStatePeriod === "FullTime") { if (h + a > 0) { T.h = h; T.a = a; } }
  else if (h < T.h || a < T.a) {
    const g = sec(L.matchTime), t = sec(L.at); T.low = T.low || { g, t };
    if (g - T.low.g >= 120 && t - T.low.t >= 40) { T.h = h; T.a = a; T.off++; T.low = null; } else L._replay = true;
  } else { T.h = h; T.a = a; T.low = null; }
  L.matchHomeScore = T.h; L.matchAwayScore = T.a;
  return L._replay;
}
async function lvRing(title, body, key, tone, img) {
  lvFlash(title); lvToast(title, body, tone);
  // gol, leitura e apito saem uma vez por jogo (gol anulado e marcado de novo leva outra chave); o resto não volta antes de 15 minutos
  if (!await radarClaim(`${S._lvMatch}|${key}`, /^(gol-|dica-|fim)/.test(key) ? 3600 : 900)) return;
  anLiveSay(title, body);
  // um canal só: o cartão dentro do FM, com o som dele; o aviso do Windows e o som da página ficam para quando ele não aparece
  const r = await lvOverlay(title, body, tone, await lvImg(img));
  if (r && r.ok) return;
  lvNotify(title, body, key); if (lvSoundOn()) lvBeep();
}
const lvTeamUid = (L, home) => Math.round(+(L[home ? "homeTeam.UniqueId" : "awayTeam.UniqueId"])) || 0;
// foto do jogador citado na decisão
const lvFaceIn = (M, title) => { const p = M.pitch.find(q => q.uid != null && lvName(q).length > 2 && title.includes(lvName(q))); return p ? `face.${Math.round(p.uid)}` : ""; };
const lvPlain = t => String(t || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
function lvAlertFrom(L) {
  const replay = lvSettle(L);
  if (/[?&]selftest=/.test(location.search)) return;
  // apito final: o resultado contra o que cada time criou
  if (L && (L.ended || L.matchStatePeriod === "FullTime")) {
    if (S._lvMatch !== `${L.matchHomeTeamName}|${L.matchAwayTeamName}` || S._lvEnd === S._lvMatch) return;
    S._lvEnd = S._lvMatch; const F = insFinal(liveModel(L)); lvRing(F.title, F.body, "fim", F.tone, F.img); return;
  }
  if (!L || !L.live || replay) return;
  const M = liveModel(L), all = liveDecisions(M), dec = all.filter(x => x.tone === "risk" || x.score >= 85), id = `${L.matchHomeTeamName}|${L.matchAwayTeamName}`;
  const keys = dec.map(x => lvKeyOf(x.title)), off = (S._lvTop || {}).off || 0;
  const st = { gf: M.gf, ga: M.ga, period: M.period, mood: M.hist.length < 3 ? 0 : (M.w10.myXg - M.w10.opXg <= -0.15 ? -1 : M.w10.myXg - M.w10.opXg >= 0.15 ? 1 : 0) };
  if (S._lvMatch !== id) { S._lvMatch = id; S._lvEnd = null; S._lvSeen = new Set(keys); S._lvTipAt = M.min; S._lvSt = st; S._lvConc = S._lvFoco = null; S._lvQuiet = 0; return; }
  const was = S._lvSt || st; S._lvSt = st;
  const mineHome = L.isHomeTeamHuman !== false, uidOf = h => { const u = lvTeamUid(L, h); return u ? `club.${u}` : ""; }, mine = uidOf(mineHome), opp = uidOf(!mineHome);
  const clock = L.matchTime ? `${L.matchTime} · ` : "";
  // gol: o seu e o deles
  const d = st.gf - st.ga, gl = n => n === 1 ? "um gol" : `${n} gols`;
  if (st.ga > was.ga || st.gf > was.gf) S._lvQuiet = Date.now() + 25000;
  if (st.ga > was.ga) {
    S._lvConc = { ga: st.ga, min: M.min, g: new Map(M.them.map(t => [t.uid, [t.goals || 0, t.assists || 0]])) };
    lvRing(`Gol deles: ${st.gf}×${st.ga}`, `${clock}${d > 0 ? `Você segue na frente por ${gl(d)}.` : d < 0 ? `Atrás por ${gl(-d)}.` : "Empataram."}`, `gol-op-${st.ga}-${off}`, "bad", opp); return;
  }
  if (st.gf > was.gf) { lvRing(`Gol seu: ${st.gf}×${st.ga}`, `${clock}${d > 1 ? `${d} gols de vantagem.` : d === 1 ? "À frente." : d === 0 ? "Empatou." : `Faltam ${gl(-d)} para empatar.`}`, `gol-me-${st.gf}-${off}`, "good", mine); return; }
  // quem fez o gol deles só entra nos dados depois da repetição: aí vem quem foi e como anular
  const C = S._lvConc;
  if (C && Date.now() >= (S._lvQuiet || 0) - 15000) {
    const up = i => M.them.find(t => +[t.goals, t.assists][i] > (C.g.get(t.uid) || [0, 0])[i]), who = up(0), ass = up(1);
    if (who || M.min - C.min > 5) S._lvConc = null;
    if (who && lvTipsOn() && !M.done && !M.ht && who.onPitch) {
      const nm = lvPlain(lvName(who)), mk = lvMarker(M, who);
      [`Anular ${nm}`, `adv ${nm}`].forEach(k => S._lvSeen.add(k)); S._lvTipAt = M.min;
      lvRing(`Quem marcou: ${nm}`, `Adversário → ${nm}: Marcar sempre apertadamente.${mk ? ` Quem marca: ${lvPlain(lvName(mk))}.` : ""}${ass ? ` Passe de ${lvPlain(lvName(ass))}.` : ""}`, `dica-gol-${C.ga}-${off}`, "info", opp); return;
    }
  }
  // intervalo: as duas decisões mais fortes
  if (st.period === "HalfTime" && was.period !== "HalfTime") { lvRing(`Intervalo: ${st.gf}×${st.ga}`, `xG ${x2(M.myXg)} × ${x2(M.opXg)}. ${all.filter(x => x.title !== "Preleção do intervalo").slice(0, 3).map(x => lvPlain(x.title)).join(" · ") || "Nada urgente para mudar."}`, "intervalo", "info", mine); return; }
  // decisão urgente nova
  const fresh = dec.filter((x, i) => !S._lvSeen.has(keys[i])); keys.forEach(k => S._lvSeen.add(k));
  if (fresh.length) { lvRing(lvPlain(fresh[0].title), lvTipBody(fresh[0]), lvKeyOf(fresh[0].title), "bad", lvFaceIn(M, fresh[0].title) || mine); return; }
  // o jogo virou: eles passaram a mandar nos últimos 10 minutos
  if (st.mood === -1 && was.mood !== -1 && !M.done && M.min < 88 && Date.now() >= (S._lvQuiet || 0) && !S._lvSeen.has(LV_OVER)) { S._lvSeen.add(LV_OVER); lvRing("Eles estão por cima", `Últimos 10 minutos: xG deles ${x2(M.w10.opXg)}, seu ${x2(M.w10.myXg)}.`, "mood", "bad", opp); return; }
  lvTips(M, all, clock, mine);
}
// Leituras do auxiliar e do analista: uma de cada vez, com folga de 3 minutos de jogo e 16 segundos de relógio
// (vale para todas as telas abertas). Cada leitura avisa uma vez por jogo.
const LV_TIPS = "radar.lvTips", lvTipsOn = () => localStorage.getItem(LV_TIPS) !== "0";
// texto do cartão: a ação com o número que a sustenta; quando a ação é não mexer, vale o porquê
function lvTipBody(x) {
  const how = lvPlain(x.how || ""), why = lvPlain(x.why || ""), by = x.by ? `${x.by}: ` : "", n = lvPlain(x.n || "");
  const t = !how || /^(Mantenha|Siga|Não )/.test(how) ? `${why}${how && why.length + how.length < 112 ? ` ${how}.` : ""}` : `${how}.${n && how.length + n.length < 116 ? ` ${n}` : ""}`;
  return `${by}${t}`.slice(0, 180);
}
const lvTipKey = x => x.id || lvKeyOf(x.title);
// o mesmo adversário não rende dois avisos seguidos por motivos parecidos
const lvTipOpp = x => { const m = /Adversário → ([^:]+):/.exec(x.how || ""); return m ? `adv ${m[1]}` : ""; };
async function lvTips(M, all, clock, mine) {
  if (!lvTipsOn() || M.ht || M.min >= 88 || S._lvTipBusy || Date.now() < (S._lvQuiet || 0) || M.min - (S._lvTipAt ?? 0) < 3) return;
  const x = all.filter(x => x.score >= 40 && !S._lvSeen.has(lvTipKey(x)) && !S._lvSeen.has(lvKeyOf(x.title)) && !S._lvSeen.has(lvTipOpp(x) || "-"))[0]; if (!x) return;
  S._lvTipBusy = 1;
  try {
    if (!await radarClaim(`${S._lvMatch}|folga`, 16)) return;
    S._lvSeen.add(lvTipKey(x)); S._lvSeen.add(lvKeyOf(x.title)); if (lvTipOpp(x)) S._lvSeen.add(lvTipOpp(x));
    S._lvTipAt = M.min; if (x.side) S._lvFoco = x.side;
    await lvRing(lvPlain(x.title), lvTipBody(x), `dica-${lvTipKey(x)}`, x.tone === "ok" ? "good" : x.tone === "risk" ? "bad" : "info", lvFaceIn(M, x.title) || mine);
  } finally { S._lvTipBusy = 0; }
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

// Campo com o seu time: anel = condição, número = nota.
// Cada jogador entra na linha da posição em que está jogando (a vaga dele na tática lida do FM; quem não está nela,
// pela posição natural), sempre com o mesmo desenho: goleiro, linha de defesa com os laterais nas pontas, volantes,
// meias, pontas abertos e atacantes. Assim ninguém fica em cima de outro, mesmo com a tática lida antes da escalação mudar.
const LV_LINE = { GOL: 6, ZAG: 21, VOL: 37, MC: 51, MEI: 64, CA: 84 }, LV_WIDE = { LAT: [27, "ZAG"], PON: [72, "MEI"] };
const LV_ROW = c => c === "GK" ? 0 : /^(WB|D(?!M))/.test(c) ? 1 : /^DM/.test(c) ? 2 : /^AM/.test(c) ? 4 : /^ST/.test(c) ? 5 : 3;
const LV_SIDE = c => /CR$/.test(c) ? 1 : /CL$/.test(c) ? 3 : /R$/.test(c) ? 0 : /L$/.test(c) ? 4 : 2;
function lvTsiSlots(t) {
  const sl = ((t && t.players) || []).map(x => x.ip && x.ip.slot).filter(Boolean);
  if (sl.length !== 11) return null;
  const o = sl.slice().sort((a, b) => LV_ROW(a) - LV_ROW(b) || LV_SIDE(a) - LV_SIDE(b));
  return o[0] === "GK" ? o : null;
}
// Campo ao vivo em três vistas, todas com dados do FM: a formação (a mesma da tela do jogo), onde cada um ficou
// com a bola e sem a bola. No campo da tela o ataque é para a direita e a lateral esquerda fica em cima.
const LV_VIEW = "radar.lvView", LV_VIEWS = [["form", "Formação"], ["i", "Com a bola"], ["o", "Sem a bola"]];
// posição na formação, em bits do FM -> [linha, lado em % da largura, setor]; os centrais trazem junto o bit de esquerda ou direita
const LV_SPOT = { 1: ["GK", 0, "GOL"], 2: ["D", 0, "ZAG"], 4: ["D", 43, "LAT"], 8: ["D", -43, "LAT"], 16: ["D", 0, "ZAG"], 32: ["DM", 43, "LAT"], 64: ["DM", -43, "LAT"], 128: ["DM", 0, "VOL"], 256: ["M", 43, "PON"], 512: ["M", -43, "PON"], 1024: ["M", 0, "MC"], 2048: ["AM", 43, "PON"], 4096: ["AM", -43, "PON"], 8192: ["AM", 0, "MEI"], 16384: ["ST", 0, "CA"] };
const LV_ROWX = { GK: 5, D: 22, DM: 39, M: 56, AM: 73, ST: 90 };
function lvSpot(p) {
  const v = +p.pos || 0, s = LV_SPOT[v & 0x7fff]; if (!s) return null;
  return { row: s[0], y: 50 + s[1] + (s[1] ? 0 : v & 0x100000 ? -21.5 : v & 0x200000 ? 21.5 : 0), g: s[2] };
}
function lvFormLayout(M) {
  const R = M.pitch.map(p => [p, lvSpot(p)]);
  return R.length && R.every(r => r[1]) ? new Map(R.map(([p, s]) => [p, [LV_ROWX[s.row], s.y]])) : null;
}
// Posição média do FM em metros a partir do centro. Escala fixa na largura (a forma não muda quando alguém sai); quem
// acabou de entrar fica no lugar de quem substituiu, com contorno tracejado, até correr 1,5 km (uns 12 minutos): antes disso
// a média do FM é de poucos lances e põe um atacante na própria defesa.
// o FM apaga a posição de quem sai: a última de cada vaga fica guardada, para valer também se a página recarregar
function lvLastSpots(M) {
  const id = M.L.matchTitle;
  if (!S._lvLast) try { S._lvLast = JSON.parse(localStorage.getItem("radar.lvLast") || "null"); } catch {}
  if (!S._lvLast || S._lvLast.id !== id || (M.min < 3 && M.L.matchStatePeriod !== "SecondHalf")) S._lvLast = { id };
  return S._lvLast;
}
function lvAvgLayout(M, k) {
  const X = k + "x", Y = k + "y", last = lvLastSpots(M), was = JSON.stringify(last);
  const fresh = p => p.subOn && (p.dist || 0) < 1.5;
  for (const p of M.me) if (p[X] != null && p[Y] != null && !fresh(p)) { const t = p.tsi >= 0 ? p.tsi : p.lastTsi; if (t != null && t >= 0 && (p.onPitch || !last[k + t])) last[k + t] = [p[X], p[Y]]; }
  const now = JSON.stringify(last); if (now !== was) localStorage.setItem("radar.lvLast", now);
  const P = M.pitch.map(p => { const has = p[X] != null && p[Y] != null, own = has && !(fresh(p) && last[k + p.tsi]), v = own ? [p[X], p[Y]] : last[k + p.tsi]; return v && { p, own, x: v[0], y: v[1] }; }).filter(Boolean);
  if (P.length < M.pitch.length - 1 || P.filter(q => q.own).length < 7) return null;
  const gk = P.find(q => q.p.tsi === 0) || P.reduce((a, b) => b.y < a.y ? b : a), F = P.filter(q => q !== gk);
  const y0 = Math.min(...F.map(q => q.y)), y1 = Math.max(...F.map(q => q.y)), mx = F.reduce((a, q) => a + q.x, 0) / F.length, w = Math.max(15, ...F.map(q => Math.abs(q.x - mx)));
  for (const q of F) { q.u = y1 > y0 ? 24 + (q.y - y0) / (y1 - y0) * 70 : 55; q.v = 34 + (q.x - mx) / w * 27; }
  gk.u = 6; gk.v = 34;
  // afasta só o necessário para um nome não cobrir o outro: cada jogador (foto, nome e condição) ocupa até uns 112 × 96 px
  const W = (document.querySelector("#view .lv-pitch") || {}).offsetWidth || 800, gx = 112 / W * 105, gy = 96 / W * 105;
  for (let it = 0; it < 200; it++) {
    let moved = false;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], dx = b.u - a.u, dy = b.v - a.v, px = gx - Math.abs(dx), py = gy - Math.abs(dy);
      if (px <= 0 || py <= 0) continue;   // retângulos (nome + foto) não se tocam
      // empurra pelo lado que precisa de menos movimento
      if (px / gx < py / gy) { const s = (dx >= 0 ? 1 : -1) * (px / 2 + .05); a.u -= s; b.u += s; }
      else { const s = (dy >= 0 ? 1 : -1) * (py / 2 + .05); a.v -= s; b.v += s; }
      moved = true;
    }
    for (const q of P) { q.u = Math.max(5, Math.min(100, q.u)); q.v = Math.max(6, Math.min(60, q.v)); }
    if (!moved) break;
  }
  const out = new Map(P.map(q => [q.p, [q.u / 105 * 100, q.v / 68 * 100]])); out.guess = new Set(P.filter(q => !q.own).map(q => q.p));
  return out;
}
// a vista escolhida; sem esse dado no FM, a próxima que tiver
function lvView(M) {
  const want = localStorage.getItem(LV_VIEW) || "form", make = { form: () => lvFormLayout(M), i: () => lvAvgLayout(M, "i"), o: () => lvAvgLayout(M, "o"), a: () => lvAvgLayout(M, "a") };
  const has = LV_VIEWS.map(v => v[0]).filter(v => make[v]());
  const k = has.includes(want) ? want : has[0] || (make.a() ? "a" : "");
  return { k, has, at: k ? make[k]() : null };
}
function lvLayout(M) {
  const V = lvView(M); if (V.at) return V.at;
  const t = (S.tactic || {}).tactic, slotByName = new Map(((t && t.players) || []).filter(x => x.ip).map(x => [fold(x.player), x.ip.slot]));
  // O FM diz a vaga de cada um na escalação (tsi 0 a 10), e quem entra herda a vaga de quem saiu. As vagas seguem
  // a ordem da formação: goleiro, defesa (alas junto), volantes, meio, meias, ataque; em cada linha, da direita para a esquerda.
  const bySlot = lvTsiSlots(t), slotOf = p => (bySlot && p.tsi >= 0 && bySlot[p.tsi]) || slotByName.get(fold(p.name));
  const side = p => { const c = slotOf(p); if (c) { const w = wideSide(c); return w === "L" ? -1 : w === "R" ? 1 : c.endsWith("CL") ? -.5 : c.endsWith("CR") ? .5 : 0; }
    const pos = String((p.sq || {}).pos || ""), m = /\(([^)]*)\)/.exec(pos), sd = m ? m[1] : "", l = sd.includes("E"), r = sd.includes("D"); return l && !r ? -1 : r && !l ? 1 : 0; };
  const grp = p => { const c = slotOf(p); return c ? slotGroup(c) : (p.sq && p.sq.group) || p.g || "MC"; };
  const rows = M.pitch.map(p => ({ p, g: grp(p), s: side(p) }));
  const out = new Map(), lines = {};
  // abertos (laterais e pontas): no máximo um de cada lado; quem sobra vai para o meio da linha
  for (const [g, [x, inner]] of Object.entries(LV_WIDE)) {
    const w = rows.filter(r => r.g === g).sort((a, b) => a.s - b.s);
    // com três zagueiros os laterais viram alas: um pouco mais à frente, para não colar no zagueiro do lado
    const wx = g === "LAT" && rows.filter(r => r.g === "ZAG").length >= 3 ? x + 4 : x;
    if (w.length >= 2) { const l = w[0], r = w[w.length - 1]; out.set(l.p, [wx, 10]); out.set(r.p, [wx, 90]); w.slice(1, -1).forEach(m => m.g = inner); }
    else if (w.length === 1) out.set(w[0].p, [wx, w[0].s > 0 ? 90 : 10]);
  }
  for (const r of rows) if (!out.has(r.p)) (lines[r.g in LV_LINE ? r.g : "MC"] = lines[r.g in LV_LINE ? r.g : "MC"] || []).push(r);
  for (const [g, list] of Object.entries(lines)) {
    list.sort((a, b) => a.s - b.s);
    // linha com laterais ou pontas na mesma faixa fica mais fechada no meio, para sobrar espaço nas pontas
    const wide = Object.entries(LV_WIDE).some(([wg, [, inner]]) => inner === g && rows.some(r => r.g === wg && out.has(r.p)));
    const n = list.length, span = Math.min(wide ? 44 : 60, 22 * (n - 1));
    list.forEach((r, i) => out.set(r.p, [LV_LINE[g], n === 1 ? 50 : 50 - span / 2 + span * i / (n - 1)]));
  }
  return out;
}
function livePitch(M) {
  if (!M.pitch.length) return "";
  const at = lvLayout(M);
  const dots = M.pitch.map((p, i) => {
    const xy = at.get(p); if (!xy) return ""; const [x, y] = xy, approx = !!(at.guess && at.guess.has(p));
    const flag = p.injury ? "lesão" : (p.cond ?? 100) < 55 ? "esgotado" : p.at60 && p.at60 - M.min <= 12 ? `60% aos ${p.at60}'` : p.yellow ? "amarelo" : "";
    return `<button class="xi-dot lv-pd${approx ? " approx" : ""}" title="${approx ? "Acabou de entrar: no lugar de quem saiu até o FM medir a posição dele" : ""}" style="--x:${x};--y:${y};--c:${lvCondColor(p.cond)}" ${p.sq ? `data-open="${p.sq.idx}"` : ""} aria-label="${esc(p.name)}: condição ${Math.round(p.cond ?? 0)}%, nota ${p.rating ? r1(p.rating) : "–"}">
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
const LV_COLS = [["rating", "Nota"], ["avg", "Média"], ["r10", "10'"], ["cond", "Cond."], ["at60", "60% aos"], ["xg", "xG"], ["shots", "Chutes"], ["kp", "P. dec."], ["passPct", "Passe %"], ["tackles", "Desarmes"], ["int", "Interc."], ["lost", "Perdas"], ["won", "Recup."], ["press", "Pressões"], ["dist", "Km"]];
function liveTable(M, list, mine) {
  const cols = LV_COLS.filter(([k]) => !(M.ft && (k === "r10" || k === "at60")) && !(!mine && k === "avg"));
  const sk = S.lvSort || "rating", dir = S.lvDir || -1;
  const val = (p, k) => p[k] == null ? -1e9 * dir : +p[k];
  const rows = list.filter(p => p.onPitch || p.wentOff || p.cameOn).sort((a, b) => (b.onPitch - a.onPitch) || dir * (val(a, sk) - val(b, sk)));
  const cell = (p, k) => {
    const v = p[k];
    if (k === "rating") return `<td><span class="lv-rt" style="--c:${lvRatColor(v)}">${v ? r1(v) : "–"}</span></td>`;
    if (k === "avg") { const d = v != null && p.rating ? p.rating - v : null; return `<td class="${d == null ? "" : d >= 0.3 ? "up" : d <= -0.3 ? "dn" : ""}" title="${v != null ? `média dos últimos ${p.nAvg} jogos` : "menos de 3 jogos com nota"}">${v != null ? r1(v) : "–"}</td>`; }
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
  return `<a class="card-plain lv-last" href="#partidas"><span class="lv-lc">${crest(m.homeUid)}${crest(m.awayUid)}</span><span class="lv-lt"><small>Último jogo</small><b>${res} ${a}×${b} contra o ${esc(me === "home" ? m.away : m.home)}</b><span class="muted">${[compPt(m.comp), m.day ? fmtD(m.day) : ""].filter(Boolean).map(esc).join(" · ")} · xG ${x2(m[me + "Xg"] || 0)} × ${x2(m[op + "Xg"] || 0)}</span></span><span class="btn">Ver a análise<svg><use href="#i-arrow"/></svg></span></a>`;
}
// Números do placar na ordem casa × fora, com o seu lado em destaque
function lvPair(mine, theirs, label, homeMine) {
  const m = `<b>${mine}</b>`, t = `<em>${theirs}</em>`;
  return `<span>${homeMine ? m : t}<i>×</i>${homeMine ? t : m}<small>${label}</small></span>`;
}
function pageLive() {
  const L = S.live || {};
  if (!S.live && ((S.status && S.status.live) || !S._liveTried)) { S._liveTried = 1; getJson("/api/live").then(d => { S.live = d; if (S.page === "aovivo") render(); }).catch(() => {}); return `<section class="hero"><div>${hero("aovivo", "")}</div></section>${stateCard("Carregando o jogo…", "Lendo placar, tempo e jogadores no FM.")}`; }
  if (!L.live && !L.ended && L.matchStatePeriod !== "FullTime") return `<section class="hero"><div>${hero("aovivo", "Durante a partida no FM, esta tela vira o seu banco de reservas: quem está por cima, quem vai cansar e quando, e as decisões do momento.")}</div></section>
    ${stateCard("Nenhum jogo agora", `Comece uma partida no FM (oficial ou amistoso). O Radar percebe sozinho e esta tela atualiza a cada 2 segundos. Gol, intervalo, urgências e as leituras do auxiliar e do analista aparecem como aviso grande nesta janela, com som se ligado. Deixe o Radar aberto na segunda tela. ${lvAlertBtns()}`)}
    ${lvLastMatch()}`;
  const M = liveModel(L), hUid = L["homeTeam.UniqueId"], aUid = L["awayTeam.UniqueId"], homeMine = L.isHomeTeamHuman !== false;
  const top = M.w10.myXg - M.w10.opXg, mood = M.hist.length < 3 || M.ft ? "" : top >= 0.15 ? `<span class="lv-mood me">Últimos 10': você por cima</span>` : top <= -0.15 ? `<span class="lv-mood op">Últimos 10': eles por cima</span>` : `<span class="lv-mood">Últimos 10': equilibrado</span>`;
  const bar = `<div class="card-plain lv-bar">
    <div class="lv-team h">${hUid ? crest(hUid) : ""}<b>${esc(L.matchHomeTeamName || "")}</b></div>
    <div class="lv-mid"><div class="lv-num">${L.matchHomeScore ?? 0}<span>×</span>${L.matchAwayScore ?? 0}</div>
      <div class="lv-clock">${M.ft ? "Fim de jogo" : `<i class="lv-dot on"></i>${esc(L.matchTime || "")} · ${esc(LV_PERIOD[M.period] || M.period)}`}</div></div>
    <div class="lv-team r">${aUid ? crest(aUid) : ""}<b>${esc(L.matchAwayTeamName || "")}</b></div>
    <div class="lv-kpis">${lvPair(x2(M.myXg), x2(M.opXg), "xG", homeMine)}${lvPair(lvSum(M.me, "shots"), lvSum(M.them, "shots"), "finalizações", homeMine)}${lvPair(lvSum(M.me, "sot"), lvSum(M.them, "sot"), "no alvo", homeMine)}<span><b>${M.used}</b><small>${M.used === 1 ? "troca feita" : "trocas feitas"}</small></span>${mood}</div></div>`;
  const dec = M.ft ? liveSummary(M) : liveDecisions(M), main = M.ft ? dec : dec.slice(0, 3), low = M.ft ? [] : dec.slice(3), rd6 = low.filter(x => x.by && x.score >= 40).slice(0, 6), reads = rd6.length === 5 ? rd6.slice(0, 4) : rd6, rest = low.filter(x => !reads.includes(x));
  const card = (x, big) => `<div class="lv-d ${x.tone}${big ? " lv-big" : ""}">${x.by ? `<small class="lv-by ${x.by === "Analista" ? "an" : "au"}">${x.by}</small>` : ""}<b>${x.title}</b>${x.how ? `<span class="lv-how">${x.how}</span>` : ""}<p>${x.why}</p></div>`;
  const decHtml = `<div class="card-plain lv-dec"><h2 class="card-title">${M.ft ? "Resumo do jogo" : "Decida agora"}</h2>
    ${main.length ? `<div class="lv-dl">${main.map(x => card(x, true)).join("")}</div>` : `<div class="lv-d ok lv-big"><b>Nada a mexer agora</b><p>Ninguém perto do limite físico, sem cartão perigoso e nenhum time dominando os últimos 10 minutos. O Radar avisa aqui quando mudar.</p></div>`}
    ${rest.length ? `<details class="lv-more"><summary>Outros sinais (${rest.length})</summary>${rest.map(x => card(x, false)).join("")}</details>` : ""}</div>`;
  const readHtml = reads.length ? `<div class="card-plain lv-reads"><div class="xi-top"><h2 class="card-title">Auxiliar e analista</h2><span class="muted">o que os números deste jogo dizem agora</span></div><div class="lv-rg n${reads.length}">${reads.map(x => card(x, false)).join("")}</div></div>` : "";
  const meName = esc(M.homeMine ? L.matchHomeTeamName : L.matchAwayTeamName), opName = esc(M.homeMine ? L.matchAwayTeamName : L.matchHomeTeamName);
  const chart = `<div class="card-plain lv-mom"><div class="xi-top"><h2 class="card-title">Quem está por cima</h2><span class="lv-leg"><i class="me"></i>${meName} <i class="op"></i>${opName}</span></div>
    ${liveChart(M)}
    ${M.ft ? "" : `<div class="lv-w10"><span><small>xG nos últimos 10'</small><b>${nf(M.w10.myXg, 2)} × ${nf(M.w10.opXg, 2)}</b></span><span><small>Finalizações nos últimos 10'</small><b>${M.w10.mySh} × ${M.w10.opSh}</b></span></div>`}</div>`;
  const watch = M.pitch.filter(p => p.at60 || (p.cond ?? 100) < 70 || p.yellow || (p.r10 != null && p.r10 <= -0.2)).sort((a, b) => (a.at60 || 999) - (b.at60 || 999) || (a.cond ?? 100) - (b.cond ?? 100)).slice(0, 6);
  const pitchHtml = livePitch(M), V = lvView(M);
  const vw = V.has.length > 1 ? `<div class="seg lv-vw" aria-label="Posições">${LV_VIEWS.filter(([k]) => V.has.includes(k)).map(([k, l]) => `<button data-lvview="${k}" class="${V.k === k ? "on" : ""}" aria-pressed="${V.k === k}">${l}</button>`).join("")}</div>` : "";
  const pitchCard = `<div class="card-plain lv-pc"><div class="xi-top"><h2 class="card-title">Seu time em campo</h2>${vw || `<span class="muted">${V.k === "form" ? "formação do FM" : V.k ? "pela posição média no jogo" : "pelas vagas da escalação"}</span>`}</div>
    ${pitchHtml || `<p class="note">Leia a tática em Elenco → Sua tática no FM para ver o time no campo com as posições do FM.</p>`}
    <p class="note">${V.k === "form" ? "A formação da tela do jogo no FM." : V.k === "i" ? "Onde cada um ficou, em média, quando o time tinha a bola." : V.k === "o" ? "Onde cada um ficou, em média, sem a bola." : V.k ? "Posição média no jogo, com e sem a bola." : "Cada um na vaga da escalação."} Anel = condição, número = nota.${V.at && V.at.guess && V.at.guess.size ? " Tracejado = acabou de entrar, no lugar de quem saiu." : ""}</p>
    ${watch.length && !M.ft ? `<div class="lv-watch"><small>De olho</small>${watch.map(p => `<span class="lv-wch"><b>${lvName(p)}</b> ${Math.round(p.cond ?? 0)}%${p.at60 ? ` → 60% aos ${p.at60}'` : ""}${p.r10 != null && p.r10 <= -0.2 ? ` · nota ${nf(p.r10, 1)} em 10'` : ""}${p.yellow ? " · amarelo" : ""}</span>`).join("")}</div>` : ""}</div>`;
  const oppThreat = M.them.filter(t => t.onPitch && t.g !== "GOL" && t !== M.them[0]).sort((a, b) => ((b.xg || 0) * 3 + (b.kp || 0) * 0.5 + (b.rating || 0) / 3) - ((a.xg || 0) * 3 + (a.kp || 0) * 0.5 + (a.rating || 0) / 3)).slice(0, 3);
  const oppWeak = M.them.filter(t => t.onPitch && LV_DEF.includes(t.g) && ((t.cond ?? 100) < 70 || t.yellow)).slice(0, 3);
  const oppCard = `<div class="card-plain lv-opp"><h2 class="card-title">${opName}</h2>
    <h3 class="sub-title">Mais perigosos</h3>${oppThreat.map(t => `<div class="lv-o"><b>${lvName(t)}</b><span>nota ${t.rating ? r1(t.rating) : "–"} · xG ${nf(t.xg || 0, 2)} · ${t.kp || 0} passe${t.kp === 1 ? "" : "s"} decisivo${t.kp === 1 ? "" : "s"} · ${t.chances || 0} chance${t.chances === 1 ? "" : "s"}</span></div>`).join("")}
    <h3 class="sub-title">Onde atacar</h3>${oppWeak.length ? oppWeak.map(t => `<div class="lv-o"><b>${lvName(t)}</b><span>${esc((PROFILES[t.g] || {}).short || "")} · ${Math.round(t.cond ?? 0)}%${t.yellow ? " · amarelo" : ""}</span></div>`).join("") : `<p class="note">${M.ft ? "Nenhum defensor deles terminou cansado ou amarelado." : "Nenhum defensor deles cansado ou amarelado ainda."}</p>`}</div>`;
  const sndBtn = M.ft ? "" : `<div class="lv-btns"><a class="btn sm lv-hudbtn" href="#painel">Abrir painel</a>${lvAlertBtns()}</div>`;
  // com pouca ou nenhuma troca a planejar, as decisões ocupam a linha toda e o plano vira uma faixa curta (nada de cartão vazio ao lado)
  const plan = lvPlanCard(M), slim = !M.ft && lvSubPlan(M).groups.reduce((a, g) => a + g.rows.length, 0) <= Math.min(2, Math.max(0, main.length - 1)), bench = lvBenchCard(M);
  return `<section class="hero lv-hero"><div>${hero("aovivo", M.oldDay ? `Último jogo, de ${fmtD(M.oldDay).slice(0, 5)}. O resumo fica aqui até a próxima partida.` : M.ft ? "Jogo encerrado. O resumo fica aqui até a próxima partida." : "Atualiza a cada 2 segundos. Gol, intervalo, urgências e as leituras do auxiliar e do analista viram aviso grande nesta janela, com som se ligado.")}</div>${sndBtn}</section>
    ${bar}
    ${M.ft ? `<div class="lv-row">${decHtml}</div><div class="lv-grid b">${pitchCard}<div class="stack">${chart}${oppCard}</div></div>`
      : `${slim ? `<div class="lv-row lv-slim n${main.length || 1}">${decHtml}</div>` : `<div class="${plan ? "lv-grid" : "lv-row"}">${decHtml}${plan || ""}</div>`}${readHtml ? `<div class="lv-row">${readHtml}</div>` : ""}
    ${slim && plan ? `<div class="lv-row">${plan}</div>` : ""}
    <div class="lv-grid b">${pitchCard}<div class="stack">${chart}${oppCard}</div></div>
    ${bench ? `<div class="lv-row">${bench.replace('class="card-plain lv-bench"', 'class="card-plain lv-bench wide"')}</div>` : ""}`}
    <div class="card-plain"><div class="xi-top"><h2 class="card-title">Números do seu time</h2><span class="muted">clique no título da coluna para ordenar</span></div>${liveTable(M, M.me, true)}</div>
    <div class="card-plain" style="margin-top:16px"><h2 class="card-title">Números do ${opName}</h2>${liveTable(M, M.them)}</div>`;
}

// O campo cresce até o cartão terminar na mesma linha da coluna ao lado (sem área vazia embaixo do campo).
function lvFitPitch() {
  const pc = document.querySelector("#view .lv-pc"), pitch = pc && pc.querySelector(".lv-pitch"); if (!pitch) return;
  const grid = pc.parentElement, sib = [...grid.children].find(x => x !== pc);
  if (!sib || getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length < 2) { pitch.style.maxWidth = ""; pitch.style.aspectRatio = innerWidth > 760 && pitch.offsetWidth < 770 ? Math.max(1.1, pitch.offsetWidth / 498).toFixed(3) : ""; return; }
  grid.style.alignItems = "start";
  const target = sib.offsetHeight, chrome = pc.offsetHeight - pitch.offsetHeight, cs = getComputedStyle(pc);
  grid.style.alignItems = "";
  const inner = pc.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const w = Math.round(Math.max(Math.min(inner, 770), Math.min(inner, (target - chrome) * 105 / 68)));
  if (pitch.style.maxWidth !== w + "px") pitch.style.maxWidth = w + "px";
  // largura no limite e a coluna ao lado mais alta: o campo ganha um pouco de altura (campos reais vão de 105×68 a 100×75)
  const h = target - chrome, ar = w >= inner && h > 0 ? Math.max(1.38, Math.min(105 / 68, inner / h)) : 0;
  // altura mínima: três no meio e os dois alas na mesma linha, sem uma foto cobrir o nome da outra
  const fit = Math.min(ar || 105 / 68, Math.max(1.1, w / 498)), arTxt = fit < 105 / 68 - .01 ? fit.toFixed(3) : "";
  if (pitch.style.aspectRatio !== arTxt) pitch.style.aspectRatio = arTxt;
}
