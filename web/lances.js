// ===== Faixa "Radar vê": os 3 lances de cada página =====
// Cada lance traz o que o FM não mostra direto, o porquê em números e onde fazer no FM.
// Item: { k: etiqueta, n: número grande (opcional), v: a jogada, why: motivo, fm: caminho no FM, go: link, open: idx do jogador, tone }
function lancesBand(items, opt = {}) {
  const L = items.filter(Boolean).slice(0, opt.max || 3); if (!L.length) return "";
  return `<section class="lc${opt.cls ? " " + opt.cls : ""}" aria-label="O que o Radar vê">
    <div class="lc-h"><span class="lc-eye"><i></i>Radar vê</span><small>${opt.sub || "o que o FM não mostra direto, e o que fazer"}</small></div>
    <div class="lc-g">${L.map(lcItem).join("")}</div></section>`;
}
function lcItem(i) {
  const tag = i.go ? "a" : i.open != null ? "button" : "div";
  const at = i.go ? ` href="${i.go}"` : i.open != null ? ` type="button" data-open="${i.open}"` : "";
  const go = i.open != null && i.fm ? fmGo(fmFind(+i.open), "dk") : "";
  const card = `<${tag} class="lc-i ${i.tone || ""}${i.go || i.open != null ? " lc-act" : ""}"${at}>
    <span class="lc-ic">${lanceIcon(i)}</span><span class="lc-k">${esc(i.k)}</span>
    ${i.n != null ? `<b class="lc-n">${i.n}</b>` : ""}
    <b class="lc-v">${i.v}</b>
    ${i.why ? `<span class="lc-w">${i.why}</span>` : ""}
    ${i.fm ? `<span class="lc-fm"><em>No FM</em>${esc(i.fm)}</span>` : ""}
  </${tag}>`;
  return go ? `<div class="lc-two">${card}${go}</div>` : card;
}
const lcNames = (ps, n = 3) => ps.slice(0, n).map(p => esc(shortName(p.name || p.p.name))).join(", ") + (ps.length > n ? ` e mais ${ps.length - n}` : "");
const lcPl = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Qual página ganha a faixa (Próximo jogo e Time usam a faixa de respostas, que já sai neste formato)
function lancesFor(page) {
  try { predSync(); predSave(); } catch (e) { console.warn("previsão", e); }
  const f = LANCES[page] || (["moneyball", "contratos", "jovens", "observados"].includes(page) ? () => lcList(page) : null);
  if (!f) return "";
  const items = f(); return items && items.length ? lancesBand(items) : "";
}

const LANCES = {
  inicio: lcHome, treino: lcTraining, condicao: lcFitness, minutagem: lcMinutes, evolucao: lcEvolution,
  financas: lcMoney, decisoes: lcDecisions, mercado: lcMarket, adversario: lcRival, partidas: lcMatches, base: () => lcBase(),
};

function lcXI() {
  const sq = squadPrepared(); if (!sq.length) return null;
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  return { sq, fname, xi: bestXI(sq, fname, true) };
}

// Hoje: a previsão do próximo jogo, a tarefa mais urgente e o melhor achado do mercado
function lcHome() {
  const nx = S.status.next || {}, L = [];
  if (nx.opponent) {
    let C = null; try { C = cxData(); } catch { }
    if (C && C.M) {
      const M = C.M, fav = M.pW - M.pL;
      L.push({ k: `Contra o ${nx.opponent}`, tone: fav >= .12 ? "pro" : fav <= -.12 ? "bad" : "nt", n: `${Math.round(100 * M.pW)}<sup>%</sup>`,
        v: `de vitória · placar provável ${M.top && M.top[0] ? `${M.top[0][0]}×${M.top[0][1]}` : "–"}`,
        why: `Empate ${Math.round(100 * M.pD)}%, derrota ${Math.round(100 * M.pL)}%. O raio-x mostra quem deles está fora, os duelos e a bola parada.`, go: "#proximo" });
    }
  }
  // o achado mais forte do raio-x (a lista de tarefas já aparece logo abaixo, no Hoje)
  if (nx.opponent && (S.opp || []).length) { let I = []; try { I = cxInsights(cxData()); } catch { }
    const t = I.find(i => i.tone !== "note");
    if (t) L.push({ k: t.tone === "bad" ? "Cuidado" : "Vantagem sua", tone: t.tone === "bad" ? "bad" : t.tone === "con" ? "warn" : "pro", v: esc(t.t), why: t.d ? esc(t.d) : "", go: "#proximo" }); }
  const X = lcXI();
  if (X && S.players.length) {
    const wk = weakSlots(X.xi).list[0], cap = Math.max(...X.sq.map(p => p.wage || 0), 1);
    const r = wk ? reinforcements(wk.g, cap)[0] : null;
    if (r) { const rep = scoutReport(r);
      L.push({ k: `Reforço · ${SLOT_NAME[wk.g]}`, tone: "pro", n: `${Math.round(r.score)}`, v: esc(r.name),
        why: `${esc(r.club || "Sem clube")} · ${r.age} anos · ${r.wage > 0 ? money(r.wage) : "sem salário"}. Hoje a vaga é de ${wk.p ? esc(shortName(wk.p.name)) : "ninguém"} (nível ${lvText(wk.r ? wk.r.v : 0)}).${rep && rep.act[0] ? " " + esc(rep.act[0]) : ""}`,
        fm: "ficha do jogador → Transferência → Fazer proposta", open: r.idx });
    }
  }
  return L;
}

