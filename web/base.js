// ===== Base: os jovens do clube (Sub-20 e quem tem até 23 anos no principal) =====
// Para cada um: onde vai estar em 6 e 12 meses, o que treinar, com quem fazer tutoria, se sobe, joga, empresta ou sai.
// A projeção é estimativa: usa o ritmo real do jogador quando o Radar já tem histórico e a idade quando ainda não tem.

const BS_AGE = 23;   // jovem no time principal: até 23 anos (o "sub-23" do FM)
const BS_GROW = [[17, 1.3], [18, 1.1], [19, .9], [20, .7], [21, .5], [23, .3], [99, .1]];   // nível por ano, pela idade

// S.youth vem de /api/youth (times de base do clube lidos pelo plugin)
function bsSetYouth(d) {
  const ps = (d && d.players) || [];
  S.youthNote = (d && d.note) || "";
  S.youth = ps.map((p, i) => ({ ...p, bestRole: typeof fixRole === "function" ? fixRole(p.bestRole) : p.bestRole, group: groupOf(p.pos), end: parseDate(p.contractEnd), val: valueMid(p.valueText), idx: -(1000 + i), youth: true }));
  S.youth.forEach(p => { p._lv = {}; for (const g of GROUP_ORDER) p._lv[g] = roleLevel(p, g); });
}
async function loadYouth() { try { bsSetYouth(await getJson("/api/youth")); hsMark("youth"); if (S.page === "base") render(); } catch { } }

// ritmo de evolução (nível por ano) e de onde ele veio
function bsRate(p, lv, share) {
  const age = p.age || 21, prior = BS_GROW.find(([a]) => age <= a)[1];
  const det = attr(p, "Determination"), k = det != null ? .8 + (det - 10) * .04 : 1;   // determinação 5 → 0,6×; 20 → 1,2×
  const room = lv != null ? Math.max(.3, Math.min(1.2, (16 - lv) / 6)) : 1;            // quanto mais alto, mais devagar
  let per = prior * k * room, basis = "pela idade e determinação";
  if (share != null && share < .15 && !p.youth) { per *= .75; }                       // sem jogo, cresce menos
  const e = histOf(p);
  if (e && e.lv.length > 1 && e.lv[0].v != null) {
    const span = dayDiff(e.snaps[0].d, e.snaps[e.snaps.length - 1].d);
    if (span >= 30) { const obs = e.dLv / span * 365, w = Math.min(.8, span / 240); per = per * (1 - w) + obs * w; basis = `pelo ritmo dele desde ${fmtD(e.snaps[0].d).slice(0, 5)}`; }
  }
  return { per: Math.max(-.5, Math.min(2.5, per)), basis, e };
}

