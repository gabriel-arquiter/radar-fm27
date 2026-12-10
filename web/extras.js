// ---------- Calendário e tabela, pós-jogo (plano × jogo), minutagem e imagem para o WhatsApp ----------

const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromIso = s => { const [y, m, d] = String(s || "").split("-").map(Number); return y ? new Date(y, m - 1, d) : null; };
const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const isFriendly = c => /amig|amistoso/i.test(c || "");
// o FM escreve "Amigável" (pt-PT); na tela é "Amistoso"
const compPt = c => /^amig[aá]ve(l|is)$/i.test((c || "").trim()) ? "Amistoso" : c;
// chute de baixa qualidade: menos de 0,08 xG por chute, ou bem abaixo do adversário (uma regra só para todas as telas)
const lowShotQ = (mine, theirs) => mine != null && (mine < .08 || (theirs != null && mine < theirs * .7));

// ===== 1. Calendário =====
// O FM, olhando os elencos, diz que o próximo jogo é equilibrado ("mesmo valor"): isso pesa mais que a reputação
const fmEven = () => /mesmo valor|equilibrad|muito disputado/i.test(((S.status || {}).next || {}).threat || "");
// Dificuldade pela reputação dos clubes; jogar em casa vale mais ou menos 10%. No próximo jogo, o veredito do FM manda.
function fixtureInfo(f) {
  const club = S.status.club, home = f.home === club;
  const opp = home ? f.away : f.home, oppUid = home ? f.awayUid : f.homeUid;
  const myRep = home ? f.homeRep : f.awayRep, opRep = home ? f.awayRep : f.homeRep;
  const r = myRep ? (opRep || 0) / myRep * (home ? .9 : 1.1) : 1;
  let diff = r >= 1.6 ? ["Muito difícil", "bad"] : r >= 1.15 ? ["Difícil", "warn"] : r > .85 ? ["Equilibrado", ""] : r > .6 ? ["Favorável", "good"] : ["Muito favorável", "good"];
  const d = fromIso(f.day), days = d ? Math.round((d - gameDay()) / 864e5) : null;
  const nx = S.status.next || {}, dN = daysToMatch(nx), isNext = opp === nx.opponent && (dN == null || days == null || Math.abs(days - dN) <= 1);
  let repDiff = null;
  if (isNext && fmEven() && diff[0] !== "Equilibrado") { repDiff = diff; diff = ["Equilibrado", ""]; }
  return { f, home, opp, oppUid, r, diff, repDiff, d, days, comp: f.comp || "", friendly: isFriendly(f.comp) };
}
function calendarTips(fx) {
  const T = [], real = fx.filter(x => !x.friendly);
  for (let i = 1; i < real.length; i++) {
    const gap = Math.round((real[i].d - real[i - 1].d) / 864e5);
    if (gap <= 3) { T.push(["warn", `Dois jogos em ${gap} dia${gap === 1 ? "" : "s"}`, `${real[i - 1].opp} (${fmtD(real[i - 1].f.day).slice(0, 5)}) e ${real[i].opp} (${fmtD(real[i].f.day).slice(0, 5)}): rode o time. A aba Próximo jogo → Rodízio mostra quem poupar.`]); break; }
  }
  // conselho de véspera só quando a sequência começa nas próximas 2 semanas
  const hard = real.slice(0, 3).filter(x => x.r >= 1.15 && x.days != null && x.days <= 14);
  if (hard.length >= 2) T.push(["bad", "Sequência dura pela frente", `${hard.map(x => x.opp).join(" e ")} nos próximos jogos: chegue com os titulares descansados e treino leve na véspera.`]);
  const easy = real.findIndex(x => x.r <= .85);
  if (easy >= 0 && real[easy + 1] && real[easy + 1].r >= 1.15) T.push(["note", `Poupe contra o ${real[easy].opp}`, `Jogo favorável antes do ${real[easy + 1].opp} (difícil): dá para descansar titulares e dar minutos a reservas.`]);
  const firstReal = real[0], friendlies = fx.filter(x => x.friendly && (!firstReal || x.d < firstReal.d));
  if (firstReal && friendlies.length) {
    const sq = friendlyMinutes() || squadPrepared().filter(p => p.injured !== "True" && p.sharp != null && p.sharp < 70);
    T.push(["note", `Temporada começa em ${fmtD(firstReal.f.day).slice(0, 5)}`, `Contra o ${firstReal.opp} (${firstReal.comp}). ${friendlies.length} amistoso${friendlies.length === 1 ? "" : "s"} antes${sq.length ? `: o plano do próximo põe ${sq.slice(0, 3).map(p => shortName(p.name)).join(", ")}${sq.length > 3 ? ` e mais ${sq.length - 3}` : ""}` : ""}.`]);
  }
  return T;
}
function calendarCard() {
  const L = S.league || {}, fx = (L.fixtures || []).filter(f => f.day).map(fixtureInfo);
  if (!fx.length) return "";
  const rows = fx.map(x => `<div class="cal-r">
      <span class="cal-d"><b>${fmtD(x.f.day).slice(0, 5)}</b><small>${WEEKDAY[x.d.getDay()]}${x.days != null ? ` · ${x.days <= 0 ? "hoje" : x.days === 1 ? "amanhã" : `em ${x.days} dias`}` : ""}</small></span>
      <span class="cal-o">${crest(x.oppUid, "xs")}<span><b>${esc(x.opp)}</b><small>${x.home ? "Casa" : "Fora"} · ${esc(compPt(x.comp))}</small></span></span>
      <span class="why ${x.diff[1] === "good" ? "pro" : x.diff[1] === "bad" ? "con" : x.diff[1] === "warn" ? "con" : ""}">${x.diff[0]}</span></div>`).join("");
  const tips = calendarTips(fx);
  return `<div class="card-plain cal"><div class="xi-top"><h2 class="card-title">Próximos jogos</h2><span class="muted">dificuldade pela reputação, com o mando${fx.some(x => x.repDiff) ? "; o próximo, pelo que o FM diz dos elencos" : ""}</span></div>
    ${rows}
    ${tips.length ? `<div class="cal-tips">${tips.map(([k, t, d]) => `<div class="al ${k === "bad" ? "bad" : k === "warn" ? "warn" : ""}"><i></i><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`).join("")}</div>` : ""}</div>`;
}
// Zonas da tabela (classificação, continentais, queda), pela cor que o FM dá a cada linha: vale para a posição, mesmo com o time
// ainda não definido. Se vier cor só em time definido, usa as zonas que o Radar já viu nesse campeonato.
const LT_ZONE_PT = [[/^lib/i, "Libertadores"], [/^(csl|sul)/i, "Sul-Americana"], [/^prom/i, "acesso"], [/^camp/i, "título"], [/^qual/i, "classificação"]];
const zoneName = s => (LT_ZONE_PT.find(([r]) => r.test(s)) || [0, s || "classificação"])[1];
function tableZones() {
  const L = S.league || {}, T = (L.table || []).filter(r => r.tableposition > 0).sort((a, b) => a.tableposition - b.tableposition), n = T.length;
  if (n < 4 || !L.zones) return null;
  const nm = r => (L.zones.find(z => z.id === r.zone) || {}).name || "", isDown = r => r.zone > 0 && /desp|rebaix|releg/i.test(`${nm(r)} ${r.fateName || ""}`);
  let up = 0, down = 0;
  while (up < n && T[up].zone > 0 && !isDown(T[up])) up++;
  while (down < n - up && isDown(T[n - 1 - down])) down++;
  const key = `radar.zonas.${L.tableComp}|${n}`;
  if (L.tableDone || T.some(r => r.zone > 0 && !r.fateName)) {
    if (!up && !down) return null;
    // no fim, o campeão ganha cor própria no meio dos classificados: aí vale uma zona só
    const segs = []; T.slice(0, up).forEach((r, i) => { const k = zoneName(nm(r)), l = segs[segs.length - 1]; if (l && l.name === k) l.end = i + 1; else segs.push({ name: k, from: i + 1, end: i + 1 }); });
    const z = { up, down, segs: L.tableDone && new Set(segs.map(x => x.name)).size < segs.length ? [{ name: "classificação", from: 1, end: up }] : segs };
    try { localStorage.setItem(key, JSON.stringify(z)); } catch { }
    return { ...z, n, done: !!L.tableDone };
  }
  try { const z = JSON.parse(localStorage.getItem(key) || "null"); return z && z.segs ? { ...z, n, done: false } : null; } catch { return null; }
}
function zonesText(z) {
  const c = x => x.end - x.from + 1, one = x => x.name === "acesso" ? (c(x) === 1 ? "sobe 1 time" : `sobem ${c(x)} times`) : x.name === "classificação" ? (c(x) === 1 ? "classifica 1 time" : `classificam ${c(x)} times`) : `${c(x)} ${c(x) === 1 ? "vaga" : "vagas"} de ${x.name}`;
  const P = z.segs.map(one); if (z.down) P.push(`${z.down === 1 ? "cai 1" : `caem ${z.down}`}${P.length ? "" : z.down === 1 ? " time" : " times"}`);
  const t = P.length > 1 ? `${P.slice(0, -1).join(", ")} e ${P[P.length - 1]}.` : `${P[0]}.`;
  return t[0].toUpperCase() + t.slice(1);
}
// Antes da 1ª rodada a tabela vem toda zerada: posição e empate não dizem nada, só a estreia e as zonas
function tableNotStarted() {
  const L = S.league || {}, t = L.table || [];
  if (t.length < 4 || t.some(r => (r.played || 0) > 0)) return null;
  const club = S.status.club, f = (L.fixtures || []).find(x => x.day && x.comp === L.tableComp && (x.home === club || x.away === club));
  return { text: `O ${L.tableComp || "campeonato"} ainda não começou${f ? `: a estreia é em ${fmtD(f.day).slice(0, 5)}, contra o ${f.home === club ? f.away : f.home}, ${f.home === club ? "em casa" : "fora"}` : ""}.` };
}
function tableCard() {
  const L = S.league || {}, t = L.table || [];
  if (t.length < 4) return "";
  const club = S.status.club, me = t.find(r => r.team === club);
  const sorted = t.slice().sort((a, b) => (a.tableposition || 99) - (b.tableposition || 99));
  const lead = sorted[0], top = Math.max(1, ...t.map(r => r.points ?? 0)); // a barra compara os pontos com o time que mais tem
  const Z = tableZones(), cut = r => Z ? (Z.segs.some(x => x.end === r.tableposition) ? " lt-cut" : Z.down && r.tableposition === Z.n - Z.down ? " lt-cut lt-cutd" : "") : "";
  const pace = me && me.played ? me.points / me.played : null;
  const ns = tableNotStarted();
  const msg = ns ? [ns.text, Z ? zonesText(Z) : ""].filter(Boolean).join(" ") : me ? [
    `${me.tableposition}º com ${me.points} pontos em ${me.played} jogos${pace != null ? ` (${nf(pace, 2)} por jogo)` : ""}.`,
    lead && lead !== me ? lead.points === me.points ? `Empatado em pontos com o líder, ${lead.team}.` : `${lead.points - me.points} ponto${lead.points - me.points === 1 ? "" : "s"} atrás do líder, ${lead.team}.` : "Você lidera.",
    Z ? zonesText(Z) : "", L.tableDone ? "Fase de pontos encerrada." : "",
    L.expected > 0 ? `A imprensa espera o time em ${L.expected}º: ${me.tableposition <= L.expected ? "acima do esperado" : "abaixo do esperado"}.` : "",
  ].filter(Boolean).join(" ") : "";
  return `<div class="card-plain"><div class="xi-top"><h2 class="card-title">Tabela · ${esc(L.tableComp || "")}</h2></div>
    ${msg ? `<p class="fit-when">${esc(msg)}</p>` : ""}
    <div class="lt"><div class="lt-h"><span>#</span><span>Time</span><span class="lt-b"></span><span>J</span><span>V</span><span>E</span><span>D</span><span>SG</span><span>Pts</span></div>
    ${sorted.map(r => `<div class="lt-r${r.team === club ? " me" : ""}${cut(r)}"><span>${r.tableposition ?? ""}</span><span class="lt-t">${crest(r.uid, "xs")}<span class="lt-n">${esc(r.team)}</span>${r.fateName ? `<small class="lt-f ${/despro|relega|rebaix/i.test(r.fateName) ? "bad" : ""}">${esc(r.fateName)}</small>` : ""}</span><span class="lt-b" aria-hidden="true"><i style="width:${Math.round(100 * Math.max(0, r.points ?? 0) / top)}%"></i></span><span>${r.played ?? 0}</span><span>${r.won ?? 0}</span><span>${r.drawn ?? 0}</span><span>${r.lost ?? 0}</span><span>${(g => g > 0 ? `+${g}` : g)(r.gd ?? (r.goalsfor ?? 0) - (r.goalsagainst ?? 0))}</span><b>${r.points ?? 0}</b></div>`).join("")}</div></div>`;
}