// Treino: onde o time é mais fraco, o foco individual que mais rende e o que está diferente no FM
function lcTraining() {
  const X = lcXI(); if (!X) return [];
  const xi0 = X.xi, xi = trainXI(X.sq, xi0), units = unitScores(xi), L = [];
  if (units[0]) L.push({ k: "Fase mais fraca", tone: "warn", n: lvText(units[0].v), v: esc(units[0].name),
    why: `Nível médio do seu 11 nessa fase, de 1 a 20. É onde a semana de treino mais rende${units[1] ? `; depois vem ${esc(units[1].name.toLowerCase())} (${lvText(units[1].v)})` : ""}.`, fm: "Treino → Visão Geral → Plano de treinos" });
  // treino individual: o Radar cuida sozinho (individual.js); aqui só o resumo
  const ind = S.ind ? indPlan(S.ind, S.indMem || {}) : [], nInd = indJobs(ind).length, nMan = ind.reduce((t, x) => t + IND_F.filter(f => x.F[f].man).length, 0);
  if (ind.length) L.push(indOn() && !nInd ? { k: "Treino individual", tone: "pro", n: `${ind.length}`, v: "jogadores no automático", why: `Foco, Função CPB, Função SPB e intensidade em dia, conferidos a cada dia do save.${nMan ? ` ${nMan} ${nMan === 1 ? "escolha sua ficou" : "escolhas suas ficaram"} como você deixou.` : ""}`, fm: "nada a fazer" }
    : { k: "Treino individual", tone: "pro", n: `${nInd}`, v: `${nInd === 1 ? "ajuste" : "ajustes"} ${indOn() ? "a caminho" : "no elenco"}`, why: indOn() ? "O Radar aplica sozinho, por trás do jogo, sem mexer na sua tela." : "Foco, funções e intensidade. Ligue o Automático em Por jogador, no fim desta página.", fm: "Treino → Treino Individual" });
  const tr = (S.status.training || {}).week; let n = 0; try { n = tr && tr.length >= 28 ? trainingSwapCount() : 0; } catch { }
  if (n) L.push({ k: "Sua semana no FM", tone: "bad", n: `${n}`, v: `sess${n === 1 ? "ão diferente" : "ões diferentes"} do plano`, why: "O plano abaixo já leva o adversário, o descanso e os pênaltis em conta. Troque no FM ou aplique pelo Radar.", fm: "Treino → Visão Geral" });
  else { const lowFit = X.sq.filter(p => { const v = attr(p, "NaturalFitness"); return v != null && v <= 9; });
    if (lowFit.length) L.push({ k: "Carga física", tone: "warn", n: `${lowFit.length}`, v: `com Forma Física Natural baixa`, why: `${lcNames(lowFit)}: cansam e perdem ritmo mais rápido. Intensidade Metade para eles nas semanas de 2 jogos.`, fm: "Treino → Intensidade de Treino" }); }
  return L;
}

