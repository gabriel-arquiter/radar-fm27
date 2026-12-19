// ---------- Treino do mês: 5 semanas planejadas, comparadas com o calendário do FM e aplicadas por lá ----------
// O plano sai de weekPlan (elenco.js). O plugin lê o calendário de treino e troca as sessões por trás, sem abrir tela no FM.
// No automático, o Radar confere a cada dia do save e ajusta uma semana quando ela entra no plano, quando a tabela de
// jogos dela muda e quando passa a ser a do próximo jogo. O que você mudar à mão no FM fica como você deixou.
const TM_DAYS = 35;
let tmKeyOf = null;
const tmKey = name => { if (!tmKeyOf) { tmKeyOf = {}; for (const k of Object.keys(SESSION)) tmKeyOf[normS(fmName(k))] = tmKeyOf[normS(fmName(k))] || k; } return tmKeyOf[normS(name)] || null; };
const tmCat = name => (SESSION[tmKey(name)] || [0, ""])[1];
const tmMonday = d => { const m = new Date(d); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return m; };

// O mesmo plano em todas as telas: áreas fracas, adversário, pênaltis e jogos marcados
function tmPlan(n = TM_DAYS) {
  const sq = squadPrepared(); if (!sq.length) return null;
  const nx = S.status.next || {}, fname = FORMATIONS[S.formation] ? S.formation : "4-3-3";
  const units = unitScores(trainXI(sq, bestXI(sq, fname, true))), tat = tatOrder(units), { mode, days } = trainMode(nx);
  const prep = matchPrepFor(nx.opponent ? rivalTips(sq, S.opp || [], nx) : [], nx);
  // semanas inteiras: de hoje até um domingo
  const dow = (gameDay().getDay() + 6) % 7;
  return { plan: weekPlan(mode, tat, prep, penaltyWeek(), days, Math.max(7, n - dow)), tat };
}
// O que está no FM num dia: o calendário lido vale mais que o resumo da semana (que o FM só atualiza depois)
function tmInFm(iso, i) {
  const live = (S.trainCal || {})[iso]; if (live && live.some(Boolean)) return live;
  const wk = (S.status.training || {}).week || [], k = (gameDay().getDay() + 6) % 7 + i;
  return wk.length >= 28 && k < 7 ? wk.slice(k * 4 + 1, k * 4 + 4) : null;
}
// O que o FM tinha num dia na última leitura do mês (guardado pelo treino automático): códigos de sessão → nomes do FM
function tmMemDay(iso) {
  const K = Object.keys(SESSION);
  for (const [k, o] of Object.entries(S.tmMem || {})) { if (k === "auto" || !o || !o.b || !o.b[iso]) continue; const c = o.b[iso]; if (Array.isArray(c) && c.length >= 3 && c.every(x => K[x])) return c.map(x => fmName(K[x])); }
  return null;
}
// Férias marcadas pelo FM: a partir de hoje, 5 dias ou mais seguidos só com Descanso no calendário lido.
// Nesses dias o elenco está de folga: o Radar não sugere nem aplica treino.
function tmHoliday() {
  const t0 = gameDay(), run = [], rest = normS("Descanso");
  for (let i = 0; i < 70; i++) {
    const d = new Date(t0); d.setDate(d.getDate() + i);
    const iso = isoDay(d), fm = tmInFm(iso, i) || tmMemDay(iso);
    if (!fm || fm.length < 3 || !fm.slice(0, 3).every(x => normS(x || "") === rest)) break;
    run.push(iso);
  }
  if (run.length < 5) return null;
  const to = run[run.length - 1], nx = new Date(fromIso(to)); nx.setDate(nx.getDate() + 1);
  return { from: run[0], to, days: new Set(run), open: !(tmInFm(isoDay(nx), run.length) || tmMemDay(isoDay(nx))) };   // open: o calendário lido acaba ainda nas férias
}
function tmDiff(P) {
  const H = tmHoliday();
  // sessão tática já marcada numa das áreas mais fracas serve: não troca só por trocar
  const good = new Set(P.tat.slice(0, Math.max(2, Math.ceil(P.tat.length / 2))));
  return P.plan.map(([label, plan, m]) => {
    const fm = tmInFm(m.iso, m.i) || (H && H.days.has(m.iso) ? tmMemDay(m.iso) : null), game = !!m.game || calGame(fm), ss = [...plan];
    // mesma sessão no mesmo dia, em outro horário: fica onde o FM já tem
    if (fm && !game) for (let j = 0; j < 3; j++) { const same = k => normS(fmName(ss[k])) === normS(fm[j] || ""); if (same(j)) continue; const k = [0, 1, 2].find(k => same(k) && normS(fmName(ss[k])) !== normS(fm[k] || "")); if (k != null) [ss[j], ss[k]] = [ss[k], ss[j]]; }
    const cells = ss.map((k, j) => {
      const to = fmName(k), from = fm ? fm[j] || "" : null, key = `${m.iso}.${j}`;
      const keep = from != null && (game || (H && H.days.has(m.iso)) || FM_FIXED.test(from) || FM_FIXED.test(to) || normS(from) === normS(to)
        || ((SESSION[k] || [])[1] === "tat" && good.has(tmKey(from)) && fm.filter(x => normS(x) === normS(from)).length === 1));
      return { key, date: m.iso, slot: j, name: to, from, change: from != null && !game && !keep && m.i > 0, show: keep && from ? from : game && fm ? from : to, cat: keep && from ? tmCat(from) : (SESSION[k] || [0, "dev"])[1] };
    });
    return { label, m, game, known: !!fm, cells, date: fromIso(m.iso) };
  });
}
function tmWeeks(rows) {
  const W = new Map();
  for (const r of rows) { const k = isoDay(tmMonday(r.date)); if (!W.has(k)) W.set(k, { k, rows: [] }); W.get(k).rows.push(r); }
  return [...W.values()];
}
const tmOn = c => c.change && !(S.trainOff || new Set()).has(c.key);
const tmListOf = (rows, wk) => rows.filter(r => !wk || isoDay(tmMonday(r.date)) === wk).flatMap(r => r.cells).filter(tmOn);
const tmBusy = () => !!S.tmRun && ["lendo", "aplicando"].includes(S.tmRun.state);
// memória do automático (por técnico e clube): { on, day, n, bad } e, por semana, { s: jogos, x: 1 se é a do próximo jogo, c: como ficou no FM, b: como era antes }
const tmKv = (k, v) => fetch(`/api/kv/treino/set/${encodeURIComponent(k)}/${encodeURIComponent(v == null ? "" : JSON.stringify(v))}`, { headers: { "X-Radar": "1" } }).catch(() => null);
const tmAuto = () => (S.tmMem || {}).auto || {}, tmAutoOn = () => tmAuto().on === 1;
const tmSig = w => w.rows.filter(r => r.game).map(r => r.m.iso.slice(5)).join(",") || "sem jogo";
const tmNext = w => w.rows.some(r => r.game && r.m.next) ? 1 : 0;
const tmCode = n => { const k = tmKey(n || ""); return k ? Object.keys(SESSION).indexOf(k) : -1; };
// dias fechados da semana: se o FM fechar ou abrir um dia, a semana é refeita
const tmShut = w => ((shortWeek(fromIso(w.k)) || {}).shut || []).map(d => d.slice(5)).join(",");
const tmNew = w => { const o = (S.tmMem || {})[w.k]; return !o || o.p || (o.f || "") !== tmShut(w) || o.s !== tmSig(w) || (!o.x && !!tmNext(w)); };
// você mudou essa sessão no FM depois que o Radar passou por ela
const tmMine = (c, w, re) => { const o = (S.tmMem || {})[w.k], was = o && o.s === tmSig(w) ? (o.c || {})[c.date] : null, now = tmCode(c.from); return !!was && !was.every(x => x < 0) && was[c.slot] !== now && !((re || o.p) && ((o.b || {})[c.date] || [])[c.slot] === now); };
// save recarregado sem o que o Radar tinha aplicado: a data voltou, ou tudo o que ele trocou está de novo como era antes
const tmBack = today => { const L = Object.entries(S.tmMem || {}).filter(([k]) => k !== "auto").flatMap(([k, o]) => Object.entries(o.c || {}).filter(([d]) => d > today && (S.trainCal || {})[d]).flatMap(([d, c]) => c.map((x, j) => ({ k, x, b: ((o.b || {})[d] || [])[j], now: tmCode(S.trainCal[d][j]) })))).filter(z => z.b != null && z.b !== z.x);
  const back = L.filter(z => z.now === z.b); return back.length && (tmAuto().day > today || (L.length > 2 && back.length >= L.length * 0.9)) ? new Set(back.map(z => z.k)) : null; };
