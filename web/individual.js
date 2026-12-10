// ---------- Treino individual no automático ----------
// A cada dia do save o Radar lê, por trás do jogo, o foco, a intensidade, a Função CPB e a Função SPB de cada jogador,
// decide o que muda e aplica sozinho, sem abrir tela no FM. O que você mudar à mão no FM fica como você deixou.
// Os códigos (foco 9 a 32, posições 1 a 16384) são do FM e não mudam com o idioma.
const IND_F = ["focus", "intensity", "cpb", "spb"];
const IND_FOCUS = {
  9: ["Pace", "Acceleration"], 10: ["Agility", "Balance"], 11: ["Strength", "JumpingReach"], 12: ["Stamina", "WorkRate"],
  13: ["Finishing", "Heading", "LongShots", "Technique", "Anticipation", "Composure", "Movement"], 14: ["Crossing", "Passing", "Technique", "Decisions", "Flair", "Vision"],
  15: ["FirstTouch", "Concentration", "Composure", "Decisions", "Teamwork"], 16: ["Dribbling", "Passing", "Anticipation", "Decisions", "Teamwork", "Vision"],
  17: ["Tackling", "Aggression", "Anticipation", "Decisions", "WorkRate"], 18: ["Marking", "Anticipation", "Concentration", "Positioning", "Teamwork"],
  19: ["Concentration", "Positioning", "Decisions"], 20: ["Movement", "Anticipation", "Decisions"], 21: ["Composure", "Decisions", "Vision"],
  22: ["Finishing", "LongShots", "Technique"], 23: ["Passing", "Technique"], 24: ["Crossing", "Technique"], 25: ["FirstTouch", "Dribbling", "Technique"],
  26: ["Tackling", "Aggression"], 27: ["Marking", "Concentration"], 28: ["Heading", "Bravery"],
  29: ["Reflexes", "Anticipation", "Positioning", "Agility"], 30: ["AerialReach", "Handling", "Concentration", "Balance"],
  31: ["OneOnOnes", "Communication", "CommandOfArea", "RushingOut"], 32: ["Kicking", "Throwing", "FirstTouch", "Passing", "Composure", "Vision"],
};
const IND_PHYS = new Set(["Pace", "Acceleration", "Agility", "Balance", "Strength", "JumpingReach", "Stamina"]);
const IND_G = { 1: "GOL", 4: "LAT", 8: "LAT", 16: "ZAG", 32: "LAT", 64: "LAT", 128: "VOL", 256: "PON", 512: "PON", 1024: "MC", 2048: "PON", 4096: "PON", 8192: "MEI", 16384: "CA" };
function indMask(c) {
  c = String(c || ""); if (c === "GK") return 1;
  const w = wideSide(c), s = (r, l, m) => w === "R" ? r : w === "L" ? l : m;
  return c.startsWith("WB") ? s(32, 64, 32) : c.startsWith("DM") ? 128 : c.startsWith("AM") ? s(2048, 4096, 8192) : c.startsWith("ST") ? 16384 : c.startsWith("D") ? s(4, 8, 16) : s(256, 512, 1024);
}
// o FM escreve a mesma função com grafias um pouco diferentes ("Contenção" e "Conteção")
const indN = t => fold(fixRole(t) || "").replace(/[^a-z]/g, "");
const indKey = (row, f) => f === "intensity" && row[f].auto ? "-1" : row[f].k;
const indName = (row, f, k) => { const o = (row[f + "Opts"] || []).find(x => x.k === k); return o ? fixRole(o.name) || o.name : k; };
const indTxt = (f, n) => f === "focus" && (!n || n === "---") ? "Sem foco" : f === "spb" && (!n || n === "---") ? "Sem função" : n;