// Condição: quem tirar, quem está sem ritmo e o risco de lesão
function lcFitness() {
  const sq = squadPrepared(); if (!sq.length || !sq.some(p => p.cond != null)) return [];
  const nx = S.status.next || {}, days = daysToMatch(nx), F = new Map(sq.map(p => [p, fitOf(p, days)]));
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3", xi = bestXI(sq, fname), set = startersOf(sq, xi), L = [];
  const outXI = xi.filter(s => s.p && ["out", "hol", "rest"].includes(F.get(s.p).st));
  if (outXI.length) {
    const free = q => !set.has(q) && !["out", "hol", "rest"].includes(F.get(q).st);
    const s0 = outXI[0], sub = sq.filter(free).map(q => ({ q, v: q._lv[s0.g] })).filter(x => x.v != null).sort((a, b) => b.v - a.v)[0];
    L.push({ k: nx.opponent ? `Fora contra o ${nx.opponent}` : "Fora do próximo jogo", tone: "bad", n: `${outXI.length}`, v: lcPl(outXI.length, "titular", "titulares"),
      why: `${lcNames(outXI.map(s => s.p))}.${sub ? ` No lugar de ${esc(shortName(s0.p.name))}: ${esc(shortName(sub.q.name))} (nível ${lvText(sub.v)}).` : ""}`, fm: "Tácticas → Visão Geral" });
  }
  const lowS = sq.filter(p => F.get(p).sharp != null && F.get(p).sharp < 70 && !F.get(p).out).sort((a, b) => F.get(a).sharp - F.get(b).sharp);
  if (lowS.length) L.push({ k: "Sem ritmo de jogo", tone: "warn", n: `${lowS.length}`, v: `abaixo de 70% de ritmo`,
    why: `${lowS.slice(0, 4).map(p => `${esc(shortName(p.name))} ${Math.round(F.get(p).sharp)}%`).join(", ")}. O ritmo sobe jogando: 45 a 60 minutos num amistoso ou no time B.`, fm: "Portal → Calendário → marcar amistoso" });
  const risk = sq.filter(p => (F.get(p).risk || 0) >= 2 && !F.get(p).out).sort((a, b) => F.get(b).risk - F.get(a).risk);
  if (risk.length) L.push({ k: "Risco de lesão", tone: "bad", n: `${risk.length}`, v: `com risco ${RISK_TXT[Math.min(3, F.get(risk[0]).risk)].toLowerCase()}`,
    why: `${lcNames(risk)}. Treinar no máximo agora é pedir lesão.`, fm: "Treino → Intensidade de Treino → Metade" });
  else { const tired = xi.filter(s => s.p && F.get(s.p).cond != null && F.get(s.p).cond < 90).map(s => s.p);
    if (tired.length) L.push({ k: "Condição", tone: "warn", n: `${tired.length}`, v: `${tired.length === 1 ? "titular abaixo" : "titulares abaixo"} de 90%`, why: `${tired.map(p => `${esc(shortName(p.name))} ${Math.round(F.get(p).cond)}%`).slice(0, 4).join(", ")}: rendem menos e se machucam mais.`, fm: "Treino → Visão Geral → sessão Descanso" }); }
  if (!L.length) L.push({ k: "Elenco", tone: "pro", v: "Todo mundo pronto", why: "Ninguém do time com lesão, sem ritmo ou cansado. Pode treinar forte esta semana." });
  return L;
}

// Rodízio: quem poupar, quem precisa de minutos e quem não tem espaço
function lcMinutes() {
  const D = minutesData(); if (!D.N) return [];
  const rest = D.rows.filter(r => r.v[0] === "Poupar"), need = D.rows.filter(r => r.v[0] === "Dar minutos"), room = D.rows.filter(r => r.v[0] === "Sem espaço" || r.v[0] === "Pouco usado");
  const fx = ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo).filter(x => !x.friendly), easy = fx.find(x => x.r <= .85), L = [];
  if (rest.length) L.push({ k: "Poupe", tone: "bad", n: `${rest.length}`, v: lcNames(rest.map(r => r.p)), why: `Jogaram tudo nos últimos jogos. ${easy ? `O jogo mais favorável para isso: ${esc(easy.opp)}, ${fmtD(easy.f.day).slice(0, 5)}.` : "Descanse no jogo mais fácil da semana."}`, fm: "Tácticas → Visão Geral" });
  if (need.length) L.push({ k: "Dê minutos", tone: "warn", n: `${need.length}`, v: lcNames(need.map(r => r.p)), why: "Ritmo abaixo de 70%: entram mal se você precisar deles de repente. 45 a 60 minutos cada.", fm: "Tácticas → Visão Geral → banco" });
  if (room.length) L.push({ k: "Sem espaço", tone: "nt", n: `${room.length}`, v: lcNames(room.map(r => r.p)), why: "Quase não jogam. Os jovens evoluem mais emprestados; os outros podem reclamar.", fm: "ficha do jogador → Transferência → Disponível para empréstimo" });
  if (!L.length) L.push({ k: "Rodízio", tone: "pro", v: "Minutagem em dia", why: `Nos ${D.N} jogos lidos ninguém está sobrecarregado nem parado.` });
  return L;
}

