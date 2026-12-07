// ---------- Treino do mês: 5 semanas planejadas, comparadas com o calendário do FM e aplicadas por lá ----------
// O plano sai de weekPlan (elenco.js). O que está no FM vem do calendário de treino lido pelo plugin; a troca é feita
// pelos botões do próprio jogo, uma semana por vez. No automático, cada semana é aplicada uma vez só: o que você
// mudar depois à mão fica como você deixou, até a tabela de jogos daquela semana mudar.
const TM_DAYS = 35, TM_SECS = 3;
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
function tmDiff(P) {
  // sessão tática já marcada numa das áreas mais fracas serve: não troca só por trocar
  const good = new Set(P.tat.slice(0, Math.max(2, Math.ceil(P.tat.length / 2))));
  return P.plan.map(([label, ss, m]) => {
    const fm = tmInFm(m.iso, m.i), game = !!m.game || calGame(fm);
    const cells = ss.map((k, j) => {
      const to = fmName(k), from = fm ? fm[j] || "" : null, key = `${m.iso}.${j}`;
      const keep = from != null && (game || FM_FIXED.test(from) || FM_FIXED.test(to) || normS(from) === normS(to)
        || ((SESSION[k] || [])[1] === "tat" && good.has(tmKey(from)) && fm.filter(x => normS(x) === normS(from)).length === 1));
      return { key, date: m.iso, slot: j, name: to, from, change: from != null && !game && !keep, show: keep && from ? from : game && fm ? from : to, cat: keep && from ? tmCat(from) : (SESSION[k] || [0, "dev"])[1] };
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
const tmTime = n => n * TM_SECS < 75 ? "cerca de 1 minuto" : `cerca de ${Math.round(n * TM_SECS / 60)} minutos`;
// semanas que o automático já aplicou: { segunda: assinatura dos jogos da semana }
const tmDoneKey = () => `radar.tmDone.${S.status.club || ""}`;
function tmDone() { try { return JSON.parse(localStorage.getItem(tmDoneKey()) || "{}") || {}; } catch { return {}; } }
const tmSig = w => w.rows.filter(r => r.game).map(r => r.m.iso.slice(5)).join(",") || "sem jogo";
const tmAutoOn = () => localStorage.getItem("radar.trainAuto") === "1";

function monthCard() {
  const P = tmPlan(); if (!P) return "";
  const rows = tmDiff(P), weeks = tmWeeks(rows), all = tmListOf(rows), today = isoDay(gameDay());
  S.trainChanges = rows.flatMap(r => r.cells).filter(c => c.change);
  const unread = weeks.filter(w => w.rows.some(r => !r.known)).length, live = S.status.live, busy = tmBusy(), C = S.tmConfirm;
  const d5 = iso => fmtD(iso).slice(0, 5), cats = new Set(rows.flatMap(r => r.cells.map(c => c.cat)));
  const cell = c => `<button class="tm-s ${c.cat || "dev"}${c.change ? tmOn(c) ? " chg" : " chg off" : ""}" ${c.change ? `data-tmswap="${c.key}" aria-pressed="${tmOn(c)}"` : "disabled"} title="${esc(c.change ? `No FM: ${c.from || "vazio"}. O Radar põe ${c.name}. Clique para ${tmOn(c) ? "deixar como está" : "trocar"}.` : c.show)}">${vic(sesIconByName(c.show))}<span>${esc(c.show)}</span></button>`;
  const day = r => `<div class="tm-d${r.game ? " game" : ""}${r.m.iso === today ? " now" : ""}">
      <div class="tm-dh"><b>${esc(r.label.split(" · ")[0])}</b>${r.m.tag ? `<small title="${esc(r.m.tag)}">${esc(/^D-/.test(r.m.tag) ? r.m.tag.split(" · ")[0] : r.m.tag)}</small>` : ""}${r.game ? "" : loadBars(dayLoad(r.cells.map(c => tmOn(c) ? c.name : c.change ? c.from : c.show)))}</div>
      ${r.game ? `<div class="tm-g">${r.m.game && r.m.game.x ? `${crest(r.m.game.x.oppUid, "md")}<span>${esc(r.m.game.x.opp)}<small>${vic(r.m.game.x.home ? "home" : "bus")}${r.m.game.x.home ? "em casa" : "fora"}</small></span>` : `${vic("ball", "big")}<span>Jogo</span>`}</div>` : r.cells.map(cell).join("")}</div>`;
  const week = (w, i) => {
    const n = tmListOf(w.rows).length, unk = w.rows.some(r => !r.known), pad = (w.rows[0].date.getDay() + 6) % 7;
    return `<section class="tm-w"><div class="tm-wh"><h3>${i === 0 ? "Esta semana" : i === 1 ? "Semana que vem" : `${d5(w.rows[0].m.iso)} a ${d5(w.rows[w.rows.length - 1].m.iso)}`}</h3>
      <span class="muted">${n ? `${n} ${n === 1 ? "troca" : "trocas"}` : unk ? "ainda não lida do FM" : "igual ao plano"}</span>
      ${n || unk ? `<button class="linklike" data-tmapply="${w.k}"${busy || live ? " disabled" : ""}>Aplicar só esta</button>` : ""}</div>
      <div class="tm-g7">${'<div class="tm-d void"></div>'.repeat(pad)}${w.rows.map(day).join("")}</div></section>`;
  };
  const bar = C ? `<div class="tr-apply confirm" role="alertdialog" aria-label="Confirmar troca de sessões"><b>Trocar ${C.list.length} ${C.list.length === 1 ? "sessão" : "sessões"} no FM, de ${d5(C.list[0].date)} a ${d5(C.list[C.list.length - 1].date)}?</b>
        <span class="muted">Leva ${tmTime(C.list.length)}. Não mexa no FM enquanto isso. Dia de jogo não muda, e depois dá para desfazer.</span>
        <button class="btn primary" data-tmgo>Sim, trocar</button><button class="btn" data-tmcancel>Cancelar</button></div>`
    : `<div class="tr-apply"><button class="btn primary writes" data-tmapply=""${busy || live || !(all.length || unread) ? " disabled" : ""}>Aplicar o mês no FM${all.length ? ` (${all.length}${unread ? "+" : ""})` : ""}</button>
        <label class="tm-auto"><input type="checkbox" data-tmauto${tmAutoOn() ? " checked" : ""}><span><b>Automático</b><small>Aplica sozinho quando você abre Treino no FM</small></span></label>
        <span class="muted">${live ? "<b>Termine o jogo no FM para aplicar.</b> " : ""}<span class="writes-tag">Altera o seu save</span> Clique numa sessão em azul para deixá-la como está no FM.</span></div>`;
  const undo = S.trainUndo && S.trainUndo.length && !busy && !C ? `<div class="tr-apply"><button class="btn" data-train-undo>Desfazer a última aplicação (${S.trainUndo.length})</button><span class="muted">Aplicada em ${esc(S.trainUndoAt || "")}. Volta essas sessões para o que estavam antes.</span></div>` : "";
  return `<div class="card-plain tmonth"><div class="xi-top"><h2 class="card-title">Seu mês de treino</h2>
      <div class="legend">${["tat", "jogo", "dev", "fis", "rec", "ext"].filter(c => cats.has(c)).map(c => `<span><i class="lg ${c}"></i>${CAT_NAME[c]}</span>`).join("")}<span><i class="lg tm-lg"></i>Troca sugerida</span><span>${loadBars(5)}Carga do dia</span></div></div>
    ${bar}<div class="tr-run">${tmRunHtml()}</div>${undo}
    ${weeks.map(week).join("")}
    <p class="note">${S.trainCalAt ? `Calendário do FM lido em ${esc(S.trainCalAt)}. ` : ""}Dias de jogo e viagem ficam com o FM. Semanas sem jogo marcado ainda seguem uma grade comum e se ajustam quando o FM marcar a partida.</p></div>`;
}

function tmRunHtml() {
  const r = S.tmRun; if (!r) return "";
  const n = (r.done || 0) + (r.skipped || 0) + (r.failed || 0);
  const head = r.state === "lendo" ? "Abrindo e lendo o calendário de treino no FM…"
    : r.state === "aplicando" ? `Aplicando no FM: ${n} de ${r.total}. Não mexa no jogo até terminar.`
    : r.state === "erro" ? r.msg : r.failed ? `${r.done} trocada${r.done === 1 ? "" : "s"}, ${r.failed} não ${r.failed === 1 ? "foi" : "foram"}.`
    : r.done ? `Pronto: ${r.done} ${r.done === 1 ? "sessão trocada" : "sessões trocadas"} no FM.` : r.msg || "Nada a trocar: o FM já está com essas sessões.";
  const log = (r.log || []).filter(l => r.state === "aplicando" || /^[✗–]/.test(l)).slice(-8);
  return `<div class="tr-st ${tmBusy() ? "on" : r.failed || r.state === "erro" ? "bad" : "ok"}"><b>${esc(head)}</b>${r.state === "aplicando" ? `<span class="tm-pb"><i style="width:${(100 * n / (r.total || 1)).toFixed(0)}%"></i></span><button class="btn" data-tmstop>Parar</button>` : ""}${log.length ? `<ul>${log.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</div>`;
}
const tmShow = () => { const el = document.querySelector(".tr-run"); if (el) el.innerHTML = tmRunHtml(); };
const tmPost = url => fetch(url, { cache: "no-store", headers: { "X-Radar": "1" } }).then(x => x.json()).catch(() => null);
const tmWait = ms => new Promise(r => setTimeout(r, ms));
function tmSetCal(t) { if (t && t.cal && Object.keys(t.cal).length) { S.trainCal = t.cal; S.trainCalAt = t.calAt || null; } }

// Lê o calendário do FM (abre a tela de treino se precisar). Devolve false se não deu.
async function tmRead() {
  const t0 = await getJson("/api/train/status").catch(() => null); if (!t0) return false;
  const r = await tmPost("/api/train/read"); if (!r || !r.ok) return false;
  for (let k = 0; k < 30; k++) {
    await tmWait(600);
    const t = await getJson("/api/train/status").catch(() => null);
    if (!t || t.readId === t0.readId || t.read === "lendo") continue;
    if (t.read !== "pronto") return false;
    tmSetCal(t); return true;
  }
  return false;
}
// wk = segunda-feira da semana, ou "" para o mês todo; auto = sem confirmação, só as semanas que ainda não aplicou
async function tmApply(wk, auto = false) {
  if (tmBusy() || S.status.live) return;
  S.tmConfirm = null; S.tmRun = { state: "lendo" }; auto ? tmShow() : render();
  if (!await tmRead()) { S.tmRun = auto ? null : { state: "erro", msg: "Não achei o calendário. Abra no FM a tela Treino → Visão Geral e clique de novo." }; render(); return; }
  const P = tmPlan(), rows = P ? tmDiff(P) : [], weeks = tmWeeks(rows), done = tmDone(), today = isoDay(gameDay());
  const fresh = weeks.filter(w => w.rows.every(r => r.known) && done[w.k] !== tmSig(w));
  const list = auto ? fresh.flatMap(w => tmListOf(w.rows)).filter(c => c.date > today) : tmListOf(rows, wk);
  if (!list.length) { if (auto) tmMark(fresh); S.tmRun = auto ? null : { state: "concluído", done: 0 }; render(); return; }
  S.tmRun = null;
  if (!auto) { S.tmConfirm = { list, weeks: weeks.filter(w => (!wk || w.k === wk) && w.rows.every(r => r.known)) }; render(); return; }
  if (await tmGo(list)) tmMark(fresh);
}
function tmMark(weeks) { const d = tmDone(), min = isoDay(tmMonday(gameDay())); for (const k of Object.keys(d)) if (k < min) delete d[k]; for (const w of weeks) d[w.k] = tmSig(w); localStorage.setItem(tmDoneKey(), JSON.stringify(d)); }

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
    for (const t = Date.now(); Date.now() - t < 30000 + part.length * 12000;) {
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
const tmUndo = () => tmGo((S.trainUndo || []).map(c => ({ ...c, name: c.from, from: c.name })), true);

// Automático: o plugin avisa quando a tela de treino está aberta no FM
function tmAutoTick() {
  const open = !!S.status.trainOpen, was = S._tmOpen; S._tmOpen = open;
  if (!!S.status.trainWatch !== tmAutoOn() && S.status.trainWatch !== undefined && !S._tmW) { S._tmW = 1; tmPost(`/api/train/watch/${tmAutoOn() ? 1 : 0}`).finally(() => { S._tmW = 0; }); }
  if (tmAutoOn() && open && !was && !S.status.live && !tmBusy() && !S.tmConfirm && (S.squad || []).length) tmApply("", true);
}
function tmClick(t) {
  const ap = t.closest("[data-tmapply]"); if (ap) { tmApply(ap.dataset.tmapply); return true; }
  if (t.closest("[data-tmgo]")) { const c = S.tmConfirm; if (c) tmGo(c.list).then(ok => { if (ok) tmMark(c.weeks); }); return true; }
  if (t.closest("[data-tmcancel]")) { S.tmConfirm = null; render(); return true; }
  if (t.closest("[data-tmstop]")) { S.tmStop = true; tmPost("/api/train/stop"); return true; }
  const sw = t.closest("[data-tmswap]"); if (sw) { const k = sw.dataset.tmswap, o = S.trainOff = S.trainOff || new Set(); o.has(k) ? o.delete(k) : o.add(k); S.tmConfirm = null; render(); return true; }
  const au = t.closest("[data-tmauto]"); if (au) { localStorage.setItem("radar.trainAuto", au.checked ? "1" : "0"); if (au.checked) localStorage.removeItem(tmDoneKey()); S._tmOpen = false; tmAutoTick(); return true; }
  return false;
}
