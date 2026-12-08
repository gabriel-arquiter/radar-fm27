// Radar: o que fazer no FM antes de avançar o dia (Hoje), forma recente e decisões do elenco.
// Tudo sai dos dados que o Radar já lê (elenco, tática, condição, partidas, histórico de atributos).

// ---------- Titulares e vagas ----------
// Titulares = os 11 da sua tática no FM (se lida) ou o time ideal; a vaga de cada um vem da tática.
function xiSlots(sq) {
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname, true), set = startersOf(sq, xi);
  const slotOf = new Map(xi.filter(s => s.p).map(s => [s.p, s.g]));
  return { xi, set, slot: p => tacSlotOf(p) || slotOf.get(p) || p.group, fromFM: !!((S.tactic || {}).tactic && ((S.tactic.tactic.players || []).length >= 9)) };
}
// distância de nível dita em palavras: "0,5 abaixo de X", "no nível de X", "0,3 acima de X"
const gapTxt = (gap, who) => Math.abs(gap) < 0.05 ? `no nível de ${who}` : gap < 0 ? `${lvText(-gap)} acima de ${who}` : `${lvText(gap)} abaixo de ${who}`;
const avgN = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const lastRatings = (uid, n) => ratingsOf(uid).slice(-n).map(r => r.rating);

// ---------- Decisões do elenco ----------
// Um veredito por jogador, com o porquê em números. O caminho no FM aparece quando há o que fazer lá.
const DEC = {
  renew: ["Renove já", "var(--red)", "ficha do jogador → Contrato → Iniciar negociações contratuais"],
  promote: ["Merece jogar", "var(--green)", "Tácticas → Visão Geral"],
  soon: ["Renovar em breve", "var(--amber)", "ficha do jogador → Contrato → Iniciar negociações contratuais"],
  sell: ["Vender ou liberar", "var(--red)", "ficha do jogador → Transferência → Situação de Transferência: lista de transferências → Confirmar"],
  loan: ["Emprestar", "var(--amber)", "ficha do jogador → Transferência → aba Empréstimo: lista de empréstimos → Confirmar"],
  dev: ["Desenvolver", "var(--blue)", "Treino → Treino Individual"],
  core: ["Titular", "var(--green)", ""],
  cover: ["Reserva útil", "var(--lime)", ""],
  expire: ["Deixe o contrato acabar", "var(--ink-3)", ""],
  bench: ["Reserva", "var(--line-2)", ""],
};
const DEC_WHY = {
  renew: "Contrato nos últimos 6 meses: outros clubes já podem oferecer pré-contrato.",
  soon: "Contrato acaba em até 12 meses. Renove antes dos últimos 6, quando outros clubes podem oferecer pré-contrato.",
  promote: "Reservas com nível acima do titular na mesma vaga.",
  sell: "Fora do time, longe do titular e com salário acima da mediana do elenco.",
  loan: "Até 23 anos e longe do titular: sem minutos no banco.",
  dev: "Até 23 anos e perto do titular: merece minutos e treino individual.",
  expire: "Veteranos fora do time com contrato no último ano.",
};
const DEC_ORDER = ["renew", "promote", "soon", "sell", "loan", "dev", "core", "cover", "expire", "bench"];