// Evolução: quem está subindo, quem está caindo e o jovem que precisa de minutos
function lcEvolution() {
  const sq = squadPrepared(); if (!sq.length || !S.hist || !S.hist.since) return [];
  const rows = sq.map(p => ({ p, e: histOf(p) })).filter(x => x.e), L = [];
  const up = rows.filter(x => x.e.dLv > 0.05).sort((a, b) => b.e.dLv - a.e.dLv)[0];
  if (up) { const ks = up.e.diffs.filter(d => d.d > 0).map(d => ATTR_PT[d.k]).slice(0, 3);
    L.push({ k: "Subindo", tone: "pro", n: `+${lvText(up.e.dLv)}`, v: esc(up.p.name), why: `Nível na posição desde ${fmtD(S.hist.since).slice(0, 5)}. Subiram: ${ks.map(esc).join(", ")}. Quem joga e treina com foco cresce mais rápido: mantenha os minutos.`, open: up.p.idx }); }
  const down = rows.filter(x => x.e.dLv < -0.05).sort((a, b) => a.e.dLv - b.e.dLv)[0]
    || rows.map(x => ({ ...x, n: x.e.diffs.filter(d => d.d < 0).length })).filter(x => x.n >= 2).sort((a, b) => b.n - a.n)[0];
  if (down) { const ks = down.e.diffs.filter(d => d.d < 0).map(d => ATTR_PT[d.k]).slice(0, 3);
    L.push({ k: "Caindo", tone: "bad", n: down.e.dLv < -0.05 ? lvText(down.e.dLv) : `-${down.e.diffs.filter(d => d.d < 0).length}`, v: esc(down.p.name),
      why: `${down.p.age} anos. Caíram: ${ks.map(esc).join(", ")}.${(down.p.age || 0) >= 30 ? " É a idade: prepare quem herda a vaga (Mercado → Sucessão)." : " Veja carga e minutos: pode ser falta de jogo."}`, open: down.p.idx }); }
  const young = rows.filter(x => (x.p.age || 99) <= 21 && Math.abs(x.e.dLv) <= 0.05).sort((a, b) => (b.p._lv[b.p.group] ?? 0) - (a.p._lv[a.p.group] ?? 0))[0];
  if (young) L.push({ k: "Jovem parado", tone: "warn", v: esc(young.p.name), why: `${young.p.age} anos e não evoluiu desde ${fmtD(S.hist.since).slice(0, 5)}. Precisa de jogo: minutos no time ou empréstimo, e um tutor veterano.`, fm: "ficha do jogador → Desenvolvimento → Tutoria", open: young.p.idx });
  return L;
}

// Folha: quem vender, quem renovar e o peso de quem não joga
function lcDecisionsOf(D, keys) {
  return keys.map(([k, tone, label]) => { const L = D.filter(d => d.k === k); if (!L.length) return null;
    return { k: label, tone, n: `${L.length}`, v: lcNames(L.map(d => d.p)), why: esc(L[0].why), fm: (DEC[k] || [])[2] || "", open: L.length === 1 ? L[0].p.idx : null }; }).filter(Boolean);
}
function lcMoney() {
  const D = squadDecisions(); if (!D.length) return [];
  const tot = D.reduce((a, d) => a + (d.p.wage || 0), 0) || 1, bench = D.filter(d => !d.isS).reduce((a, d) => a + (d.p.wage || 0), 0);
  const L = lcDecisionsOf(D, [["sell", "bad", "Venda"], ["renew", "bad", "Renove já"], ["soon", "warn", "Renove em breve"]]).slice(0, 2);
  L.push({ k: "Quem não joga custa", tone: bench / tot > .45 ? "bad" : "nt", n: `${Math.round(100 * bench / tot)}<sup>%</sup>`, v: `da folha vai para reservas`,
    why: `${money(bench)} de ${money(tot)}. ${bench / tot > .45 ? "Muito dinheiro parado no banco: venda ou empreste quem não entra no time." : "Divisão saudável entre titulares e banco."}` });
  return L;
}
function lcDecisions() {
  const D = squadDecisions(); if (!D.length) return [];
  return lcDecisionsOf(D, [["renew", "bad", "Renove já"], ["promote", "pro", "Promova"], ["sell", "bad", "Venda"], ["loan", "warn", "Empreste"], ["soon", "warn", "Renove em breve"], ["dev", "pro", "Desenvolva"]]);
}