// o save está parado no mesmo dia há alguns segundos (não mexe enquanto o FM passa os dias)
function saveCalm() { const d = S.status.gameDate, k = [d, S.status.club, S.status.manager, S.status.phase, S.status.saveRev].join("|"); if (S._calmDay !== k) { S._calmDay = k; S._calmAt = Date.now(); S.tmMem = null; S.tmSeen = S.indSeen = 0; } return !!d && Date.now() - S._calmAt > 7000; }

function monthCard() {
  const P = tmPlan(); if (!P) return "";
  const rows = tmDiff(P), weeks = tmWeeks(rows), all = tmListOf(rows), today = isoDay(gameDay());
  S.trainChanges = rows.flatMap(r => r.cells).filter(c => c.change);
  const unread = weeks.filter(w => w.rows.some(r => !r.known)).length, live = S.status.live, busy = tmBusy(), C = S.tmConfirm, A = tmAuto();
  const d5 = iso => fmtD(iso).slice(0, 5), cats = new Set(rows.flatMap(r => r.cells.map(c => c.cat)));
  const cell = c => `<button class="tm-s ${/^não disponível$/i.test(c.show || "") ? "rec na" : c.cat || "dev"}${c.change ? tmOn(c) ? " chg" : " chg off" : ""}" ${c.change ? `data-tmswap="${c.key}" aria-pressed="${tmOn(c)}"` : "disabled"} title="${esc(c.change ? `No FM: ${c.from || "vazio"}. O Radar põe ${c.name}. Clique para ${tmOn(c) ? "deixar como está" : "trocar"}.` : c.show)}">${vic(sesIconByName(c.show))}<span>${esc(c.show)}</span></button>`;
  const day = r => `<div class="tm-d${r.game ? " game" : ""}${r.m.iso === today ? " now" : ""}">
      <div class="tm-dh"><b>${esc(r.label.split(" · ")[0])}</b>${r.m.tag ? `<small title="${esc(r.m.tag)}">${esc(/^D-/.test(r.m.tag) ? r.m.tag.split(" · ")[0] : r.m.tag)}</small>` : ""}${r.game ? "" : loadBars(dayLoad(r.cells.map(c => tmOn(c) ? c.name : c.change ? c.from : c.show)))}</div>
      ${r.game ? `<div class="tm-g">${r.m.game && r.m.game.x ? `${crest(r.m.game.x.oppUid, "md")}<span>${esc(r.m.game.x.opp)}<small>${vic(r.m.game.x.home ? "home" : "bus")}${r.m.game.x.home ? "em casa" : "fora"}</small></span>` : `${vic("ball", "xl")}<span>Jogo</span>`}</div>` : r.cells.map(cell).join("")}</div>`;
  const week = (w, i) => {
    const n = tmListOf(w.rows).length, unk = w.rows.some(r => !r.known), pad = (w.rows[0].date.getDay() + 6) % 7;
    return `<section class="tm-w"><div class="tm-wh"><h3>${i === 0 ? "Esta semana" : i === 1 ? "Semana que vem" : `${d5(w.rows[0].m.iso)} a ${d5(w.rows[w.rows.length - 1].m.iso)}`}</h3>
      <span class="muted">${n ? `${n} ${n === 1 ? "troca" : "trocas"}` : unk ? "ainda não lida do FM" : "igual ao plano"}</span>
      ${n || unk ? `<button class="linklike" data-tmapply="${w.k}"${busy || live ? " disabled" : ""}>Aplicar só esta</button>` : ""}</div>
      <div class="tm-g7">${'<div class="tm-d void"></div>'.repeat(pad)}${w.rows.map(day).join("")}</div></section>`;
  };
  const bar = C ? `<div class="tr-apply confirm" role="alertdialog" aria-label="Confirmar troca de sessões"><b>Trocar ${C.list.length} ${C.list.length === 1 ? "sessão" : "sessões"} no FM, de ${d5(C.list[0].date)} a ${d5(C.list[C.list.length - 1].date)}?</b>
        <span class="muted">Leva alguns segundos, sem abrir nada no FM. Dia de jogo não muda, e depois dá para desfazer.</span>
        <button class="btn primary" data-tmgo>Sim, trocar</button><button class="btn" data-tmcancel>Cancelar</button></div>`
    : `<div class="tr-apply"><label class="tm-auto"><input type="checkbox" data-tmauto${tmAutoOn() ? " checked" : ""}${S.tmMem ? "" : " disabled"}><span><b>Automático</b><small>${!S.tmMem ? "Carregando…" : tmAutoOn() ? "O Radar cuida sozinho, direto no save" : "Desligado: nada muda no save"}</small></span></label>
        ${all.length || unread ? `<button class="btn${tmAutoOn() ? "" : " primary"} writes" data-tmapply=""${busy || live ? " disabled" : ""}>Aplicar o mês no FM${all.length ? ` (${all.length}${unread ? "+" : ""})` : ""}</button>` : ""}
        <span class="muted">${live ? "<b>Pausado durante a partida.</b> " : ""}${tmAutoOn() ? `${A.day ? `Conferido em ${esc(fmtD(A.day))} do save${A.n ? `, com ${A.n} ${A.n === 1 ? "troca" : "trocas"}` : ""}.${A.bad ? ` ${A.bad} o FM não aceitou.` : ""}` : "Conferindo o calendário do FM…"}${all.length ? " O que está em azul o Radar deixou como está no FM; aplique se quiser." : ""}` : `<span class="writes-tag">Altera o seu save</span>${all.length ? " Clique numa sessão em azul para deixá-la como está no FM." : ""}`}</span></div>`;
  const undo = S.trainUndo && S.trainUndo.length && !busy && !C ? `<div class="tr-apply"><button class="btn" data-train-undo>Desfazer a última aplicação (${S.trainUndo.length})</button><span class="muted">Aplicada em ${esc(S.trainUndoAt || "")}. Volta essas sessões para o que estavam antes.</span></div>` : "";
  return `<div class="card-plain tmonth"><div class="xi-top"><h2 class="card-title">Seu mês de treino</h2>
      <div class="legend">${["tat", "jogo", "dev", "fis", "rec", "ext"].filter(c => cats.has(c)).map(c => `<span><i class="lg ${c}"></i>${CAT_NAME[c]}</span>`).join("")}<span><i class="lg tm-lg"></i>Troca sugerida</span><span>${loadBars(5)}Carga do dia</span></div></div>
    ${bar}<div class="tr-run">${tmRunHtml()}</div>${undo}
    ${weeks.map(week).join("")}
    <p class="note">${S.trainCalAt ? `Calendário do FM lido em ${esc(S.trainCalAt)}. ` : ""}Dias de jogo, de viagem e "Não disponível" ficam com o FM. Mudou algo à mão no FM, o automático respeita. Semanas sem jogo marcado ainda seguem uma grade comum e se ajustam quando o FM marcar a partida.</p></div>`;
}