// ===== 2. Pós-jogo: o plano guardado antes do jogo × o que aconteceu =====
const planKey = () => `radar.plans.${(S.status && S.status.club) || ""}`;
function loadPlans() { try { return JSON.parse(localStorage.getItem(planKey()) || "[]"); } catch { return []; } }
// Guarda (uma vez por dia de jogo e adversário) a escalação, as trocas e o plano que o Radar sugeriu.
function snapPlan() {
  const nx = S.status && S.status.next;
  if (!nx || !nx.opponent || !(S.squad || []).length) return;
  const days = daysToMatch(nx); if (days == null) return;
  const d = gameDay(); d.setDate(d.getDate() + days);
  const day = isoDay(d), key = `${nx.opponent}|${day}|${S.status.squadRev}|${(S.opp || []).length}|${S.players.length > 0}`;
  if (S._planKey === key) return; S._planKey = key;
  const A = oppAnalysis(nx, S.opp || []), P = matchdayPlan(nx, A), G = gamePlan(nx, A, squadPrepared());
  const rec = {
    opp: nx.opponent, day, at: isoDay(gameDay()), fname: P.fname,
    xi: P.xi.filter(s => s.p).map(s => ({ uid: s.p.uid, name: s.p.name, g: s.g, lv: Math.round(s.r.v * 10) / 10 })),
    subs: P.subs.map(x => ({ out: x.out.uid, outName: x.out.name, in: x.in.uid, inName: x.in.name, min: x.min, why: x.why })),
    threats: A.threats.map(t => ({ uid: t.r.o.uid, name: t.r.o.name, plan: t.plan ? t.plan[0] : "" })),
    weak: A.weak.map(w => ({ uid: w.r.o.uid, name: w.r.o.name, plan: w.plan[0] })),
    mentality: (G.find(x => x[0] === "Mentalidade") || [])[1] || "",
  };
  const all = loadPlans().filter(p => !(p.opp === rec.opp && p.day === rec.day));
  all.push(rec);
  localStorage.setItem(planKey(), JSON.stringify(all.slice(-30)));
}
function planFor(m) {
  const opp = m[otherSide(m.mine)];
  const ps = loadPlans().filter(p => p.opp === opp && m.day && p.day <= m.day && dayDiff(p.day, m.day) <= 3).sort((a, b) => a.day < b.day ? 1 : -1);
  return ps[0] || null;
}
function postMatch(m) {
  const P = planFor(m), mine = m.mine, opp = otherSide(mine);
  const me = m.sides[mine] || {}, them = m.sides[opp] || {}, lu = me.lu || [];
  const ev = r => r.ev || [];
  const started = lu.filter(r => !ev(r).includes(6)), cameOn = lu.filter(r => ev(r).includes(6)), off = lu.filter(r => ev(r).includes(7));
  const gf = m[mine + "Score"], ga = m[opp + "Score"], xf = m[mine + "Xg"], xa = m[opp + "Xg"];
  const res = gf > ga ? "Vitória" : gf < ga ? "Derrota" : "Empate", dx = (xf || 0) - (xa || 0);
  const verdict = res === "Vitória" && dx >= 0 ? ["Plano funcionou", "good", `Venceu e criou mais (xG ${x2(xf)} × ${x2(xa)}).`]
    : res === "Vitória" ? ["Venceu, mas com sorte", "warn", `O adversário criou mais (xG ${x2(xa)} × ${x2(xf)}).`]
    : res === "Derrota" && dx > .3 ? ["Merecia mais", "warn", `Criou mais (xG ${x2(xf)} × ${x2(xa)}). ${finishRead(m, mine)}`]
    : res === "Derrota" ? ["Plano não funcionou", "bad", `Perdeu e criou menos (xG ${x2(xf)} × ${x2(xa)}).`]
    : dx >= .3 ? ["Empate com gosto de pouco", "warn", `Criou mais (xG ${x2(xf)} × ${x2(xa)}). ${finishRead(m, mine)}`] : ["Empate justo", "", `xG ${x2(xf)} × ${x2(xa)}.`];
  // sem plano guardado, o veredito fala só do resultado
  if (!P) { verdict[0] = { "Plano funcionou": "Vitória merecida", "Plano não funcionou": "Derrota merecida" }[verdict[0]] || verdict[0]; return { P, verdict, res }; }
  const rate = u => (lu.find(r => r.uid === u) || {}).rating;
  const startedU = new Set(started.map(r => r.uid)), planned = new Set(P.xi.map(x => x.uid));
  const kept = P.xi.filter(x => startedU.has(x.uid)), left = P.xi.filter(x => !startedU.has(x.uid)), extra = started.filter(r => !planned.has(r.uid));
  const avg = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  // troca só conta para quem começou o jogo (se o titular do plano ficou fora, a troca não se aplica)
  const subsAppl = P.subs.filter(x => startedU.has(x.out) && !startedU.has(x.in));
  const subsDone = subsAppl.filter(x => off.some(r => r.uid === x.out) && cameOn.some(r => r.uid === x.in));
  const tl = them.lu || [], goals = (them.ev || []).filter(e => e.type === 0);
  const thr = P.threats.map(t => {
    const r = tl.find(x => x.uid === t.uid), g = goals.filter(e => e.uid === t.uid).length, a = goals.filter(e => e.uid2 === t.uid).length;
    const v = !r ? ["Não jogou", ""] : g || a ? ["Fez estrago", "bad"] : r.rating != null && r.rating >= 7.2 ? ["Jogou bem", "warn"] : ["Neutralizado", "good"];
    return { t, r, g, a, v };
  });
  const poss = m[mine + "Poss"], sh = m[mine + "Shots"], osh = m[opp + "Shots"];
  const ment = /Positiva/.test(P.mentality)
    ? (poss >= 50 && sh > osh ? ["good", `Saiu como o plano pedia: ${poss}% de posse e ${sh} chutes contra ${osh}.`] : ["warn", `O time não dominou como o plano pedia: ${poss}% de posse, ${sh} chutes contra ${osh}.`])
    : /cautelosa/i.test(P.mentality)
      ? (xa != null && xa < 1 ? ["good", `A defesa segurou: xG deles ${x2(xa)}.`] : ["warn", `Mesmo mais fechado, eles criaram xG ${x2(xa)}.`])
      : [dx >= 0 ? "good" : "warn", `xG ${x2(xf)} × ${x2(xa)}, posse ${poss ?? "–"}%.`];
  const lessons = [];
  for (const r of extra) if (r.rating != null && r.rating >= 7.2) lessons.push(`${shortName(r.name)} começou fora do plano e teve ${r1(r.rating)}: bom sinal para as próximas escolhas.`);
  for (const x of kept) { const v = rate(x.uid); if (v != null && v < 6.4) lessons.push(`${shortName(x.name)} teve ${nf(v, 1)}: observe no próximo jogo ou dê a vaga a outro.`); }
  for (const h of thr) if (h.v[1] === "bad") lessons.push(`${shortName(h.t.name)} decidiu (${[h.g ? `${h.g} gol${h.g > 1 ? "s" : ""}` : "", h.a ? `${h.a} assistência${h.a > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ")}). No próximo confronto, marcação individual nele.`);
  if (subsAppl.length && !subsDone.length) lessons.push(`${subsAppl.length === 1 ? "A troca sugerida não foi feita" : `Nenhuma das ${subsAppl.length} trocas sugeridas foi feita`}: confira a condição de quem jogou 90 minutos.`);
  if (xa != null && xa >= 1.5) lessons.push(`Sofreu xG ${x2(xa)}: veja em Chutes por zona de onde eles finalizaram.`);
  if (xf != null && sh && lowShotQ(xf / sh, xa != null && osh ? xa / osh : null)) lessons.push(`Chutes de baixa qualidade (${nf(xf / sh, 2)} de xG por chute): trabalhe mais a bola antes de finalizar.`);
  if (!lessons.length) lessons.push("Nada fora da curva: mantenha a base e repita o plano contra adversários parecidos.");
  return { P, verdict, res, kept, left, extra, rate, avgKept: avg(kept.map(x => rate(x.uid))), avgExtra: avg(extra.map(r => r.rating)), subsDone, subsAppl, startedU, thr, ment, lessons };
}
function postMatchCard(m) {
  if (!m.mine) return "";
  const R = postMatch(m);
  const share = `<button class="btn sm" data-share="post">${shareIcon()}Imagem para o WhatsApp</button>`;
  if (!R.P) return `<div class="card-plain pm"><div class="xi-top"><h2 class="card-title">Plano × jogo</h2>${share}</div>
    <div class="pm-v ${R.verdict[1]}"><b>${esc(R.verdict[0])}</b><span>${esc(R.verdict[2])}</span></div>
    ${typeof pmExtra === "function" ? pmExtra(m) : ""}
    <p class="note">O Radar guarda a escalação e o plano sugeridos antes de cada jogo (basta o Radar estar aberto em algum momento antes da partida). A comparação com o plano aparece a partir do próximo jogo.</p></div>`;
  const nm = x => esc(shortName(x.name));
  const rt = v => v == null ? "s/ nota" : nf(v, 1);
  return `<div class="card-plain pm"><div class="xi-top"><h2 class="card-title">Plano × jogo</h2>${share}</div>
    <div class="pm-v ${R.verdict[1]}"><b>${esc(R.verdict[0])}</b><span>${esc(R.verdict[2])}</span></div>
    ${typeof pmExtra === "function" ? pmExtra(m) : ""}
    <div class="pm-g">
      <div><h3>Escalação</h3><p class="pm-big">${R.kept.length}<small>/${R.P.xi.length} do plano começaram</small></p>
        ${R.left.length ? `<p class="pm-l">Ficaram fora: ${R.left.map(x => `${nm(x)}${R.rate(x.uid) != null ? ` (entrou, ${rt(R.rate(x.uid))})` : ""}`).join(", ")}</p>` : ""}
        ${R.extra.length ? `<p class="pm-l">No lugar: ${R.extra.map(r => `${nm(r)} (${rt(r.rating)})`).join(", ")}</p>` : ""}
        ${R.avgKept != null ? `<p class="pm-l">Nota média de quem seguiu o plano: <b>${nf(R.avgKept, 2)}</b>${R.avgExtra != null ? ` · dos outros: <b>${nf(R.avgExtra, 2)}</b>` : ""}</p>` : ""}</div>
      <div><h3>Trocas</h3><p class="pm-big">${R.subsAppl.length ? `${R.subsDone.length}<small>/${R.subsAppl.length} ${R.subsAppl.length === 1 ? "sugerida foi feita" : "sugeridas foram feitas"}</small>` : `–<small>nenhuma sugerida se aplicou</small>`}</p>
        ${R.P.subs.map(x => `<p class="pm-l">${x.min}' ${esc(shortName(x.outName))} → ${esc(shortName(x.inName))}: ${!R.startedU.has(x.out) ? `não se aplica (${esc(shortName(x.outName))} não começou)` : R.startedU.has(x.in) ? `não se aplica (${esc(shortName(x.inName))} já começou)` : R.subsDone.includes(x) ? "feita" : "não feita"}</p>`).join("") || `<p class="pm-l">O plano não pedia trocas.</p>`}</div>
      <div><h3>Quem parar</h3>${R.thr.length ? R.thr.map(h => `<p class="pm-l"><span class="why ${h.v[1] === "good" ? "pro" : h.v[1] ? "con" : ""}">${h.v[0]}</span> ${nm(h.t)}${h.r && h.r.rating != null ? ` · nota ${rt(h.r.rating)}` : ""}</p>`).join("") : `<p class="pm-l">Sem ameaças apontadas no plano.</p>`}</div>
      <div><h3>Mentalidade: ${esc(R.P.mentality || "–")}</h3><p class="pm-l">${esc(R.ment[1])}</p></div>
    </div>
    <h3 class="pm-h">Para o próximo jogo</h3><ul class="pm-ls">${R.lessons.map(l => `<li>${esc(l)}</li>`).join("")}</ul></div>`;
}

// ===== 3. Minutagem e rodízio =====
// Minutos estimados pelas partidas que o Radar leu: titular 90 (65 se saiu), quem entrou 25.
function minutesData() {
  const sq = squadPrepared(), ms = (S.matches || []).filter(m => m.mine && m.sides).slice(0, 8);
  const nx = S.status.next || {}, days = daysToMatch(nx), N = ms.length, official = !isFriendly(nx.competition);
  const rows = sq.map(p => {
    let st = 0, on = 0, est = 0; const rs = [];
    ms.forEach(m => {
      const r = ((m.sides[m.mine] || {}).lu || []).find(x => x.uid === p.uid); if (!r) return;
      const e = r.ev || [];
      if (e.includes(6)) { on++; est += 25; } else { st++; est += e.includes(7) ? 65 : 90; }
      if (r.rating != null) rs.push(r.rating);
    });
    const share = N ? est / (90 * N) : 0, fit = fitOf(p, days);
    const lastTwo = ms.slice(0, 2).every(m => ((m.sides[m.mine] || {}).lu || []).some(x => x.uid === p.uid && !(x.ev || []).includes(6)));
    let v;
    if (p.injured === "True" && fit.st === "back") v = ["Volta a tempo", "", `Lesão curta${p.injDays ? ` (${nDias(+p.injDays)})` : ""}: volta antes do jogo.`];
    else if (p.injured === "True") v = ["Lesionado", "", `Fora${p.injDays ? ` por ${nDias(+p.injDays)}` : ""}: veja quem entra em Condição.`];
    // poupar só com jogo perto (até 10 dias): na pré-temporada, jogar os amistosos seguidos é o normal
    // amistoso não vale ponto: poupar só quem está cansado; idade e carga contam só antes de jogo oficial
    else if (N >= 2 && lastTwo && days != null && days <= 10 && (fit.st === "rest" || fit.st === "tired" || (official && ((p.age || 0) >= 32 || (p.load || 0) >= 2)))) v = ["Poupar", "bad", `Titular nos 2 últimos jogos (${st} de ${N})${(p.age || 0) >= 32 ? `, ${p.age} anos` : ""}${p.cond != null ? `, condição ${Math.round(p.cond)}%` : ""}: descanse num jogo mais fácil.`, (p.age || 0) >= 32 && !["rest", "tired"].includes(fit.st) ? `${p.age} anos, titular nos 2 últimos` : `condição ${p.cond != null ? Math.round(p.cond) + "%" : "baixa"}`];
    else if (p.sharp != null && p.sharp < 70) v = ["Dar minutos", "warn", `Ritmo ${Math.round(p.sharp)}%: 45 a 60 minutos no próximo amistoso ou jogo fácil.`];
    else if ((p.age || 99) <= 21 && N >= 3 && share < .15) v = ["Sem espaço", "warn", "Jovem sem jogar: empréstimo ou minutos no time B para seguir evoluindo."];
    else if (N >= 3 && share < .2 && (p.wage || 0) > 0) v = ["Pouco usado", "", "Pode reclamar de falta de jogos: converse ou negocie."];
    else v = ["Em dia", "good", ""];
    return { p, st, on, est, share, rs, avg: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null, v, fit };
  });
  return { rows: rows.sort((a, b) => b.est - a.est || (b.p._lv[b.p.group] ?? 0) - (a.p._lv[a.p.group] ?? 0)), N, ms };
}
function pageMinutes() {
  const D = minutesData(), sq = D.rows;
  const fixed = sq.filter(r => D.N && r.st === D.N).length, none = sq.filter(r => !r.st && !r.on && r.p.injured !== "True").length;
  const head = `<section class="hero"><div>${hero("minutagem", "Quem está jogando demais, quem precisa de minutos e quem não tem espaço, pelas partidas lidas pelo Radar.")}</div>
    <div class="kpis">${kpi("Jogos lidos", D.N, "partidas do seu time", null, "Partidas que o Radar leu ao fim do jogo (inclui amistosos). Os minutos são estimados: titular 90, quem saiu 65, quem entrou 25.")}
      ${kpi("Titulares em todos", fixed, `jogaram os ${D.N} jogos lidos${sq.some(r => r.v[0] === "Poupar") ? "; veja quem poupar" : "; ninguém cansado agora"}`)}${kpi("Sem jogar", none, "nenhum minuto nos jogos lidos")}</div></section>`;
  if (!D.N) return head + elTabs() + stateCard("Nenhuma partida lida ainda", "Jogue uma partida (pode ser amistoso): a minutagem aparece a partir da primeira.");
  const rest = sq.filter(r => r.v[0] === "Poupar"), need = sq.filter(r => r.v[0] === "Dar minutos"), noRoom = sq.filter(r => r.v[0] === "Sem espaço");
  const fx = ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo).filter(x => !x.friendly);
  const nextEasy = fx.find(x => x.r <= .85);
  const plan = `<div class="card-plain tips"><h2 class="card-title">Rodízio para os próximos jogos</h2>
    ${rest.length ? `<div class="tip ic">${vtile("bat", "warn")}<b>Poupar: ${rest.map(r => esc(shortName(r.p.name))).join(", ")}</b><p>${nextEasy ? `O jogo contra o ${esc(nextEasy.opp)} (${fmtD(nextEasy.f.day).slice(0, 5)}) é o mais favorável para isso.` : "Escolha o jogo mais fácil da semana para descansar."}</p>${faceStack(rest.map(r => r.p), 8)}</div>` : ""}
    ${need.length ? `<div class="tip ic">${vtile("clock", "nt")}<b>Dar minutos: ${need.map(r => esc(shortName(r.p.name))).join(", ")}</b><p>Ritmo de jogo baixo: amistoso, time B ou o segundo tempo de um jogo resolvido.</p>${faceStack(need.map(r => r.p), 12)}</div>` : ""}
    ${noRoom.length ? `<div class="tip ic">${vtile("door")}<b>Sem espaço: ${noRoom.map(r => esc(shortName(r.p.name))).join(", ")}</b><p>Jovens parados não evoluem: empréstimo para um clube onde sejam titulares.</p></div>` : ""}
    ${!rest.length && !need.length && !noRoom.length ? `<div class="tip"><b>Minutagem equilibrada</b><p>Ninguém precisa de rodízio agora.</p></div>` : ""}</div>`;
  const rows = sq.map(r => `<div class="mn-r">
      <span class="ft-p">${face(r.p, "sm")}<span><button class="linklike" data-open="${r.p.idx}">${esc(r.p.name)}</button><small>${esc((PROFILES[r.p.group] || {}).short || "")} · ${r.p.age || "–"} anos</small></span></span>
      <span class="mn-bar"><i style="width:${Math.round(100 * Math.min(1, r.share))}%"></i></span>
      <span class="mn-n"><b>${nint(r.est)}'</b><small>jogou ${r.st + r.on} de ${D.N} · ${r.st} tit.</small></span>
      <span class="mn-n"><b>${r.avg != null ? r1(r.avg) : "–"}</b><small>nota média</small></span>
      <span class="mn-v"><span class="why ${r.v[1] === "good" ? "pro" : r.v[1] === "bad" || r.v[1] === "warn" ? "con" : ""}">${r.v[0]}</span>${r.v[2] ? `<small>${esc(r.v[2])}</small>` : ""}</span></div>`).join("");
  return head + elTabs() + `<div class="fin-grid"><div class="card-plain"><h2 class="card-title">Minutos nos últimos ${D.N} jogos</h2>
      <div class="mn-h"><span>Jogador</span><span>Parcela dos minutos</span><span>Minutos (jogos lidos)</span><span>Nota do FM</span><span>Situação</span></div>${rows}
      <p class="note">Minutos estimados pelas partidas lidas (titular 90, quem saiu 65, quem entrou 25). Os minutos oficiais do FM entram quando a temporada começar.</p></div>
    <div class="stack stick">${plan}</div></div>`;
}

// ===== 4. Imagem para o WhatsApp =====
const shareIcon = () => `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/></svg>`;
// spec: { kicker, title, sub, stats: [[rótulo, valor]], blocks: [{ title, lines: [texto] }] }
async function shareImage(spec, name) {
  await document.fonts.ready;
  const W = 1080, P = 64, c = document.createElement("canvas"), x = c.getContext("2d");
  const F = (w, s) => `${w} ${s}px Geist, system-ui, sans-serif`;
  const wrap = (t, font, max) => { x.font = font; const out = []; let cur = ""; for (const w of String(t).split(" ")) { const n = cur ? cur + " " + w : w; if (x.measureText(n).width > max && cur) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out; };
  // mede a altura
  let H = P + 40 + 70 + 40;
  const subL = spec.sub ? wrap(spec.sub, F(400, 30), W - 2 * P) : [];
  H += subL.length * 42 + (spec.stats && spec.stats.length ? 190 : 0);
  const blocks = (spec.blocks || []).map(b => ({ ...b, L: b.lines.map(l => wrap(l, F(400, 28), W - 2 * P - 30)) }));
  for (const b of blocks) H += 70 + b.L.reduce((s, l) => s + l.length * 40 + 14, 0);
  H += 110;
  c.width = W; c.height = H;
  x.fillStyle = "#eceef2"; x.fillRect(0, 0, W, H);
  x.fillStyle = "#fff"; x.beginPath(); x.roundRect(24, 24, W - 48, H - 48, 40); x.fill();
  let y = P + 40;
  x.fillStyle = "#2563eb"; x.font = F(600, 24); x.fillText((spec.kicker || "").toUpperCase(), P, y); y += 70;
  x.fillStyle = "#141823"; x.font = F(650, 56); x.fillText(spec.title, P, y); y += 20;
  x.fillStyle = "#4b5263"; for (const l of subL) { y += 42; x.font = F(400, 30); x.fillText(l, P, y); }
  if (spec.stats && spec.stats.length) {
    y += 40; const n = spec.stats.length, gw = (W - 2 * P - (n - 1) * 20) / n;
    spec.stats.forEach(([k, v], i) => {
      const sx = P + i * (gw + 20); x.fillStyle = "#f3f4f7"; x.beginPath(); x.roundRect(sx, y, gw, 150, 28); x.fill();
      x.fillStyle = "#6b7280"; x.font = F(500, 24); x.fillText(k, sx + 26, y + 48);
      x.fillStyle = "#141823"; x.font = F(600, 52); x.fillText(String(v), sx + 26, y + 115);
    });
    y += 150;
  }
  for (const b of blocks) {
    y += 70; x.fillStyle = "#141823"; x.font = F(650, 32); x.fillText(b.title, P, y);
    for (const L of b.L) {
      y += 14;
      L.forEach((l, i) => { y += 40; if (i === 0) { x.fillStyle = "#2563eb"; x.beginPath(); x.arc(P + 8, y - 10, 6, 0, 7); x.fill(); } x.fillStyle = "#2b3140"; x.font = F(400, 28); x.fillText(l, P + 30, y); });
    }
  }
  x.fillStyle = "#9aa1ae"; x.font = F(500, 22); x.fillText("Radar FM27", P, H - 60);
  await deliverCanvas(c, name);
}
async function deliverCanvas(c, name) {
  const blob = await new Promise(r => c.toBlob(r, "image/png"));
  try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); flash("Imagem copiada: cole no WhatsApp (Ctrl+V)."); }
  catch { flash("Imagem salva em Downloads."); }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name || "radar"}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function flash(msg) {
  let t = document.getElementById("flash");
  if (!t) { t = document.createElement("div"); t.id = "flash"; t.className = "flash"; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 3500);
}
function shareSpec(kind) {
  if (kind === "post") {
    const ms = (S.matches || []).filter(m => m.sides), m = ms[Math.min(mtState().i, ms.length - 1)];
    if (!m) return null;
    return { custom: () => matchImage(m) };
    const mine = m.mine || "home", opp = otherSide(mine), R = m.mine ? postMatch(m) : null;
    const blocks = [];
    if (R && R.P) {
      blocks.push({ title: `Plano × jogo: ${R.verdict[0]}`, lines: [R.verdict[2], `${R.kept.length} de ${R.P.xi.length} titulares do plano começaram${R.P.subs.length ? `; ${R.subsDone.length} de ${R.P.subs.length} troca${R.P.subs.length === 1 ? "" : "s"} feita${R.subsDone.length === 1 ? "" : "s"}` : ""}.`, R.ment[1]] });
      blocks.push({ title: "Para o próximo jogo", lines: R.lessons.slice(0, 4) });
    } else if (R) blocks.push({ title: R.verdict[0], lines: [R.verdict[2]] });
    const best = ((m.sides[mine] || {}).lu || []).filter(r => r.rating != null).sort((a, b) => b.rating - a.rating).slice(0, 3);
    if (best.length) blocks.push({ title: "Melhores notas", lines: best.map(r => `${shortName(r.name)}: ${r1(r.rating)}`) });
    return { name: "pos-jogo", spec: { kicker: `${m.comp || "Partida"} · ${m.day ? fmtD(m.day) : ""}`, title: `${nm(m, "home")} ${m.homeScore ?? "–"} × ${m.awayScore ?? "–"} ${nm(m, "away")}`,
      stats: [["xG", `${x2(m[mine + "Xg"])} × ${x2(m[opp + "Xg"])}`], ["Chutes", `${m[mine + "Shots"] ?? "–"} × ${m[opp + "Shots"] ?? "–"}`], ["Posse", `${m[mine + "Poss"] ?? "–"}%`]], blocks } };
  }
  if (kind === "plan") {
    const nx = S.status.next || {}; if (!nx.opponent) return null;
    const A = oppAnalysis(nx, S.opp || []), P = matchdayPlan(nx, A), G = gamePlan(nx, A, squadPrepared());
    const order = ["GOL", "LAT", "ZAG", "VOL", "MC", "MEI", "PON", "CA"];
    const xi = P.xi.filter(s => s.p).sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
    return { name: "plano-de-jogo", spec: { kicker: `${nx.competition || ""} · ${nx.where || ""} · ${nx.when || ""}`, title: `${nx.team || S.status.club} × ${nx.opponent}`,
      blocks: [{ title: `Escalação · ${P.fname}`, lines: [xi.map(s => `${PROFILES[s.g].short} ${shortName(s.p.name)}`).join(" · ")] },
        ...(P.subs.length ? [{ title: "Trocas planejadas", lines: P.subs.map(x => `${x.min}' sai ${shortName(x.out.name)}, entra ${shortName(x.in.name)} (${x.why})`) }] : []),
        { title: "Plano de jogo", lines: G.slice(0, 4).map(([k, t]) => `${k}: ${t}`) }] } };
  }
  return null;
}