function squadDecisions() {
  const sq = squadPrepared(); if (!sq.length) return [];
  const { set, slot } = xiSlots(sq);
  const starters = [...set].map(s => ({ s, g: slot(s), v: lvAt(s, slot(s)) })).filter(x => x.v != null);
  const wages = sq.map(p => p.wage || 0).sort((a, b) => a - b), med = wages[Math.floor(wages.length / 2)] || 0, tot = wages.reduce((a, b) => a + b, 0) || 1;
  const m6 = plusMonths(gameDay(), 6), m12 = plusMonths(gameDay(), 12);
  return sq.map(p => {
    const isS = set.has(p), g = isS ? slot(p) : p.group, my = lvAt(p, g), age = p.age || 0, end = p.end;
    // o titular que ele mais ameaça: a menor distância de nível na vaga desse titular
    let near = null;
    if (!isS) for (const x of starters) { const v = lvAt(p, x.g); if (v == null) continue; const gap = x.v - v; if (!near || gap < near.gap) near = { ...x, gap, mine: v }; }
    const rt = lastRatings(p.uid, 5), avgR = rt.length >= 2 ? avgN(rt) : null;
    const e = S.hist ? histOf(p) : null, dLv = e ? e.dLv : 0;
    const share = (p.wage || 0) / tot, who = near ? shortName(near.s.name) : "";
    let k, why;
    const until = `contrato até ${p.contractEnd}`;
    if (isS && end && end <= m6 && age < 32) { k = "renew"; why = `Titular com ${until}: outros clubes já podem oferecer pré-contrato.`; }
    else if (isS && end && end <= m12 && age < 32) { k = "soon"; why = `Titular com ${until}. Renove antes dos últimos 6 meses, quando outros clubes podem oferecer pré-contrato.`; }
    else if (isS) { k = "core"; why = `Titular na vaga de ${SLOT_NAME[g] || g}, nível ${lvText(my)}${avgR != null ? `, nota ${r1(avgR)} nos últimos jogos` : ""}.${end && end <= m12 ? ` ${until[0].toUpperCase() + until.slice(1)}: aos ${age} anos, ${age >= 35 ? "decida se ele segue; se renovar, por 1 ano" : "prefira renovar por 1 ano"}.` : ""}`; }
    else if (near && near.gap <= -0.3) { k = "promote"; why = `Nível ${lvText(near.mine)} na vaga de ${SLOT_NAME[near.g] || near.g}, acima de ${who} (${lvText(near.v)}). Teste-o no time.`; }
    else if (age >= 32 && end && end <= m12) { k = "expire"; why = `${age} anos, fora do time${near ? ` (${gapTxt(near.gap, who)})` : ""} e ${until}: aproveite até lá e não renove.`; }
    else if (age <= 23 && near && near.gap <= 3) { k = "dev"; why = `${age} anos, ${gapTxt(near.gap, who)}${(near.s.age || 0) >= 32 ? `, que tem ${near.s.age}: é o sucessor natural` : ""}${dLv >= 0.1 ? `; já subiu ${lvText(dLv)} desde ${fmtD(S.hist.since)}` : ""}. Dê minutos e um foco no treino individual.`; }
    else if (age <= 23) { k = "loan"; why = `${age} anos e ${near ? gapTxt(near.gap, who) : "sem vaga no time"}: no banco quase não joga. Emprestado, ganha minutos e volta melhor.`; }
    else if (near && near.gap <= 1.5) { k = "cover"; why = near.gap < 0.05 ? `Substitui ${who} sem perder nada: ${gapTxt(near.gap, "ele")} na vaga.` : `Substitui ${who} sem perder muito: ${lvText(near.gap)} abaixo na vaga.`; }
    else if ((p.wage || 0) > med && (!near || near.gap > 2)) { k = "sell"; why = `Fora do time (${near ? gapTxt(near.gap, who) : "sem vaga"}) e leva ${Math.round(100 * share)}% da folha. O salário rende mais num reforço.`; }
    else { k = "bench"; why = near ? `${gapTxt(near.gap, who)}: opção para rodar o elenco.` : "Sem vaga nas posições do time."; }
    const inj = p.injured === "True" && +p.injDays > 0 ? ` Lesionado: volta em ${nDias(+p.injDays)}.` : "";
    why += inj;
    const row = k === "renew" || k === "soon" ? `Titular na vaga de ${SLOT_NAME[g] || g}, nível ${lvText(my)}${avgR != null ? `, nota ${r1(avgR)} nos últimos jogos` : ""}.${inj}` : why;
    return { p, k, why, row, g, my, near, avgR, dLv, share, isS };
  }).sort((a, b) => DEC_ORDER.indexOf(a.k) - DEC_ORDER.indexOf(b.k) || (b.my || 0) - (a.my || 0));
}
const decOf = p => { if (!p || !p.uid) return null; const d = squadDecisions().find(x => x.p.uid === p.uid); return d || null; };