// O que o Radar quer para um jogador: { campo: [código, motivo] }
function indWant(row, p, tac, top) {
  const W = {}, mask0 = +String(row.cpb.k).split(".")[0] || 0, age = p.age || 25, share = top ? (p.minutes || 0) / top : 0;
  // 1) Função: a que ele faz na sua tática; para o reserva, a da vaga que ele cobre; senão, a melhor dele para o FM
  const mine = tac.find(x => x.ip && squadByName(x.player) === p && tatFitIdx(x.ip.fit) !== 0);
  const cover = mine || tac.find(x => x.ip && indMask(x.ip.slot) === mask0) || tac.find(x => x.ip && slotGroup(x.ip.slot) === IND_G[mask0] && !wideSide(x.ip.slot));
  const role = (m, name) => { const n = indN(name); return n && (row.cpbOpts || []).find(o => +o.k.split(".")[0] === m && o.group && indN(o.name) === n); };
  const oop = name => { const n = indN(name); return n && (row.spbOpts || []).find(o => o.k !== "50" && indN(o.name) === n); };
  const m1 = mine ? indMask(mine.ip.slot) : mask0;
  const c = cover && role(m1, cover.ip.role), cb = c || role(m1, p.bestRole);
  if (cb) W.cpb = [cb.k, c ? mine ? "é a função dele na sua tática" : "é a função dessa vaga na sua tática" : "é a melhor função dele para o FM"];
  const o = cover && cover.oop && (mine || slotGroup(cover.oop.slot) === IND_G[mask0]) && oop(cover.oop.role), ob = o || oop(p.bestOop);
  if (ob) W.spb = [ob.k, o ? mine ? "é a função dele sem a bola na sua tática" : "é a função dessa vaga sem a bola" : "é a melhor função dele sem a bola"];
  // 2) Foco: os atributos que mais pesam na posição e estão mais baixos. Físico quase não sobe depois dos 30
  const g = IND_G[W.cpb ? +W.cpb[0].split(".")[0] : mask0] || p.group, w = ROLE_W[g] || {};
  const grow = k => IND_PHYS.has(k) ? age <= 23 ? 1 : age <= 27 ? 0.8 : age <= 30 ? 0.45 : 0.1 : age >= 34 ? 0.8 : 1;
  const score = id => { const A = IND_FOCUS[id]; return A ? A.reduce((s, k) => { const v = attr(p, k); return s + (v == null ? 0 : (w[k] || 0) * Math.max(0, 20 - v) * grow(k)); }, 0) / Math.pow(A.length, 0.85) : 0; };
  const best = (row.focusOpts || []).filter(x => IND_FOCUS[x.k]).map(x => ({ k: x.k, s: score(x.k) * (x.rec ? 1.1 : 1) })).sort((a, b) => b.s - a.s)[0];
  if (best && best.s > 0) {
    const now = row.focus.k, keep = score(now) * 1.2 >= best.s, k = keep ? now : best.k;
    const top2 = (IND_FOCUS[k] || []).filter(a => w[a] && attr(p, a) != null).sort((a, b) => w[b] * (20 - attr(p, b)) - w[a] * (20 - attr(p, a))).slice(0, 2);
    W.focus = [k, top2.map(a => `${ATTR_PT[a].toLowerCase()} ${nf(attr(p, a), 0)}`).join(" e "), top2];
  }
  // 3) Intensidade: o Automático do FM já baixa a carga de quem está cansado. Só sai dele quem precisa poupar ou pode render mais
  const hurt = p.injured === true || p.injured === "True", cond = +p.cond, tired = +p.fatigue;
  if (!hurt && row.intensity.can) W.intensity = +p.injRisk >= 2 || tired >= 100 ? ["0", "risco de lesão alto"] : age >= 35 && share > 0.5 && g !== "GOL" ? ["0", `${age} anos e jogando muito`]
    : age <= 24 && share < 0.4 && cond >= 90 && tired < -150 ? ["2", "jovem, descansado e jogando pouco"] : ["-1", "o FM ajusta pela condição"];
  return W;
}

// save recarregado sem os ajustes do Radar: quase tudo o que ele trocou está como era antes. Isso não é escolha sua
function indBack(rows, mem) {
  const L = rows.flatMap(r => { const M = mem[r.uid] || {}; const b = M.b || M.u || {}; return IND_F.filter(f => r[f] && b[f] != null && b[f] !== (M.f || {})[f]).map(f => indKey(r, f) === b[f]); });
  return L.length > 2 && L.filter(Boolean).length >= L.length * 0.9;
}
// Compara com o FM: o que muda, e o que fica porque foi escolha sua
function indPlan(rows, mem) {
  const re = (mem.auto || {}).re || indBack(rows, mem);
  // time principal e times de base (Sub-20): os da base treinam para a vaga da posição deles na sua tática
  const tac = (((S.tactic || {}).tactic) || {}).players || [], sq = [...squadPrepared(), ...(S.youth || [])], top = Math.max(0, ...squadPrepared().map(p => p.minutes || 0));
  return rows.map(row => {
    const p = sq.find(x => String(x.uid) === row.uid); if (!p || IND_F.some(f => !row[f] || !row[f].k)) return null;
    const M = mem[row.uid] || {}, f0 = M.f || {}, man = new Set(M.m || []), W = indWant(row, p, tac, top), F = {};
    for (const f of IND_F) {
      const now = indKey(row, f), w = W[f];
      // mudou depois que o Radar aplicou: foi você. Na primeira vez, intensidade fora do Automático também é escolha sua
      if (f0[f] != null ? f0[f] !== now : f === "intensity" && now !== "-1") man.add(f);
      if ((w && w[0] === now) || (re && (M.b || M.u || {})[f] === now && f0[f] !== now)) man.delete(f);
      F[f] = { now, want: w && row[f].can ? w[0] : now, why: w ? w[1] : "", top: w && w[2], man: man.has(f) };
      F[f].chg = !F[f].man && F[f].want !== now;
    }
    return { row, p, F };
  }).filter(Boolean);
}
const indJobs = plan => (plan || []).flatMap(x => IND_F.filter(f => x.F[f].chg).map(f => ({ uid: x.row.uid, f, k: x.F[f].want, was: x.F[f].now })));