// Mercado: a vaga mais fraca, o melhor alvo e quem dá para levar de graça
function lcMarket() {
  const X = lcXI(); if (!X || !S.players.length) return [];
  const { avg, list: weak } = weakSlots(X.xi), cap = Math.max(...X.sq.map(p => p.wage || 0), 1), L = [];
  const w = weak[0]; if (!w) return [];
  const R = reinforcements(w.g, cap), best = R[0];
  L.push({ k: "Vaga mais fraca", tone: "bad", n: lvText(w.r ? w.r.v : 0), v: `${esc(SLOT_NAME[w.g])}${w.side ? (w.side === "E" ? " pela esquerda" : " pela direita") : ""}`,
    why: `Hoje: ${w.p ? esc(shortName(w.p.name)) : "ninguém"}${w.r && w.r.pen >= 1 ? " (improvisado)" : ""}. A média do time é ${lvText(avg)}.` });
  if (best) { const r = scoutReport(best);
    L.push({ k: "Melhor alvo", tone: "pro", n: `${Math.round(best.score)}`, v: esc(best.name), why: `${esc(best.club || "Sem clube")} · ${best.age} anos · ${best.wage > 0 ? money(best.wage) : "sem salário"}.${r && r.act[0] ? " " + esc(r.act[0]) : ""}`, fm: "ficha do jogador → Transferência → Fazer proposta", open: best.idx }); }
  const free = R.find(p => p !== best && scoutReport(p) && /pré-contrato/.test(scoutReport(p).act[0] || ""));
  try { L.push(...vlLances()); } catch { }
  if (free) L.push({ k: "Leve de graça", tone: "pro", n: `${Math.round(free.score)}`, v: esc(free.name), why: `${esc(free.club || "Sem clube")} · contrato até ${esc(free.contractEnd || "o fim da temporada")}: dá para oferecer pré-contrato e não pagar transferência.`, fm: "ficha do jogador → Contrato → Oferecer contrato", open: free.idx });
  return L;
}

// Rankings: o líder, o melhor custo-benefício e a joia jovem do filtro
function lcList(page) {
  if (!S.players.length) return [];
  const { list } = listFor(page); if (!list.length) return [];
  const best = list[0], cb = list.slice().sort((a, b) => (b.cb || 0) - (a.cb || 0)).find(p => p !== best), young = list.find(p => p !== best && p !== cb && (p.age || 99) <= 21 && p.score >= 65);
  const one = (k, tone, p, extra) => { const r = scoutReport(p);
    return { k, tone, n: `${Math.round(p.score)}`, v: esc(p.name), why: `${esc(p.club || "Sem clube")} · ${p.age} anos · ${p.wage > 0 ? money(p.wage) : "sem salário"}. ${extra}${r && r.act[0] ? " " + esc(r.act[0]) : ""}`, open: p.idx }; };
  return [
    one("Melhor do filtro", "pro", best, `Melhor que ${Math.round(best.score)}% da posição.`),
    cb ? one("Custo-benefício", "pro", cb, "O que mais rende pelo salário.") : null,
    young ? one("Joia jovem", "warn", young, "Ainda vai subir de preço.") : null,
  ];
}

// Adversário: os 3 lances mais fortes do raio-x
function lcRival() {
  const nx = S.status.next || {}; if (!nx.opponent) return [];
  let mem = null; try { mem = rvLance(nx.opponent); } catch { }
  let C = null; try { C = (S.opp || []).length ? cxData() : null; } catch { }
  if (!C) return mem ? [mem] : [];
  return (mem ? [mem] : []).concat(cxInsights(C).slice(0, mem ? 2 : 3).map(i => ({ k: i.tone === "bad" ? "Cuidado" : i.tone === "note" ? "Falta saber" : "Vantagem sua", tone: i.tone === "bad" ? "bad" : i.tone === "note" ? "nt" : i.tone === "con" ? "warn" : "pro", v: esc(i.t), why: i.d ? esc(i.d) : "" })));
}

