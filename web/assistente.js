// ---------- Auxiliar técnico: escalação do jogo, alertas, mercado, jovens, raio-X da liga e simulador de folha ----------

// ===== 1. Escalação para o próximo jogo =====
// Condição prevista no dia do jogo: o FM recupera mais ou menos 8 pontos por dia de treino leve.
const condOnMatchDay = (p, days) => p.cond == null || p.cond < 0 ? null : Math.min(100, p.cond + 8 * Math.max(0, days ?? 0));
// quem o plano do amistoso põe para jogar (a mesma lista em Próximo jogo, Adversário e Rodízio)
function friendlyMinutes() {
  const nx = (S.status || {}).next || {}; if (!isFriendly(nx.competition) || !(S.squad || []).length) return null;
  try { return matchdayPlan(nx, oppAnalysis(nx, S.opp || [])).subs.map(s => s.in); } catch (e) { return null; }
}
// quem entra na vaga de um titular que está fora: a mesma resposta em Hoje, no Resumo e na Escalação para o jogo
function planSubs() {
  const nx = (S.status || {}).next || {}, M = new Map(); if (!nx.opponent) return M;
  try { for (const s of matchdayPlan(nx, oppAnalysis(nx, S.opp || [])).xi) if (s.repl && s.p && s.r) M.set(s.repl.uid || s.repl.name, { q: s.p, lv: s.r.lv }); } catch (e) { console.warn("trocas", e); }
  return M;
}
function matchdayPlan(nx, A) {
  const sq = squadPrepared(), days = daysToMatch(nx);
  let fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  // penalidade no nível: condição prevista baixa, ritmo baixo, risco de lesão
  const pen = p => { const c = condOnMatchDay(p, days), s = p.sharp; return (c != null && c < 90 ? (90 - c) / 6 : 0) + (s != null && s < 60 ? 1 : 0) + ((p.injRisk || 0) >= 2 ? 1 : 0); };
  // a escalação é a sua tática no FM (quando lida): o Radar só sugere trocas sobre ela
  let xi = null;
  const tt = (S.tactic || {}).tactic;
  if (tt && (tt.players || []).length >= 9) {
    const all = tacticXI(tt, "ip").filter(s => s.p);
    const ok = p => (p.injured !== "True" && p.holiday !== "True") || fitOf(p, days).st === "back";
    const used = new Set(all.filter(s => ok(s.p)).map(s => s.p));
    const tx = all.map(s => {
      const side = s.y < 38 ? "E" : s.y > 62 ? "D" : "";
      let p = s.p, repl = null;
      if (!ok(p)) {
        const c = sq.filter(q => !used.has(q) && q.injured !== "True" && q.holiday !== "True").map(q => ({ q, sv: slotValue(q, [s.g, side]) })).filter(x => x.sv).sort((a, b) => b.sv.v - a.sv.v)[0];
        if (!c) return null;
        repl = p; p = c.q; used.add(p);
      }
      return { g: s.g, side, x: s.x, y: s.y, p, r: slotValue(p, [s.g, side]), repl };
    }).filter(Boolean);
    if (tx.length >= 9) { xi = tx; fname = "sua tática no FM"; }
  }
  if (!xi) xi = bestXI(sq, fname, true, pen);
  const inXI = new Set(xi.map(s => s.p).filter(Boolean));
  const avail = sq.filter(p => p.injured !== "True" && p.holiday !== "True" && !inXI.has(p));
  // banco: goleiro reserva primeiro, depois o melhor de cada setor e os demais por nível
  const lvOf = p => p._lv[p.group] ?? 0;
  const bench = [];
  const friendly = isFriendly(nx.competition);
  const gk = avail.filter(p => p.group === "GOL").sort((a, b) => lvOf(b) - lvOf(a))[0]; if (gk) bench.push(gk);
  // amistoso: quem está sem ritmo vai primeiro para o banco (é para ele jogar)
  const rustyB = friendly ? avail.filter(p => p !== gk && p.group !== "GOL" && p.sharp != null && p.sharp >= 0 && p.sharp < 70).sort((a, b) => a.sharp - b.sharp) : [];
  // amistoso: o herdeiro de cada titular veterano (a mesma lista da Sucessão) também joga
  const heirB = friendly ? successionList(xi).filter(h => h.inH && avail.includes(h.inH) && !rustyB.includes(h.inH) && xi.some(s => s.p === h.p)) : [];
  for (const p of [...heirB.map(h => h.inH), ...rustyB]) if (bench.length < 9 && !bench.includes(p)) bench.push(p);
  for (const p of avail.filter(p => p !== gk && !bench.includes(p)).sort((a, b) => lvOf(b) - lvOf(a))) if (bench.length < 9) bench.push(p);
  // trocas planejadas
  const subs = [];
  if (friendly) {
    // amistoso: cada um sem ritmo entra no lugar de um titular da posição que ele joga (o que mais rende nela)
    const outU = new Set();
    for (const h of heirB) {
      outU.add(h.p);
      const gkH = h.g === "GOL";
      subs.push({ out: h.p, in: h.inH, min: gkH ? 46 : 60, why: `amistoso, ${shortName(h.inH.name)} é o herdeiro da vaga de ${shortName(h.p.name)} (${h.p.age} anos)`, label: `${shortName(h.inH.name)}, herdeiro de ${shortName(h.p.name)} (${h.p.age} anos): amistoso é para ver ele jogar` });
    }
    for (const b of rustyB) {
      const c = xi.filter(s => s.p && s.g !== "GOL" && !outU.has(s.p)).map(s => ({ s, sv: slotValue(b, [s.g, s.side]) })).filter(x => x.sv).sort((a, z) => z.sv.v - a.sv.v)[0];
      if (!c) continue;
      outU.add(c.s.p);
      subs.push({ out: c.s.p, in: b, min: 60, why: `amistoso, ${shortName(b.name)} precisa de ritmo (${Math.round(b.sharp)}%)`, label: `${shortName(b.name)} sem ritmo (${Math.round(b.sharp)}%): amistoso é para ele jogar` });
      if (subs.length >= 7) break;   // amistoso no FM aceita mais trocas
    }
  }
  for (const s of friendly ? [] : xi) {
    if (!s.p) continue;
    const p = s.p, why = [];
    if (p.sharp != null && p.sharp < 75) why.push(`ritmo ${Math.round(p.sharp)}%`);
    const c = condOnMatchDay(p, days); if (c != null && c < 92) why.push(`condição prevista ${Math.round(c)}%`);
    if ((p.age || 0) >= 33 && s.g !== "GOL") why.push(`${p.age} anos, cansa mais no 2º tempo`);
    if (!why.length || s.g === "GOL") continue;   // goleiro só sai por lesão
    // quem entra precisa servir na posição (com a perda de improvisar) e não cair muito de nível
    const r = bench.filter(b => !subs.some(x => x.in === b) && b.group !== "GOL").map(b => ({ b, sv: slotValue(b, [s.g, s.side]) }))
      .filter(x => x.sv && x.sv.v >= s.r.v - 1.5).sort((a, b) => b.sv.v - a.sv.v)[0];
    if (r) subs.push({ out: p, in: r.b, min: why.length > 1 || (p.sharp != null && p.sharp < 65) ? 55 : 65, why: why.join(", ") });
  }
  subs.sort((a, b) => a.min - b.min);
  // marcações: ameaças do rival contra quem vai enfrentá-las
  const marks = [];
  for (const t of (A && A.threats) || []) {
    const side = sideOf(t.r.o.pos) || "";
    let target = null;
    if (t.r.g === "PON") target = xi.find(s => s.p && s.g === "LAT" && s.side === (side.includes("E") ? "D" : "E")) || xi.find(s => s.p && s.g === "LAT");
    else if (t.r.g === "CA") target = xi.filter(s => s.p && s.g === "ZAG").sort((a, b) => (attr(b.p, "Marking") ?? 0) + (attr(b.p, "Heading") ?? 0) - (attr(a.p, "Marking") ?? 0) - (attr(a.p, "Heading") ?? 0))[0];
    else target = xi.find(s => s.p && s.g === "VOL") || xi.find(s => s.p && s.g === "MC");
    if (target) marks.push({ t, who: target.p });
  }
  // bolas paradas e capitão: melhor do XI no atributo
  const best = (k, k2) => xi.map(s => s.p).filter(Boolean).map(p => ({ p, v: (attr(p, k) ?? 0) + (k2 ? (attr(p, k2) ?? 0) / 2 : 0) })).sort((a, b) => b.v - a.v)[0];
  const duties = [["Pênaltis", best("PenaltyTaking", "Composure"), "PenaltyTaking"], ["Escanteios", best("Corners"), "Corners"], ["Faltas", best("FreeKicks"), "FreeKicks"], ["Laterais longos", best("LongThrows"), "LongThrows"], ["Capitão", best("Leadership", "Determination"), "Leadership"]]
    .filter(d => d[1] && d[1].v > 0);
  return { xi, fname, bench, subs, marks, duties, days };
}
function matchdayCard(nx, A) {
  const P = matchdayPlan(nx, A);
  if (!P.xi.some(s => s.p)) return "";
  const pl = p => `<button class="md-p" data-open="${p.idx}">${face(p, "xs")}<span>${esc(shortName(p.name))}</span></button>`;
  const order = ["GOL", "LAT", "ZAG", "VOL", "MC", "MEI", "PON", "CA"];
  const xi = P.xi.filter(s => s.p).slice().sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g));
  const view = S.mdView || "campo";
  const seg = `<div class="seg" aria-label="Ver como">${[["campo", "Campo"], ["lista", "Lista"]].map(([k, l]) => `<button data-md-view="${k}" class="${view === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const starters = `<div><h3>Titulares</h3>${xi.map(s => `<div class="md-r"><span class="badge-pos xs">${PROFILES[s.g].short}${s.side ? " " + s.side : ""}</span>${pl(s.p)}<b>${lvText(s.r.v)}</b></div>`).join("")}</div>`;
  const bench = `<h3>Banco</h3>${P.bench.map(p => `<div class="md-r"><span class="badge-pos xs">${(PROFILES[p.group] || {}).short || "?"}</span>${pl(p)}<b>${lvText(p._lv[p.group])}</b></div>`).join("") || `<p class="muted">Sem reservas disponíveis.</p>`}`;
  const extra = `<h3>Trocas planejadas</h3>${P.subs.length ? P.subs.map(x => `<div class="md-sub"><b>${x.min}'</b> sai ${esc(shortName(x.out.name))}, entra ${esc(shortName(x.in.name))}<small>${esc(x.label || `${shortName(x.out.name)}: ${x.why}`)}</small></div>`).join("") : `<p class="muted">Ninguém precisa sair cedo.</p>`}
        ${P.marks.length ? `<h3>Marcações</h3>${P.marks.map(m => `<div class="md-sub">${esc(shortName(m.who.name))} cuida de ${esc(shortName(m.t.r.o.name))}<small>${esc(m.t.plan ? m.t.plan[0] : "")}</small></div>`).join("")}` : ""}
        ${P.duties.length ? `<h3>Bolas paradas</h3>${P.duties.map(([k, d, a]) => `<div class="md-sub">${k}: <b>${esc(shortName(d.p.name))}</b><small>${esc(ATTR_PT[a] || a)} ${nf(attr(d.p, a), 0)}</small></div>`).join("")}` : ""}`;
  const body = view === "campo"
    ? `<div class="md-g field"><div><div class="ph-bar">${phaseSeg()}</div>${pitchXI(P.xi, false, S.phase)}${phaseNote(P.xi)}${fillWeb(P.xi)}</div><div>${bench}${extra}</div></div>`
    : `<div class="md-g">${starters}<div>${bench}</div><div>${extra}</div></div>`;
  return `<div class="card-plain md"><div class="xi-top"><h2 class="card-title">Escalação para o jogo · ${esc(P.fname)}</h2>
      <span class="md-tools"><span class="muted">${P.days != null ? `condição prevista para daqui a ${P.days} dia${P.days === 1 ? "" : "s"}` : ""}</span>${seg}<button class="btn sm" data-share="plan">${shareIcon()}Imagem</button></span></div>
    ${body}
    ${P.xi.some(s => s.repl) ? `<p class="note out-note">${P.xi.filter(s => s.repl).map(s => `${esc(shortName(s.repl.name))} está fora (${s.repl.injured === "True" ? `lesionado${s.repl.injDays ? `, volta em ${nDias(+s.repl.injDays)}` : ""}` : "férias"}): ${esc(shortName(s.p.name))} entra na vaga.`).join(" ")}</p>` : ""}
    <p class="note">Mesma conta do time ideal, descontando quem chega cansado, sem ritmo ou com risco de lesão. No FM: Tácticas → Visão Geral para escalar, e Tácticas → Bolas Paradas para os batedores.</p></div>`;
}

// ===== 2. Central de alertas (Início) =====
function alertsCard() {
  const sq = squadPrepared(); if (!sq.length) return "";
  const nx = S.status.next || {}, days = daysToMatch(nx), L = [];
  // elenco curto: não fecha os 11, ou posição do time sem ninguém de origem
  { const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3", xi = bestXI(sq, fname, true), none = GROUP_ORDER.filter(g => xi.some(s => s.g === g) && !sq.some(p => p.group === g)).map(g => SLOT_NAME[g].toLowerCase());
    const miss = none.length ? ` Ninguém de origem para ${none.length < 2 ? none.join("") : `${none.slice(0, -1).join(", ")} e ${none[none.length - 1]}`}.` : "";
    if (sq.length < 11) L.push(["bad", `Só ${sq.length} jogadores no elenco`, `Faltam ${11 - sq.length} para escalar os 11, fora o banco.${miss}`, "#mercado"]);
    else if (sq.length < 18) L.push(["warn", `Elenco curto: ${sq.length} jogadores`, `Com lesões e suspensões, falta gente para o banco.${miss}`, "#mercado"]);
    else if (none.length) L.push(["warn", `Ninguém de origem para ${none.join(", ")}`, "Hoje a vaga é coberta por improviso.", "#mercado"]); }
  for (const p of sq.filter(p => p.injured === "True" && fitOf(p, days).st !== "back")) L.push(["bad", `${p.name} lesionado`, `${p.injury ? p.injury + ", " : ""}${p.injDays ? `volta em ${p.injDays} dia${p.injDays == 1 ? "" : "s"}` : "sem previsão"}.`, "#condicao"]);
  if (days != null && days <= 3) for (const p of sq.filter(p => ["rest", "tired"].includes(fitOf(p, days).st))) L.push(["warn", `${p.name} com condição ${Math.round(p.cond)}%`, `Jogo em ${days} dia${days === 1 ? "" : "s"}: veja quem entra no lugar.`, "#condicao"]);
  for (const p of sq.filter(p => p.end && p.end <= plusMonths(gameDay(), 6))) L.push(["warn", `Contrato de ${p.name} nos últimos 6 meses`, `Termina em ${p.contractEnd}: outros clubes já podem oferecer pré-contrato.`, "#financas"]);
  // atributos que caíram na última foto
  if (S.hist) for (const p of sq) { const e = histOf(p); const ev = e && e.events[e.events.length - 1]; if (ev && ev.d === S.hist.today) { const dn = ev.ch.filter(c => c.b < c.a); if (dn.length) L.push(["warn", `${p.name} caiu em ${dn.map(c => ATTR_PT[c.k]).join(", ")}`, "Mudança registrada hoje.", "#evolucao"]); } }
  for (const c of watchChanges()) L.push(["note", c[0], c[1], "#mercado"]);
  if (nx.opponent && days != null && days <= 7 && (S.opp || []).length && (S.opp || []).filter(known).length < (S.opp || []).length * .5) L.push(["note", `Veja o relatório do ${nx.opponent}`, `Jogo em ${nDias(days)} e o olheiro conhece poucos jogadores deles.`, "#adversario"]);
  const tr = (S.status.training || {}).week;
  if (tr && tr.length >= 28) { const n = trainingSwapCount(); if (n) L.push(["note", `${n} troca${n === 1 ? "" : "s"} sugerida${n === 1 ? "" : "s"} no treino desta semana`, "A semana no FM está diferente do plano do Radar.", "#treino"]); }
  const lastM = (S.matches || [])[0];
  if (lastM && lastM.day && S.hist && dayDiff(lastM.day, S.hist.today) <= 2) L.push(["note", "Partida nova analisada", `${lastM.home} ${lastM.homeScore}×${lastM.awayScore} ${lastM.away}: notas, xG e o que a partida diz.`, "#partidas"]);
  if (!L.length) return `<section class="answers"><div class="ans ok"><span class="ans-k">Hoje</span><b class="ans-v">Tudo em ordem</b><span class="ans-w">Nenhum alerta: lesões, contratos, treino e adversário estão em dia.</span></div></section>`;
  const ord = { bad: 0, warn: 1, note: 2 }, tone = { bad: "risk", warn: "warn", note: "nt" };
  const where = { "#condicao": "Condição", "#financas": "Folha e contratos", "#evolucao": "Evolução", "#mercado": "Mercado", "#adversario": "Adversário", "#treino": "Treino", "#partidas": "Partidas" };
  L.sort((a, b) => ord[a[0]] - ord[b[0]]);
  // os 4 mais importantes em destaque, clicáveis; o resto numa lista curta
  const top = L.slice(0, 4), rest = L.slice(4, 10);
  return `<section class="answers" aria-label="Hoje">${top.map(([k, t, d, h]) => `<a class="ans ${tone[k]}" href="${h}"><span class="ans-k">${esc(where[h] || "Hoje")}</span><b class="ans-v">${esc(t)}</b><span class="ans-w">${esc(d)}</span></a>`).join("")}</section>
    ${rest.length ? `<div class="alerts"><h2 class="card-title">Mais avisos</h2>${rest.map(([k, t, d, h]) => `<a class="al ${k}" href="${h}"><i></i><span><b>${esc(t)}</b><small>${esc(d)}</small></span></a>`).join("")}</div>` : ""}`;
}
// trocas até domingo, pela mesma conta do Treino
function trainingSwapCount() {
  if (tmAutoOn()) return 0;   // no automático, o que sobra é escolha de quem joga ou recusa do FM
  const P = tmPlan(7); if (!P) return 0;
  const end = tmMonday(gameDay()); end.setDate(end.getDate() + 7);
  return tmListOf(tmDiff(P).filter(r => r.date < end)).length;
}

// ===== 3. Plano de mercado e mudanças nos observados =====
// Foto dos observados (clube, contrato, salário) guardada no navegador; avisa quando muda.
function watchChanges() {
  if (!S.players.length) return [];
  let snap = {}; try { snap = JSON.parse(localStorage.getItem("radar.watchsnap") || "{}"); } catch { }
  const out = [], now = {};
  for (const p of S.players) {
    const k = keyOf(p); if (!S.watch.has(k)) continue;
    now[k] = { club: p.club || "", end: p.contractEnd || "", w: p.wage || 0 };
    const o = snap[k]; if (!o) continue;
    if (o.club !== now[k].club) out.push([`${p.name} mudou de clube`, `${o.club || "sem clube"} → ${p.club || "sem clube"}.`]);
    else if (o.end !== now[k].end) out.push([`${p.name} renovou`, `Contrato agora até ${p.contractEnd}.`]);
    if (!p.club && o.club) out.push([`${p.name} está livre`, "Dá para oferecer contrato sem pagar transferência."]);
  }
  S._watchNow = now;
  return out;
}
function saveWatchSnap() { if (S._watchNow) localStorage.setItem("radar.watchsnap", JSON.stringify(S._watchNow)); }

function pageMarket() {
  const tabs = `<nav class="subtabs" aria-label="Moneyball">${MB_TABS.map(([k, l]) => `<a href="#${k}" class="${S.page === k ? "on" : ""}">${l}</a>`).join("")}</nav>`;
  const head = `<section class="hero"><div>${hero("mercado", "Para cada vaga fraca do seu time, alvos que cabem no orçamento, com o momento certo de agir.")}</div></section>${tabs}`;
  const sq = squadPrepared();
  if (!sq.length || !S.players.length) return head + noDataState();
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname, true), { avg, list: weak } = weakSlots(xi);
  const cap = Math.max(...sq.map(p => p.wage || 0), 1);
  const target = p => { const r = scoutReport(p); return `<button class="mk-t" data-open="${p.idx}">${face(p, "sm")}<span class="mk-n"><b>${esc(p.name)}</b><small>${crest(p.clubUid, "xs")}${esc(p.club || "Sem clube")} · ${p.age} anos · ${p.wage > 0 ? money(p.wage) : "sem salário"}</small>
      <span class="whys sm">${r ? r.tag.slice(0, 2).map(([k, t]) => `<span class="why ${k}">${esc(t)}</span>`).join("") : ""}</span>
      <small class="mk-when">${esc(r ? r.act[0] : "")}</small></span><span class="score-pill">${Math.round(p.score)}</span></button>`; };
  const slots = weak.slice(0, 3).map(s => {
    const list = reinforcements(s.g, cap).slice(0, 3);
    return `<div class="card-plain mk"><div class="xi-top"><h2 class="card-title">${esc(SLOT_NAME[s.g])}${s.side ? (s.side === "E" ? " pela esquerda" : " pela direita") : ""}</h2>
      <span class="muted">${s.p ? `hoje: ${esc(s.p.name)} (${lvText(s.r.v)}${s.r.pen >= 1 ? ", improvisado" : ""})` : "vaga sem jogador"} · média do time ${lvText(avg)}</span></div>
      ${list.length ? list.map(target).join("") : `<p class="muted">Ninguém com nota 60+ até ${money(cap)} nessa posição. Afrouxe o filtro no Ranking.</p>`}</div>`;
  }).join("");
  // sucessores: titulares veteranos ou com contrato no último ano
  // um substituto diferente para cada titular (o mesmo nome não serve para duas vagas)
  const usedHeir = new Set();
  const endSoon = renewList(xi);
  const heirs = successionList(xi).map(h => {
    const t = reinforcements(h.g, cap * 1.2).find(c => !usedHeir.has(c)); if (t) usedHeir.add(t);
    const who = (p, k, sub, n, c) => p ? `<button class="sx-p" data-open="${p.idx}">${face(p, "")}<span><em>${k}</em><b>${esc(p.name)}</b><small>${sub}</small></span>${n}</button>` : `<span class="sx-p none">${vtile("eye")}<span><em>${k}</em><small>${c}</small></span></span>`;
    return `<div class="tip sx"><button class="sx-p now" data-open="${h.p.idx}">${face(h.p, "")}<span><em>${esc(SLOT_NAME[h.g] || "")}</em><b>${esc(h.p.name)}</b><small>${h.p.age} anos, titular</small></span></button>${vic("fwd", "sx-a")}
      ${who(h.inH, "No elenco", h.inH ? `${h.inH.age} anos${esc(heirGap(h))}` : "", h.inH ? vring(lvAt(h.inH, h.g) / 20, 42, lvColor(lvAt(h.inH, h.g)), lvText(lvAt(h.inH, h.g))) : "", esc(heirNone(h)))}
      ${who(t, "De fora", t ? `${t.age} anos · ${money(t.wage)}${weakLeague(t) ? " · liga fraca: desconte 10 a 20%" : ""}` : "", t ? vring(t.score / 100, 42, "var(--ink)", Math.round(t.score)) : "", "ninguém no orçamento hoje")}</div>`;
  }).join("") + (endSoon.length ? `<div class="tip ic">${vtile("doc", "warn")}<b>Renovar, não substituir</b><p>${endSoon.length > 3 ? `${endSoon.length} titulares no auge têm contrato no último ano (${endSoon.slice(0, 3).map(p => esc(shortName(p.name))).join(", ")} e mais ${endSoon.length - 3})` : `${endSoon.map(p => `${esc(p.name)} (${p.age} anos, contrato até ${esc(p.contractEnd || "")})`).join(", ")}: titular${endSoon.length === 1 ? "" : "es"} no auge`}. Veja em <a href="#financas">Time → Folha e contratos</a>.</p></div>` : "");
  const wc = watchChanges();
  const watched = S.players.filter(p => S.watch.has(keyOf(p)));
  const wcard = `<div class="card-plain tips" data-fit="3" data-fit-item=".tip"><h2 class="card-title">Seus observados</h2>
    ${wc.length ? wc.map(c => `<div class="tip alert renew"><b>${esc(c[0])}</b><p>${esc(c[1])}</p></div>`).join("") : ""}
    ${watched.length ? watched.slice(0, 8).map(p => `<div class="tip"><b><button class="link" data-open="${p.idx}">${esc(p.name)}</button></b><p>${esc(p.club || "Sem clube")} · contrato ${esc(p.contractEnd || "–")} · ${p.wage > 0 ? money(p.wage) : "sem salário"}</p></div>`).join("")
      : `<div class="tip"><p>Marque jogadores com a estrela para o Radar avisar quando mudarem de clube, renovarem ou ficarem livres.</p></div>`}</div>`;
  setTimeout(saveWatchSnap, 0);
  let vl = ""; try { vl = vlCard(); } catch (e) { console.warn("valor", e); }
  return `${head}<div class="mk-grid">${slots}</div>${vl}
    ${pair(`<div class="card-plain tips" data-fit="2" data-fit-item=".tip"><h2 class="card-title">Sucessão</h2>${heirs || `<div class="tip"><p>Nenhum titular com 32 anos ou mais, nem no auge com contrato no último ano.</p></div>`}</div>`, true, wcard, wc.length || watched.length)}`;
}

// ===== 4. Plano dos jovens =====
function youthCard(sq) {
  const young = sq.filter(p => (p.age || 99) <= 23);
  if (!young.length) return "";
  const fmSet = (S.tactic || {}).tactic ? startersOf(sq, null) : new Set();
  const rows = young.map(p => {
    const g = p.group, lv = p._lv[g] ?? 0;
    const st = sq.filter(q => q !== p && q.group === g).sort((a, b) => (b._lv[g] ?? 0) - (a._lv[g] ?? 0))[0];
    const gap = st ? (st._lv[g] ?? 0) - lv : -99, w = weakestKey(p, g), e = histOf(p), r = ratingsOf(p.uid);
    const avgR = r.length ? r.reduce((a, x) => a + x.rating, 0) / r.length : null;
    let plan;
    if (fmSet.has(p)) plan = "Já é titular na sua tática: dê sequência.";
    else if (gap <= 0.3) plan = `Já briga pela vaga${st ? ` com ${shortName(st.name)}` : ""}: dê sequência como titular.`;
    else if (gap <= 1.5) plan = `Perto do titular (${lvText(gap)} abaixo): minutos saindo do banco e em amistosos.`;
    else if ((p.age || 99) <= 21) plan = "Longe do titular: empréstimo para jogar como titular numa divisão parecida.";
    else plan = "Pouca margem para virar titular: avalie vender ou emprestar.";
    return `<div class="tip"><b><button class="link" data-open="${p.idx}">${esc(p.name)}</button> · ${p.age} anos · ${esc((PROFILES[g] || {}).name || "")} · nível ${lvText(lv)}</b>
      <p>${esc(plan)}${w ? ` Treino individual: ${esc(ATTR_PT[w.k])} (${nf(w.v, 0)}).` : ""}${avgR != null ? ` Nota média nos jogos: ${rt1(avgR)}.` : ""}${e && e.dLv ? ` Evolução desde ${fmtD(e.snaps[0].d)}: ${e.dLv > 0 ? "+" : ""}${nf(e.dLv, 2)} de nível.` : ""}</p></div>`;
  }).join("");
  return `<div class="card-plain tips"><h2 class="card-title">Plano dos jovens</h2>${rows}</div>`;
}

// ===== 5. Raio-X da liga =====
function leagueXray() {
  if (!S.players.length) return "";
  const me = S.squad.find(p => p.divUid || p.division); if (!me) return "";
  const teams = teamsOf(divKey(me));
  if (teams.length < 6) return `<h2 class="section-title">Raio-X da sua liga</h2>${stateCard("Liga sem dados suficientes", `${teams.length ? `A base tem só ${teams.length} ${teams.length === 1 ? "time" : "times"}` : "A base não tem times"} de ${esc(me.division || "sua divisão")} com minutos suficientes. Atualize a base depois de algumas rodadas.`)}`;
  const md = k => median(teams.map(t => t[k]));
  const tags = t => {
    const T = [], rel = k => t[k] / (md(k) || 1) - 1;
    if (rel("NonPenaltyExpectedGoalsPer90") > .15) T.push(["con", "cria muito"]); else if (rel("NonPenaltyExpectedGoalsPer90") < -.15) T.push(["pro", "cria pouco"]);
    if (rel("PressuresCompletedPer90") > .15) T.push(["con", "pressiona alto"]); else if (rel("PressuresCompletedPer90") < -.15) T.push(["pro", "pressiona pouco"]);
    if (rel("HeadersCompletedPer90") < -.15) T.push(["pro", "fraco no alto"]);
    if (rel("PossessionLostPer90") > .15) T.push(["pro", "perde muitas bolas"]);
    if (rel("CrossesCompletedPer90") > .2) T.push(["", "cruza muito"]);
    return T;
  };
  const rows = teams.slice().sort((a, b) => b.NonPenaltyExpectedGoalsPer90 - a.NonPenaltyExpectedGoalsPer90);
  return `<h2 class="section-title">Raio-X da sua liga</h2><div class="card-plain">
    <div class="ev wide lx"><div class="ev-h"><span>Time</span><span>npxG/jogo</span><span>Pressões/jogo</span><span>Estilo e pontos fracos</span></div>
    ${rows.map(t => `<div class="ev-r"><span class="ft-p">${crest(t.clubUid, "md")}<span><b>${esc(t.name)}</b><small>${t.n} jogadores na base</small></span></span>
      <span>${fm("NonPenaltyExpectedGoalsPer90", t.NonPenaltyExpectedGoalsPer90)}</span><span>${fm("PressuresCompletedPer90", t.PressuresCompletedPer90)}</span>
      <span class="whys sm">${tags(t).map(([k, x]) => `<span class="why ${k}">${esc(x)}</span>`).join("") || `<span class="muted">perto da média</span>`}</span></div>`).join("")}</div>
    <p class="note">Por jogo, somando o que cada jogador faz por 90 minutos na temporada da base. Verde = ponto fraco deles para explorar.</p></div>`;
}

// ===== 6. Simulador de folha =====
function payrollSim(sq) {
  S.sim = S.sim || { out: new Set(), in: new Set() };
  const outs = sq.filter(p => S.sim.out.has(p.uid)), ins = S.players.filter(p => S.sim.in.has(keyOf(p)));
  const cands = S.players.filter(p => S.watch.has(keyOf(p)) && !p.mine);
  const total = sq.reduce((a, p) => a + (p.wage || 0), 0), nw = total - outs.reduce((a, p) => a + (p.wage || 0), 0) + ins.reduce((a, p) => a + (p.wage || 0), 0);
  const d = nw - total;
  return `<h2 class="section-title">Simulador de folha</h2><div class="card-plain sim">
    <div class="sim-g">
      <div><h3>Sai do elenco</h3><div class="chips">${sq.slice().sort((a, b) => (b.wage || 0) - (a.wage || 0)).map(p => `<button class="chip${S.sim.out.has(p.uid) ? " dark" : ""}" data-sim-out="${p.uid}">${esc(shortName(p.name))} <small>${money(p.wage, false)}</small></button>`).join("")}</div></div>
      <div><h3>Chega (seus observados)</h3><div class="chips">${cands.length ? cands.map(p => `<button class="chip${S.sim.in.has(keyOf(p)) ? " dark" : ""}" data-sim-in="${esc(String(keyOf(p)))}">${esc(shortName(p.name))} <small>${p.wage > 0 ? money(p.wage, false) : "sem salário"}</small></button>`).join("") : `<span class="muted">Marque jogadores com a estrela no Ranking (Mercado) para simular a chegada deles.</span>`}</div></div>
    </div>
    <div class="sim-r"><span>Folha hoje <b>${money(total)}</b></span><span>Depois <b>${money(nw)}</b></span>
      <span class="${d > 0 ? "up" : d < 0 ? "down" : ""}">Diferença <b>${d >= 0 ? "+" : "−"}${money(Math.abs(d))}</b> (${d >= 0 ? "+" : "−"}${Math.round(Math.abs(d) / (total || 1) * 100)}%)</span>
      <span>No ano <b>${d >= 0 ? "+" : "−"}${moneyYear(Math.abs(d))}</b></span></div>
    ${ins.length ? `<p class="note">${ins.map(p => `${esc(p.name)} ocuparia a vaga de ${esc((PROFILES[p.group] || {}).name || "")}${(p.wage || 0) > Math.max(...sq.map(q => q.wage || 0)) ? ", e viraria o maior salário do elenco" : ""}`).join(". ")}.</p>` : ""}</div>`;
}