const indUndoList = mem => Object.entries(mem).filter(([uid, m]) => uid !== "auto" && m && m.u && m.ud === (mem.auto || {}).ud).flatMap(([uid, m]) => Object.entries(m.u).map(([f, k]) => ({ uid, f, k })));
const indKv = (k, v) => fetch(`/api/kv/indiv/set/${encodeURIComponent(k)}/${encodeURIComponent(v == null ? "" : JSON.stringify(v))}`, { headers: { "X-Radar": "1" } }).catch(() => null);
const indOn = () => ((S.indMem || {}).auto || {}).on === 1;   // a pessoa liga uma vez; daí em diante vai sozinho
const indBusy = () => !!S.indRun;
async function indWaitRun(id0, ms) {
  for (const t = Date.now(); Date.now() - t < ms;) { await tmWait(400); const x = await getJson("/api/train/indiv").catch(() => null); if (x && x.id !== id0 && x.state !== "lendo") return x; }
  return null;
}
async function indRead() {
  S.indMem = await getJson("/api/kv/indiv").catch(() => S.indMem || {});
  const a = await getJson("/api/train/indiv").catch(() => null); if (!a || (a.idle >= 0 && a.idle < 6000)) return false;   // outra janela do Radar acabou de aplicar
  const r = await tmPost("/api/train/indiv/read"); if (!r || !r.ok) return false;
  const x = await indWaitRun(a.id, 15000); if (!x || !(x.rows || []).length || x.state === "erro") return false;
  S.ind = x.rows; S.indAt = x.at; S.indSave = S.status.gameDate; return true;
}
async function indSend(jobs) {
  const ok = [];
  for (let i = 0; i < jobs.length; i += 50) {
    const part = jobs.slice(i, i + 50), a = await getJson("/api/train/indiv").catch(() => null); if (!a) break;
    const r = await tmPost("/api/train/indiv/apply/" + encodeURIComponent(part.map(j => `${j.uid}:${j.f}:${j.k}`).join("|"))); if (!r || !r.ok) break;
    const x = await indWaitRun(a.id, 20000 + part.length * 2600); if (!x) break;
    S.ind = x.rows; S.indAt = x.at; S.indLog = x.log || [];
    for (const j of part) { const row = x.rows.find(q => q.uid === j.uid); if (row && indKey(row, j.f) === j.k) ok.push(j); }
    if (x.state === "erro") break;
  }
  return ok;
}
// Roda uma vez por dia do save (ou quando o elenco muda). undo = volta ao que estava antes da última aplicação
async function indRun(undo = false) {
  if (indBusy() || S.status.live || tmBusy()) return;
  S.indRun = 1; if (S.page === "treino") render();
  try {
    if (!await indRead()) { S.indErr = "O FM não entregou o treino individual agora. O Radar tenta de novo sozinho."; return; }
    S.indErr = null;
    const mem = S.indMem, rows0 = S.ind, plan = indPlan(rows0, mem);
    const jobs = undo ? indUndoList(mem).filter(j => { const r = rows0.find(q => q.uid === j.uid), f = ((mem[j.uid] || {}).f || {})[j.f]; return r && indKey(r, j.f) !== j.k && (f == null || f === indKey(r, j.f)); }) : indJobs(plan);
    // o "Desfazer" é guardado antes de mandar: se o FM ou o Radar fechar no meio, ele não se perde
    const day = S.status.gameDate;
    if (!undo && jobs.length) {
      for (const uid of new Set(jobs.map(j => j.uid))) { const o = mem[uid] || {}, u = o.ud === day ? { ...o.u } : {}, b = { ...(o.b || o.u) }; for (const j of jobs) if (j.uid === uid) { if (u[j.f] == null) u[j.f] = j.was; b[j.f] = j.was; } mem[uid] = { ...o, u, b, ud: day }; await indKv(uid, mem[uid]); }
      mem.auto = { ...(mem.auto || {}), ud: day, re: (mem.auto || {}).re || indBack(rows0, mem) ? 1 : 0 }; await indKv("auto", mem.auto);
    }
    const ok = jobs.length ? await indSend(jobs) : [];
    for (const x of plan) {
      const uid = x.row.uid, o = mem[uid] || {}, mine = ok.filter(j => j.uid === uid), n = { f: { ...(o.f || {}) }, m: IND_F.filter(f => x.F[f].man), u: undo ? {} : o.u || {}, b: undo ? {} : o.b || o.u || {}, ud: o.ud };
      for (const f of IND_F) if (!x.F[f].man) n.f[f] = x.F[f].now;
      for (const j of mine) n.f[j.f] = j.k;
      if (JSON.stringify(n) !== JSON.stringify(o)) { mem[uid] = n; await indKv(uid, n); }
    }
    S.indSeen = Date.now(); const A0 = mem.auto || {}, idle = !jobs.length && A0.day === day;
    mem.auto = { ...A0, re: 0, ...(undo ? { on: 0 } : {}), day, sq: indSq(), at: S.indAt, n: idle ? A0.n : ok.length, bad: idle ? A0.bad : jobs.length - ok.length }; await indKv("auto", mem.auto);
    const big = ok.filter(j => j.f !== "intensity");
    if (!undo && big.length) lvOverlay("Treino individual ajustado", `${(n => `${n} ${n === 1 ? "jogador" : "jogadores"}`)(new Set(big.map(j => j.uid)).size)}: foco e funções da sua tática.`, "good", myClubUid() ? `club.${myClubUid()}` : "");
  } catch (e) { console.warn("treino individual", e); S.indErr = "Algo falhou ao ajustar o treino individual."; }
  finally { S.indRun = 0; S.indNext = Date.now() + 120000; render(); }
}
const indSq = () => [...(S.squad || []), ...(S.youth || [])].map(p => p.uid).sort().join("").split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
async function indTick() {
  if (indBusy() || S.status.live || S.status.phase !== "pronto" || !(S.squad || []).length || !S.tactic || tmBusy() || !saveCalm() || Date.now() < (S.indNext || 0)) return;
  if (!S.indMem) { S.indNext = Date.now() + 8000; S.indMem = await getJson("/api/kv/indiv").catch(() => null); if (S.page === "treino") render(); return; }
  const a = S.indMem.auto || {};
  if (indOn() && (Date.now() - (S.indSeen || 0) > 600000 || a.day !== S.status.gameDate || a.sq !== indSq())) indRun();
  else if (S.page === "treino" && (!S.ind || S.indSave !== S.status.gameDate)) { S.indNext = Date.now() + 30000; if (await indRead()) render(); }
}