// Partidas: o padrão das últimas partidas
function lcMatches() {
  const ms = (S.matches || []).filter(m => m.mine && !m.fixed).slice(0, 8); if (ms.length < 2) return [];
  const side = m => m.mine === "home" ? ["home", "away"] : ["away", "home"];
  const g = ms.map(m => { const [a, b] = side(m); return { gf: m[a + "Score"] || 0, ga: m[b + "Score"] || 0, xf: m[a + "Xg"] || 0, xa: m[b + "Xg"] || 0 }; });
  const sum = k => g.reduce((s, x) => s + x[k], 0), L = [], pl = predLance();
  const fin = sum("gf") - sum("xf"), def = sum("xa") - sum("ga");
  L.push({ k: `Últimos ${ms.length} jogos`, tone: sum("xf") >= sum("xa") ? "pro" : "bad", n: `${nf(sum("xf") / ms.length, 2)}`, v: `xG criado por jogo, contra ${nf(sum("xa") / ms.length, 2)}`,
    why: sum("xf") >= sum("xa") ? "Você cria mais que o adversário: o modelo de jogo está funcionando." : "O adversário cria mais: reforce a defesa ou baixe a linha." });
  L.push({ k: "Finalização", tone: fin >= 1 ? "pro" : fin <= -1 ? "bad" : "nt", n: `${fin >= 0 ? "+" : ""}${nf(fin, 1)}`, v: `gols ${fin >= 0 ? "acima" : "abaixo"} do xG`,
    why: fin <= -1 ? "Chances boas desperdiçadas: treino de Finalização e o melhor finalizador no centro do ataque." : fin >= 1 ? "Aproveitamento acima do esperado: pode não durar, continue criando." : "Gols de acordo com as chances criadas." , fm: fin <= -1 ? "Treino → Visão Geral → Finalização" : "" });
  L.push({ k: "Goleiro e defesa", tone: def >= 1 ? "pro" : def <= -1 ? "bad" : "nt", n: `${def >= 0 ? "+" : ""}${nf(def, 1)}`, v: `gols ${def >= 0 ? "evitados" : "sofridos a mais"} que o xG`,
    why: def <= -1 ? "Tomando mais gols que as chances dadas: veja o goleiro e as bolas paradas defensivas." : def >= 1 ? "O goleiro está salvando gols." : "Gols sofridos de acordo com as chances cedidas." });
  if (pl) L.splice(2, 1, pl);   // o placar de acertos do Radar entra no lugar do lance do goleiro
  return L;
}

// "Tentar de novo" no aviso de tela que não abriu: limpa os caches de cálculo e desenha de novo
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-retry]")) { S._cx = null; S._apCtx = null; render(); } });

