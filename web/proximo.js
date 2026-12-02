// ---------- Próximo jogo: tudo o que decide a escalação, numa tela ----------
// Junta o que estava espalhado em Adversário, Condição, Minutagem e Elenco: quem joga (a sua tática no FM),
// quem está fora e quem entra, quem poupar, e o que o adversário pede. No topo, a resposta em poucas linhas.

// Grupos de abas: cada item do menu é um momento do jogo
const NAV_GROUPS = {
  proximo: { label: "Próximo jogo", tabs: [["proximo", "Resumo"], ["adversario", "Adversário"], ["condicao", "Condição"], ["minutagem", "Rodízio"]] },
  elenco: { label: "Time", tabs: [["elenco", "Tática e time ideal"], ["evolucao", "Evolução"]] },
  analise: { label: "Análise", tabs: [["partidas", "Partidas"], ["datahub", "Data Hub"], ["financas", "Finanças"]] },
};
const groupOfPage = page => Object.keys(NAV_GROUPS).find(k => NAV_GROUPS[k].tabs.some(t => t[0] === page)) || null;
function groupTabs(page = S.page) {
  const g = groupOfPage(page); if (!g) return "";
  return `<nav class="subtabs" aria-label="${esc(NAV_GROUPS[g].label)}">${NAV_GROUPS[g].tabs.map(([k, l]) => `<a href="#${k}" class="${page === k ? "on" : ""}"${page === k ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`;
}

// Faixa de respostas: 1 a 4 linhas grandes, cada uma um verbo, nomes e o motivo curto
function answerStrip(items) {
  const list = items.filter(Boolean); if (!list.length) return "";
  return `<section class="answers" aria-label="Resumo">${list.map(i => `<div class="ans ${i.tone || ""}"><span class="ans-k">${esc(i.k)}</span><b class="ans-v">${i.v}</b>${i.why ? `<span class="ans-w">${i.why}</span>` : ""}</div>`).join("")}</section>`;
}

function pageNext() {
  const sq = squadPrepared(), nx = S.status.next || {};
  const head = lead => `<section class="hero"><div>${hero("proximo", lead)}</div></section>${groupTabs()}`;
  if (!sq.length) return head("") + noDataState();
  if (!nx.opponent) return head("") + stateCard("Sem jogo marcado", "Quando houver um próximo jogo no calendário do FM, esta tela mostra escalação, condição, rodízio e o adversário.");
  const days = daysToMatch(nx), fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname, true), starters = startersOf(sq, xi), F = new Map(sq.map(p => [p, fitOf(p, days)]));
  const t = (S.tactic || {}).tactic, fromFM = t && (t.players || []).length >= 9;
  const list = [...starters];
  const nm = p => `<button class="linklike" data-open="${p.idx}">${esc(shortName(p.name))}</button>`;
  // fora (lesão, férias) e quem entra no lugar: o melhor reserva disponível da mesma posição
  const usable = q => !starters.has(q) && !["out", "hol"].includes(F.get(q).st);
  const usedSub = new Set();
  const swaps = list.filter(p => ["out", "hol"].includes(F.get(p).st)).map(p => {
    const sub = sq.filter(q => usable(q) && !usedSub.has(q)).map(q => ({ q, lv: roleLevel(q, p.group) ?? 0 })).sort((a, b) => b.lv - a.lv)[0];
    if (sub) usedSub.add(sub.q);
    return { p, sub, why: F.get(p).st === "out" ? `lesionado${p.injDays ? `, ${p.injDays} dias` : ""}` : "de férias" };
  });
  const tired = list.filter(p => ["rest", "tired"].includes(F.get(p).st));
  let rot = null; try { rot = minutesData(); } catch { }
  const rest = rot && rot.N ? rot.rows.filter(r => r.v[0] === "Poupar" && starters.has(r.p)).map(r => r.p) : [];
  // longe do jogo (mais de uma semana) ninguém precisa ser poupado, e "recuperando" conta como pronto
  const far = days != null && days > 7;
  const toRest = far ? [] : [...new Set([...tired, ...rest])];
  const tips = (S.opp || []).length ? rivalTips(sq, S.opp || [], nx) : [];
  const known = (S.opp || []).filter(p => attr(p, "Pace") != null || attr(p, "Passing") != null).length;
  const ready = list.filter(p => F.get(p).st === "ok" || (far && F.get(p).st === "rec")).length;
  const ans = answerStrip([
    { k: "Escale", tone: swaps.length ? "warn" : "ok", v: swaps.length ? swaps.map(s => `${nm(s.p)} fora${s.sub ? ` → ${nm(s.sub.q)}` : ""}`).join(" · ") : `${fromFM ? "Sua tática no FM" : "O time ideal"}: ${ready} de ${list.length} prontos`, why: swaps.length ? swaps.map(s => `${esc(shortName(s.p.name))}: ${s.why}${s.sub ? `; ${esc(shortName(s.sub.q.name))} tem nível ${lvText(s.sub.lv)} na posição` : ""}`).join(" · ") : (fromFM ? esc(t.name || "") : "Leia a tática em Time → Tática para usar os seus 11.") },
    { k: "Poupe", tone: toRest.length ? "warn" : "ok", v: toRest.length ? toRest.map(nm).join(", ") : "Ninguém", why: toRest.length ? toRest.map(p => { const f = F.get(p); return `${esc(shortName(p.name))} ${f.cond != null ? Math.round(f.cond) + "%" : ""}${rest.includes(p) ? " · jogou todas" : ""}`; }).join(" · ") : far ? `Faltam ${days} dias: todos recuperam até lá. Nos amistosos antes disso, veja o Rodízio.` : "Todos os titulares estão com condição para jogar." },
    { k: `Contra o ${nx.opponent}`, tone: "nt", v: tips.length && !/^Mande observar|^Jogo equilibrado/.test(tips[0][0]) ? esc(tips[0][0]) : known < 5 ? "Mande observar o adversário" : "Jogo equilibrado", why: tips.length && !/^Mande observar|^Jogo equilibrado/.test(tips[0][0]) ? esc(tips[0][1]) : `Seus olheiros conhecem ${known} de ${(S.opp || []).length || "?"} jogadores deles. Peça um relatório (Recrutamento → Adversário) antes do jogo.` },
  ]);
  const when = [nx.competition, nx.where, nx.when].filter(Boolean).join(" · ");
  // os 11 com o estado de cada um
  const xiCard = `<div class="card-plain"><div class="xi-top"><h2 class="card-title">${fromFM ? "Seus 11 no FM" : "Time ideal pelos atributos"}</h2><span class="muted">${fromFM ? `tática lida em ${esc(t.readAt || "")}` : "leia a tática em Time para usar a sua"}</span></div>
    <div class="nx-xi">${list.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group)).map(p => { const f = F.get(p), st = FIT_ST[f.st]; return `<button class="nx-p" data-open="${p.idx}">${face(p, "sm")}<span class="nx-t"><b>${esc(shortName(p.name))}</b><small>${esc((PROFILES[p.group] || {}).short || "")}${f.cond != null ? ` · ${Math.round(f.cond)}%` : ""}</small></span><span class="nx-st" style="--c:${st[1]}">${esc(st[0])}</span></button>`; }).join("")}</div></div>`;
  const tipsCard = `<div class="card-plain tips"><h2 class="card-title">O que o adversário pede</h2>${tips.slice(0, 4).map(([a, b]) => `<div class="tip"><b>${esc(a)}</b><p>${esc(b)}</p></div>`).join("") || `<p class="note">Sem leitura do adversário ainda.</p>`}
    <a class="btn" href="#adversario">Ver o adversário em detalhe<svg><use href="#i-arrow"/></svg></a></div>`;
  const nextCards = `<div class="home-grid astart">${xiCard}${tipsCard}</div>`;
  return head(`${nx.opponent}${when ? ` · ${when}` : ""}`) + ans + nextCards;
}