function pageDecisions() {
  const D = squadDecisions();
  const head = `<section class="hero"><div>${hero("decisoes", "Um veredito por jogador do elenco: quem renovar, quem deve jogar, quem emprestar e quem vender, com o motivo em números.")}</div></section>${groupTabs()}`;
  if (!D.length) return head + stateCard("Elenco ainda não lido", "Abra o FM com o save carregado: o Radar lê o elenco sozinho.");
  const { fromFM } = xiSlots(squadPrepared());
  const cnt = k => D.filter(d => d.k === k).length;
  const sum = `<div class="dc-sum">${DEC_ORDER.filter(cnt).map(k => `<a class="dc-k" href="#dc-${k}" style="--c:${DEC[k][1]}"><span class="vt tc">${vic(VI_DEC[k])}</span><b>${cnt(k)}</b><span>${esc(DEC[k][0])}</span></a>`).join("")}</div>`;
  const rows = DEC_ORDER.filter(cnt).map(k => {
    const L = D.filter(d => d.k === k);
    return `<div class="dc-g" id="dc-${k}"><h3 class="dc-h"><span class="vt tc" style="--c:${DEC[k][1]}">${vic(VI_DEC[k])}</span><b>${esc(DEC[k][0])}</b><small>${L.length} jogador${L.length === 1 ? "" : "es"}${DEC[k][2] ? ` · no FM: ${esc(DEC[k][2])}` : ""}</small></h3>${DEC_WHY[k] ? `<p class="dc-d">${esc(DEC_WHY[k])}</p>` : ""}
      ${L.map(d => `<button class="dc-r" data-open="${d.p.idx}">
        <span class="ft-p">${face(d.p, "sm")}<span><b>${esc(d.p.name)}</b><small>${esc(posLbl(d.p, true))} · ${d.p.age ?? "–"} anos</small></span></span>
        <span class="dc-why">${esc(d.row)}</span>
        <span class="dc-n"><small>nível</small><b>${lvText(d.my)}</b><span class="cb"><i style="width:${Math.round(5 * (d.my || 0))}%;background:${lvColor(d.my)}"></i></span></span>
        <span class="dc-n"><small>contrato</small><b>${esc((d.p.contractEnd || "–").replace(/^(\d+)\/(\d+)\/(\d{2})(\d{2})$/, "$2/$4"))}</b>${contractBar(d.p)}</span>
        <span class="dc-n"><small>salário</small><b>${d.p.wage > 0 ? money(d.p.wage, false) : "–"}</b></span></button>`).join("")}</div>`;
  }).join("");
  return `${head}${sum}<div class="card-plain dc">${rows}
    <p class="note">Titulares: ${fromFM ? "os 11 da sua tática no FM" : "o time ideal do Radar (leia sua tática em Time para usar a sua escalação)"}. Nível de 1 a 20 na vaga, com desconto de improviso. "Abaixo de" compara com o titular que ele mais ameaça. Contrato em mês/ano.</p></div>`;
}

// ---------- O que fazer no FM antes de avançar ----------
// Cada item diz o que fazer, por quê (com números) e onde no FM. Some sozinho quando o dado muda;
// "Já fiz" esconde até o próximo dia do jogo (para o que o Radar não consegue ver, como pedir um relatório).
const doneKey = () => `radar.done.${S.status.club || ""}`;
function doneIds() { try { const d = JSON.parse(localStorage.getItem(doneKey()) || "null"); return d && d.day === S.status.gameDate ? new Set(d.ids) : new Set(); } catch { return new Set(); } }
function setDone(id, on) { if (on && id.startsWith("lemb-")) { remDel(id); return; } const s = doneIds(); on ? s.add(id) : s.delete(id); localStorage.setItem(doneKey(), JSON.stringify({ day: S.status.gameDate, ids: [...s] })); }