// ===== Placar de acertos: o Radar guarda a previsão de cada jogo e compara com o resultado =====
// A previsão fica gravada até o jogo aparecer nas partidas lidas; a última leitura antes do jogo é a que vale.
const predKey = () => `radar.pred.${S.status.club || ""}`;
function predLoad() { try { return JSON.parse(localStorage.getItem(predKey()) || "{}") || {}; } catch { return {}; } }
// Cópia no PC (plugin 2.25+): a tela lê de lá ao abrir e grava cada previsão nova nos dois lugares.
// Plugin antigo (o FM ainda não reiniciou): /api/kv não existe e fica só o navegador.
function kvSet(ns, k, v) { return fetch(`/api/kv/${ns}/set/${encodeURIComponent(k)}/${encodeURIComponent(v == null ? "" : JSON.stringify(v))}`, { headers: { "X-Radar": "1" } }).then(r => r.ok).catch(() => false); }
function predSync() {
  const club = S.status.club; if (!club || S._predSync === club) return; S._predSync = club;
  fetch("/api/kv/pred").then(r => r.ok ? r.json() : null).then(srv => {
    if (!srv || typeof srv !== "object") return;
    S._kvOk = true;
    const loc = predLoad(), all = { ...loc, ...srv };
    try { localStorage.setItem(predKey(), JSON.stringify(all)); } catch { }
    for (const k of Object.keys(loc)) if (!srv[k]) kvSet("pred", k, loc[k]);   // leva para o PC o que só estava no navegador
    if (Object.keys(srv).some(k => !loc[k])) render();
  }).catch(() => {});
}
// o jogo da previsão: mesmo dia, ou até 2 dias de diferença contra o mesmo adversário (o FM às vezes remarca)
function predMatchOf(p) {
  const ms = (S.matches || []).filter(m => m.mine && m.day);
  return ms.find(m => m.day === p.day && (!p.opp || (m.mine === "home" ? m.away : m.home) === p.opp))
    || (p.opp ? ms.find(m => (m.mine === "home" ? m.away : m.home) === p.opp && Math.abs(dayDiff(m.day, p.day)) <= 2) : null);
}
function predSave() {
  const nx = S.status.next || {}; if (!nx.opponent || S.status.live) return;   // durante a partida a previsão fica congelada
  let C = null; try { C = cxData(); } catch { return; }
  if (!C || !C.M || !C.x || !C.x.f || !C.x.f.day) return;
  const day = C.x.f.day, k = `${day}|${C.x.opp}`, P = predLoad();
  if (predMatchOf({ day, opp: C.x.opp })) return;          // jogo já jogado: a previsão fica congelada
  // jogo remarcado: a previsão antiga do mesmo adversário (até 2 dias de diferença, ainda sem resultado) sai
  let removed = false;
  for (const [ok, op] of Object.entries(P)) if (ok !== k && op.opp === C.x.opp && Math.abs(dayDiff(op.day, day)) <= 2 && !predMatchOf(op)) { delete P[ok]; removed = true; if (S._kvOk) kvSet("pred", ok, null); }
  const M = C.M, top = M.top && M.top[0] ? [M.top[0][0], M.top[0][1]] : null;
  const rec = { day, opp: C.x.opp, home: !!C.home, w: +M.pW.toFixed(3), d: +M.pD.toFixed(3), l: +M.pL.toFixed(3), top, mode: M.mode, at: S.status.gameDate || "",
    lm: M.rawLm != null ? +M.rawLm.toFixed(3) : null, lo: M.rawLo != null ? +M.rawLo.toFixed(3) : null };
  const old = P[k], same = old && old.w === rec.w && old.d === rec.d && old.lm === rec.lm && JSON.stringify(old.top) === JSON.stringify(rec.top);
  if (same && !removed) return;
  if (!same) { P[k] = rec; if (S._kvOk) kvSet("pred", k, rec); }
  const ks = Object.keys(P).sort(); while (ks.length > 120) delete P[ks.shift()];   // guarda as últimas 120
  try { localStorage.setItem(predKey(), JSON.stringify(P)); } catch { }
}
// cada previsão com o resultado: acertou o vencedor? acertou o placar?
function predScore() {
  const out = [];
  for (const p of Object.values(predLoad())) {
    const m = predMatchOf(p); if (!m) continue;
    const op = m.mine === "home" ? "away" : "home", gf = m[m.mine + "Score"], ga = m[op + "Score"]; if (gf == null || ga == null) continue;
    const real = gf > ga ? "w" : gf < ga ? "l" : "d", pick = ["w", "d", "l"].sort((a, b) => p[b] - p[a])[0];
    out.push({ p, m, gf, ga, real, pick, hit: pick === real, exact: !!(p.top && p.top[0] === gf && p.top[1] === ga), prob: p[real] });
  }
  return out.sort((a, b) => (a.p.day < b.p.day ? 1 : -1));
}
const PRED_TXT = { w: "vitória", d: "empate", l: "derrota" }, PRED_ART = { w: "a vitória", d: "o empate", l: "a derrota" };
function predLance() {
  const R = predScore(); if (!R.length) return null;
  const hit = R.filter(r => r.hit).length, ex = R.filter(r => r.exact).length, last = R[0];
  return { k: `Previsões do Radar · ${R.length} jogo${R.length === 1 ? "" : "s"}`, tone: hit / R.length >= .5 ? "pro" : "warn", n: `${hit}<sup>/${R.length}</sup>`,
    v: `acertos do resultado${ex ? ` · ${ex} placar${ex === 1 ? "" : "es"} exato${ex === 1 ? "" : "s"}` : ""}`,
    why: `${(() => { const K = predCalib(); return K.n >= 3 && (Math.abs(K.f - 1) >= .03 || Math.abs(K.a - 1) >= .03) ? `Ajustado ao seu save: gols seus ×${nf(K.f, 2)}, deles ×${nf(K.a, 2)}. ` : ""; })()}Último: contra o ${esc(last.p.opp)} o Radar deu ${PRED_TXT[last.pick]} (${Math.round(100 * last.p[last.pick])}%)${last.p.top ? `, placar mais provável ${last.p.top[0]}×${last.p.top[1]}` : ""}; deu ${last.gf}×${last.ga}.${last.hit ? " Acertou." : ` Para o Radar, ${PRED_ART[last.real]} tinha ${Math.round(100 * last.prob)}%.`}` };
}