function bsData() {
  const sq = squadPrepared(), yt = S.youth || [];
  const mins = (() => { try { return minutesData(); } catch { return { rows: [], N: 0 }; } })();
  const shareOf = p => { const r = mins.rows.find(x => x.p === p); return mins.N >= 3 && r ? r.share : null; };
  const first = sq.filter(p => (p.age || 99) > BS_AGE);
  const vets = sq.filter(p => (p.age || 0) >= 26 && (attr(p, "Determination") ?? 0) >= 13);
  const young = [...sq.filter(p => (p.age || 99) <= BS_AGE), ...yt];
  const rows = young.map(p => {
    const g = p.group, lv = p._lv[g] ?? null, share = shareOf(p);
    const peers = sq.filter(q => q !== p && q.group === g).map(q => q._lv[g] ?? 0).sort((a, b) => b - a);
    const starter = peers[0] ?? null, reserve = peers[1] ?? peers[0] ?? null;
    const R = bsRate(p, lv, share), p6 = lv != null ? lv + R.per / 2 : null, p12 = lv != null ? lv + R.per : null;
    const gap = starter != null && lv != null ? starter - lv : null;
    const months = gap != null && gap > 0 && R.per > .05 ? Math.ceil(gap / (R.per / 12)) : null;
    const w = weakestKey(p, g);
    // tutor: veterano determinado, de preferência da mesma posição
    // (no máximo 2 jovens por tutor: os melhores jovens escolhem primeiro, mais abaixo)
    const tutors = vets.filter(v => v !== p).map(v => ({ v, s: (attr(v, "Determination") || 0) + (attr(v, "Leadership") || 0) / 2 + (v.group === g ? 4 : 0) })).sort((a, b) => b.s - a.s);
    const stalled = R.e && R.e.lv.length > 1 && dayDiff(R.e.snaps[0].d, R.e.snaps[R.e.snaps.length - 1].d) >= 45 && R.e.dLv <= .05;
    let plan;
    if (p.youth) {
      if (lv != null && reserve != null && lv >= reserve - .2) plan = ["Subir", "pro", `Já tem o nível do reserva da posição (${lvText(reserve)}). Suba para o principal e dê minutos.`];
      else if (lv != null && reserve != null && p12 >= reserve) plan = ["Desenvolver", "", `Chega ao nível do reserva em cerca de ${Math.max(1, Math.ceil((reserve - lv) / Math.max(.05, R.per / 12)))} meses. Siga no Sub-20 jogando sempre.`];
      else if ((p.age || 0) >= 19 && reserve != null && p12 != null && p12 < reserve - 1.5) plan = ["Liberar", "con", "Pela projeção não chega ao time principal. Empreste para ver de perto ou libere a vaga."];
      else plan = ["Acompanhar", "", "Ainda cedo para decidir: jogue no Sub-20 e reveja em 3 meses."];
    } else {
      if (gap == null) plan = ["Titular", "pro", "É o único da posição no elenco: jogue com ele e procure um reserva."];
      else if (gap <= .3) plan = ["Titular", "pro", "Já briga pela vaga: dê sequência como titular."];
      else if (gap != null && gap > 1.5 && (share == null || share < .2)) plan = ["Emprestar", "con", "Longe do titular e sem jogar: empréstimo para ser titular numa divisão parecida."];
      else plan = ["Minutos", "", `Perto do titular (${lvText(gap ?? 0)} abaixo): entra no segundo tempo e nos jogos mais fáceis.`];
    }
    return { p, g, lv, p6, p12, R, gap, months, w, tutors, stalled, plan, share, starter, reserve };
  }).filter(r => r.lv != null);
  rows.sort((a, b) => b.p12 - a.p12);
  const used = new Map();
  for (const r of rows) { const t = r.tutors.find(x => (used.get(x.v) || 0) < 2); r.tutor = t ? t.v : null; if (t) used.set(t.v, (used.get(t.v) || 0) + 1); }
  return { rows, sq, yt, first };
}

function bsRow(r) {
  const p = r.p, team = p.youth ? (p.team || "Sub-20") : "Principal";
  const bar = (v, c) => `<i style="width:${Math.max(4, Math.min(100, (v - 5) / 13 * 100)).toFixed(0)}%;background:${c}"></i>`;
  return `<div class="bs-r">
    <span class="ft-p">${face(p, "sm")}<span><button class="linklike" data-open="${p.idx}">${esc(p.name)}</button><small>${p.age || "–"} anos · ${esc((PROFILES[r.g] || {}).short || "")} · ${esc(team)}</small></span></span>
    <span class="bs-lv"><b style="color:${lvColor(r.lv)}">${lvText(r.lv)}</b><small>hoje</small></span>
    <span class="bs-pj"><span class="bs-bar">${bar(r.p12, "var(--line-2)")}${bar(r.lv, lvColor(r.lv))}</span><small>${lvText(r.p6)} em 6 meses · <b>${lvText(r.p12)}</b> em 12</small></span>
    <span class="bs-v"><span class="why ${r.plan[1]}">${r.plan[0]}</span><small>${esc(r.plan[2])}</small></span>
    <span class="bs-t"><span><small>Treino</small>${r.w ? `${esc(ATTR_PT[r.w.k])} <em>${nf(r.w.v, 0)}</em>` : "–"}</span><span><small>Tutoria</small>${r.tutor ? `<button class="linklike" data-open="${r.tutor.idx}">${esc(shortName(r.tutor.name))}</button>` : "–"}</span></span>
  </div>`;
}