function todoItems() {
  const sq = squadPrepared(); if (!sq.length) return [];
  const nx = S.status.next || {}, days = daysToMatch(nx), L = [];
  const add = (id, tone, area, title, why, fm, href) => L.push({ id, tone, area, title, why, fm, href });
  for (const r of remDue()) add(r.id, "note", "Lembrete", r.txt, `Você pediu para lembrar${remWhen(r) ? ` ${remWhen(r)}` : ""}.`, "", "");
  const { set, slot, fromFM } = xiSlots(sq);
  const avail = p => !["out", "hol"].includes(fitOf(p, days).st);
  const subFor = p => { const g = slot(p); return sq.filter(q => q !== p && !set.has(q) && avail(q) && lvAt(q, g) != null).sort((a, b) => lvAt(b, g) - lvAt(a, g))[0]; };
  const PS = planSubs();
  const subTxt = p => { const k = PS.get(p.uid || p.name), s = k ? k.q : subFor(p); return s ? ` Melhor opção no elenco: ${s.name} (nível ${lvText(k ? k.lv : lvAt(s, slot(p)))} na vaga).` : ""; };

  // escalação do próximo jogo: só faz sentido com a tática do FM lida (o time ideal já tira quem está fora)
  if (!fromFM) add("tatica", "warn", "Time", "Leia sua tática no Radar", "Com o FM aberto em Tácticas, clique em Ler tática na tela Time. Sem isso, os avisos de escalação usam o time ideal do Radar, não quem você escala.", "Tácticas (deixe a tela aberta enquanto o Radar lê)", "#elenco");
  if (nx.opponent && days != null) for (const p of set) {
    const f = fitOf(p, days);
    if (f.st === "out" || f.st === "hol") add(`fora-${p.uid}`, "bad", "Próximo jogo", `Tire ${p.name} do time titular`, `${f.st === "out" ? `${p.injury || "Lesionado"}, volta em ${nDias(+p.injDays || 0)}` : "De férias"}; o jogo é em ${nDias(days)}.${subTxt(p)}`, "Tácticas → Visão Geral", "#proximo");
    else if (days <= 3 && f.st === "rest") add(`poupe-${p.uid}`, "bad", "Próximo jogo", `Poupe ${p.name}`, `Condição ${Math.round(f.cond)}% a ${nDias(days)} do jogo.${subTxt(p)}`, "Tácticas → Visão Geral", "#condicao");
    else if (days <= 3 && f.st === "tired") add(`cansado-${p.uid}`, "warn", "Próximo jogo", `${p.name} pode não aguentar 90 minutos`, `Condição ${Math.round(f.cond)}%: planeje a troca no segundo tempo.`, "Tácticas → Substituições", "#condicao");
    else if (days <= 7 && f.st === "risk") add(`risco-${p.uid}`, "warn", "Próximo jogo", `${p.name} com risco de lesão ${(RISK_TXT[f.risk] || "alto").toLowerCase()}`, `Avaliação do FM a ${nDias(days)} do jogo. ${/amist|amig/i.test(nx.competition || "") ? "É amistoso: vale poupá-lo." : "Se jogar, planeje a troca antes dos 70 minutos."}${subTxt(p)}`, "Tácticas → Visão Geral", "#condicao");
    else if (days > 3 && f.sharp != null && f.sharp < 60) add(`ritmo-${p.uid}`, "warn", "Próximo jogo", `${p.name} está sem ritmo de jogo`, `Ritmo ${Math.round(f.sharp)}%. Escale-o num amistoso ou no time B antes do jogo.`, "", "#condicao");
  }
  // reserva melhor que o titular na mesma vaga
  const D = squadDecisions();
  for (const d of D.filter(d => d.k === "promote").slice(0, 2)) add(`sobe-${d.p.uid}`, "warn", "Time", `Teste ${d.p.name} no lugar de ${d.near.s.name}`, d.why.replace(/ Teste-o no time\.$/, ""), "Tácticas → Visão Geral", "#decisoes");
  // titular em má fase (3 notas seguidas baixas)
  for (const p of set) { const r = lastRatings(p.uid, 3); if (r.length === 3 && avgN(r) < 6.5) add(`fase-${p.uid}`, "note", "Forma", `${p.name} em má fase`, `Notas ${r.map(r1).join(", ")} nos últimos 3 jogos.${subTxt(p)}`, "", "#partidas"); }
  // contratos
  // contratos de titulares: um item só (urgente quando algum já está nos últimos 6 meses)
  const rn = D.filter(d => d.k === "renew" || (d.k === "soon" && d.p.end <= plusMonths(gameDay(), 7)));
  if (rn.length) {
    const urg = rn.filter(d => d.p.end <= plusMonths(gameDay(), 6)), ends = [...new Set(rn.map(d => d.p.contractEnd))];
    const names = rn.slice(0, 4).map(d => shortName(d.p.name)).join(", ") + (rn.length > 4 ? ` e mais ${rn.length - 4}` : "");
    add(`renova-${rn.map(d => d.p.uid).join("-")}`, urg.length ? "bad" : "note", "Contratos", rn.length === 1 ? `Renove com ${rn[0].p.name}` : `Renove ${rn.length} titulares`,
      rn.length === 1 ? rn[0].why : `${names}: contrato${ends.length === 1 ? ` até ${ends[0]}` : "s até " + ends.join(", ")}. ${urg.length ? `${urg.map(d => shortName(d.p.name)).join(", ")} já pode${urg.length === 1 ? "" : "m"} assinar pré-contrato com outro clube.` : "Renove antes dos últimos 6 meses, quando outros clubes podem oferecer pré-contrato."}`,
      DEC.renew[2], "#decisoes");
  }
  // treino, adversário, atributos, observados, partida nova (os avisos que já existiam)
  const tr = (S.status.training || {}).week;
  {
    const fx = ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo), first = fx.find(x => !x.friendly);
    const dd = first && first.d ? Math.round((first.d - gameDay()) / 864e5) : null, nF = fx.filter(x => x.friendly && first && x.d < first.d).length;
    if (!seasonOn() && dd != null && dd > 7 && dd <= 56 && nF < 4) add("amistosos", "warn", "Pré-temporada", `Marque mais ${4 - nF} amistoso${4 - nF === 1 ? "" : "s"} antes da estreia`, `A estreia é em ${nDias(dd)} (${fmtD(first.f.day).slice(0, 5)}, ${first.opp}) e há ${nF} amistoso${nF === 1 ? "" : "s"} marcado${nF === 1 ? "" : "s"}. De quatro a seis nas seis semanas antes dão ritmo ao time.`, "Portal → Calendário", "#proximo");
  }
  if (tr && tr.length >= 28) { const n = trainingSwapCount(); if (n) add("treino", "note", "Treino", `Ajuste o treino da semana: ${n} troca${n === 1 ? "" : "s"}`, "A semana no FM está diferente do plano do Radar para este jogo.", "Ligue o Automático em Treino, no Radar, ou troque em Treino → Visão Geral", "#treino"); }
  if (nx.opponent && days != null && days <= 7 && (S.opp || []).length && (S.opp || []).filter(known).length < (S.opp || []).length * .5)
    add("relatorio", "warn", "Adversário", `Veja o relatório do ${nx.opponent}`, `Jogo em ${nDias(days)} e o olheiro conhece ${(S.opp || []).filter(known).length} de ${(S.opp || []).length} jogadores deles.`, "Tácticas → Adversário → Ver Relatório da equipa", "#adversario");
  if (S.hist) for (const p of sq) { const e = histOf(p), ev = e && e.events[e.events.length - 1]; if (ev && ev.d === S.hist.today) { const dn = ev.ch.filter(c => c.b < c.a); if (dn.length) add(`caiu-${p.uid}-${ev.d}`, "note", "Evolução", `${p.name} caiu em ${dn.map(c => ATTR_PT[c.k]).join(", ")}`, "Mudança registrada hoje. Se continuar caindo, veja carga de treino e minutos.", "", "#evolucao"); } }
  for (const c of watchChanges()) add(`obs-${c[0]}`, "note", "Mercado", c[0], c[1], "", "#observados");
  const lastM = (S.matches || [])[0];
  if (lastM && lastM.day && S.hist && dayDiff(lastM.day, S.hist.today) <= 2) add(`partida-${lastM.day}`, "note", "Análise", "Veja a análise da última partida", `${lastM.home} ${lastM.homeScore}×${lastM.awayScore} ${lastM.away}: notas, xG e o que mudar.`, "", "#partidas");
  const ord = { bad: 0, warn: 1, note: 2 };
  const rem = x => x.area === "Lembrete" ? -1 : ord[x.tone];   // o que você pediu para lembrar vem primeiro
  return L.sort((a, b) => rem(a) - rem(b));
}