function tmRunHtml() {
  const r = S.tmRun; if (!r) return "";
  const n = (r.done || 0) + (r.skipped || 0) + (r.failed || 0);
  const head = r.state === "lendo" ? "Lendo o calendário de treino do FM…"
    : r.state === "aplicando" ? `Aplicando no FM: ${n} de ${r.total}.`
    : r.state === "erro" ? r.msg : r.failed ? `${r.done} trocada${r.done === 1 ? "" : "s"}, ${r.failed} não ${r.failed === 1 ? "foi" : "foram"}.`
    : r.done ? `Pronto: ${r.done} ${r.done === 1 ? "sessão trocada" : "sessões trocadas"} no FM.` : r.msg || "Nada a trocar: o FM já está com essas sessões.";
  const log = (r.log || []).filter(l => r.state === "aplicando" || /^[✗–]/.test(l)).slice(-8);
  return `<div class="tr-st ${tmBusy() ? "on" : r.failed || r.state === "erro" ? "bad" : "ok"}"><b>${esc(head)}</b>${r.state === "aplicando" ? `<span class="tm-pb"><i style="width:${(100 * n / (r.total || 1)).toFixed(0)}%"></i></span><button class="btn" data-tmstop>Parar</button>` : ""}${log.length ? `<ul>${log.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</div>`;
}
const tmShow = () => { const el = document.querySelector(".tr-run"); if (el) el.innerHTML = tmRunHtml(); };
const tmPost = url => fetch(url, { cache: "no-store", headers: { "X-Radar": "1" } }).then(x => x.json()).catch(() => null);
const tmWait = ms => new Promise(r => setTimeout(r, ms));
function tmSetCal(t) { if (t && t.cal && Object.keys(t.cal).length) { S.trainCal = t.cal; S.trainCalAt = t.calAt || null; } }

// Lê o calendário do FM, sem abrir tela. Devolve false se não deu.
async function tmRead() {
  const t0 = await getJson("/api/train/status").catch(() => null); if (!t0) return false;
  const r = await tmPost("/api/train/read"); if (!r || !r.ok) return false;
  for (let k = 0; k < 30; k++) {
    await tmWait(600);
    const t = await getJson("/api/train/status").catch(() => null);
    if (!t || t.readId === t0.readId || t.read === "lendo") continue;
    if (t.read !== "pronto") return false;
    tmSetCal(t); S.tmReadDay = S.status.gameDate; return true;
  }
  return false;
}
// wk = segunda-feira da semana, ou "" para o mês todo; auto = sem confirmação, só as semanas que ainda não aplicou
async function tmApply(wk, auto = false) {
  if (tmBusy() || S.status.live) return;
  S.tmConfirm = null; S.tmRun = { state: "lendo" }; auto ? tmShow() : render();
  if (!await tmRead()) { S.tmRun = auto ? null : { state: "erro", msg: "O FM não entregou o calendário de treino agora. Tente de novo em instantes." }; render(); return; }
  S.tmMem = await getJson("/api/kv/treino").catch(() => S.tmMem || {});
  const today = isoDay(gameDay());
  // a tabela ainda não tem o próximo jogo que o calendário do FM mostra (o elenco está sendo relido): espera até 5 minutos
  const g1 = Object.keys(S.trainCal || {}).filter(d => d > today && calGame(S.trainCal[d])).sort()[0];
  if (auto && g1 && !((S.league || {}).fixtures || []).some(f => f.day === g1) && Date.now() - S._calmAt < 300000) { S.tmRun = null; render(); return; }
  const P = tmPlan(), rows = P ? tmDiff(P) : [], weeks = tmWeeks(rows), re = tmBack(today), before = S.trainCal, fresh = weeks.filter(w => w.rows.every(r => r.known && (!r.m.game || r.m.i === 0 || calGame(tmInFm(r.m.iso, r.m.i)))) && (tmNew(w) || (re && re.has(w.k))));
  const list = (auto ? fresh.flatMap(w => tmListOf(w.rows).filter(c => !tmMine(c, w, re))) : tmListOf(rows, wk));
  S.tmRun = null;
  if (!auto) { if (list.length) S.tmConfirm = { list, before, weeks: weeks.filter(w => (!wk || w.k === wk) && w.rows.every(r => r.known)).map(w => w.k) }; else S.tmRun = { state: "concluído", done: 0 }; render(); return; }
  // semana de um save recarregado fica marcada até terminar: se a página fechar no meio, continua depois
  if (re) for (const w of fresh) if (S.tmMem[w.k]) { S.tmMem[w.k].p = 1; await tmKv(w.k, S.tmMem[w.k]); }
  const ok = !list.length || await tmGo(list), R = S.tmRun || {}; S.tmSeen = ok ? Date.now() : 0; if (re) S.indSeen = S.indNext = 0;
  if (ok) await tmMark(fresh.map(w => w.k), before);
  if (ok) { if (list.length || tmAuto().day !== today) S.tmMem.auto = { ...tmAuto(), day: today, n: R.done || 0, bad: R.failed || 0 }; await tmKv("auto", S.tmMem.auto); }
  if (ok && R.done) lvOverlay("Treino do mês ajustado", `${R.done} ${R.done === 1 ? "sessão trocada" : "sessões trocadas"} em volta dos próximos jogos.`, "good", myClubUid() ? `club.${myClubUid()}` : "");
  if (ok) S.tmRun = null;
  render();
}
// guarda como cada semana ficou no FM, para reconhecer depois o que você mudou à mão
async function tmMark(keys, before) {
  const M = S.tmMem = S.tmMem || {}, min = isoDay(tmMonday(gameDay())), P = tmPlan(), W = P ? tmWeeks(tmDiff(P)) : [];
  for (const k of Object.keys(M)) if (k !== "auto" && k < min) { delete M[k]; await tmKv(k, null); }
  for (const w of W) if (keys.includes(w.k)) { const c = {}, b = {}, o = M[w.k] || {}; for (const r of w.rows) { const d = r.m.iso, f = r.game ? null : tmInFm(d, r.m.i), p = (before || {})[d]; if (f) { c[d] = f.map(tmCode); b[d] = c[d].map((x, j) => { const y = p ? tmCode(p[j]) : x; return y !== x ? y : ((o.b || {})[d] || [])[j] ?? x; }); } } M[w.k] = { s: tmSig(w), x: tmNext(w), f: tmShut(w), c, b }; await tmKv(w.k, M[w.k]); }
}

// Manda as trocas semana a semana e acompanha. Devolve true se terminou sem ser parado.
async function tmGo(list, undo = false) {
  if (tmBusy() || !list.length) return false;
  const by = new Map(); for (const c of list) { const k = isoDay(tmMonday(fromIso(c.date))); by.set(k, [...(by.get(k) || []), c]); }
  const R = S.tmRun = { state: "aplicando", total: list.length, done: 0, skipped: 0, failed: 0, log: [] }, marks = {}; let base = { ...R }, stop = false;
  S.tmConfirm = null; S.tmStop = false; render();
  for (const part of by.values()) {
    if (S.tmStop || stop) break;
    const t0 = await getJson("/api/train/status").catch(() => ({ id: -1 }));
    const r = await tmPost("/api/train/apply/" + encodeURIComponent(part.map(c => `${c.date}.${c.slot}.${c.name}`).join("|")));
    if (!r || !r.ok) { R.state = "erro"; R.msg = r && r.error ? `O Radar ${r.error}.` : "Não consegui falar com o Radar."; break; }
    let st = null;
    for (const t = Date.now(); Date.now() - t < 20000 + part.length * 4000;) {
      await tmWait(700);
      const x = await getJson("/api/train/status").catch(() => null);
      if (!x || (x.id === t0.id && x.state !== "aplicando" && x.state !== "erro")) continue;
      st = x; for (const k of ["done", "skipped", "failed"]) R[k] = base[k] + (x[k] || 0); R.log = [...base.log, ...(x.log || [])]; tmShow();
      if (x.state !== "aplicando") break;
    }
    if (!st || st.state === "aplicando" || st.state === "erro") { R.state = "erro"; R.msg = st && st.state === "erro" ? (st.log || [])[0] || "O FM recusou." : "O FM não respondeu a tempo. Confira o calendário no jogo."; stop = true; }
    for (const l of (st || {}).log || []) { const m = /^([✓✗=–])\s(\d\d)\/(\d\d) sessão (\d)/.exec(l); if (m) marks[`${m[3]}-${m[2]}.${m[4] - 1}`] = m[1]; }
    tmSetCal(st); base = { ...R, log: [...R.log] };
  }
  const mk = c => marks[`${c.date.slice(5)}.${c.slot}`] || "";
  if (undo) S.trainUndo = (S.trainUndo || []).filter(c => !/[✓=]/.test(mk(c)));
  else { const did = list.filter(c => mk(c) === "✓" && c.from); if (did.length) { S.trainUndo = did.map(({ date, slot, name, from }) => ({ date, slot, name, from })); S.trainUndoAt = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } }
  if (S.trainUndo && S.trainUndo.length) localStorage.setItem("radar.trainUndo", JSON.stringify({ at: S.trainUndoAt, club: S.status.club, list: S.trainUndo }));
  else { S.trainUndo = S.trainUndoAt = null; localStorage.removeItem("radar.trainUndo"); }
  const ok = R.state === "aplicando" && !S.tmStop;
  if (R.state === "aplicando") R.state = "concluído";
  render(); return ok;
}
// desfazer também desliga o automático, para ele não refazer
const tmUndo = () => { if (tmAutoOn()) { S.tmMem.auto = { ...tmAuto(), on: 0 }; tmKv("auto", S.tmMem.auto); } return tmGo((S.trainUndo || []).map(c => ({ ...c, name: c.from, from: c.name })), true); };

// Automático: a cada dia do save, e a cada 3 minutos para notar um save recarregado, com o FM parado e fora de partida. Na página Treino, o calendário é relido a cada dia do save.
async function tmAutoTick() {
  const calm = saveCalm();
  if (!S.tmMem && S.status.club && !S._tmLd) { S._tmLd = 1; S.tmMem = await getJson("/api/kv/treino").catch(() => null); S._tmLd = 0; if (S.page === "treino") render(); return; }
  if (!calm || !S.tmMem || S.status.live || S.status.phase !== "pronto" || !(S.squad || []).length || !S.league || !S.tactic || tmBusy() || indBusy() || S.tmConfirm || Date.now() < (S.tmNextAt || 0)) return;
  S.tmNextAt = Date.now() + 30000;
  if (tmAutoOn() && (Date.now() - (S.tmSeen || 0) > 180000 || tmAuto().day !== isoDay(gameDay()))) await tmApply("", true);
  else if (S.page === "treino" && S.tmReadDay !== S.status.gameDate && await tmRead()) render();
}
function tmClick(t) {
  const ap = t.closest("[data-tmapply]"); if (ap) { tmApply(ap.dataset.tmapply); return true; }
  if (t.closest("[data-tmgo]")) { const c = S.tmConfirm; if (c) tmGo(c.list).then(ok => { if (ok) tmMark(c.weeks, c.before); }); return true; }
  if (t.closest("[data-tmcancel]")) { S.tmConfirm = null; render(); return true; }
  if (t.closest("[data-tmstop]")) { S.tmStop = true; tmPost("/api/train/stop"); return true; }
  const sw = t.closest("[data-tmswap]"); if (sw) { const k = sw.dataset.tmswap, o = S.trainOff = S.trainOff || new Set(); o.has(k) ? o.delete(k) : o.add(k); S.tmConfirm = null; render(); return true; }
  const au = t.closest("[data-tmauto]"); if (au) { const M = S.tmMem = S.tmMem || {}; M.auto = { ...(M.auto || {}), on: au.checked ? 1 : 0, day: "" }; S.tmNextAt = 0; render();
    (async () => { if (au.checked) for (const k of Object.keys(M)) if (k !== "auto") { delete M[k]; await tmKv(k, null); } await tmKv("auto", M.auto); })(); return true; }
  return false;
}