function pageBase() {
  const D = bsData(), yt = D.yt, R = D.rows;
  const ready = R.filter(r => r.p.youth && r.plan[0] === "Subir"), stalled = R.filter(r => r.stalled), loan = R.filter(r => r.plan[0] === "Emprestar");
  const best = R[0];
  const kp = `<div class="kpis">
    ${kpi("Jovens no principal", D.sq.filter(p => (p.age || 99) <= BS_AGE).length, `até ${BS_AGE} anos`)}
    ${kpi("Na base", S.youth ? yt.length : "–", S.youth ? (yt.length ? [...new Set(yt.map(p => p.team).filter(Boolean))].join(", ") || "Sub-20" : "lista vazia no FM") : "lendo…", null, "Jogadores dos times de base do clube (Sub-20 e outros), lidos do FM depois do elenco principal.")}
    ${kpi("Prontos para subir", ready.length, ready.length ? lcNames(ready.map(r => r.p), 2) : "nenhum agora", null, "Jogadores da base que já têm o nível do reserva da posição no time principal.")}
    ${kpi("Maior promessa", best ? lvText(best.p12) : "–", best ? `${esc(shortName(best.p.name))}, hoje ${lvText(best.lv)}: nível daqui a 12 meses` : "", null, "Maior nível projetado para daqui a 12 meses. A projeção usa o ritmo de evolução real do jogador (histórico do Radar) e, sem histórico, a idade e a determinação.")}
  </div>`;
  const head = `<section class="hero"><div>${hero("base")}</div>${kp}</section>`;
  if (!D.sq.length) return head + noDataState();
  const empty = S.youth && !yt.length ? `<div class="tip"><b>O Sub-20 veio vazio do FM</b><p>O FM só monta essa lista depois que o plantel do Sub-20 é aberto. Abra uma vez, no FM, o plantel do Sub-20: o Radar relê a base no próximo dia de jogo.${S.youthNote ? ` <small class="muted">(${esc(S.youthNote)})</small>` : ""}</p></div>` : !S.youth ? `<div class="tip"><b>Lendo a base</b><p>O Radar lê os times de base logo depois do elenco principal. Se nada aparecer, atualize o plugin do Radar (a leitura da base chegou na versão 2.26).</p></div>` : "";
  const list = `<div class="card-plain"><h2 class="card-title">Onde cada um vai estar</h2>
    <div class="bs-h"><span>Jogador</span><span>Nível</span><span>Projeção</span><span>O que fazer</span><span>Foco</span></div>
    ${R.map(bsRow).join("") || `<p class="note">Nenhum jogador de até 23 anos no clube.</p>`}
    <p class="note">Nível = média dos atributos-chave da posição (1 a 20). Projeção estimada ${R.some(r => r.R.basis.startsWith("pelo ritmo")) ? "pelo ritmo de cada um desde o início do registro" : "pela idade e determinação"}: o potencial (PA) não aparece para o Radar. Minutos e treino bom aceleram; sem jogo, o jovem trava.</p></div>`;
  const tips = [];
  if (empty) tips.push(empty);
  if (ready.length) tips.push(`<div class="tip alert"><b>Suba ${lcNames(ready.map(r => r.p), 3)}</b><p>${ready.map(r => `${esc(shortName(r.p.name))} (${lvText(r.lv)}) já tem o nível do reserva de ${esc((PROFILES[r.g] || {}).name || r.g)} (${lvText(r.reserve)}).`).join(" ")}</p><p class="pmx-fm"><em>No FM</em>ficha do jogador → Transferência → Mover para o plantel principal</p></div>`);
  if (stalled.length) tips.push(`<div class="tip alert renew"><b>Parados: ${lcNames(stalled.map(r => r.p), 3)}</b><p>Não evoluíram desde ${fmtD(S.hist.since).slice(0, 5)}. Jovem sem jogo e sem tutoria não cresce: dê minutos, mude o foco do treino ou empreste.</p></div>`);
  if (loan.length) tips.push(`<div class="tip"><b>Empréstimo: ${lcNames(loan.map(r => r.p), 3)}</b><p>Longe do titular e sem minutos aqui. Emprestados, jogam toda semana; o FM27 manda relatório mensal de cada um.</p><p class="pmx-fm"><em>No FM</em>ficha do jogador → Transferência → Disponível para empréstimo</p></div>`);
  const tut = R.filter(r => r.tutor).slice(0, 4);
  if (tut.length) tips.push(`<div class="tip"><b>Tutoria</b><p>${tut.map(r => `${esc(shortName(r.p.name))} com ${esc(shortName(r.tutor.name))} (determinação ${nf(attr(r.tutor, "Determination"), 0)})`).join(" · ")}. O tutor passa a personalidade: escolha quem tem determinação alta.</p><p class="pmx-fm"><em>No FM</em>ficha do jogador → Desenvolvimento → Tutoria</p></div>`);
  // treino individual da base: o Radar aplica no save (o mesmo Automático do time principal)
  const IP = S.ind && typeof indPlan === "function" ? indPlan(S.ind, S.indMem || {}).filter(x => x.row.team) : [];
  if (IP.length) {
    const chg = IP.filter(x => IND_F.some(f => x.F[f].chg)).length, nm = x => indTxt("focus", indName(x.row, "focus", x.F.focus.want));
    tips.push(`<div class="tip"><b>Treino individual da base</b><p>${indOn() ? chg ? `O Radar está ajustando ${chg} ${chg === 1 ? "jogador" : "jogadores"} do ${esc(IP[0].row.team)} no save: foco no atributo que mais falta para a posição e as funções da vaga na sua tática.` : `Em dia: os ${IP.length} do ${esc(IP[0].row.team)} já treinam foco e funções escolhidos pelo Radar.` : `Os ${IP.length} do ${esc(IP[0].row.team)} podem treinar sozinhos: ligue o Automático do treino individual e o Radar ajusta foco e funções direto no save.`} ${IP.slice(0, 4).map(x => `${esc(shortName(x.p.name))}: ${esc(nm(x))}`).join(" · ")}.</p><p class="pmx-fm"><a href="#treino">Ver jogador por jogador</a></p></div>`);
  }
  const foc = IP.length ? [] : R.filter(r => r.w).slice(0, 5);
  if (foc.length) tips.push(`<div class="tip"><b>Treino individual</b><p>${foc.map(r => `${esc(shortName(r.p.name))}: ${esc(ATTR_PT[r.w.k])}`).join(" · ")}. É o atributo-chave mais fraco de cada um para a posição.</p><p class="pmx-fm"><em>No FM</em>Treino → Treino individual → foco do atributo</p></div>`);
  return head + groupTabs() + `<div class="card-plain tips bs-do"><h2 class="card-title">O que fazer agora</h2><div class="bs-dog">${tips.join("") || `<div class="tip"><p>Tudo em dia na base.</p></div>`}</div></div>${list}`;
}