// Agenda até a estreia oficial (com o cartão "Antes de continuar" curto): fase de hoje, amistosos marcados,
// início da pré-temporada, reta final e a estreia. Os itens opcionais saem primeiro quando falta altura.
function seasonAgenda() {
  const { mode, dReal, firstReal, preStart } = trainMode((S.status || {}).next || {});
  if (!firstReal || dReal == null || dReal <= 7) return "";
  const today = gameDay(), iso = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const R = [[0, iso(today), mode === "off" ? "Intertemporada" : "Pré-temporada", mode === "off" ? "Técnico, tático e desenvolvimento; físico moderado" : "Carga física, entrosamento e amistosos", false]];
  for (const x of ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo).filter(x => x.friendly && x.days >= 0 && x.days < dReal))
    R.push([x.days, x.f.day, `Amistoso: ${x.opp}`, x.home ? "Em casa" : "Fora", true]);
  if (mode === "off" && preStart) R.push([Math.round((preStart - today) / 864e5), iso(preStart), "Começa a pré-temporada", "Carga física e de 4 a 6 amistosos até a estreia", false]);
  if (dReal > 14) { const f = new Date(firstReal.d); f.setDate(f.getDate() - 14); R.push([dReal - 14, iso(f), "Reta final", "Menos físico, mais tático e bola parada", true]); }
  R.push([dReal, firstReal.f.day, `Estreia: ${firstReal.opp}`, `${firstReal.home ? "Casa" : "Fora"} · ${compPt(firstReal.comp)}`, false]);
  R.sort((a, b) => a[0] - b[0]);
  return `<div class="do-ag" data-fit="0" data-fit-item=".ag-r.opt" data-fit-quiet><small>Até a estreia · ${nDias(dReal)}</small>${R.map(([n, day, t, w, opt]) => `<a class="ag-r${opt ? " opt" : ""}" href="${/^Estreia|^Amistoso/.test(t) ? "#proximo" : "#treino"}">
    <span class="ag-d"><b>${n === 0 ? "Hoje" : fmtD(day).slice(0, 5)}</b><small>${n === 0 ? fmtD(day).slice(0, 5) : `em ${n} dias`}</small></span><span class="ag-t"><b>${esc(t)}</b><small>${esc(w)}</small></span></a>`).join("")}</div>`;
}
function todoCard() {
  const all = todoItems(); if (!(S.squad || []).length) return "";
  const dn = doneIds(), open = all.filter(x => !dn.has(x.id)), done = all.filter(x => dn.has(x.id));
  const row = (x, isDone) => `<li class="do-i is-${x.tone}${isDone ? " done" : ""}">${todoMark(x)}
    <div class="do-t"><span class="do-a">${esc(x.area)}</span><b>${esc(x.title)}</b><span class="do-w">${esc(x.why)}</span>${todoFaces(x).length > 1 ? faceStack(todoFaces(x)) : ""}${x.fm && !isDone ? `<span class="do-fm">No FM: ${esc(x.fm)}</span>` : ""}</div>
    <div class="do-act">${x.href && !isDone ? `<a class="btn sm" href="${x.href}">Ver no Radar</a>` : ""}<button class="btn sm" data-todo="${esc(x.id)}" data-on="${isDone ? 0 : 1}">${isDone ? "Desfazer" : "Já fiz"}</button></div></li>`;
  const top = open.slice(0, 6), more = open.slice(6);
  return `<section class="card-plain do" aria-label="Antes de continuar no FM"><div class="xi-top"><h2 class="card-title">Antes de continuar no FM</h2>
      <span class="muted">${open.length ? `${open.length} para fazer` : "nada pendente"}${done.length ? ` · ${done.length} feita${done.length === 1 ? "" : "s"} hoje` : ""}</span></div>
    ${open.length ? `<ol class="do-list">${top.map(x => row(x)).join("")}</ol>` : `<p class="do-ok"><b>Tudo em dia.</b> Pode continuar no FM: escalação, treino, contratos e adversário estão como o Radar sugere.</p>`}
    ${more.length ? foldSec("do-mais", `Mais ${more.length} ${more.length === 1 ? "item" : "itens"}`, `<ol class="do-list">${more.map(x => row(x)).join("")}</ol>`) : ""}
    ${done.length ? foldSec("do-feitos", `Feitas hoje (${done.length})`, `<ol class="do-list">${done.map(x => row(x, true)).join("")}</ol>`) : ""}
    ${open.length <= 2 ? seasonAgenda() : ""}</section>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-todo]"); if (!b) return;
  setDone(b.dataset.todo, b.dataset.on === "1"); render();
});

// ---------- Forma recente ----------
// Próximos jogos (até 3), no pé do cartão de forma: o que vem depois do que acabou de acontecer
function nextGames() {
  const fx = ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo).filter(x => x.days == null || x.days >= 0).slice(0, 5);
  if (!fx.length) return "";
  return `<div class="fo-next" data-fit="1" data-fit-item=".fo-g" data-fit-quiet><small>Próximos jogos</small>${fx.map(x => `<a class="fo-g" href="#proximo">
    <span class="fo-gd"><b>${fmtD(x.f.day).slice(0, 5)}</b><small>${x.days == null ? "" : x.days === 0 ? "hoje" : x.days === 1 ? "amanhã" : `em ${x.days} dias`}</small></span>
    <span class="fo-go">${crest(x.oppUid, "xs")}<span><b>${esc(x.opp)}</b><small>${x.home ? "Casa" : "Fora"} · ${esc(compPt(x.comp))}</small></span></span>
    <span class="why ${x.diff[1] === "good" ? "pro" : x.diff[1] ? "con" : ""}">${x.diff[0]}</span></a>`).join("")}</div>`;
}
function formCard() {
  const ms = (S.matches || []).filter(m => m.mine && m.sides).slice().sort((a, b) => (a.day || "") < (b.day || "") ? 1 : -1).slice(0, 5);
  if (!ms.length) return "";
  const o = m => m.mine === "home" ? "away" : "home";
  const R = ms.map(m => ({ m, f: m[m.mine + "Score"] || 0, a: m[o(m) + "Score"] || 0, xf: m[m.mine + "Xg"] || 0, xa: m[o(m) + "Xg"] || 0, opp: m[o(m)] || "", fr: /amist|amig/i.test(m.comp || "") }));
  const W = R.filter(r => r.f > r.a).length, Dr = R.filter(r => r.f === r.a).length, Lo = R.length - W - Dr, n = R.length;
  const sum = k => R.reduce((a, r) => a + r[k], 0);
  const xf = sum("xf") / n, xa = sum("xa") / n, gf = sum("f") / n, ga = sum("a") / n;
  // o que os números pedem
  const shotsOf = r => ((r.m.sides[r.m.mine] || {}).shots || {}), nSh = R.reduce((a, r) => a + (shotsOf(r).ShotAttempts || 0), 0), nOn = R.reduce((a, r) => a + (shotsOf(r).ShotsOnTarget || 0), 0);
  const aim = nSh ? nOn / nSh : null;
  const read = gf + 0.4 < xf ? `Cria ${x2(xf)} de xG por jogo e marca ${x2(gf)}. ${aim != null && aim >= 0.4 ? `Pontaria não falta (${nOn} de ${nSh} finalizações no alvo): os goleiros deles estão pegando; finalize de mais perto.` : aim != null && aim < 0.3 ? `Falta pontaria: ${nOn} de ${nSh} finalizações no alvo.` : "As chances existem; os gols vêm se o time mantiver a produção."}`
    : ga > xa + 0.4 ? `Sofre ${x2(ga)} gols por jogo com só ${x2(xa)} de xG contra: o goleiro e a última linha estão pagando caro.`
    : xa > xf ? `O adversário cria mais (${x2(xa)} × ${x2(xf)} de xG): o time precisa ficar mais com a bola ou se proteger melhor.`
    : xf >= 1.5 && xa <= 0.8 ? `Domina os jogos: ${x2(xf)} de xG a favor e ${x2(xa)} contra por jogo.`
    : `Cria ${x2(xf)} e cede ${x2(xa)} de xG por jogo.`;
  // quem está em alta e em baixa (média das 3 últimas notas, com pelo menos 2)
  const sqm = new Map((S.squad || []).map(p => [p.uid, p])), per = [];
  for (const p of sqm.values()) { const r = lastRatings(p.uid, 3); if (r.length >= 2) per.push({ p, v: avgN(r) }); }
  const up = per.filter(x => x.v >= 7.2).sort((a, b) => b.v - a.v).slice(0, 3), dn = per.filter(x => x.v < 6.5).sort((a, b) => a.v - b.v).slice(0, 3);
  const who = (L, t) => L.length ? `<div class="fo-p"><small>${t}</small>${L.map(x => `<button class="fo-w" data-open="${x.p.idx}">${face(x.p, "xs")}<span>${esc(shortName(x.p.name))}</span><i style="--c:${rtColor(x.v)}">${rt1(x.v)}</i></button>`).join("")}</div>` : "";
  return `<section class="card-plain fo" aria-label="Forma recente"><div class="xi-top"><h2 class="card-title">Forma recente</h2><a class="muted" href="#partidas">últimos ${n} jogo${n === 1 ? "" : "s"}</a></div>
    <div class="fo-m">${R.slice().reverse().map(r => `<a class="fo-r ${r.f > r.a ? "w" : r.f < r.a ? "l" : "d"}" href="#partidas" title="${esc(r.opp)}${r.fr ? " (amistoso)" : ""}: xG ${x2(r.xf)} × ${x2(r.xa)}"><b>${r.f}×${r.a}</b><small>${esc(shortName(r.opp))}</small></a>`).join("")}</div>
    ${xgGames(R.slice().reverse())}
    <p class="fo-s"><b>${W}V ${Dr}E ${Lo}D</b> · xG ${x2(xf)} × ${x2(xa)} por jogo${R.some(r => r.fr) ? " · inclui amistosos" : ""}</p>
    <p class="fo-read">${esc(read)}</p>
    ${who(up, "Em alta")}${who(dn, "Em baixa")}${nextGames()}</section>`;
}