// ===== Oportunidades do mercado (Hoje) =====
// Para as 3 vagas mais fracas do seu time: quem está sem clube, quem já aceita pré-contrato e quem apareceu
// ou subiu desde o dia anterior do jogo (foto guardada a cada dia), sempre dentro do orçamento.
const mktKey = () => `radar.mkt.${S.status.club || ""}`;
function oppsData() {
  const X = lcXI(); if (!X || !S.players.length) return null;
  const cap = Math.max(...X.sq.map(p => p.wage || 0), 1), weak = weakSlots(X.xi).list.slice(0, 3);
  if (!weak.length) return { items: [], weak };
  const m6 = plusMonths(gameDay(), 6), day = S.status.gameDate || "";
  let snap = {}; try { snap = JSON.parse(localStorage.getItem(mktKey()) || "{}") || {}; } catch { }
  if (snap.day !== day) { snap = { day, prev: snap.cur || null, cur: {} }; }
  const prev = snap.prev, seen = new Set(), items = [];
  for (const w of weak) {
    const pool = scoreGroup(w.g, 900, true).filter(p => !p.mine && (p.age ?? 99) <= 30 && p.score >= 62 && (!(p.wage > 0) || p.wage <= cap * 1.3));
    const top = pool.slice().sort((a, b) => b.cb - a.cb || b.score - a.score).slice(0, 10);
    for (const p of pool) {
      const end = p.end, free = !p.club || /sem clube/i.test(p.club), pre = !free && end && end <= m6;
      const old = prev && prev[p.uid], isNew = prev && top.includes(p) && old == null, up = prev && old != null && p.score - old >= 4;
      snap.cur[p.uid] = Math.round(p.score);
      if (seen.has(p.uid) || !(free || pre || isNew || up)) continue;
      seen.add(p.uid);
      const kind = free ? ["Sem clube", "pro", "Assina hoje, sem pagar transferência."] : pre ? ["Pré-contrato", "pro", `Contrato até ${p.contractEnd}: dá para acertar agora e levar de graça no fim.`]
        : up ? ["Subiu", "warn", `Índice ${old} → ${Math.round(p.score)} desde ontem no jogo.`] : ["Novo no radar", "nt", "Entrou hoje entre os melhores custo-benefício da vaga."];
      items.push({ p, w, kind, rank: (free ? 0 : pre ? 1 : up ? 2 : 3) * 1000 - p.score });
    }
  }
  try { localStorage.setItem(mktKey(), JSON.stringify(snap)); } catch { }
  const per = {}, pick = items.sort((a, b) => a.rank - b.rank).filter(x => (per[x.w.g] = (per[x.w.g] || 0) + 1) <= 2);   // no máximo 2 por vaga
  return { items: pick.slice(0, 6), weak, first: !prev };
}
function oppsCard() {
  const D = oppsData(); if (!D || !D.weak.length) return "";
  const slot = w => `${(PROFILES[w.g] || {}).short || w.g}`;
  const rows = D.items.map(({ p, w, kind }) => `<button class="op-r" data-open="${p.idx}">${face(p, "sm")}
    <span class="op-n"><b>${esc(p.name)}</b><small>${crest(p.clubUid, "xs")}${esc(p.club || "Sem clube")} · ${p.age} anos · ${p.wage > 0 ? money(p.wage) : "sem salário"}</small><small class="op-w">${esc(kind[2])}</small></span>
    <span class="op-t"><span class="why ${kind[1] === "pro" ? "pro" : kind[1] === "warn" ? "con" : ""}">${esc(kind[0])}</span><small>para ${esc(slot(w))}</small></span>
    <span class="score-pill">${Math.round(p.score)}</span></button>`).join("");
  return `<div class="card-plain op op-mk"><div class="xi-top"><h2 class="card-title">Oportunidades do mercado</h2>
    <span class="muted">para ${D.weak.map(w => esc((SLOT_NAME[w.g] || w.g).toLowerCase())).join(", ")} · no seu orçamento</span></div>
    ${rows || `<p class="muted">Nada novo hoje: ninguém sem clube, em fim de contrato ou subindo nessas vagas.${D.first ? " A partir de amanhã no jogo, o Radar também mostra quem apareceu ou subiu desde o dia anterior." : ""}</p>`}
    <p class="note">No FM: ficha do jogador → Transferência → Fazer proposta (ou Contrato → Oferecer contrato, para quem está sem clube ou em pré-contrato).</p></div>`;
}

// Calibragem: gols reais ÷ gols esperados pelo modelo cru, nos jogos conferidos. Puxada para 1 com poucos
// jogos (peso n/(n+8)) e presa entre 0,75 e 1,30: o modelo aprende com o save sem sair do razoável.
function predCalib() {
  const day = S.status.gameDate || "", key = `${day}|${(S.matches || []).length}`;
  if (S._calib && S._calib.key === key) return S._calib.v;
  let v = { f: 1, a: 1, n: 0 };
  try {
    const R = predScore().filter(r => r.p.lm > 0 && r.p.lo > 0), n = R.length;
    if (n >= 3) {
      const gf = R.reduce((s, r) => s + r.gf, 0), ga = R.reduce((s, r) => s + r.ga, 0), ef = R.reduce((s, r) => s + r.p.lm, 0), ea = R.reduce((s, r) => s + r.p.lo, 0);
      const w = n / (n + 8), clamp = x => Math.max(.75, Math.min(1.3, x));
      v = { f: clamp(1 + w * (gf / ef - 1)), a: clamp(1 + w * (ga / ea - 1)), n, gf, ga, ef, ea };
    }
  } catch { }
  S._calib = { key, v }; return v;
}