// lances do topo da tela
function lcBase() {
  const D = bsData(), R = D.rows, L = [];
  const ready = R.filter(r => r.p.youth && r.plan[0] === "Subir");
  if (ready.length) L.push({ k: "Pronto para subir", tone: "ok", n: `${ready.length}`, v: lcNames(ready.map(r => r.p)), why: "Já tem o nível do reserva da posição no time principal.", fm: "ficha do jogador → Transferência → Mover para o plantel principal", open: ready[0].p.idx });
  if (R[0]) L.push({ k: "Maior promessa", v: esc(R[0].p.name), n: `${lvText(R[0].lv)} → ${lvText(R[0].p12)}`, why: `Projeção para 12 meses ${R[0].R.basis}.`, open: R[0].p.idx });
  const st = R.find(r => r.stalled);
  if (st) L.push({ k: "Jovem parado", tone: "warn", v: esc(st.p.name), why: `${st.p.age} anos e não evoluiu desde ${fmtD(S.hist.since).slice(0, 5)}. Precisa de jogo e de tutoria.`, fm: "ficha do jogador → Desenvolvimento → Tutoria", open: st.p.idx });
  const ln = R.find(r => r.plan[0] === "Emprestar");
  if (ln) L.push({ k: "Emprestar", tone: "warn", v: esc(ln.p.name), why: "Longe do titular e sem minutos: emprestado, joga toda semana.", fm: "ficha do jogador → Transferência → Disponível para empréstimo", open: ln.p.idx });
  return L;
}