function indivCard() {
  const plan = S.ind ? indPlan(S.ind, S.indMem || {}) : [], A = (S.indMem || {}).auto || {}, n = indJobs(plan).length, undo = indUndoList(S.indMem || {}).length;
  const rate = x => parseFloat(String(x.row.rating).replace(",", ".")) || 0, by = plan.filter(x => rate(x)).sort((a, b) => rate(b) - rate(a));
  const up = by.filter(x => rate(x) >= 8).slice(0, 4), down = by.filter(x => rate(x) < 6).reverse().slice(0, 4), nm = L => L.map(x => `${esc(shortName(x.p.name))} <b>${nf(rate(x), 1)}</b>`).join(", ");
  const val = (x, f, label) => { const v = x.F[f], to = indTxt(f, indName(x.row, f, v.want)), from = indTxt(f, indName(x.row, f, v.now));
    return `<div class="in-v${v.chg ? " chg" : ""}" title="${esc(v.man ? "Você mudou no FM. O Radar não mexe." : v.why ? `${to}: ${v.why}.` : to)}">${f === "focus" ? vtile(VI_FOCUS[v.man ? v.now : v.want] || "ball", "c-dev") : f === "intensity" ? gauge(v.man ? v.now : v.want) : f === "cpb" ? posPitch(+String(v.man ? v.now : v.want).split(".")[0]) : vtile("shield", "", "sm")}<div><small>${label}</small><b>${esc(v.man ? from : to)}</b>
      ${v.man ? `<button class="linklike" data-indfree="${x.row.uid}.${f}">sua escolha · devolver ao Radar</button>` : v.chg ? `<span>no FM: ${esc(from)}</span>` : f === "focus" && v.top ? v.top.map(a => vmeter(ATTR_PT[a], attr(x.p, a))).join("") : ""}</div></div>`; };
  const order = ["GOL", "ZAG", "LAT", "VOL", "MC", "MEI", "PON", "CA"];
  return `<div class="card-plain in-card"><div class="xi-top"><h2 class="card-title">Treino individual</h2>
      <label class="tm-auto"><input type="checkbox" data-indauto${indOn() ? " checked" : ""}${S.indMem ? "" : " disabled"}><span><b>Automático</b><small>${!S.indMem ? "Carregando…" : indOn() ? "O Radar cuida sozinho, direto no save" : "Desligado: nada muda no save"}</small></span></label></div>
    <p class="in-st">${indBusy() ? "Conferindo o treino de cada jogador no FM…" : S.status.live ? "Pausado durante a partida." : S.indErr ? esc(S.indErr) : !plan.length ? "Lendo o treino individual do FM…" : indOn() ? n ? `${n} ${n === 1 ? "ajuste" : "ajustes"} a caminho.` : `Tudo em dia. Conferido em ${esc(A.day || S.status.gameDate || "")} do save${A.n ? `, com ${A.n} ${A.n === 1 ? "ajuste" : "ajustes"}` : ""}.${A.bad ? ` ${A.bad} o FM não aceitou.` : ""}` : `${n} ${n === 1 ? "ajuste sugerido" : "ajustes sugeridos"}. Ligue o Automático para o Radar aplicar.`}
      ${undo && !indBusy() && !S.status.live ? ` <button class="linklike" data-indundo>Desfazer o último ajuste (${undo})</button>` : ""}</p>
    ${up.length || down.length ? `<div class="in-talk">${up.length ? `<span class="good">${vic("up")}Elogie o treino de ${nm(up)}</span>` : ""}${down.length ? `<span class="bad">${vic("alert")}Cobre ${nm(down)}</span>` : ""}</div>` : ""}
    ${[["", plan.filter(x => !x.row.team)], ...[...new Set(plan.map(x => x.row.team).filter(Boolean))].map(t => [t, plan.filter(x => x.row.team === t)])].filter(([, L]) => L.length).map(([t, L]) => `${t ? `<h3 class="in-team">${esc(t)} <small>${L.length} ${L.length === 1 ? "jogador" : "jogadores"} da base, treinando para a vaga da posição na sua tática</small></h3>` : ""}
    <div class="in-list">${L.sort((a, b) => order.indexOf(a.p.group) - order.indexOf(b.p.group) || (b.p.minutes || 0) - (a.p.minutes || 0)).map(x => `<div class="in-r">
      <button class="in-p" data-open="${x.p.idx}">${face(x.p, "sm")}<span><b>${esc(x.p.name)}</b><small>${esc(posShort(x.p.pos))} · ${x.p.age} anos</small></span></button>
      <span class="in-n${rate(x) >= 8 ? " good" : rate(x) && rate(x) < 6 ? " bad" : ""}" title="Classificação do treino no FM">${vring(rate(x) / 10, 42, rate(x) >= 8 ? "var(--green)" : rate(x) >= 6 ? "var(--amber)" : rate(x) ? "var(--red)" : "var(--line-2)", rate(x) ? nf(rate(x), 1) : "–")}</span>
      ${val(x, "focus", "Foco")}${val(x, "cpb", "Função CPB")}${val(x, "spb", "Função SPB")}${val(x, "intensity", "Intensidade")}</div>`).join("")}</div>`).join("")}
    <p class="note">O Radar confere a cada dia do save, no time principal e na base. O foco treina o que mais pesa na posição e está mais baixo; as funções seguem a sua tática; a intensidade só sai do Automático do FM para poupar ou acelerar alguém. Mudou algo à mão no FM, ele respeita.</p></div>`;
}
function indClick(t) {
  const au = t.closest("[data-indauto]"); if (au) { const A = S.indMem = S.indMem || {}; A.auto = { ...(A.auto || {}), on: au.checked ? 1 : 0, day: "" }; indKv("auto", A.auto); S.indNext = 0; render(); return true; }
  if (t.closest("[data-indundo]")) { if (confirm("Voltar o treino individual para o que estava antes do último ajuste? O Automático fica desligado.")) indRun(true); return true; }
  const fr = t.closest("[data-indfree]"); if (fr) { const [u, f] = fr.dataset.indfree.split("."), m = (S.indMem || {})[u] || {}, row = (S.ind || []).find(r => r.uid === u);
    if (row) { m.f = { ...(m.f || {}), [f]: indKey(row, f) }; m.m = (m.m || []).filter(x => x !== f); S.indMem[u] = m; indKv(u, m); if (S.indMem.auto) S.indMem.auto.day = ""; S.indNext = 0; render(); } return true; }
  return false;
}
