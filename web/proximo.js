// ---------- Próximo jogo: tudo o que decide a escalação, numa tela ----------
// Junta o que estava espalhado em Adversário, Condição, Minutagem e Elenco: quem joga (a sua tática no FM),
// quem está fora e quem entra, quem poupar, e o que o adversário pede. No topo, a resposta em poucas linhas.

// Grupos de abas: cada item do menu é um momento do jogo
const NAV_GROUPS = {
  proximo: { label: "Próximo jogo", tabs: [["proximo", "Resumo"], ["adversario", "Adversário"], ["condicao", "Condição"], ["minutagem", "Rodízio"]] },
  elenco: { label: "Time", tabs: [["elenco", "Tática e time ideal"], ["decisoes", "Decisões"], ["evolucao", "Evolução"], ["base", "Base"], ["academia", "Academia"], ["financeiro", "Financeiro"], ["financas", "Folha e contratos"], ["criador", "Criador"]] },
  analise: { label: "Análise", tabs: [["partidas", "Partidas"], ["jornal", "Jornal"], ["liga", "Liga"], ["datahub", "Data Hub"]] },
};
const groupOfPage = page => Object.keys(NAV_GROUPS).find(k => NAV_GROUPS[k].tabs.some(t => t[0] === page)) || null;
function groupTabs(page = S.page) {
  const g = groupOfPage(page); if (!g) return "";
  return `<nav class="subtabs" aria-label="${esc(NAV_GROUPS[g].label)}">${NAV_GROUPS[g].tabs.map(([k, l]) => `<a href="#${k}" class="${page === k ? "on" : ""}"${page === k ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`;
}

// Seção recolhível: lembra se você abriu (o render refaz a tela a cada atualização)
function foldSec(key, title, html, sub = "") {
  if (!html) return "";
  const open = (S.folds || {})[key];
  return `<details class="fold" data-fold="${key}"${open ? " open" : ""}><summary><span>${title}</span>${sub ? `<small>${sub}</small>` : ""}</summary><div class="fold-b">${html}</div></details>`;
}

// Faixa de respostas: 1 a 4 linhas grandes, cada uma um verbo, nomes e o motivo curto
function answerStrip(items) {
  const list = items.filter(Boolean); if (!list.length) return "";
  return lancesBand(list.map(i => ({ ...i, tone: i.tone === "ok" ? "pro" : i.tone })), { max: 4, cls: "lc-ans" });
}

function pageNext() {
  const sq = squadPrepared(), nx = S.status.next || {};
  const head = lead => `<section class="hero"><div>${hero("proximo", lead)}</div></section>${groupTabs()}${liveBanner()}`;
  if (!sq.length) return head("") + noDataState();
  if (!nx.opponent) return head("") + stateCard("Sem jogo marcado", "Quando houver um próximo jogo no calendário do FM, esta tela mostra escalação, condição, rodízio e o adversário.");
  const days = daysToMatch(nx), fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const xi = bestXI(sq, fname, true), starters = startersOf(sq, xi), F = new Map(sq.map(p => [p, fitOf(p, days)]));
  const t = (S.tactic || {}).tactic, fromFM = t && (t.players || []).length >= 9;
  const list = [...starters];
  const nm = p => `<button class="linklike" data-open="${p.idx}">${esc(shortName(p.name))}</button>`;
  // fora (lesão, férias) e quem entra no lugar: o melhor reserva disponível da mesma posição
  const usable = q => !starters.has(q) && !["out", "hol"].includes(F.get(q).st);
  const PS = planSubs(), usedSub = new Set([...PS.values()].map(x => x.q));
  const swaps = list.filter(p => ["out", "hol"].includes(F.get(p).st)).map(p => {
    const sub = PS.get(p.uid || p.name) || sq.filter(q => usable(q) && !usedSub.has(q)).map(q => ({ q, lv: roleLevel(q, p.group) ?? 0 })).sort((a, b) => b.lv - a.lv)[0];
    if (sub) usedSub.add(sub.q);
    return { p, sub, why: F.get(p).st === "out" ? `lesionado${p.injDays ? `, ${nDias(p.injDays)}` : ""}` : "de férias" };
  });
  const tired = list.filter(p => ["rest", "tired"].includes(F.get(p).st));
  let rot = null; try { rot = minutesData(); } catch { }
  const rest = rot && rot.N ? rot.rows.filter(r => r.v[0] === "Poupar" && starters.has(r.p)).map(r => r.p) : [];
  // longe do jogo (mais de uma semana) ninguém precisa ser poupado, e "recuperando" conta como pronto
  const far = days != null && days > 7;
  const toRest = far ? [] : [...new Set([...tired, ...rest])];
  const tips = (S.opp || []).length ? rivalTips(sq, S.opp || [], nx) : [];
  const known = (S.opp || []).filter(p => attr(p, "Pace") != null || attr(p, "Passing") != null).length;
  const ready = list.filter(p => ["ok", "back"].includes(F.get(p).st) || (far && F.get(p).st === "rec")).length;
  // pré-temporada: mais de 3 semanas sem jogo oficial; a pergunta deixa de ser "quem poupar" e vira "quantos amistosos"
  const fx = ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo);
  const firstReal = fx.find(x => !x.friendly), friendlies = fx.filter(x => x.friendly && (!firstReal || x.d < firstReal.d));
  const friendlyNext = isFriendly(nx.competition);
  const realDays = firstReal && firstReal.d ? Math.round((firstReal.d - gameDay()) / 864e5) : null;
  const pre = realDays != null ? realDays > 21 : days != null && days > 21;
  const rusty = sq.filter(p => p.sharp != null && p.sharp >= 0 && p.sharp < 70 && !["out", "hol"].includes(F.get(p).st)).sort((a, b) => a.sharp - b.sharp);
  const fMin = friendlyNext ? (friendlyMinutes() || rusty) : rusty;
  const fromD = firstReal && firstReal.d ? new Date(firstReal.d - 42 * 864e5) : null;
  const preAns = { k: "Pré-temporada", tone: friendlies.length >= 4 ? "ok" : "warn",
    v: friendlies.length ? `${friendlies.length} amistoso${friendlies.length === 1 ? "" : "s"} marcado${friendlies.length === 1 ? "" : "s"}` : "Marque amistosos",
    why: `${(realDays ?? days) === 1 ? "Falta" : "Faltam"} ${nDias(realDays ?? days)} para a estreia${firstReal ? ` (${fmtD(firstReal.f.day).slice(0, 5)}, ${esc(firstReal.opp)})` : ""}. ${friendlies.length >= 4 ? "" : `No FM, Portal → Calendário: quatro a seis nas seis semanas antes${fromD ? ` (a partir de ${fromD.getDate()}/${fromD.getMonth() + 1})` : ""} dão ritmo ao time. `}${rusty.length ? `Sem ritmo hoje: ${rusty.slice(0, 4).map(p => esc(shortName(p.name))).join(", ")}${rusty.length > 4 ? ` e mais ${rusty.length - 4}` : ""}.` : ""}` };
  let apN = null; try { apN = apNext(); } catch (e) { console.warn("abordagem", e); }
  const ans = answerStrip([
    { k: "Escale", tone: swaps.length ? "warn" : "ok", v: swaps.length ? swaps.map(s => `${nm(s.p)} fora${s.sub ? ` → ${nm(s.sub.q)}` : ""}`).join(" · ") : `${fromFM ? "Sua tática no FM" : "O time ideal"}: ${ready} de ${list.length} prontos`, why: swaps.length ? swaps.map(s => `${esc(shortName(s.p.name))}: ${s.why}${s.sub ? `; ${esc(shortName(s.sub.q.name))} tem nível ${lvText(s.sub.lv)} na posição` : ""}`).join(" · ") : (fromFM ? esc(t.name || "") : "Leia a tática em Time → Tática para usar os seus 11.") },
    pre && !friendlyNext ? preAns : friendlyNext ? { k: "Amistoso", tone: fMin.length ? "warn" : "ok", v: fMin.length ? `Dê minutos a ${fMin.slice(0, 3).map(nm).join(", ")}${fMin.length > 3 ? ` e mais ${fMin.length - 3}` : ""}` : "Rode o elenco",
      why: `Amistoso não vale ponto: é para dar ritmo e testar quem herda a vaga dos veteranos (Mercado → Sucessão). ${rusty.length ? `Abaixo de 70% de ritmo: ${rusty.slice(0, 6).map(p => `${esc(shortName(p.name))} ${Math.round(p.sharp)}%`).join(", ")}. 45 a 60 minutos cada.` : "Todos com ritmo: divida os 90 minutos entre titulares e reservas."}${toRest.length ? ` Cansado${toRest.length === 1 ? "" : "s"}: ${toRest.map(p => esc(shortName(p.name))).join(", ")}.` : ""}` }
    : { k: "Poupe", tone: toRest.length ? "warn" : "ok", v: toRest.length ? toRest.map(nm).join(", ") : "Ninguém", why: toRest.length ? toRest.map(p => { const f = F.get(p); return `${esc(shortName(p.name))} ${f.cond != null ? Math.round(f.cond) + "%" : ""}${((((rot || {}).rows || []).find(r => r.p === p && r.v[0] === "Poupar") || { v: [] }).v[3]) ? ` · ${((rot || {}).rows || []).find(r => r.p === p && r.v[0] === "Poupar").v[3]}` : ""}`; }).join(" · ") : far ? `${days === 1 ? "Falta" : "Faltam"} ${nDias(days)}: todos recuperam até lá. Nos amistosos antes disso, veja o Rodízio.` : "Todos os titulares estão com condição para jogar." },
    pre && friendlyNext ? preAns : null,
    apN && apN.a ? { k: `Contra o ${nx.opponent}`, tone: ["bad", "con"].includes(apN.a.verdict[1]) ? "warn" : "ok", v: esc(apN.a.name),
      why: `${apN.chosen ? "Sua escolha" : "Sugestão do Radar"}${apN.chosen && apN.a.k !== apN.E.rec ? ` (o Radar sugere ${esc(apN.E.list.find(z => z.k === apN.E.rec).name.toLowerCase())})` : ""}: ${esc(apN.a.why[0] ? apN.a.why[0][1].replace(/^./, c => c.toLowerCase()) : apN.a.idea)}. Os outros jeitos de jogar estão logo abaixo.` } :
    (() => { try { return rvLance(nx.opponent); } catch { return null; } })(),
    { k: `Contra o ${nx.opponent}`, tone: "nt", v: tips.length && !/^Mande observar|^Jogo equilibrado/.test(tips[0][0]) ? esc(tips[0][0]) : known < 5 ? "Mande observar o adversário" : "Jogo equilibrado", why: tips.length && !/^Mande observar|^Jogo equilibrado/.test(tips[0][0]) ? esc(tips[0][1]) : `Seus olheiros conhecem ${known} de ${(S.opp || []).length || "?"} jogadores deles. Veja o relatório deles no FM (Tácticas → Adversário → Ver Relatório da equipa) antes do jogo.` },
  ]);
  const usedTip = !(apN && apN.a) && tips.length && !/^Mande observar|^Jogo equilibrado/.test(tips[0][0]);
  const when = [nx.competition, nx.where, S.status.live ? "em andamento" : days === 0 ? "hoje" : days === 1 ? "amanhã" : days != null ? `em ${nDias(days)}` : nx.when].filter(Boolean).join(" · ");
  // os 11 com o estado de cada um
  // vaga de cada um na sua tática (com bola): a mesma posição que a escalação do Adversário mostra
  const slotOfP = new Map(); if (fromFM) for (const x of t.players || []) { const q = squadByName(x.player), g = x.ip && slotGroup(x.ip.slot); if (q && g) slotOfP.set(q, g); }
  const posTxt = p => { const g = slotOfP.get(p) || p.group, imp = g !== p.group && outOfPos(p.group, g) >= 1; return `${esc(g !== p.group ? `${(PROFILES[p.group] || {}).short || ""} → ${(PROFILES[g] || {}).short || ""}` : (PROFILES[g] || {}).short || "")}${imp ? " · improvisado" : ""}`; };
  const xiCard = `<div class="card-plain"><div class="xi-top"><h2 class="card-title">${fromFM ? "Seus 11 no FM" : "Time ideal pelos atributos"}</h2><span class="muted">${fromFM ? `tática lida ${esc(readWhen(t.readAt))}` : "leia a tática em Time para usar a sua"}</span></div>
    <div class="nx-xi">${list.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group)).map(p => { const f = F.get(p), st = FIT_ST[f.st]; return `<button class="nx-p" data-open="${p.idx}">${face(p, "sm")}<span class="nx-t"><b>${esc(shortName(p.name))}</b><small>${posTxt(p)}${f.cond != null ? ` · ${Math.round(f.cond)}%` : ""}</small></span><span class="nx-st" style="--c:${st[1]}">${esc(st[0])}</span></button>`; }).join("")}</div></div>`;
  const tipsCard = `<div class="card-plain tips"><h2 class="card-title">O que o adversário pede</h2>${tips.filter((x, i) => !/^Mande observar/.test(x[0]) && !(i === 0 && usedTip)).slice(0, 4).map(([a, b]) => `<div class="tip"><b>${esc(a)}</b><p>${esc(b)}</p></div>`).join("") || `${oppFacts()}<p class="note">${known < 5 ? "Sem atributos deles ainda: abra o relatório deles no FM (Tácticas → Adversário → Ver Relatório da equipa) e as dicas por setor aparecem aqui." : "Sem leitura do adversário ainda."}</p>`}
    <a class="btn" href="#adversario">Ver o adversário em detalhe<svg><use href="#i-arrow"/></svg></a></div>`;
  void tipsCard;
  let apC = "", cal = ""; try { apC = approachCard(); cal = plan5Card(); } catch (e) { console.warn("abordagem", e); cal = calendarCard(); }
  // raio-x do confronto: previsão, 11 provável deles, duelos, bola parada e roteiro
  let C = null; try { C = cxData(); } catch (e) { console.warn("confronto", e); }
  const cx = f => { try { return C ? f(C) : ""; } catch (e) { console.warn("confronto", e); return ""; } };
  let rvc = ""; try { rvc = rvCard(nx.opponent); } catch (e) { console.warn("memória", e); }
  const rx = cx(rxCard), oxc = cx(oppXICard), duc = cx(duelsCard), spc = cx(setPieceCard), gsc = cx(scriptCard);
  return head(`${nx.opponent}${when ? ` · ${when}` : ""}`) + rx + `<div style="margin-top:16px">${ans}</div>` + (apC ? `<div>${apC}</div>` : "")
    + pair(oxc, !!oxc, duc, !!duc) + pair(xiCard, true, spc, !!spc) + (gsc ? `<div style="margin-top:16px">${gsc}</div>` : "") + (rvc ? `<div style="margin-top:16px">${rvc}</div>` : "") + (cal ? `<div style="margin-top:16px">${cal}</div>` : "");
}

// ---------- Busca global (topo, Ctrl+K): seu elenco primeiro, depois a base inteira ----------
// Palavras em qualquer ordem e sem acento, no nome, clube, país ou posição ("ze paulo", "zag macae", "cabo verde gol").
// Ordem: nome igual, nome que começa assim, palavras do nome que começam assim, nome que contém; depois mais minutos.
const GS_RECENT = "radar.gsRecent";
const gsKey = p => p._gs || (p._gs = { n: fold(p.name), h: " " + fold(`${p.name} ${p.club || ""} ${p.nation || ""} ${posShort(p.pos)} ${(PROFILES[p.group] || {}).short || ""}`).replace(/[^a-z0-9]+/g, " ") });
function gSearchFind(q) {
  const toks = fold(q.trim()).split(/\s+/).filter(Boolean), k = toks.join(" "); if (k.length < 2) return [];
  const sq = squadPrepared(), mineUid = new Set(sq.map(p => p.uid).filter(Boolean));
  // cada palavra digitada casa com o começo de uma palavra (nome, clube, país, posição); com 4+ letras vale em qualquer ponto
  const rank = p => { const g = gsKey(p); if (!toks.every(t => g.h.includes(" " + t) || (t.length >= 4 && g.h.includes(t)))) return 0;
    if (g.n === k) return 5; if (g.n.startsWith(k)) return 4;
    const ws = g.n.split(/\s+/); if (toks.every(t => ws.some(w => w.startsWith(t)))) return 3;
    return g.n.includes(k) ? 2 : 1; };
  const a = sq.map(p => ({ p, mine: true, r: rank(p) })).filter(z => z.r).sort((x, y) => y.r - x.r);
  const b = []; for (const p of S.players || []) { if (mineUid.has(p.uid)) continue; const r = rank(p); if (r) b.push({ p, mine: false, r }); }
  b.sort((x, y) => y.r - x.r || (y.p.minutes || 0) - (x.p.minutes || 0));
  const out = [...a.slice(0, 6), ...b.slice(0, 14 - Math.min(a.length, 6))]; out.total = a.length + b.length; return out;
}
function gsRecent() {
  let u = []; try { u = JSON.parse(localStorage.getItem(GS_RECENT) || "[]"); } catch { }
  const all = [...squadPrepared(), ...(S.players || [])];
  return u.map(id => { const p = all.find(z => z.uid === id); return p ? { p, mine: !!(S.squad || []).find(z => z.uid === id) } : null; }).filter(Boolean);
}
function gsRemember(p) {
  if (!p || !p.uid) return; let u = []; try { u = JSON.parse(localStorage.getItem(GS_RECENT) || "[]"); } catch { }
  localStorage.setItem(GS_RECENT, JSON.stringify([p.uid, ...u.filter(x => x !== p.uid)].slice(0, 6)));
}
function gSearchInit() {
  const inp = $("gSearch"), box = $("gRes"); let sel = 0, res = [];
  const close = () => { box.hidden = true; inp.setAttribute("aria-expanded", "false"); };
  const draw = () => {
    const empty = !inp.value.trim();
    res = empty ? gsRecent() : gSearchFind(inp.value);
    if (empty && !res.length) { close(); return; }
    const item = (r, i) => { const p = r.p; return `<button role="option" class="g-it${i === sel ? " on" : ""}" aria-selected="${i === sel}" data-open="${p.idx}" data-gi="${i}">${face(p, "xs")}<span><b>${esc(p.name)}</b><small>${r.mine ? "Seu elenco" : esc(p.club || "Sem clube")} · ${esc(posShort(p.pos) || "")}${p.age ? ` · ${p.age} anos` : ""}${!r.mine && p.nation ? ` · ${esc(p.nation)}` : ""}</small></span></button>`; };
    const nM = res.filter(r => r.mine).length;
    box.innerHTML = res.length ? (empty ? `<p class="g-h">Abertos recentemente</p>${res.map(item).join("")}`
      : `${nM ? `<p class="g-h">Seu elenco</p>${res.slice(0, nM).map(item).join("")}` : ""}${res.length > nM ? `<p class="g-h">Na base${res.total > res.length ? ` · ${res.length} de ${res.total.toLocaleString("pt-BR")}, os com mais minutos` : ""}</p>${res.slice(nM).map((r, j) => item(r, j + nM)).join("")}` : ""}`)
      : `<p class="g-none">${fold(inp.value.trim()).length < 2 ? "Digite pelo menos 2 letras." : `Ninguém com "${esc(inp.value.trim())}" no elenco nem na base.`}</p>`;
    box.hidden = false; inp.setAttribute("aria-expanded", "true");
  };
  let tq = 0;
  inp.addEventListener("input", () => { sel = 0; clearTimeout(tq); tq = setTimeout(draw, 70); });
  inp.addEventListener("focus", () => draw());
  inp.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!res.length) return; sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + res.length) % res.length; draw(); }
    else if (e.key === "Enter" && res[sel]) { e.preventDefault(); gsRemember(res[sel].p); S.sel = res[sel].p.idx; close(); inp.blur(); renderSheet(); }
    else if (e.key === "Escape") { close(); inp.blur(); }
  });
  box.addEventListener("mousedown", e => e.preventDefault());   // não perde o foco antes do clique
  box.addEventListener("click", e => { const it = e.target.closest("[data-gi]"); if (it && res[+it.dataset.gi]) gsRemember(res[+it.dataset.gi].p); close(); inp.blur(); });  // o clique em [data-open] abre o jogador (handler global)
  inp.addEventListener("blur", () => setTimeout(close, 120));
}

// Faixa "jogo rolando" (Hoje e Próximo jogo): placar, minuto e o primeiro sinal do Ao vivo
function liveBanner() {
  const L = S.live; if (!(S.status || {}).live || !L || !L.live) return "";
  let first = null; try { const M = liveModel(L); first = (liveDecisions(M) || [])[0]; } catch { }
  return `<a class="card-plain live-now" href="#aovivo"><span class="ln-k"><i class="lv-dot on"></i>Jogo rolando · ${esc(L.matchTime || "")}</span>
    <b class="ln-s">${esc(L.matchHomeTeamName || "")} ${L.matchHomeScore ?? 0} × ${L.matchAwayScore ?? 0} ${esc(L.matchAwayTeamName || "")}</b>
    ${first ? `<span class="ln-d">${first.title}</span>` : `<span class="ln-d">Nada a mexer agora</span>`}<span class="btn sm">Abrir o Ao vivo<svg><use href="#i-arrow"/></svg></span></a>`;
}

// O que já dá para dizer do adversário sem relatório: idade e tamanho do elenco (vêm na lista de jogadores dele)
function oppFacts() {
  const op = (S.opp || []).filter(p => p.age), sq = (S.squad || []).filter(p => p.age);
  if (op.length < 8) return "";
  const avg = L => L.reduce((a, p) => a + p.age, 0) / L.length, ao = avg(op), am = sq.length ? avg(sq) : null;
  const u20 = op.filter(p => p.age <= 19).length, o30 = op.filter(p => p.age >= 30).length;
  const read = ao < 20 ? `Elenco de base: ${u20} de ${op.length} têm 19 anos ou menos. Times assim costumam ter menos força, resistência e experiência: pressione alto e imponha ritmo.`
    : ao >= 29 ? `Elenco veterano: ${o30} de ${op.length} têm 30 anos ou mais. Jogo de intensidade e transições rápidas tende a cansá-los no segundo tempo.`
    : `Elenco de idade média ${nf(ao, 1)} anos.`;
  return `<div class="op-f"><span><small>Jogadores</small><b>${op.length}</b></span><span><small>Idade média</small><b>${nf(ao, 1)}</b>${am != null ? `<small>a sua: ${nf(am, 1)}</small>` : ""}</span><span><small>Até 19 anos</small><b>${u20}</b></span></div><p class="op-r">${esc(read)}</p>`;
}
