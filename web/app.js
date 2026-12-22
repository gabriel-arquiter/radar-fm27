// Radar FM27 · v2 — interface clara em cartões. Dados ao vivo do jogo via serviço local (127.0.0.1:8765).
"use strict";

// ---------- Perfis por posição (radar/conhecimento/analise-de-desempenho.md) ----------
// [campo, rótulo, peso, menor é melhor]
const PROFILES = {
  GOL: { name: "Goleiro", plural: "goleiros", short: "GOL", metrics: [
    ["ExpectedGoalsPreventedPer90", "Gols evitados/90", 3], ["TotalExpectedSavePercentage", "% defesas esperada", 2],
    ["PassCompletionPercentage", "% passes certos", 1], ["GoalMistakes", "Erros em gol", 1, true],
    ["PossessionLostPer90", "Perdas de posse/90", 0.5, true]] },
  ZAG: { name: "Zagueiro", plural: "zagueiros", short: "ZAG", metrics: [
    ["TacklesCompletedPer90", "Desarmes/90", 1.5], ["InterceptionsPer90", "Interceptações/90", 1.5],
    ["HeadersCompletedPer90", "Cabeceios ganhos/90", 1.5], ["ProgressivePassesPer90", "Passes progressivos/90", 1.5],
    ["TackleCompletionPercentage", "% desarmes certos", 1], ["HeaderCompletionPercentage", "% cabeceios ganhos", 1],
    ["PassCompletionPercentage", "% passes certos", 1], ["ClearancesPer90", "Cortes/90", 0.5],
    ["BlocksPer90", "Bloqueios/90", 0.5], ["PossessionLostPer90", "Perdas de posse/90", 0.5, true]] },
  LAT: { name: "Lateral", plural: "laterais", short: "LAT", metrics: [
    ["ProgressivePassesPer90", "Passes progressivos/90", 1.5], ["ExpectedAssistsPer90", "xA/90", 1.5],
    ["TacklesCompletedPer90", "Desarmes/90", 1], ["InterceptionsPer90", "Interceptações/90", 1],
    ["PressuresCompletedPer90", "Pressões certas/90", 1], ["CrossesCompletedPer90", "Cruzamentos certos/90", 1],
    ["KeyPassesPer90", "Passes decisivos/90", 1], ["DribblesMadePer90", "Dribles/90", 1],
    ["SprintsPer90", "Piques/90", 0.5], ["PossessionLostPer90", "Perdas de posse/90", 0.5, true]] },
  VOL: { name: "Volante", plural: "volantes", short: "VOL", metrics: [
    ["InterceptionsPer90", "Interceptações/90", 1.5], ["TacklesCompletedPer90", "Desarmes/90", 1.5],
    ["PossessionWonPer90", "Posses ganhas/90", 1.5], ["ProgressivePassesPer90", "Passes progressivos/90", 1.5],
    ["TackleCompletionPercentage", "% desarmes certos", 1], ["PressuresCompletedPer90", "Pressões certas/90", 1],
    ["PassCompletionPercentage", "% passes certos", 1], ["HeadersCompletedPer90", "Cabeceios ganhos/90", 0.5],
    ["PossessionLostPer90", "Perdas de posse/90", 1, true]] },
  MC: { name: "Meio-campo", plural: "meio-campistas", short: "MC", metrics: [
    ["ProgressivePassesPer90", "Passes progressivos/90", 1.5], ["KeyPassesPer90", "Passes decisivos/90", 1],
    ["PossessionWonPer90", "Posses ganhas/90", 1], ["PressuresCompletedPer90", "Pressões certas/90", 1],
    ["ExpectedAssistsPer90", "xA/90", 1], ["NonPenaltyExpectedGoalsPer90", "npxG/90", 1],
    ["TacklesCompletedPer90", "Desarmes/90", 1], ["InterceptionsPer90", "Interceptações/90", 1],
    ["DistanceRanPer90", "Distância/90", 0.5], ["PossessionLostPer90", "Perdas de posse/90", 0.5, true]] },
  MEI: { name: "Meia ofensivo", plural: "meias ofensivos", short: "MEI", metrics: [
    ["ExpectedAssistsPer90", "xA/90", 2], ["KeyPassesPer90", "Passes decisivos/90", 1.5],
    ["ChancesCreatedPer90", "Chances criadas/90", 1.5], ["NonPenaltyExpectedGoalsPer90", "npxG/90", 1.5],
    ["ProgressivePassesPer90", "Passes progressivos/90", 1], ["DribblesMadePer90", "Dribles/90", 1],
    ["ShotsPer90", "Chutes/90", 0.5], ["PressuresCompletedPer90", "Pressões certas/90", 0.5],
    ["PossessionLostPer90", "Perdas de posse/90", 0.5, true]] },
  PON: { name: "Ponta", plural: "pontas", short: "PON", metrics: [
    ["NonPenaltyExpectedGoalsPer90", "npxG/90", 2], ["ExpectedAssistsPer90", "xA/90", 1.5],
    ["DribblesMadePer90", "Dribles/90", 1.5], ["ShotsPer90", "Chutes/90", 1], ["ExpectedGoalsPerShot", "xG por chute", 1],
    ["ChancesCreatedPer90", "Chances criadas/90", 1], ["CrossesCompletedPer90", "Cruzamentos certos/90", 0.5],
    ["SprintsPer90", "Piques/90", 0.5], ["PossessionLostPer90", "Perdas de posse/90", 0.5, true]] },
  CA: { name: "Centroavante", plural: "centroavantes", short: "CA", metrics: [
    ["NonPenaltyExpectedGoalsPer90", "npxG/90", 3], ["ShotsPer90", "Chutes/90", 1.5], ["ExpectedAssistsPer90", "xA/90", 1],
    ["HeadersCompletedPer90", "Cabeceios ganhos/90", 1], ["ExpectedGoalsPerShot", "xG por chute", 1],
    ["GoalsPer90", "Gols/90", 1], ["PressuresCompletedPer90", "Pressões certas/90", 1],
    ["HeaderCompletionPercentage", "% cabeceios ganhos", 0.5], ["PossessionLostPer90", "Perdas de posse/90", 0.5, true]] },
};
const GROUP_ORDER = ["GOL", "ZAG", "LAT", "VOL", "MC", "MEI", "PON", "CA"];

const PAGES = {
  inicio: { thin: "Hoje no", bold: "Radar" },
  moneyball: { thin: "Ranking", bold: "da posição", lead: p => `${p.plural[0].toUpperCase() + p.plural.slice(1)} ranqueados pelo que fizeram na temporada, contra a mesma posição.` },
  contratos: { thin: "Fim de", bold: "contrato", lead: () => `Contratos que terminam até ${fmtDate(contractCutoff())} (6 meses): dá para oferecer pré-contrato.` },
  jovens: { thin: "Jovens", bold: "promessas", lead: p => `Até 21 anos, avaliados contra todos os ${p.plural}.` },
  observados: { thin: "Seus", bold: "observados", lead: () => "Jogadores que você marcou para acompanhar." },
  elenco: { thin: "Seu", bold: "time" },
  adversario: { thin: "Próximo", bold: "adversário" },
  treino: { thin: "Treino do", bold: "mês" },
  condicao: { thin: "Condição e", bold: "carga" },
  evolucao: { thin: "Evolução do", bold: "elenco" },
  base: { thin: "Base e", bold: "jovens", lead: () => "Sub-20 e quem tem até 23 anos no principal: onde cada um vai estar em 6 e 12 meses e o que fazer com ele agora." },
  academia: { thin: "Radar", bold: "Academia" },
  financeiro: { thin: "Dinheiro do", bold: "clube" },
  criador: { thin: "Radar", bold: "Criador" },
  jornal: { thin: "Jornal do", bold: "clube" },
  recomendados: { thin: "Quem", bold: "contratar" },
  minutagem: { thin: "Rodízio e", bold: "minutagem" },
  partidas: { thin: "Análise das", bold: "partidas" },
  aovivo: { thin: "Jogo", bold: "ao vivo" },
  painel: { thin: "Painel", bold: "ao vivo" },
  proximo: { thin: "Próximo", bold: "jogo" },
  olheiro: { thin: "Peça ao", bold: "olheiro" },
  liga: { thin: "Você contra", bold: "a liga" },
  mercado: { thin: "Plano de", bold: "mercado" },
  emprestimos: { thin: "Reforços por", bold: "empréstimo", lead: () => "Jogadores que melhoram o seu time, de clubes que liberam por empréstimo, com o salário contra a folha livre. Quem precisa de reforço vem primeiro." },
  financas: { thin: "Folha e", bold: "contratos" },
  decisoes: { thin: "Decisões do", bold: "elenco" },
  datahub: { thin: "Data", bold: "Hub" },
};
const MB_TABS = [["mercado", "Plano de mercado"], ["recomendados", "Recomendados"], ["emprestimos", "Empréstimos"], ["olheiro", "Olheiro"], ["moneyball", "Ranking"], ["contratos", "Fim de contrato"], ["jovens", "Jovens"], ["observados", "Observados"]];

// ---------- Utilidades ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const group3 = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
// nota do FM: sempre uma casa (7,0)
const r1 = v => v == null || Number.isNaN(+v) ? "–" : (+v).toFixed(1).replace(".", ",");
function nf(v, d = 2) {
  if (v == null || Number.isNaN(+v)) return "–";
  let s = (+v).toFixed(d);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  const [i, f] = s.split(".");
  return group3(i) + (f ? "," + f : "");
}
// Métrica com casas fixas (alinha 0,60 com 0,46); porcentagens com 1 casa.
function fm(key, v) {
  if (v == null || Number.isNaN(+v)) return "–";
  const d = /Percentage/.test(key) ? 1 : /Mistakes/.test(key) ? 0 : 2;
  const [i, f] = (+v).toFixed(d).split(".");
  return group3(i) + (f ? "," + f : "");
}
// Dinheiro: o FM guarda salário em libras por semana; a tela do jogo mostra na moeda e no período do usuário
// (ex.: "8,5m R$ p/m" = R$ 8,5 mil por mês). A conversão sai do próprio elenco (texto do jogo ÷ valor interno).
function moneyCfg() {
  if (S._mc && S._mc.sqRef === S.squad) return S._mc;   // só recalcula quando o elenco é relido
  const sq = (S.squad || []).filter(p => p.wage > 0 && p.wageText).sort((a, b) => b.wage - a.wage)[0];
  const key = sq ? sq.wage + "|" + sq.wageText : "";
  if (S._mc && S._mc.key === key) { S._mc.sqRef = S.squad; return S._mc; }
  let c = { rate: 1, sym: "£", per: "sem.", weeks: 1, key };
  if (sq) {
    const t = sq.wageText.replace(/[\u00a0\u202f\u2009\ufffd]/g, " ");
    const m = /([\d.,]+)\s*(mil|mi|m|M|k)?\s*(.*?)\s*p\/\s*(\w)/.exec(t);
    if (m) {
      const n = parseFloat(m[1].replace(/\./g, "").replace(",", ".")) * ({ m: 1e3, mil: 1e3, k: 1e3, M: 1e6, mi: 1e6 }[m[2]] || 1);
      const weeks = { m: 52 / 12, s: 1, a: 52 }[m[4]] || 1;
      c = { rate: n / (sq.wage * weeks), sym: (m[3] || "").trim() || "£", per: { m: "mês", s: "sem.", a: "ano" }[m[4]] || "sem.", weeks, key };
    }
  }
  c.sqRef = S.squad;
  S._mc = c;
  return c;
}
const moneyK = () => { const c = moneyCfg(); return c.rate * c.weeks; };          // libras/semana -> moeda/período
function moneyNum(a) {
  if (a == null || isNaN(a)) return "–";
  return a >= 1e6 ? `${nf(a / 1e6, a >= 1e8 ? 0 : 1)} mi` : a >= 1e4 ? `${nint(a / 1e3)} mil` : a >= 1e3 ? `${nf(a / 1e3, 1)} mil` : nint(a);
}
// salário (interno) formatado: "R$ 8,5 mil/mês"
const money = (w, per = true) => { const c = moneyCfg(); return `${c.sym} ${moneyNum((w || 0) * c.rate * c.weeks)}${per ? `/${c.per}` : ""}`; };
const moneyYear = w => { const c = moneyCfg(); return `${c.sym} ${moneyNum((w || 0) * c.rate * 52)}/ano`; };
const moneyPer = () => moneyCfg().per;
// Valor de mercado: o FM mostra uma faixa ("5m R$ - 60m R$"); o número interno não é dinheiro. Usa o meio da faixa.
function valueMid(t) {
  if (!t) return null;
  const vals = [...String(t).replace(/[\u00a0\u202f]/g, " ").matchAll(/([\d.,]+)\s*(mil|mi|m|M|k|B|b)?/g)].map(m => {
    const n = parseFloat(m[1].replace(/\./g, "").replace(",", "."));
    return n * ({ m: 1e3, mil: 1e3, k: 1e3, M: 1e6, mi: 1e6, B: 1e9, b: 1e9 }[m[2]] || 1);
  }).filter(n => !isNaN(n));
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
const moneyAmt = a => `${moneyCfg().sym} ${moneyNum(a)}`;   // valor já na moeda do jogador
// número grande dos cartões: moeda e unidade pequenas, sem quebrar linha
function moneyKpi(a) {
  const t = moneyNum(a), m = /^(.*?)([  ]mil|[  ]mi)?$/.exec(t);
  return `<span class="kv"><span class="kv-cur">${esc(moneyCfg().sym)}</span>${m[1]}${m[2] ? `<span class="kv-u">${m[2]}</span>` : ""}</span>`;
}
const moneyAdj = () => ({ "mês": "mensal", "sem.": "semanal", "ano": "anual" }[moneyCfg().per] || "");

const nint = v => v == null || Number.isNaN(+v) ? "–" : group3(String(Math.round(v)));
const parseDate = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s || ""); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; };
// Data do jogo (status) e cortes de contrato: pré-contrato vale nos últimos 6 meses.
// Leitura da liga pela metade (o FM ocupado, nas férias, devolve jogos sem os times e a tabela vazia): o que já foi lido fica
function leagueMerge(old, nw) {
  if (!nw) return old; if (!old) return nw;
  const fx = (nw.fixtures || []).map(f => { if (f.home || f.away) return f; const o = (old.fixtures || []).find(x => x.day === f.day && x.comp === f.comp && (x.home || x.away)); return o ? { ...f, home: o.home, away: o.away, homeUid: o.homeUid, awayUid: o.awayUid, homeRep: o.homeRep, awayRep: o.awayRep } : f; });
  const keepT = !(nw.table || []).length && (old.table || []).length;
  return { ...nw, fixtures: fx, ...(keepT ? { table: old.table, zones: old.zones, tableDone: old.tableDone, tableComp: old.tableComp, tableStage: old.tableStage, position: nw.position ?? old.position } : {}) };
}
const gameDay = () => parseDate(S.status && S.status.gameDate) || new Date();
const plusMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };
const contractCutoff = () => plusMonths(gameDay(), 6);
const fmtDate = d => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
const pctColor = p => p >= 80 ? "var(--green)" : p >= 60 ? "var(--lime)" : p >= 40 ? "var(--amber)" : "var(--red)";
const posShort = pos => (pos || "").split(",")[0].trim();
const POS_SIGLA = new Set(["CA", "MC", "GOL", "LAT", "ZAG", "VOL", "MEI", "PON"]);
const initials = n => { const w = String(n || "?").trim().split(/\s+/).filter(Boolean), s = w.map(x => x[0]).slice(0, 2).join("").toUpperCase(); return POS_SIGLA.has(s) ? (w[w.length - 1] || "?").slice(0, 2) : s; };
// Rosto do facepack e escudo do clube, servidos pelo Radar a partir da pasta de gráficos do FM.
// rostos que o FM não tem: guardados para não pedir de novo a cada atualização
const NOFACE = window.NOFACE = new Set();
const face = (p, cls = "") => `<span class="face ${cls}"><span class="ini">${esc(initials(p.name))}</span>${p.uid && !NOFACE.has(+p.uid) ? `<img src="/img/face/${p.uid}" alt="" loading="lazy" onerror="NOFACE.add(${+p.uid});this.remove()">` : ""}</span>`;
const crest = (uid, cls = "") => uid ? `<img class="crest ${cls}" src="/img/club/${uid}" alt="" loading="lazy" onerror="this.remove()">` : "";
// Escudo do seu clube: vem do elenco; se a leitura do elenco vier sem o clube, usa as partidas,
// o calendário (pelo nome do clube) e por fim o último valor visto neste save
const myClubUid = () => {
  const club = S.status.club || "", key = `radar.clubUid.${club}`;
  let u = (S.squad.find(p => p.clubUid) || {}).clubUid;
  if (!u) { const m = (S.matches || []).find(m => m.mine && m[m.mine + "Uid"]); if (m) u = m[m.mine + "Uid"]; }
  if (!u && club) { const f = ((S.league || {}).fixtures || []).find(f => f.home === club || f.away === club); if (f) u = f.home === club ? f.homeUid : f.awayUid; }
  if (u) { if (club && S._clubUidSaved !== u) { S._clubUidSaved = u; try { localStorage.setItem(key, String(u)); } catch { } } return u; }
  const c = club ? +localStorage.getItem(key) : 0; return c || undefined;
};
const roleOf = p => p.role && !/observa/i.test(p.role) ? p.role : "";

function groupOf(pos) {
  const p = posShort(pos);
  if (!p) return null;
  if (p.startsWith("GR")) return "GOL";
  // a primeira função vale: "D/DA (E)" → D pela esquerda; "M/MO (C)" → M central
  const m = /^([A-Z]+)(?:\/[A-Z]+)*\s*(?:\(([A-Z]+)\))?/.exec(p);
  if (!m) return null;
  const r = m[1], c = (m[2] || "C") === "C";
  if (r === "D") return c ? "ZAG" : "LAT";
  if (r === "DA" || r === "DL") return "LAT";
  if (r === "MD") return "VOL";
  if (r === "M") return c ? "MC" : "PON";
  if (r === "MO") return c ? "MEI" : "PON";
  if (r === "PL") return "CA";
  return null;
}
const hasFull = r => ((r.ProgressivePassesPer90 || 0) + (r.PressuresCompletedPer90 || 0) +
  (r.InterceptionsPer90 || 0) + (r.KeyPassesPer90 || 0) + (r.PossessionLostPer90 || 0)) > 0;

// ---------- Estado ----------
const saved = JSON.parse(localStorage.getItem("radar.v2") || "{}");
// última aplicação de treino (para o "Desfazer" depois de recarregar); só vale para o mesmo clube
const savedUndo = (() => { try { return JSON.parse(localStorage.getItem("radar.trainUndo") || "null"); } catch { return null; } })();
const S = {
  players: [], byIdx: new Map(), squad: [], status: {}, loadedAt: -1, online: false, everOnline: false,
  page: "inicio", view: saved.view || "cards", sort: "score", pageNo: 0,
  sel: null, animSel: null, ref: null, formation: saved.formation || "4-3-3", tab: "h2h", list: [], listKey: "",
  watch: new Set(saved.watch || []), hidden: new Set(saved.hidden || []),
  f: Object.assign({ profile: "CA", min: 900, ageMin: 16, ageMax: 33, wage: "", div: "", nation: "", full: true, hideMine: true, real: true, home: true, q: "" }, saved.f || {}),
};
const persist = () => localStorage.setItem("radar.v2", JSON.stringify({ view: S.view, formation: S.formation, hub: S.hub, watch: [...S.watch], hidden: [...S.hidden], f: { ...S.f, q: "" } }));
const keyOf = p => p.uid || p.idx;

// ---------- Conexão ----------
// erro de digitação que vem do próprio texto do FM
const fixRole = r => !r || /observa/i.test(r) ? null : String(r).replace(/Conteção/g, "Contenção");
async function getJson(url) { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(r.status); return r.json(); }

// treino automático: com várias telas abertas, só uma cuida dele (a vez passa para outra se ela fechar)
async function autoTurn() {
  if (Date.now() - (S.turnAt || 0) < 15000) return S.turnOk;
  S.turnAt = Date.now(); return S.turnOk = await radarClaim("treino-auto", 90, LV_ME);
}
async function poll() {
  try {
    S.status = await getJson("/api/status");
    if (S.status.next && S.status.next.competition) S.status.next.competition = compPt(S.status.next.competition);
    S.polled = true;
    const was = S.online; S.online = S.everOnline = true;
    renderLive();
    const st = S.status, grew = st.loaded - S.loadedAt;
    // Radar atualizado (arquivos da página mudaram): recarrega para não ficar com a versão velha
    if (st.webv) { if (S.webv && st.webv !== S.webv && !document.querySelector("input:focus")) { location.reload(); return; } S.webv = st.webv; }
    if (!was) render();
    try { if (!/[?&]selftest=/.test(location.search) && await autoTurn()) { tmAutoTick().catch(() => {}); indTick().catch(() => {}); } } catch (e) { console.warn("treino automático", e); }
    const revChanged = st.rev != null && st.rev !== S.rev && st.phase === "pronto";
    if (S.loadedAt < 0 || (st.phase === "pronto" && grew !== 0) || grew > 8000 || revChanged) { S.rev = st.rev; S.squadRev = st.squadRev; await loadData(); }
    // elenco relido (novo dia no jogo): recarrega só elenco e adversário
    else if (st.squadRev != null && S.squadRev != null && st.squadRev !== S.squadRev) { S.squadRev = st.squadRev; await loadSquad(); }
    if (st.youthRev != null && st.youthRev !== S.youthRev) { S.youthRev = st.youthRev; loadYouth(); }
    // calendário e tabela relidos
    // partida ao vivo: a navegação acende e a tela Ao vivo se refaz a cada leitura (2 s)
    document.getElementById("navLive")?.classList.toggle("is-live", !!st.live);
    if (st.liveRev != null && st.liveRev !== S.liveRev && (st.live || S.page === "aovivo" || S.page === "painel" || (S._lvMatch && S._lvEnd !== S._lvMatch))) { S.liveRev = st.liveRev; S.live = await getJson("/api/live").catch(() => S.live); try { lvAlertFrom(S.live); } catch { } try { remLive(S.live); } catch { } if (["aovivo", "painel", "inicio", "proximo"].includes(S.page) && !document.querySelector(".sheet.open")) render(); }
    if (st.tacticRev != null && st.tacticRev !== S.tacticRev) { S.tacticRev = st.tacticRev; S.tactic = await getJson("/api/tactic").catch(() => S.tactic); render(); }
    if (st.loanRev != null && st.loanRev !== S.loanRevSeen && (S.loanRows || S.page === "emprestimos")) { await lnLoad(); if (S.page === "emprestimos") render(); }
    if (st.leagueRev != null && st.leagueRev !== S.leagueRev) { S.leagueRev = st.leagueRev; S.league = leagueMerge(S.league, await getJson("/api/league").catch(() => null)); hsMark("league"); render(); }
    // partida nova lida
    if (st.matchRev != null && st.matchRev !== S.matchRev) {
      const first = S.matchRev == null; S.matchRev = st.matchRev;
      if (!first) { S.matches = cleanMatches(await getJson("/api/matches").catch(() => S.matchesRaw || S.matches)); if (S.mt) S.mt.i = 0; render(); }
    }
  } catch {
    const was = S.online; S.online = false; S._calmDay = null; const first = !S.polled; S.polled = true; renderLive();
    if (first) render();
    if (was) render();
  }
  setTimeout(poll, 2000);
}

async function loadData() {
  if (S.loading) return;
  S.loading = true;
  try {
    // 1) elenco, adversário, histórico e partidas (pequenos): as telas do time aparecem na hora
    const [squad, opp, hist, matches] = await Promise.all([getJson("/api/squad"), getJson("/api/opponent").catch(() => ({ players: [] })),
      getJson("/api/history").catch(() => null), getJson("/api/matches").catch(() => [])]);
    S.oppRaw = opp.players || []; S.opp = oppFor(S.status.next);
    getJson("/api/train/status").then(t => { tmSetCal(t); if (S.trainCal && S.page === "treino") render(); }).catch(() => {});
    S.hist = hist;
    S.scoreFix = await getJson("/api/kv/placar").catch(() => S.scoreFix) || {};
    S.matches = cleanMatches(matches); hsMark("squad"); hsMark("matches");
    S.squad = sqRows(squad);
    loadYouth();
    if (!S.players.length) render();
    // 2) a base inteira (~30 MB)
    const data = await getJson("/api/players");
    S.loadedAt = S.status.loaded ?? data.rows.length;
    // Um "molde" com os campos fixos (o motor do navegador cria objetos do mesmo formato muito mais rápido):
    // 110 mil jogadores em ~60 ms, contra ~400 ms atribuindo campo a campo.
    const cols = data.cols, rows = data.rows, out = new Array(rows.length), posG = new Map(), endC = new Map(), valC = new Map();
    const Row = new Function("r", cols.map((c, i) => `this[${JSON.stringify(c)}] = r[${i}];`).join(" ") + " this.group = undefined; this.full = false; this.end = null; this.val = null;");
    for (let r = 0; r < rows.length; r++) {
      const p = new Row(rows[r]);
      let g = posG.get(p.pos); if (g === undefined) posG.set(p.pos, g = groupOf(p.pos));
      // datas e faixas de valor se repetem muito: cada texto é interpretado uma vez só
      let e = endC.get(p.contractEnd); if (e === undefined) endC.set(p.contractEnd, e = parseDate(p.contractEnd));
      let v = valC.get(p.valueText); if (v === undefined) valC.set(p.valueText, v = valueMid(p.valueText));
      p.group = g; p.full = hasFull(p); p.end = e; p.val = v;
      out[r] = p;
    }
    S.players = out;
    syncBase();
    S.byIdx = new Map(S.players.map(p => [p.idx, p]));
    scoreCache.clear(); teamCache.clear(); S._divs = null;   // a base mudou (releitura ou complemento)
    render();
    warmAll();
    // ?abrir=1 abre o primeiro jogador da lista atual (link direto e capturas de revisão)
    if (new URLSearchParams(location.search).get("abrir") === "1" && S.sel == null && S.list.length) { S.sel = S.list[0].idx; render(); }
  } finally { S.loading = false; }
}

// A base é uma foto: quem já está no seu elenco vale como seu (clube e contrato de hoje), e contrato que venceu antes
// do dia do save não diz nada (ele renovou, saiu ou parou): fica sem data até a próxima atualização do mercado.
function syncBase() {
  if (!S.players.length) return;
  const sq = new Map((S.squad || []).filter(p => p.uid).map(p => [p.uid, p])), today = gameDay(); let moved = false;
  for (const p of S.players) {
    const q = sq.get(p.uid);
    if (q && !q.nation && p.nation) q.nation = p.nation;
    if (q && !p.mine) { p.mine = true; p.club = q.club || S.status.club; p.clubUid = q.clubUid || p.clubUid; if (q.division) { p.division = q.division; p.divUid = q.divUid; } p.contractEnd = q.contractEnd; p.wage = q.wage; p.end = q.end; moved = true; }
    if (p.end && p.end < today && !q) { p.end = null; p.endOld = true; }
  }
  if (moved) { scoreCache.clear(); teamCache.clear(); S._divs = null; }
}
const endText = p => p.endOld ? "contrato a confirmar" : p.contractEnd && p.contractEnd !== "N/D" ? `até ${p.contractEnd}` : "contrato N/D";
async function loadSquad() {
  // o histórico é gravado logo depois da leitura do elenco
  const [squad, opp, hist] = await Promise.all([getJson("/api/squad"), getJson("/api/opponent").catch(() => ({ players: [] })), new Promise(r => setTimeout(r, 800)).then(() => getJson("/api/history")).catch(() => S.hist)]);
  S.hist = hist; hsMark("squad");
  S.oppRaw = opp.players || []; S.opp = oppFor(S.status.next);
  S.squad = sqRows(squad);
  syncBase();
  if (!document.querySelector(".sc-tip:not(.hidden)")) render();
}

// "01/12 20:48" (hora da última leitura da base) → "hoje, 20:48", "ontem, 20:48" ou "30/11, 20:48"
function baseWhen(t) {
  const m = /^(\d{2})\/(\d{2}) (\d{2}:\d{2})$/.exec(t || ""); if (!m) return t;
  const now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
  const same = d => +m[1] === d.getDate() && +m[2] === d.getMonth() + 1;
  return `${same(now) ? "hoje" : same(y) ? "ontem" : m[1] + "/" + m[2]}, ${m[3]}`;
}
function renderLive() {
  const st = S.status, live = $("live");
  const scanning = S.online && st.phase && st.phase !== "pronto" && !/aguardando|elenco lido|incompleta|^erro|partida/.test(st.phase);
  live.className = "live " + (!S.online ? "off" : scanning ? "busy" : "on");
  let t;
  if (!S.online) t = S.everOnline ? "jogo desconectado" : "procurando o FM27";
  else if (scanning) t = /\((\d+)\/(\d+)\)/.test(st.phase) ? `${/completando/.test(st.phase) ? "completando clubes" : "lendo estatísticas"} ${+RegExp.$2 ? Math.round(100 * RegExp.$1 / RegExp.$2) : 0}%` : "lendo a base…";
  // conectado ao FM = ao vivo (elenco, condição, adversário e partidas vêm do jogo na hora); a base de
  // estatísticas pode ter vindo do disco, e isso aparece só como a data dela
  // o selo mostra a ligação com o jogo e o dia do save, que anda junto com o FM; a hora da base fica na dica
  else t = st.live ? "jogo ao vivo" : `<span class="lt-c">FM conectado</span><span class="lt-s">FM</span>${st.gameDate ? ` · ${esc(st.gameDate)}` : ""}`;
  // o texto encolhe com a janela (CSS); o leitor de tela e a dica sempre recebem a frase inteira
  $("liveText").innerHTML = /</.test(t) ? t : esc(t);
  live.setAttribute("aria-label", $("liveText").textContent);
  live.classList.toggle("is-match", !!st.live); live.onclick = st.live ? () => { location.hash = "#aovivo"; } : null; live.setAttribute("role", st.live ? "link" : "status");
  $("live").title = !S.online ? "" : `Ligado ao FM27${st.gameDate ? `, no dia ${st.gameDate} do save` : ""}: elenco, condição, adversário, calendário e partidas atualizam sozinhos a cada dia que você avança.${st.lastScanEnd ? ` A base de jogadores foi atualizada ${baseWhen(st.lastScanEnd)}; clube, contrato e salário se atualizam sozinhos a cada 14 dias do save.` : ""}`;
  { const w = $("who"), h = st.club ? `<span class="av">${myClubUid() ? crest(myClubUid()) : esc((st.club || "?").slice(0, 2).toUpperCase())}</span><span class="who-t"><b>${esc(st.club)}</b></span>` : ""; if (w.dataset.h !== h) { w.dataset.h = h; w.innerHTML = h; } }
  $("who").title = st.club ? `${st.club}${st.manager ? ` · técnico: ${st.manager}` : ""}` : "";
  $("btnScan").disabled = !S.online || scanning;
  $("scanbar").classList.toggle("hidden", !scanning);
  const m = /\((\d+)\/(\d+)\)/.exec(st.phase || "");
  if (scanning) $("scanfill").style.width = m ? (100 * m[1] / m[2]).toFixed(1) + "%" : "10%";
  try { hsRender(); } catch { }
}

// ---------- Cálculo ----------
function percentileFn(values) {
  const s = Float64Array.from(values).sort(), n = s.length;
  return x => {
    if (!n) return 0;
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < x) lo = m + 1; else hi = m; }
    // fim dos empates por busca binária também (muitos jogadores com 0 numa métrica)
    let a = lo, b = n; while (a < b) { const m = (a + b) >> 1; if (s[m] <= x) a = m + 1; else b = m; }
    const eq = a;
    return ((lo + (eq - lo) / 2) / n) * 100;
  };
}

// Pontua todos do perfil contra a mesma posição. Custo-benefício vira percentil (0–100) no mesmo grupo.
const scoreCache = new Map();
// Índices da base (refeitos quando ela muda): jogadores por posição e por divisão.
function baseIndex() {
  if (S._idx && S._idx.at === S.loadedAt && S._idx.n === S.players.length) return S._idx;
  const byGroup = new Map(), byDiv = new Map();
  for (const p of S.players) {
    if (p.group) { let a = byGroup.get(p.group); if (!a) byGroup.set(p.group, a = []); a.push(p); }
    if (p.minutes > 0 && p.club && p.full) { const k = divKey(p); let a = byDiv.get(k); if (!a) byDiv.set(k, a = []); a.push(p); }
  }
  return S._idx = { at: S.loadedAt, n: S.players.length, byGroup, byDiv };
}
const playersOfGroup = g => baseIndex().byGroup.get(g) || [];
function scoreGroup(group, min, full) {
  const ck = `${group}|${min}|${full}|${S.loadedAt}`;
  if (scoreCache.has(ck)) return scoreCache.get(ck);
  const prof = PROFILES[group];
  // Cada cálculo trabalha em cópias leves (herdam os campos do jogador): uma régua não sobrescreve a outra.
  const base = playersOfGroup(group).filter(p => (p.minutes || 0) >= min && (!full || p.full)).map(p => Object.create(p));
  const rate = moneyCfg().rate;
  const fns = prof.metrics.map(([m]) => percentileFn(base.map(p => p[m] ?? 0)));
  for (const p of base) {
    let sum = 0, wsum = 0;
    p.pcts = prof.metrics.map(([m, , w, inv], i) => { let v = fns[i](p[m] ?? 0); if (inv) v = 100 - v; sum += v * w; wsum += w; return v; });
    p.score = sum / wsum; p.poolSize = base.length; p.scoredAs = group;
    // custo = salário do ano + um quarto do valor de mercado (convertido para a unidade interna)
    p.cost = Math.log10((p.wage || 0) * 52 + (p.val > 0 ? p.val / rate * 0.25 : 0) + 1000);
  }
  // Custo-benefício = quanto o jogador rende acima da média da sua faixa de custo
  // (10 faixas de salário na mesma posição), em percentil 0–100.
  const byCost = base.slice().sort((a, b) => a.cost - b.cost), bins = 10;
  for (let b = 0; b < bins; b++) {
    const part = byCost.slice(Math.floor(b * byCost.length / bins), Math.floor((b + 1) * byCost.length / bins));
    const mean = part.reduce((s, p) => s + p.score, 0) / (part.length || 1);
    for (const p of part) p.cbRaw = p.score - mean;
  }
  const cbFn = percentileFn(base.map(p => p.cbRaw));
  for (const p of base) p.cb = cbFn(p.cbRaw);
  scoreCache.set(ck, base);
  return base;
}

// Depois que a base chega, adianta em segundo plano (um pedaço por vez, entre os quadros) as contas
// das outras telas: rankings do Moneyball e do Mercado, divisões e times do Data Hub.
function warmAll() {
  const at = S.loadedAt, jobs = [];
  for (const g of GROUP_ORDER) jobs.push(() => scoreGroup(g, +S.f.min || 0, S.f.full), () => scoreGroup(g, 900, true), () => scoreGroup(g, 450, false));
  jobs.push(() => divisionsList());
  jobs.push(() => { const me = S.players.find(p => p.mine); if (me) teamsOf(divKey(me)); });
  const step = () => { if (S.loadedAt !== at) return; const j = jobs.shift(); if (!j) return; try { j(); } catch { } setTimeout(step, 0); };
  setTimeout(step, 50);
}
// Calcula as posições que faltam, uma por vez entre os quadros, e redesenha no fim (a tela não trava).
function warmGroups() {
  if (S._warming) return; S._warming = true;
  const todo = GROUP_ORDER.filter(g => !scoreCache.has(`${g}|${+S.f.min || 0}|${S.f.full}|${S.loadedAt}`));
  const step = () => {
    const g = todo.shift();
    if (g) { scoreGroup(g, +S.f.min || 0, S.f.full); setTimeout(step, 0); return; }
    S._warming = false;
    if (S.page === "inicio" && !document.querySelector(".sc-tip:not(.hidden)")) render();
  };
  setTimeout(step, 0);
}
// Logo depois de um jogo a leitura do elenco chega por alguns segundos sem país nem contrato: vale o que já se sabia
function sqRows(squad) {
  const old = new Map((S.squad || []).filter(p => p.uid).map(p => [p.uid, p]));
  return squad.map(q => { const o = old.get(q.uid), p = { ...q }; if (o) for (const k of ["nation", "contractEnd"]) if (!p[k] && o[k]) p[k] = o[k];
    return { ...p, bestRole: fixRole(p.bestRole), bestOop: fixRole(p.bestOop), group: groupOf(p.pos), end: parseDate(p.contractEnd), val: valueMid(p.valueText) }; });
}
// País do seu elenco (o mais comum entre os seus jogadores): contratar de lá não ocupa vaga de estrangeiro
function homeNation() {
  const c = {}; for (const p of S.squad || []) if (p.nation) c[p.nation] = (c[p.nation] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}
const fromHome = p => { const h = homeNation(); return !h || p.nation === h; };
// Teto realista de salário: o maior salário do seu elenco (o mesmo teto do Plano de mercado e do Time)
function realCap() { const top = Math.max(0, ...(S.squad || []).map(p => p.wage || 0)); return top > 0 ? top : 0; }
function listFor(page, f = S.f, sort = S.sort) {
  // Observados: todos os que você marcou, de qualquer posição (o filtro de perfil não esconde ninguém)
  const base = page === "observados" ? [...new Set(GROUP_ORDER.flatMap(g => scoreGroup(g, 0, false)))] : scoreGroup(f.profile, +f.min || 0, f.full);
  const q = (f.q || "").trim().toLowerCase(), div = f.div.trim().toLowerCase(), nat = f.nation.trim().toLowerCase();
  const wage = f.wage === "" ? Infinity : +f.wage / moneyK();   // filtro digitado na moeda do jogo, por período
  let list = base.filter(p =>
    (p.age ?? 0) >= +f.ageMin && (p.age ?? 99) <= +f.ageMax && (p.wage ?? 0) <= wage &&
    (!div || (p.division || "").toLowerCase().includes(div)) &&
    (!nat || (p.nation || "").toLowerCase().includes(nat)) &&
    (!f.hideMine || !p.mine) && (page === "observados" || !S.hidden.has(keyOf(p))) &&
    (!q || (p.name || "").toLowerCase().includes(q) || (p.club || "").toLowerCase().includes(q)));
  // "Cabe no orçamento" (padrão): salário até o maior do seu elenco; a lista mundial fica no botão "Referência mundial"
  if (f.real !== false && page !== "observados") { const cap = realCap(); if (cap) list = list.filter(p => (p.wage || 0) <= cap); }
  if (f.home !== false && page !== "observados" && !nat) list = list.filter(fromHome);
  if (page === "contratos") list = list.filter(p => p.end && p.end <= contractCutoff());
  if (page === "jovens") list = list.filter(p => (p.age ?? 99) <= 21);
  if (page === "observados") list = list.filter(p => S.watch.has(keyOf(p)));
  const by = { score: (a, b) => b.score - a.score, cb: (a, b) => b.cb - a.cb || a.cost - b.cost, age: (a, b) => a.age - b.age || b.score - a.score }[sort];
  return { base, list: list.sort(by) };
}

// ---------- Peças visuais ----------
function ring(score, size = 92, label = "", draw = false) {
  const r = size / 2 - 6, c = 2 * Math.PI * r, v = score == null ? 0 : Math.max(0, Math.min(100, score));
  const off = c * (1 - v / 100);
  return `<div class="ring-wrap" style="width:${size}px;height:${size}px">
    <svg class="ring" viewBox="0 0 ${size} ${size}" style="width:${size}px;height:${size}px" aria-hidden="true">
      <circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}"/>
      ${score == null ? "" : `<circle class="arc${draw ? " draw" : ""}" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" style="--full:${c.toFixed(1)}"/>`}
    </svg>
    <div class="ring-num">${score == null ? "–" : Math.round(score)}${label ? `<small>${label}</small>` : ""}</div></div>`;
}

function playerCard(p, i, opts = {}) {
  const prof = PROFILES[p.scoredAs || p.group];
  const soon = p.end && p.end <= contractCutoff();
  const watched = S.watch.has(keyOf(p));
  const top = prof && p.pcts ? prof.metrics.slice(0, 3).map((m, j) => `<span><b>${fm(m[0], p[m[0]])}</b>${esc(m[1].replace("/90", ""))}</span>`).join("") : "";
  return `<article class="pc${p.score == null ? " noscore" : ""}${opts.featured ? " featured" : ""}${S.sel === p.idx ? " sel" : ""}" data-idx="${p.idx}" tabindex="0" role="button" aria-label="${esc(p.name)}, índice ${p.score != null ? Math.round(p.score) : "sem jogos"}">
    ${opts.featured ? `<span class="feat-tag">${esc(opts.featured)}</span>` : ""}
    <div class="pc-head">
      <span class="face-wrap">${face(p)}<span class="badge-pos xs">${esc(prof ? prof.short : posShort(p.pos))}</span></span>
      <div style="min-width:0">
        <div class="pc-name">${esc(p.name)}</div>
        <div class="pc-sub">${opts.squad ? `${[posShort(p.pos), roleOf(p)].filter(Boolean).map(esc).join(" · ")}` : `${i != null ? `<span class="rank">#${i + 1}</span> · ` : ""}${crest(p.clubUid, "xs")}${esc(p.club || "Sem clube")} · ${esc(p.division || "")}`}</div>
      </div>
    </div>
    <div class="pc-acts">
      ${fmGo(p, "ic")}
      <button class="round sm${watched ? " on" : ""}" data-watch="${p.idx}" aria-label="${watched ? "Deixar de observar" : "Observar"}" title="${watched ? "Observando" : "Observar"}"><svg><use href="#i-star"/></svg></button>
      ${opts.noHide ? "" : `<button class="round sm" data-hide="${p.idx}" aria-label="Ocultar da lista" title="Ocultar da lista"><svg><use href="#i-close"/></svg></button>`}
    </div>
    <div class="chips">
      <span class="chip">${p.age ?? "–"} <small>anos</small></span>
      <span class="chip">${esc(p.nation || "–")}</span>
      <span class="chip">${p.wage > 0 ? `${money(p.wage, false)} <small>/${moneyPer()}</small>` : "sem salário"}</span>
      <span class="chip${soon ? " warn" : ""}">${esc(endText(p))}</span>
      ${opts.squad && p._lv && p._lv[p.group] != null ? `<span class="chip lv" style="--c:${lvColor(p._lv[p.group])}">nível <b>${lvText(p._lv[p.group])}</b></span>` : ""}
      ${(p.minutes || 0) > 0 ? `<span class="chip${p.minutes < 1350 ? " sample" : ""}">${nint(p.minutes)} <small>min</small></span>` : ""}
    </div>
    ${!opts.squad && p.pcts ? `<div class="whys">${scoutTags(p)}</div>` : ""}
    ${top ? `<div class="metrics-mini">${top}</div>` : ""}
    ${p.score != null ? ring(p.score, 92, "", opts.draw) : ""}
  </article>`;
}

function hero(page, extraLead) {
  const P = PAGES[page], prof = PROFILES[S.f.profile];
  const lead = extraLead ?? (P.lead ? P.lead(prof) : "");
  return `<h1>${P.thin}<b>${P.bold}</b></h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ""}`;
}

// Explicação dos indicadores: aparece no (i) ao lado do título (passar o mouse, tocar ou Tab).
const KPI_INFO = [
  [/^Jogadores lidos/, "Todos os jogadores com minutos na temporada que o Radar leu do seu save. Releia a base pelo botão de atualizar no topo."],
  [/avaliados$|^Avaliados na posição/, "Jogadores da posição com os minutos mínimos do filtro e estatística completa. Só eles entram no ranking."],
  [/^Índice 85|^Melhor índice/, "Índice Radar (0 a 100): média dos percentis do jogador nas métricas da posição, com pesos. 85 = melhor que 85% dos jogadores da posição. Não é a nota do FM (1 a 10)."],
  [/^Passam nos filtros/, "Quantos dos avaliados sobram depois dos filtros de idade, salário, liga, país e contrato."],
  [/^Com estatística/, "Jogadores do rival com 450 minutos ou mais na base. É com eles que o Radar mede quem parar e onde atacar."],
  [/^Atributos conhecidos/, "Quantos o seu olheiro já observou. Sem observação, os atributos aparecem como faixa ou ficam escondidos."],
  [/^Nível do time ideal/, "Média dos 11 do time ideal. Nível = média ponderada dos atributos-chave da posição, na escala de 1 a 20 do FM: 10 é mediano, 14 ou mais é muito bom."],
  [/^Próximo jogo/, "Dias até o próximo jogo no calendário do FM (oficial ou amistoso)."],
  [/^Fase mais fraca/, "O Radar divide o jogo em 5 fases (defender a área, sair jogando, criar chances, finalizar e pressionar) e tira a média, de 1 a 20, dos atributos de cada fase entre os titulares que participam dela. A mais baixa vira o foco do treino tático."],
  [/^Veteranos/, "Jogadores com 31 anos ou mais recuperam mais devagar; treino físico pesado aumenta o risco de lesão."],
  [/^Folha (mensal|semanal|anual)/, "Soma dos salários do elenco, na moeda e no período que o FM mostra. Embaixo, o total de 12 meses."],
  [/^Valor do elenco/, "O FM mostra o valor de cada jogador como uma faixa (ex.: 5 mil a 60 mil). O Radar soma o meio de cada faixa."],
  [/^Três maiores/, "Quanto da folha vai para os 3 mais bem pagos. Acima de 50%, a folha está concentrada: perder um deles pesa muito."],
  [/^Condição média/, "Condição física do FM, de 0 a 100%. Abaixo de 90% o jogador rende menos e se machuca mais."],
  [/^Ritmo de jogo/, "Ritmo de jogo do FM. Sobe jogando (amistosos, time B), não treinando. Abaixo de 70% o jogador rende menos."],
  [/^Fora do jogo/, "Lesionados ou de férias que não voltam até o próximo jogo. Quem volta antes aparece como \"Volta a tempo\"."],
  [/^Registrando desde/, "Primeiro dia em que o Radar guardou os atributos do elenco. Cada dia de jogo vira uma foto nova."],
  [/^Atributos que/, "Quantas mudanças de atributo houve no elenco atual desde a primeira foto."],
  [/^Jogos$/, "Partidas do seu time lidas pelo Radar, com vitórias, empates e derrotas."],
  [/^xG por jogo/, "Gols esperados: a soma da qualidade das chances. Média por jogo, feito e sofrido."],
  [/^Gols − xG/, "Positivo: o time finaliza acima do esperado. Pode ser qualidade ou sorte; com o tempo, costuma voltar para perto de zero."],
  [/^Gols$/, "Gols feitos e sofridos nas partidas lidas."],
  [/^Jogadores$/, "Jogadores no elenco principal, lidos do FM."],
  [/^Idade média/, "Média de idade do elenco."],
];
function infoTip(text) {
  return `<span class="info" tabindex="0" role="button" aria-label="Como ler: ${esc(text)}">i<span class="info-pop" role="tooltip">${esc(text)}</span></span>`;
}
// a última palavra vai junto com o (i), para o ícone nunca ficar sozinho numa linha
function kpiLabelTip(label, tip) {
  const i = label.lastIndexOf(" ");
  return `${esc(label.slice(0, i + 1))}<span class="nw">${esc(label.slice(i + 1))}${infoTip(tip)}</span>`;
}
function kpi(label, value, sub, link, info) {
  const tip = info || (KPI_INFO.find(([re]) => re.test(label)) || [])[1];
  return `<div class="kpi">${link ? `<a class="round sm" href="${link}" aria-label="Abrir ${esc(label)}"><svg><use href="#i-arrow"/></svg></a>` : ""}
    <div class="kpi-label">${tip ? kpiLabelTip(label, tip) : esc(label)}</div><div><div class="kpi-value">${value}</div><div class="kpi-sub">${sub || ""}</div></div></div>`;
}

function stateCard(title, text) { return `<div class="state"><h3>${esc(title)}</h3><p>${text}</p></div>`; }

function noDataState() {
  const st = S.status;
  if (!S.polled) return stateCard("Conectando ao FM27", "Buscando os dados do jogo. Leva alguns segundos.");
  if (!S.online) return S.everOnline
    ? stateCard("Conexão perdida", "O FM27 foi fechado ou o save foi trocado. Abra o jogo com um save carregado; o Radar reconecta sozinho.")
    : stateCard("Procurando o FM27", "Abra o jogo e carregue um save. O Radar conecta sozinho, sem precisar recarregar esta página.");
  if (st.loaded > 0) return stateCard(`Carregando ${nint(st.loaded)} jogadores`, "Trazendo os dados do jogo para esta tela. Leva alguns segundos.");
  return stateCard("A base ainda não foi lida", `O Radar começa a ler a base sozinho na primeira vez de cada save (leva de 15 a 20 minutos e o jogo continua jogável). Se não começar, clique no botão de atualizar, no canto superior direito.`);
}

// ---------- Páginas ----------
// o menu só esmaece a ponta quando de fato não cabe e rola de lado
function navFade() { const n = document.querySelector(".top > .navpill"); if (n) n.classList.toggle("scrolls", n.scrollWidth > n.clientWidth + 1); }
window.addEventListener("resize", () => requestAnimationFrame(() => { navFade(); try { lvFitPitch(); } catch { } }));
function render() {
  S.opp = oppFor(S.status && S.status.next);   // o próximo jogo pode ter mudado desde a última leitura do adversário
  const navPage = MB_TABS.some(t => t[0] === S.page) ? "moneyball" : groupOfPage(S.page) || S.page;
  document.querySelectorAll(".navpill a").forEach(a => a.classList.toggle("on", a.dataset.page === navPage));
  const v = $("view");
  document.body.classList.toggle("hud-mode", S.page === "painel");
  // uma página que quebre não derruba o Radar: mostra o aviso com o erro e o resto continua
  let html = "";
  try {
    if (S.page === "inicio") html = pageHome();
    else if (S.page === "elenco") html = pageSquad();
    else if (S.page === "adversario") html = pageRival();
    else if (S.page === "treino") html = pageTraining();
    else if (S.page === "condicao") html = pageFitness();
    else if (S.page === "evolucao") html = pageEvolution();
    else if (S.page === "base") html = pageBase();
    else if (S.page === "partidas") html = pageMatches();
    else if (S.page === "aovivo") html = pageLive();
    else if (S.page === "painel") html = pageHud();
    else if (S.page === "proximo") html = pageNext();
    else if (S.page === "mercado") html = pageMarket();
    else if (S.page === "minutagem") html = pageMinutes();
    else if (S.page === "financas") html = pageMoney();
    else if (S.page === "jornal") html = pageJournal();
    else if (S.page === "recomendados") html = pageRecs();
    else if (S.page === "academia") html = pageAcademy();
    else if (S.page === "financeiro") html = pageFinance();
    else if (S.page === "criador") html = pageCreator();
    else if (S.page === "decisoes") html = pageDecisions();
    else if (S.page === "datahub") html = pageHub();
    else if (S.page === "olheiro") html = pageScout();
    else if (S.page === "emprestimos") html = pageLoans();
    else if (S.page === "liga") html = pageLeague();
    else html = pageList(S.page);
  } catch (e) {
    console.error("página", S.page, e);
    html = `<section class="hero"><div>${(() => { try { return hero(S.page, ""); } catch { return ""; } })()}</div></section>${stateCard("Esta tela não abriu", `Algum dado do save veio num formato que o Radar não esperava. As outras telas seguem funcionando. <button class="btn" data-retry>Tentar de novo</button><br><small class="muted">${esc(String(e && e.message || e)).slice(0, 160)}</small>`)}`;
  }
  v.innerHTML = html;
  // páginas de um grupo sem abas próprias (Adversário, Partidas, Data Hub, Finanças): as abas do grupo entram depois do título
  if (groupOfPage(S.page) && !v.querySelector(".subtabs")) { const h = v.querySelector(".hero"); if (h) h.insertAdjacentHTML("afterend", groupTabs()); }
  // faixa "Radar vê": os 3 lances da página, logo abaixo das abas
  try { const lc = lancesFor(S.page); if (lc) { const t = v.querySelector(".subtabs") || v.querySelector(".hero"); if (t) t.insertAdjacentHTML("afterend", lc); } } catch (e) { console.warn("lances", e); }
  if (!S._foldHook) { S._foldHook = 1; document.addEventListener("toggle", e => { const d = e.target; if (d && d.matches && d.matches("details[data-fold]")) { S.folds = S.folds || {}; S.folds[d.dataset.fold] = d.open; } }, true); }
  if (S.status.note) v.insertAdjacentHTML("afterbegin", `<div class="notice">${esc(S.status.note)}</div>`);
  try { decorate(v); } catch (e) { console.warn("ícones", e); }
  requestAnimationFrame(declutter);
  requestAnimationFrame(fitPairs);
  requestAnimationFrame(navFade);
  requestAnimationFrame(() => { try { lvFitPitch(); } catch { } });
  renderSheet();
  try { snapPlan(); } catch (e) { console.warn("plano", e); }
}

function pageHome() {
  const prof = PROFILES[S.f.profile], st = S.status, nx = st.next || {};
  // números do Início valem para todas as posições (não dependem do filtro do Moneyball)
  // as 8 posições prontas? senão a contagem sai direto da base e as notas chegam logo depois (warmGroups)
  const ready = S.players.length && GROUP_ORDER.every(g => scoreCache.has(`${g}|${+S.f.min || 0}|${S.f.full}|${S.loadedAt}`));
  if (S.players.length && !ready) warmGroups();
  const allScored = ready ? GROUP_ORDER.flatMap(g => scoreGroup(g, +S.f.min || 0, S.f.full)) : [];
  const nEval = ready ? allScored.length : GROUP_ORDER.reduce((n, g) => n + playersOfGroup(g).filter(p => (p.minutes || 0) >= (+S.f.min || 0) && (!S.f.full || p.full)).length, 0);
  const kp = S.players.length ? `<div class="kpis">
      ${kpi("Jogadores lidos do jogo", nint(S.players.length), st.lastScanEnd ? `atualizado ${esc(st.lastScanEnd)}` : "", null)}
      ${kpi("Avaliados no Ranking", nint(nEval), `todas as posições, ${nint(S.f.min)}+ min`, "#moneyball", `Jogadores de todas as posições com ${nint(S.f.min)} minutos ou mais e estatística completa. Cada um é comparado com quem joga na mesma posição.`)}
      ${kpi("Índice 85 ou mais", ready ? nint(allScored.filter(p => p.score >= 85).length) : "…", "melhores que 85% da posição", "#moneyball")}
    </div>` : "";
  let body = "";
  if (!S.players.length) body = noDataState() + homeTeam();
  else {
    // melhor achado para a vaga mais fraca do seu time, dentro do orçamento
    const sqP = squadPrepared(), fnm = FORMATIONS[S.formation] ? S.formation : "4-3-3";
    const wk = sqP.length ? weakSlots(bestXI(sqP, fnm, true)).list[0] : null, capW = Math.max(...sqP.map(p => p.wage || 0), 1);
    const fg = wk ? wk.g : S.f.profile;
    const reinf0 = wk ? reinforcements(wk.g, capW)[0] : null;
    const find = reinf0 || scoreGroup(fg, +S.f.min || 0, S.f.full).filter(p => !p.mine && p.score >= 70 && (!wk || (p.wage || 0) <= capW * 1.5)).sort((a, b) => b.cb - a.cb)[0];
    const prof = PROFILES[fg];
    const findCard = find ? `<div class="big find">
        <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start">
          <div><div class="title">${esc(find.name)}</div><p>${esc(find.club || "Sem clube")} · ${esc(find.division || "")}. Índice ${Math.round(find.score)} de 100 ${find.wage > 0 ? `com salário de ${money(find.wage)}` : "sem salário informado no jogo"}.</p></div>
          ${ring(find.score, 116)}
        </div>
        <div class="row"><span class="chip dark">Melhor achado · ${esc(prof.name)}${wk ? " · sua vaga mais fraca" : ""}</span>${reinf0 ? `<span class="chip">até 30 anos, salário até ${money(capW)}${S.f.home !== false && homeNation() ? `, só do ${esc(homeNation())}` : ""}</span>` : ""}${weakLeague(find) ? `<span class="chip">liga fraca: desconte 10 a 20%</span>` : ""}${find.nation && !fromHome(find) ? `<span class="chip">estrangeiro</span>` : ""}<span class="chip">${find.age} anos</span><span class="chip">${esc(find.nation || "")}</span><span class="chip">${nint(find.minutes)} min</span><span class="chip">contrato ${esc(find.contractEnd || "–")}</span>
          <button class="btn primary" data-open="${find.idx}">Ver jogador</button></div></div>` : stateCard("Sem achados com esses filtros", "Afrouxe os filtros em Mercado → Ranking.");
    body = `<div class="home-grid">${rivalCard(nx)}${findCard}</div>
      ${tableCard() ? `<div style="margin-top:16px">${tableCard()}</div>` : ""}
      ${homeTeam()}
      <h2 class="section-title">Maior índice de cada posição, com os filtros do Ranking</h2>
      <p class="note" style="margin:-6px 0 12px">O melhor achado acima usa outro critério: custo-benefício para a sua vaga mais fraca, até 30 anos. Mude idade, salário e minutos em Mercado → Ranking.</p>
      <div class="profile-tiles">${GROUP_ORDER.map(g => {
        // posição ainda não calculada nesta base: aparece depois, sem segurar a tela (warmGroups)
        if (!scoreCache.has(`${g}|${+S.f.min || 0}|${S.f.full}|${S.loadedAt}`)) { warmGroups(); return `<div class="tile skel" aria-hidden="true"><span class="t-row"><span class="badge-pos sm">${PROFILES[g].short}</span><span class="t-n">calculando…</span></span><span class="t-s"></span></div>`; }
        const best = listFor("moneyball", { ...S.f, profile: g, real: true }, "score").list[0];
        return `<button class="tile" data-profile="${g}" aria-label="${PROFILES[g].name}${best ? `: ${esc(best.name)}, índice ${Math.round(best.score)}${weakLeague(best) ? ", liga fraca" : ""}` : ""}"><span class="t-row">${best ? `<span class="face-wrap">${face(best, "sm")}<span class="badge-pos xs">${PROFILES[g].short}</span></span>` : `<span class="badge-pos sm">${PROFILES[g].short}</span>`}
          <span class="t-n">${best ? esc(best.name) : "–"}</span></span>
          <span class="t-s"><span>${best ? esc(best.club || "") : ""}${best && weakLeague(best) ? ` <small class="t-w">liga fraca</small>` : ""}</span><b>${best ? Math.round(best.score) : ""}</b></span></button>`;
      }).join("")}</div>`;
  }
  return `<section class="hero"><div>${hero("inicio", st.club ? `${st.club}${st.gameDate ? ` · ${st.gameDate}` : ""}` : "")}</div></section>${liveBanner()}${(() => { const t = todoCard(), f = formCard(); return t || f ? `<div class="home-top${f ? "" : " one"}">${t}${f}</div>` : ""; })()}${S.players.length ? (() => { try { return oppsCard(); } catch (e) { console.warn("oportunidades", e); return ""; } })() : ""}${body}`;
}

// Dois cartões lado a lado só quando os dois têm conteúdo; senão, um embaixo do outro, cada um na largura toda
function pair(l, lOk, r, rOk) {
  if (lOk && rOk) return `<div class="fin-grid b" style="margin-top:16px">${l}${r}</div>`;
  return [l, r].filter(Boolean).map(x => `<div style="margin-top:16px">${x}</div>`).join("");
}
const oppClubUid = () => ((S.opp || []).find(p => p.clubUid) || {}).clubUid;
// elenco do adversário só vale se for do próximo adversário (entre o fim de um jogo e a releitura, ainda é o do anterior)
function oppFor(nx) {
  const list = S.oppRaw || [], name = nx && nx.opponent;
  if (!name || !list.length) return [];
  const clubs = list.map(p => p.club).filter(Boolean);
  return !clubs.length || clubs.filter(c => c === name).length >= clubs.length / 2 ? list : [];
}
function rivalCard(nx, link = true) {
  if (!nx || !nx.opponent) return `<div class="big rival"><div class="title">Próximo jogo</div><p>Aparece aqui assim que o Radar ler o calendário do seu time.</p></div>`;
  const a = +nx.myRep || 0, b = +nx.opponentRep || 0, mx = Math.max(a, b, 1);
  // mesmo critério do calendário (fixtureInfo): reputação deles ÷ a sua, com o mando
  const rr = a ? b / a * (nx.where === "Casa" ? .9 : 1.1) : null;
  const verdict = rr == null || !b ? "" : rr >= 1.6 ? "Muito difícil" : rr >= 1.15 ? "Difícil" : rr > .85 ? "Equilibrado" : rr > .6 ? "Favorável" : "Muito favorável";
  const tag = link ? "a" : "div";
  return `<${tag} class="big rival"${link ? ' href="#proximo"' : ""}>
    ${link ? `<span class="round sm corner" aria-hidden="true"><svg><use href="#i-arrow"/></svg></span>` : ""}
    ${myClubUid() || oppClubUid() ? `<div class="crests">${[myClubUid(), oppClubUid()].filter(Boolean).map(u => `<span class="cr">${crest(u, "md")}</span>`).join("")}</div>` : ""}
    <div class="title">${esc(nx.team || "Seu time")} <span class="vs">x</span> ${esc(nx.opponent)}</div>
    ${verdict && fmEven() && verdict !== "Equilibrado" ? `<p class="rv-v"><b>Equilibrado</b>, pelo que o FM vê nos elencos. Pela reputação seria ${verdict.toLowerCase()}${nx.where ? `, jogando ${nx.where === "Casa" ? "em casa" : "fora"}` : ""}.</p>`
      : verdict ? `<p class="rv-v"><b>${verdict}</b> pela reputação${nx.where ? `, jogando ${nx.where === "Casa" ? "em casa" : "fora"}` : ""}.</p>` : ""}
    ${nx.threat ? `<p class="rv-q">O FM diz: “${esc(nx.threat)}”</p>` : ""}
    ${b ? `<div class="repbars" aria-label="Reputação dos clubes">
      <div class="rb"><span>${esc(nx.team || "Seu time")}</span><i style="width:${(100 * a / mx).toFixed(0)}%"></i><b>${nint(a)}</b></div>
      <div class="rb"><span>${esc(nx.opponent)}</span><i style="width:${(100 * b / mx).toFixed(0)}%"></i><b>${nint(b)}</b></div>
      <small>Reputação no jogo</small></div>` : ""}
    <div class="row"><span class="chip dark">Próximo jogo</span><span class="chip">${esc(nx.competition || "")}</span><span class="chip">${esc(nx.where || "")}</span><span class="chip">${esc(nx.when || "")}</span></div></${tag}>`;
}

function filterBar(page) {
  const f = S.f;
  return `<div class="filterbar">
    <label class="pill sel profile"><select data-f="profile" aria-label="Perfil">${GROUP_ORDER.map(g => `<option value="${g}"${f.profile === g ? " selected" : ""}>${PROFILES[g].name}</option>`).join("")}</select></label>
    <label class="pill"><span class="k">Min.</span><input type="number" data-f="min" value="${esc(f.min)}" step="90" min="0" aria-label="Minutos mínimos"></label>
    <label class="pill"><span class="k">Idade</span><input type="number" data-f="ageMin" value="${esc(f.ageMin)}" aria-label="Idade mínima">–<input type="number" data-f="ageMax" value="${esc(page === "jovens" ? Math.min(+f.ageMax || 21, 21) : f.ageMax)}" aria-label="Idade máxima"></label>
    <label class="pill"><span class="k">Salário até</span><input type="number" data-f="wage" value="${esc(f.wage)}" placeholder="livre" aria-label="Salário máximo (${esc(moneyCfg().sym)} por ${esc(moneyPer())})" title="${esc(moneyCfg().sym)} por ${esc(moneyPer())}" style="width:58px"><small class="muted">${esc(moneyCfg().sym)}/${esc(moneyPer())}</small></label>
    <label class="pill"><span class="k">Divisão</span><input type="text" data-f="div" value="${esc(f.div)}" placeholder="todas" style="width:76px"></label>
    <label class="pill"><span class="k">País</span><input type="text" data-f="nation" value="${esc(f.nation)}" placeholder="todos" style="width:58px"></label>
    <span class="seg real-seg" role="group" aria-label="Quem mostrar"><button data-real="1" class="${f.real !== false ? "on" : ""}" aria-pressed="${f.real !== false}">Cabe no orçamento${realCap() ? ` · até ${money(realCap())}` : ""}</button><button data-real="0" class="${f.real === false ? "on" : ""}" aria-pressed="${f.real === false}">Referência mundial</button></span>
    <button class="chip-toggle" data-toggle="full" aria-pressed="${f.full}">Estatística completa</button>
    <button class="chip-toggle" data-toggle="hideMine" aria-pressed="${f.hideMine}">Sem o meu clube</button>
    ${homeNation() ? `<button class="chip-toggle" data-toggle="home" aria-pressed="${f.home !== false}" title="Sem vaga de estrangeiro e sem adaptação a outro país. Desligue para ver o mundo todo.">Só do ${esc(homeNation() === "Brasil" ? "Brasil" : homeNation())}</button>` : ""}
  </div>`;
}

const PER_PAGE = { cards: 12, table: 30 };
function pageList(page) {
  const prof = PROFILES[S.f.profile];
  if (!S.players.length) return `<section class="hero"><div>${hero(page)}</div></section>${noDataState()}`;
  const { base, list } = listFor(page);
  const key = `${page}|${JSON.stringify(S.f)}|${S.sort}|${S.view}|${S.loadedAt}`;
  if (key !== S.listKey) { S.listKey = key; S.pageNo = 0; S.drawRings = true; } else S.drawRings = false;
  S.list = list;
  const per = PER_PAGE[S.view], pages = Math.max(1, Math.ceil(list.length / per));
  S.pageNo = Math.min(S.pageNo, pages - 1);
  const slice = list.slice(S.pageNo * per, S.pageNo * per + per);
  const best = list[0];
  const kp = `<div class="kpis">
    ${kpi("Avaliados na posição", nint(base.length), `com ${nint(S.f.min)}+ minutos`)}
    ${kpi("Passam nos filtros", nint(list.length), page === "contratos" ? `contrato até ${fmtDate(contractCutoff())}` : page === "jovens" ? "até 21 anos" : `de ${nint(base.length)}`)}
    ${kpi("Melhor índice", best ? Math.round(best.score) : "–", best ? esc(best.name) : "")}
  </div>`;
  const toolbar = `<div class="filterbar" style="margin-top:-4px">
    <div class="seg" role="tablist" aria-label="Ordenar por">
      ${[["score", "Índice"], ["cb", "Custo-benefício"], ["age", "Mais jovens"]].map(([k, l]) => `<button data-sort="${k}" class="${S.sort === k ? "on" : ""}">${l}</button>`).join("")}
    </div>
    <div class="seg" aria-label="Visualização">
      <button data-view="cards" class="${S.view === "cards" ? "on" : ""}"><svg><use href="#i-grid"/></svg>Cartões</button>
      <button data-view="table" class="${S.view === "table" ? "on" : ""}"><svg><use href="#i-list"/></svg>Tabela</button>
    </div>
    <span class="spacer"></span>
    <div class="pager"><button class="round sm" data-pg="-1" aria-label="Página anterior"${S.pageNo ? "" : " disabled"}><svg><use href="#i-left"/></svg></button>
      <b>${String(S.pageNo + 1).padStart(2, "0")}<small>/${pages}</small></b>
      <button class="round sm dark" data-pg="1" aria-label="Próxima página"${S.pageNo < pages - 1 ? "" : " disabled"}><svg><use href="#i-right"/></svg></button></div>
  </div>`;
  let results;
  if (!slice.length) {
    results = page === "observados" && !S.watch.size
      ? stateCard("Nenhum observado ainda", "Toque na estrela de um jogador para acompanhá-lo aqui.")
      : stateCard("Nenhum jogador com esses filtros", page === "observados" ? `Você tem ${S.watch.size} observados em outros perfis.` : "Afrouxe minutos, idade, salário ou divisão.");
  } else if (S.view === "cards") {
    results = `<div class="cards">${slice.map((p, j) => {
      const i = S.pageNo * per + j;
      const feat = i === 0 && S.sort === "score" && page !== "observados" ? "Líder do ranking" : i === 0 && S.sort === "cb" ? "Melhor custo-benefício" : "";
      return playerCard(p, i, { featured: feat, draw: S.drawRings });
    }).join("")}</div>`;
  } else {
    const cols = prof.metrics.slice(0, 5);
    results = `<div class="tablecard"><table class="grid"><thead><tr><th>#</th><th>Jogador</th><th class="n">Idade</th><th>Clube</th><th class="n">Min.</th><th class="n" title="Índice Radar: média dos percentis da posição, de 0 a 100">Índice</th><th class="n" title="Custo-benefício: quanto rende acima de quem ganha parecido (0 a 100)">Custo-benef.</th>
      ${cols.map(m => `<th class="n" title="${esc(m[1])} (percentil)">${esc(m[1].replace("/90", ""))} <span class="muted">pct</span></th>`).join("")}<th class="n">Salário/${moneyPer()}</th><th>Contrato</th></tr></thead><tbody>
      ${slice.map((p, j) => `<tr data-idx="${p.idx}"><td class="muted">${S.pageNo * per + j + 1}</td>
        <td><b>${esc(p.name)}</b><div class="muted" style="font-size:12px">${esc(posShort(p.pos))} · ${esc(p.nation || "")}</div><div class="whys sm">${scoutTags(p)}</div></td>
        <td class="n">${p.age}</td><td>${esc(p.club || "Sem clube")}<div class="muted" style="font-size:12px">${esc(p.division || "")}</div></td>
        <td class="n">${nint(p.minutes)}</td><td class="n"><span class="score-pill">${Math.round(p.score)}</span></td><td class="n">${p.cb ? Math.round(p.cb) : "–"}</td>
        ${cols.map((m, k) => `<td class="n"><span class="pct"><i style="background:${pctColor(p.pcts[k])}"></i>${Math.round(p.pcts[k])}</span></td>`).join("")}
        <td class="n">${p.wage > 0 ? money(p.wage, false) : "–"}</td><td class="${p.end && p.end <= contractCutoff() ? "" : "muted"}">${esc(p.contractEnd || "–")}</td></tr>`).join("")}
      </tbody></table></div>`;
  }
  const tabs = `<nav class="subtabs" aria-label="Moneyball">${MB_TABS.map(([k, l]) => `<a href="#${k}" class="${S.page === k ? "on" : ""}">${l}${k === "observados" && S.watch.size ? `<span class="dotcount">${S.watch.size}</span>` : ""}</a>`).join("")}
    <span class="spacer"></span>
    <label class="pill search"><svg><use href="#i-search"/></svg><input type="search" id="fSearch" data-f="q" value="${esc(S.f.q)}" placeholder="Filtrar por jogador ou clube"></label></nav>`;
  return `<section class="hero"><div>${hero(page)}</div>${page === "observados" ? "" : kp}</section>${tabs}${page === "observados" ? "" : filterBar(page)}${toolbar}${results}${GLOSS}`;
}

// ---------- Adversário ----------
// Atributo como número: "14" → 14; faixa do olheiro "10-16" → 13 (meio); desconhecido → null.
function attr(p, k) {
  const v = p["a" + k];
  if (v == null || v === "" || v === "-") return null;
  const m = /^(\d+)\s*-\s*(\d+)$/.exec(String(v));
  return m ? (+m[1] + +m[2]) / 2 : (Number.isNaN(+v) ? null : +v);
}
const isRange = (p, k) => /\d-\d/.test(String(p["a" + k] || ""));
const SECTORS = [
  { key: "def", name: "Defesa", groups: ["ZAG", "LAT"], attrs: [["Marking", "Marcação"], ["Tackling", "Desarme"], ["Heading", "Cabeceio"], ["Positioning", "Posicionamento"], ["Pace", "Velocidade"], ["Strength", "Força"]] },
  { key: "mid", name: "Meio-campo", groups: ["VOL", "MC", "MEI"], attrs: [["Passing", "Passe"], ["Vision", "Visão"], ["Decisions", "Decisões"], ["Teamwork", "Trabalho em equipe"], ["Stamina", "Resistência"], ["Technique", "Técnica"]] },
  { key: "atk", name: "Ataque", groups: ["PON", "CA"], attrs: [["Finishing", "Finalização"], ["Dribbling", "Drible"], ["Pace", "Velocidade"], ["Acceleration", "Aceleração"], ["Movement", "Movimentação"], ["Composure", "Compostura"]] },
];
const sectorOf = key => SECTORS.find(x => x.key === key);
function sectorAvg(players, sector, k) {
  // média só com amostra mínima: 2 jogadores conhecidos do setor e metade do setor (um olheiro com 1 de 22 não decide)
  const inSec = players.filter(p => sector.groups.includes(groupOf(p.pos))), vals = inSec.map(p => attr(p, k)).filter(v => v != null);
  return vals.length >= 2 && vals.length >= inSec.length / 2 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
// liga fraca (mesma regra da análise do Ranking): a ressalva vai junto aonde o jogador aparecer
const weakLeague = p => { const lt = typeof leagueTier === "function" ? leagueTier(p) : null; return !!(lt && lt.pct < 0.35); };
const known = p => attr(p, "Pace") != null || attr(p, "Passing") != null || attr(p, "Handling") != null;

function rivalTips(mine, opp, nx) {
  const T = [], av = (list, key, k) => sectorAvg(list, sectorOf(key), k);
  const myAtkPace = av(mine, "atk", "Pace"), opDefPace = av(opp, "def", "Pace");
  const opAtkPace = av(opp, "atk", "Pace"), myDefPace = av(mine, "def", "Pace");
  const myMidPass = av(mine, "mid", "Passing"), opMidPass = av(opp, "mid", "Passing");
  const myMidSta = av(mine, "mid", "Stamina"), opMidSta = av(opp, "mid", "Stamina");
  const opDefHead = av(opp, "def", "Heading"), myAtkHead = av(mine, "atk", "Heading");
  if (myAtkPace != null && opDefPace != null && myAtkPace - opDefPace >= 1.5) T.push(["Ataque nas costas", `Seus atacantes são mais rápidos que a defesa deles (${nf(myAtkPace, 1)} x ${nf(opDefPace, 1)} de velocidade). Explore bolas nas costas da linha e o contra-ataque.`]);
  if (opAtkPace != null && myDefPace != null && opAtkPace - myDefPace >= 1.5) T.push(["Cuidado atrás", `Os atacantes deles são mais rápidos que a sua defesa (${nf(opAtkPace, 1)} x ${nf(myDefPace, 1)}). Linha defensiva um pouco mais baixa e atenção às bolas longas.`]);
  if (myMidPass != null && opMidPass != null && myMidPass - opMidPass >= 1.5) T.push(["Pressão na saída", `O meio deles passa pior que o seu (${nf(opMidPass, 1)} x ${nf(myMidPass, 1)}). Pressione alto a saída de bola para roubar perto da área.`]);
  if (myMidSta != null && opMidSta != null && myMidSta - opMidSta >= 1.5) T.push(["Segundo tempo", `Seu meio tem mais fôlego (${nf(myMidSta, 1)} x ${nf(opMidSta, 1)} de resistência). Aumente a intensidade depois do intervalo.`]);
  if (opDefHead != null && myAtkHead != null && opDefHead - myAtkHead >= 1.5) T.push(["Bola no chão", `A defesa deles cabeceia melhor que o seu ataque (${nf(opDefHead, 1)} x ${nf(myAtkHead, 1)}). Prefira tabelas e passes rasteiros a cruzamentos altos.`]);
  const k = opp.filter(known).length;
  if (opp.length && k / opp.length < .6) T.push(["Mande observar", `Seus olheiros só conhecem ${k} de ${opp.length} jogadores do ${esc(nx.opponent || "adversário")}. Abra o relatório deles no FM (Tácticas → Adversário → Ver Relatório da equipa) antes do jogo: com mais atributos visíveis, esta análise fica mais precisa.`]);
  if (!T.length) T.push(["Jogo equilibrado", "Os setores se equivalem nos atributos que o Radar compara. Decida pelos detalhes: bola parada, banco e condição física."]);
  return T;
}

function pageRival() {
  const nx = S.status.next || {}, opp = S.opp || [], mine = squadPrepared();
  if (!nx.opponent) return `<section class="hero"><div>${hero("adversario", "")}</div></section>` + stateCard("Sem próximo jogo", "O Radar não encontrou o próximo jogo do seu time no calendário.");
  const A = oppAnalysis(nx, opp), plan = gamePlan(nx, A, mine);
  const head = `<section class="hero"><div>${hero("adversario", `${nx.competition} · ${nx.where} · ${nx.when}`)}</div>
    ${opp.length ? `<div class="kpis">
      ${kpi("Com estatística", `${A.statN}<sup>/${opp.length}</sup>`, "jogadores com 450+ min na base")}
      ${kpi("Atributos conhecidos", `${A.known}<sup>/${opp.length}</sup>`, "pelo seu olheiro")}
      ${kpi("Idade média", A.avgAge != null ? nf(A.avgAge, 1) : "–", A.avgAge != null && A.avgAge < 20 ? "time de base" : "anos")}
    </div>` : ""}</section>`;
  // o que falta para a análise ficar completa
  const gaps = [];
  if (opp.length && A.statN < opp.length / 3) gaps.push(A.avgAge != null && A.avgAge < 20 ? "Elenco de base, sem jogos profissionais na base de dados: a análise usa idade, reputação e o que o olheiro já viu." : `${A.statN === 1 ? "Só 1" : A.statN ? `Só ${A.statN}` : "Nenhum"} de ${opp.length} jogadores ${A.statN === 1 ? "tem" : "têm"} estatística na base. Use o botão de reler a base (a seta circular no topo) depois de algumas rodadas.`);
  if (opp.length && A.known < opp.length * .6) gaps.push(`O olheiro conhece ${A.known} de ${opp.length}. No FM: Tácticas → Adversário → Ver Relatório da equipa, antes da partida.`);
  const planCard = `<div class="card-plain tips gp"><h2 class="card-title">Plano de jogo</h2>
    ${plan.map(([k, t, d]) => `<div class="tip gp-i"><small>${esc(k)}</small><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("")}
    ${gaps.length ? `<div class="gp-gap"><b>Para a análise ficar mais precisa</b>${gaps.map(g => `<p>${esc(g)}</p>`).join("")}</div>` : ""}</div>`;
  const pcard = (r, tagCls, tagTxt, lines, act) => `<div class="tp-card">
    <div class="pc-head">${face(r.o, "sm")}<div style="min-width:0"><b>${esc(r.o.name)}</b><small>${esc((PROFILES[r.g] || {}).name || posShort(r.o.pos))} · ${r.o.age || "–"} anos${r.sc ? ` · índice ${Math.round(r.sc.score)}` : ""}${r.o.bestRole && !/observa/i.test(r.o.bestRole) ? ` · joga como ${esc(r.o.bestRole)}` : ""}</small></div><span class="why ${tagCls}">${esc(tagTxt)}</span></div>
    <ul>${lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>${act ? `<p class="tp-act">${esc(act)}</p>` : ""}</div>`;
  const threats = A.threats.length ? A.threats.map(t => pcard(t.r, "con", t.plan[0], [t.best, ...t.also].map(x => `${x.label}: ${fm(x.k, x.v)} (${pctTxt(x.pct)} da posição)`), t.plan[1])).join("") : `<p class="muted">Sem estatística dos atacantes deles na base.</p>`;
  const weak = A.weak.length ? A.weak.map(w => pcard(w.r, "pro", w.plan[0], [w, ...w.more].map(x => `${x.m.label}: ${fm(x.k, x.m.v)} (${pctTxt(x.m.pct)} da posição)`), [w, ...w.more].map(x => x.plan[1]).filter((v, i, a) => a.indexOf(v) === i).join(" "))).join("") : `<p class="muted">Sem estatística dos defensores deles na base.</p>`;
  const style = A.team ? `<div class="card-plain tips"><h2 class="card-title">Como o ${esc(nx.opponent)} joga</h2>
      <p class="fit-when">Comparado aos ${A.teams.length} times da liga deles, na temporada da base</p>
      ${A.style.length ? A.style.map(([t, why, d]) => `<div class="tip"><b>${esc(t)}</b><p>${esc(why)}</p><p class="tp-act">${esc(d)}</p></div>`).join("") : `<div class="tip"><b>Sem nada fora do padrão</b><p>Nas medidas do time, eles ficam perto da média da liga.</p></div>`}</div>`
    : `<div class="card-plain tips"><h2 class="card-title">Como o ${esc(nx.opponent)} joga</h2><div class="tip"><p>O time não aparece na base com minutos suficientes para medir o estilo${A.avgAge != null && A.avgAge < 20 ? " (time de base)" : ""}.</p></div></div>`;
  let rvc = ""; try { rvc = rvCard(nx.opponent); } catch (e) { console.warn("memória", e); }
  const h2h = rvc || (A.h2h.length ? `<div class="card-plain tips"><h2 class="card-title">Confrontos lidos</h2>${A.h2h.map(m => { const o = m.mine === "home" ? "away" : "home";
      return `<div class="tip"><b>${fmtD(m.day)} · ${m[m.mine + "Score"]}×${m[o + "Score"]} · xG ${x2(m[m.mine + "Xg"])}×${x2(m[o + "Xg"])}</b><p>${esc(m.comp || "")}</p></div>`; }).join("")}</div>` : "");
  // setor contra setor (atributos)
  const sectors = SECTORS.map(sec => {
    const rows = sec.attrs.map(([k, label]) => {
      const a = sectorAvg(mine, sec, k), b = sectorAvg(opp, sec, k);
      return `<div class="vs-row"><span class="va">${a == null ? "–" : nf(a, 1)}</span>
        <span class="bar l"><i style="width:${a == null ? 0 : (a * 5).toFixed(0)}%"></i></span>
        <span class="lbl">${esc(label)}</span>
        <span class="bar r"><i style="width:${b == null ? 0 : (b * 5).toFixed(0)}%"></i></span>
        <span class="vb">${b == null ? "?" : nf(b, 1)}</span></div>`;
    }).join("");
    const kn = opp.filter(p => sec.groups.includes(groupOf(p.pos)) && known(p)).length;
    return `<div class="card-plain"><div class="vs-head"><span class="vs-plate a">${esc(nx.team || "Seu time")}</span><span class="vs-mid">${esc(sec.name)}</span><span class="vs-plate b">${esc(nx.opponent)}</span></div>
      ${rows}<p class="note">Atributos (1 a 20) do setor. Do lado deles o olheiro conhece ${kn} de ${opp.filter(p => sec.groups.includes(groupOf(p.pos))).length}${rows.includes(">?<") ? `; "?" = menos da metade do setor conhecida, pouco para comparar` : ""}.</p></div>`;
  }).join("");
  const tips = rivalTips(mine, opp, nx).filter(t => t[0] !== "Mande observar");
  // elenco deles com leitura por jogador
  const tagOf = r => {
    const t = A.threats.find(x => x.r === r); if (t) return ["con", t.plan ? t.plan[0] : "perigo"];
    const w = A.weak.find(x => x.r === r); if (w) return ["pro", w.plan[0]];
    if (r.sc) return ["", `índice ${Math.round(r.sc.score)}`];
    return null;
  };
  const keyAttrs = [["Pace", "Vel."], ["Finishing", "Fin."], ["Passing", "Pas."], ["Tackling", "Des."], ["Heading", "Cab."]];
  // quem o olheiro não conhece vira uma linha só (em vez de um cartão "sem dados" para cada um)
  const sorted = A.rows.slice().sort((a, b) => GROUP_ORDER.indexOf(a.g) - GROUP_ORDER.indexOf(b.g));
  const blind = sorted.filter(r => !known(r.o) && !r.sc && !tagOf(r));
  const oppCards = sorted.filter(r => !blind.includes(r)).map(r => { const p = r.o, tg = tagOf(r); return `
    <div class="opp">
      <div class="pc-head"><span class="face-wrap">${face(p)}<span class="badge-pos xs">${esc((PROFILES[r.g] || {}).short || posShort(p.pos) || "?")}</span></span>
        <div style="min-width:0"><div class="pc-name">${esc(p.name)}</div><div class="pc-sub">${[posShort(p.pos), p.age ? `${p.age} anos` : ""].filter(Boolean).map(esc).join(" · ")}</div></div></div>
      ${tg ? `<div class="whys"><span class="why ${tg[0]}">${esc(tg[1])}</span></div>` : ""}
      <div class="chips">${known(p) ? keyAttrs.map(([k, l]) => p["a" + k] && p["a" + k] !== "-" ? `<span class="chip${isRange(p, k) ? " range" : ""}">${l} <b>${esc(String(p["a" + k]).replace("-", "–"))}</b></span>` : "").join("") : r.sc ? "" : `<span class="chip">sem dados</span>`}</div>
    </div>`; }).join("");
  return `${head}
    ${planCard}<div style="margin-top:16px">${matchdayCard(nx, A)}</div>
    ${pair(`<div class="card-plain"><h2 class="card-title">Quem parar</h2><div class="tps" data-fit="1">${threats}</div></div>`, A.threats.length,
      `<div class="card-plain"><h2 class="card-title">Onde atacar</h2><div class="tps" data-fit="1">${weak}</div></div>`, A.weak.length)}
    ${pair(style, style, h2h || (tips.length ? `<div class="card-plain tips"><h2 class="card-title">Atributos: onde a diferença aparece</h2>${tips.map(([t, d]) => `<div class="tip"><b>${esc(t)}</b><p>${d}</p></div>`).join("")}</div>` : ""), h2h || tips.length)}
    ${opp.filter(known).length >= opp.length * .3 ? `<h2 class="section-title">Setor contra setor</h2>
    <div class="sectors">${sectors}</div>` : `<p class="note" style="margin-top:16px">Setor contra setor aparece quando o olheiro conhecer pelo menos 30% do elenco deles (hoje: ${opp.filter(known).length} de ${opp.length}).</p>`}
    ${foldSec("adv-el", `Elenco do ${esc(nx.opponent)} (${opp.length})`, (oppCards ? `<div class="opps">${oppCards}</div>` : "") + (blind.length ?`<p class="note blind">${blind.length} jogador${blind.length === 1 ? "" : "es"} sem dados do olheiro: ${blind.map(r => esc(shortName(r.o.name))).join(", ")}. Abra o relatório deles no FM (Tácticas → Adversário → Ver Relatório da equipa) para ver os atributos.</p>` : ""), "atributos por jogador, pelo que o olheiro viu")}
    ${!oppCards && !blind.length ? stateCard("Elenco ainda não lido", "O Radar lê o elenco do adversário logo depois do seu.") : ""}
    ${leagueXray()}`;
}

// ---------- Painel do jogador ----------
function starterFor(p) {
  // titular do meu elenco na mesma posição, com estatística nesta temporada
  const mine = scoreGroup(p.scoredAs, 0, false).filter(x => x.mine && x.idx !== p.idx).sort((a, b) => b.score - a.score)[0];
  return mine && mine.pcts ? mine : null;
}

function referenceFor(p) {
  const pinned = S.ref != null ? S.byIdx.get(S.ref) : null;
  if (pinned && pinned.idx !== p.idx && pinned.scoredAs === p.scoredAs && pinned.pcts) return { r: pinned, why: "referência fixada por você" };
  const st = starterFor(p);
  if (st) return { r: st, why: "seu melhor jogador na posição" };
  const leader = S.list.find(x => x.idx !== p.idx && x.scoredAs === p.scoredAs);
  return leader ? { r: leader, why: "seu elenco ainda não tem jogos nesta posição; comparando com o líder do ranking" } : { r: null };
}

// Troca de fase com animação: cada jogador desliza da posição antiga para a nova (FLIP).
function switchPhase(ph, key = "phase") {
  const before = new Map();
  document.querySelectorAll(".xi-pitch:not(.mini) .xi-dot[data-k]").forEach(d => before.set(d.closest(".xi-pitch").dataset.pk + "|" + d.dataset.k, d.getBoundingClientRect()));
  S[key] = ph || ""; render();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll(".xi-pitch:not(.mini) .xi-dot[data-k]").forEach(d => {
    const r0 = before.get(d.closest(".xi-pitch").dataset.pk + "|" + d.dataset.k); if (!r0) return;
    const r1 = d.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top;
    if (!dx && !dy) return;
    d.style.transition = "none"; d.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => { d.style.transition = "transform .55s cubic-bezier(.2, .8, .2, 1)"; d.style.transform = ""; }));
  });
}
function renderSheet() {
  const sh = $("sheet"), scrim = $("scrim");
  const pool = S.players.length ? scoreGroup(S.f.profile, +S.f.min || 0, S.f.full) : [];
  let p = S.sel == null ? null : (S.list.find(x => x.idx === S.sel) || pool.find(x => x.idx === S.sel) || S.squad.find(x => x.idx === S.sel) || (S.youth || []).find(x => x.idx === S.sel) || S.byIdx.get(S.sel));
  // jogador do elenco aberto por outra tela: traz o nível por posição calculado dos atributos
  if (p && !p._lv && p.mine) { const sq = S.squad.find(x => x.uid && x.uid === p.uid); if (sq && sq._lv) { p = Object.create(p); p._lv = sq._lv; for (const k of Object.keys(sq)) if (/^a[A-Z]/.test(k)) p[k] = sq[k]; } }
  if (!p) { sh.classList.add("hidden"); scrim.classList.add("hidden"); return; }
  const prof = PROFILES[p.scoredAs || p.group];
  const fresh = S.animSel !== p.idx; S.animSel = p.idx;
  const watched = S.watch.has(keyOf(p));
  const { r, why } = p.pcts ? referenceFor(p) : { r: null };
  sh.classList.remove("hidden"); scrim.classList.remove("hidden");
  sh.classList.toggle("enter", fresh);
  sh.innerHTML = `
    <div class="sh-head">${face(p, "lg")}<div style="flex:1;min-width:0"><h2 class="sh-name">${esc(p.name)}</h2>
      <p class="sh-sub">${[posShort(p.pos), roleOf(p), p.nation].filter(Boolean).map(esc).join(" · ")}</p>${fmGo(p)}</div>
      <button class="round" id="shClose" aria-label="Fechar"><svg><use href="#i-close"/></svg></button></div>
    <div class="sh-top"><div>
        <div class="chips"><span class="chip">${crest(p.clubUid, "xs")}${esc(p.club || "Sem clube")}</span><span class="chip">${esc(p.division || "–")}</span><span class="chip">${p.age ?? "–"} anos</span></div>
        ${p.pcts ? `<p class="note">Índice ${Math.round(p.score)} de 100 contra ${nint(p.poolSize)} ${prof.plural}.</p>${p.cbRaw != null ? `<p class="note">Custo-benefício ${Math.round(p.cb)} de 100: rende ${nf(Math.abs(p.cbRaw), 0)} pontos ${p.cbRaw >= 0 ? "acima" : "abaixo"} da média dos ${prof.plural} da mesma faixa salarial.</p>` : ""}` : `<p class="note">Sem jogos oficiais desta temporada na base: ainda não há índice (amistosos não contam). As notas dos jogos que o Radar leu ficam mais abaixo.</p>`}
        ${(p.minutes || 0) > 0 && p.minutes < 1350 ? `<p class="note warn">Amostra pequena: ${nint(p.minutes)} minutos. Os números ainda podem mudar bastante.</p>` : ""}
      </div>${ring(p.score ?? null, 116)}</div>
    ${p.mine ? sheetToday(p) : ""}
    <div class="facts">
      <div class="fact"><span>Minutos oficiais</span><b>${nint(p.minutes)}</b></div>
      <div class="fact"><span>Jogos oficiais</span><b>${p.apps ?? "–"}</b></div>
      <div class="fact"><span>Nota média</span><b>${nf(p.rating)}</b></div>
      <div class="fact"><span>Gols · assist.</span><b>${p.goals ?? "–"} · ${p.assists ?? "–"}</b></div>
      <div class="fact"><span>Salário</span><b>${p.wage > 0 ? money(p.wage) : "sem salário"}</b></div>
      <div class="fact"><span>Contrato</span><b>${esc(p.endOld ? `venceu em ${p.contractEnd}: confira no FM` : p.contractEnd || "–")}</b></div>
      ${p.mine && !(p.minutes > 0) && p.uid && S.matches && readGames(p) ? `<div class="fact wide"><span>Amistosos e jogos lidos pelo Radar</span><b>${readGames(p)} jogo${readGames(p) === 1 ? "" : "s"}, ${ratingsOf(p.uid).length} com nota <small>(as notas estão mais abaixo; os números oficiais vêm da base e não contam amistoso)</small></b></div>` : ""}
      ${p.bestRole || p.bestOop ? `<div class="fact wide"><span>Melhor função no FM</span><b>${esc(p.bestRole || "–")} <small>com bola</small> · ${esc(p.bestOop || "–")} <small>sem bola</small></b></div>` : ""}
    </div>
    <div class="sh-actions">
      <button class="btn primary${watched ? " on" : ""}" data-watch="${p.idx}"><svg><use href="#i-star"/></svg>${watched ? "Observando" : "Observar"}</button>
      ${p.pcts ? `<button class="btn" id="shPin"><svg><use href="#i-pin"/></svg>${S.ref === p.idx ? "Referência fixada" : "Fixar como referência"}</button>` : ""}
    </div>
    ${!p.mine && p.pcts ? scoutBlock(p) : ""}
    ${p._lv ? levelsBlock(p) : ""}
    ${p._lv && p.mine ? evoBlock(p) : ""}
    ${p.mine && p.uid ? matchBlock(p) : ""}
    ${p.pcts ? `<div class="tabs2"><div class="seg">
        ${[["h2h", "Frente a frente"], ["radar", "Radar"], ["data", "Números"]].map(([k, l]) => `<button data-tab="${k}" class="${S.tab === k ? "on" : ""}">${l}</button>`).join("")}
      </div>${S.tab === "h2h" ? h2h(p, r, why, prof) : S.tab === "radar" ? radar(p, r, prof) : numbers(p, prof)}</div>` : ""}`;
}

// Ficha: como o jogador do seu elenco está hoje, com a mesma regra da Condição
function sheetToday(p) {
  const q = (S.squad || []).find(x => x.uid && x.uid === p.uid); if (!q) return "";
  const days = daysToMatch((S.status || {}).next || {}), f = fitOf(q, days), st = FIT_ST[f.st] || ["–", "var(--line-2)"];
  const slot = tacSlotOf(q);
  return `<div class="sh-today"><span class="ft-s" style="--c:${st[1]}">${esc(st[0])}</span>
    ${q.injured === "True" ? `<span class="chip">${esc(q.injury || "lesionado")}${q.injDays ? `, ${nDias(+q.injDays)}` : ""}</span>` : ""}
    ${f.cond != null ? `<span class="chip">condição ${Math.round(f.cond)}%</span>` : ""}${f.sharp != null ? `<span class="chip">ritmo ${Math.round(f.sharp)}%</span>` : ""}
    ${slot ? `<span class="chip">na sua tática: ${esc((PROFILES[slot] || {}).name || "")}${slot !== q.group ? " (improvisado)" : ""}</span>` : ""}</div>
    ${(() => { const d = decOf(q); return d ? `<a class="sh-dec" href="#decisoes"><span class="ft-s" style="--c:${DEC[d.k][1]}">${esc(DEC[d.k][0])}</span><span>${esc(d.why)}${DEC[d.k][2] ? ` <small>No FM: ${esc(DEC[d.k][2])}</small>` : ""}</span></a>` : ""; })()}`;
}
// jogos do seu time lidos pelo Radar em que o jogador entrou em campo (inclui amistosos; a mesma conta do Rodízio)
function readGames(p) {
  if (!p || !p.uid) return 0;
  return (S.matches || []).filter(m => m.mine && m.sides).slice(0, 8).filter(m => ((m.sides[m.mine] || {}).lu || []).some(x => x.uid === p.uid)).length;
}
// Nível do jogador em cada posição (1 a 20) e os atributos mais fortes, para quem tem atributos visíveis.
function levelsBlock(p) {
  const slot = p.mine ? tacSlotOf(p) : null;
  let rows = GROUP_ORDER.filter(g => (g === "GOL") === (p.group === "GOL")).map(g => [g, p._lv[g]]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]).slice(0, 4);
  // a vaga em que ele joga na sua tática sempre aparece, mesmo fora das 4 melhores
  if (slot && p._lv[slot] != null && !rows.some(r => r[0] === slot)) rows = [...rows.slice(0, 3), [slot, p._lv[slot]]];
  if (!rows.length) return "";
  const gkOnly = new Set(["AerialReach", "CommandOfArea", "Communication", "Eccentricity", "Handling", "Kicking", "OneOnOnes", "Reflexes", "RushingOut", "TendencyToPunch", "Throwing"]);
  const best = Object.keys(ATTR_PT).map(k => [k, attr(p, k)]).filter(([k, v]) => v != null && (p.group === "GOL" || !gkOnly.has(k)))
    .sort((a, b) => b[1] - a[1]).slice(0, 6);
  return `<h3 class="sub-title">Nível por posição</h3>
    ${rows.map(([g, v]) => `<div class="unit"><span>${esc(PROFILES[g].name)}${g === p.group ? ` <small class="muted">de origem</small>` : ""}</span><span class="lvbar"><i style="width:${(v * 5).toFixed(0)}%;background:${lvColor(v)}"></i></span><b>${lvText(v)}</b></div>`).join("")}
    <div class="chips" style="margin-top:10px">${best.map(([k, v]) => `<span class="chip">${esc(ATTR_PT[k])} <b>${nf(v, 0)}</b></span>`).join("")}</div>`;
}

function h2h(p, r, why, prof) {
  if (!r) return `<p class="note">Sem outro jogador para comparar.</p>`;
  return `<div class="vs-head"><span class="vs-plate a">${esc(p.name)}</span><span class="vs-mid">vs</span><span class="vs-plate b">${esc(r.name)}</span></div>
    ${prof.metrics.map(([m, label, , inv], i) => `<div class="vs-row">
      <span class="va">${fm(m, p[m])}</span><span class="bar l"><i style="width:${p.pcts[i].toFixed(0)}%"></i></span>
      <span class="lbl">${esc(label)}${inv ? "<br><span class='muted'>menor é melhor</span>" : ""}</span>
      <span class="bar r"><i style="width:${r.pcts[i].toFixed(0)}%"></i></span><span class="vb">${fm(m, r[m])}</span></div>`).join("")}
    <p class="note">Barras em percentil; números por 90 minutos. Comparando com ${esc(r.name)} (${Math.round(r.score)}): ${esc(why)}.</p>`;
}

function radar(p, r, prof) {
  const labels = prof.metrics.map(m => m[1].replace("/90", ""));
  const n = labels.length, R = 110, cx = 210, cy = 160;
  const pt = (i, rad) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)]; };
  let g = "";
  for (const lv of [25, 50, 75, 100]) g += `<polygon points="${labels.map((_, i) => pt(i, R * lv / 100).join(",")).join(" ")}" fill="none" stroke="#e3e6ec"/>`;
  labels.forEach((l, i) => {
    const [tx, ty] = pt(i, R + 14);
    g += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${tx < cx - 6 ? "end" : tx > cx + 6 ? "start" : "middle"}" dominant-baseline="middle">${esc(l)}</text>`;
  });
  const poly = (q, color, fill) => `<polygon points="${q.pcts.map((v, i) => pt(i, R * v / 100).join(",")).join(" ")}" fill="${fill}" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
  if (r) g += poly(r, "#2563eb", "rgba(37,99,235,.10)");
  g += poly(p, "#14161b", "rgba(20,22,27,.12)");
  return `<svg class="radar" viewBox="0 0 420 320" role="img" aria-label="Radar de percentis">${g}</svg>
    <div class="legend"><span><i style="background:#14161b"></i>${esc(p.name)}</span>${r ? `<span><i style="background:#2563eb"></i>${esc(r.name)}</span>` : ""}</div>`;
}

function numbers(p, prof) {
  return `<table class="mtable"><tbody>${prof.metrics.map(([m, label, , inv], i) => `<tr><td>${esc(label)}${inv ? " <span class='muted'>(menor é melhor)</span>" : ""}</td>
    <td>${fm(m, p[m])}</td><td><span class="pct"><i style="background:${pctColor(p.pcts[i])}"></i>${Math.round(p.pcts[i])}</span></td></tr>`).join("")}</tbody></table>
    <p class="note">Percentil contra ${nint(p.poolSize)} ${prof.plural} com pelo menos ${nint(S.f.min)} minutos.</p>`;
}

// ---------- Eventos ----------
// ao fechar a ficha, o foco volta para o botão que a abriu (ou o equivalente depois de redesenhar a página)
function backToOpener() {
  const o = S.opener; S.opener = null; if (!o) return;
  const el = document.body.contains(o) ? o : document.querySelector(`[data-open="${o.dataset.open}"]`);
  if (el) el.focus({ preventScroll: true });
}
// nomes antigos ou que aparecem em texto
const ROUTE_ALIAS = { rodizio: "minutagem", elenco_condicao: "condicao", ranking: "moneyball" };
function go(page) {
  page = ROUTE_ALIAS[page] || page;
  S.page = PAGES[page] ? page : "inicio";
  S.sel = null;
  render();
  window.scrollTo({ top: 0 });
}
function setF(k, v) { S.f[k] = v; persist(); }
function toggleWatch(idx) {
  const p = S.byIdx.get(idx) || S.squad.find(x => x.idx === idx); if (!p) return;
  const k = keyOf(p); S.watch.has(k) ? S.watch.delete(k) : S.watch.add(k); persist(); render();
}

function init() {
  const view = $("view");
  let typing;
  view.addEventListener("change", e => {
    const ms = e.target.closest("[data-mt-sel]"); if (ms) { mtState().i = +ms.value; render(); return; }
    const el = e.target.closest("[data-hub]"); if (!el) return;
    const h = hubState(); h[el.dataset.hub] = el.value;
    if (el.dataset.hub === "group" && el.value === "GOL") Object.assign(h, { preset: "gk", kx: "", ky: "" });
    persist(); render();
  });
  view.addEventListener("mouseover", e => { const d = e.target.closest(".sc-dot"); if (d) showTip(d); });
  view.addEventListener("mouseout", e => { const d = e.target.closest(".sc-dot"); if (d && !d.contains(e.relatedTarget)) hideTip(d); });
  view.addEventListener("input", e => { if (e.target.matches("[data-dp-q]")) dpFilter(e.target); });
  view.addEventListener("keydown", e => {
    if (!e.target.matches("[data-dp-q]")) return;
    if (e.key === "Escape") e.target.closest(".dp").classList.remove("open");
    if (e.key === "Enter") { const r = [...e.target.closest(".dp").querySelectorAll(".dp-row")].find(x => !x.hidden && !x.closest("[data-sec]").hidden); if (r) r.click(); }
  });
  view.addEventListener("input", e => {
    const el = e.target.closest("[data-f]"); if (!el) return;
    setF(el.dataset.f, el.value);
    clearTimeout(typing);
    typing = setTimeout(() => {
      const keep = document.activeElement?.dataset?.f, pos = document.activeElement?.selectionStart;
      render();
      if (keep) { const n = view.querySelector(`[data-f="${keep}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }
    }, el.tagName === "SELECT" ? 0 : 250);
  });
  document.addEventListener("click", e => {
    const t = e.target;
    const go = t.closest("[data-fmgo]"); if (go) { e.stopPropagation(); fmGoClick(go); return; }
    const watch = t.closest("[data-watch]"); if (watch) { e.stopPropagation(); toggleWatch(+watch.dataset.watch); return; }
    const hide = t.closest("[data-hide]");
    if (hide) { e.stopPropagation(); const p = S.byIdx.get(+hide.dataset.hide); if (p) { S.hidden.add(keyOf(p)); persist(); render(); } return; }
    const rl = t.closest("[data-real]"); if (rl) { setF("real", rl.dataset.real === "1"); render(); return; }
    const tog = t.closest("[data-toggle]"); if (tog) { setF(tog.dataset.toggle, !S.f[tog.dataset.toggle]); render(); return; }
    const sort = t.closest("[data-sort]"); if (sort) { S.sort = sort.dataset.sort; render(); return; }
    const vw = t.closest("[data-view]"); if (vw) { S.view = vw.dataset.view; persist(); render(); return; }
    const pg = t.closest("[data-pg]"); if (pg) { S.pageNo += +pg.dataset.pg; render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const tab = t.closest("[data-tab]"); if (tab) { S.tab = tab.dataset.tab; renderSheet(); return; }
    const hm = t.closest("[data-hub-mode]"); if (hm) { hubState().mode = hm.dataset.hubMode; S.hub.kx = S.hub.ky = ""; persist(); render(); return; }
    const hs = t.closest("[data-hub-scope]"); if (hs) { hubState().scope = hs.dataset.hubScope; persist(); render(); return; }
    const hp = t.closest("[data-hub-preset]"); if (hp) { Object.assign(hubState(), { preset: hp.dataset.hubPreset, kx: "", ky: "" }); persist(); render(); return; }
    // seletor de liga
    const dpo = t.closest("[data-dp-open]");
    if (dpo) {
      const w = dpo.closest(".dp"), open = !w.classList.contains("open");
      document.querySelectorAll(".dp.open").forEach(x => x.classList.remove("open"));
      if (open) { w.classList.add("open"); const i = w.querySelector("[data-dp-q]"); i.value = ""; dpFilter(i); i.focus(); const on = w.querySelector(".dp-row.on"); if (on) on.scrollIntoView({ block: "nearest" }); }
      return;
    }
    const dpp = t.closest("[data-dp-pick]");
    if (dpp) { const h = hubState(); h[dpp.dataset.dpPick] = dpp.dataset.key; persist(); render(); return; }
    if (!t.closest(".dp")) document.querySelectorAll(".dp.open").forEach(x => x.classList.remove("open"));
    const so = t.closest("[data-sim-out]"); if (so) { S.sim = S.sim || { out: new Set(), in: new Set() }; const u = +so.dataset.simOut; S.sim.out.has(u) ? S.sim.out.delete(u) : S.sim.out.add(u); render(); return; }
    const si = t.closest("[data-sim-in]"); if (si) { S.sim = S.sim || { out: new Set(), in: new Set() }; const k0 = si.dataset.simIn, k = isNaN(+k0) ? k0 : +k0; S.sim.in.has(k) ? S.sim.in.delete(k) : S.sim.in.add(k); render(); return; }
    const mi = t.closest("[data-mt-i]"); if (mi) { e.preventDefault(); mtState().i = +mi.dataset.mtI; render(); return; }
    const mv = t.closest("[data-mt-view]"); if (mv) { e.preventDefault(); mtState().view = mv.dataset.mtView; render(); return; }
    const msc = t.closest("[data-mt-scope]"); if (msc) { mtState().scope = msc.dataset.mtScope; render(); return; }
    const shb = t.closest("[data-share]"); if (shb) { const sp = shareSpec(shb.dataset.share); if (sp && sp.custom) sp.custom(); else if (sp) shareImage(sp.spec, sp.name); return; }
    const ph = t.closest("[data-phase]"); if (ph) { switchPhase(ph.dataset.phase); return; }
    if (acClick(t) || jnClick(t) || rcClick(t) || fnClick(t) || crClick(t) || tmClick(t) || indClick(t) || olClick(t) || lnClick(t) || mtFixClick(t)) return;
    if (t.closest("[data-train-undo]")) { if (confirm(`Voltar ${S.trainUndo.length} sessões para o que estavam antes?${tmAutoOn() ? " O Automático fica desligado." : ""}`)) tmUndo(); return; }
    if (t.closest("[data-tactic-read]")) { readTactic(); return; }
    if (t.closest("[data-lvview]")) { localStorage.setItem(LV_VIEW, t.closest("[data-lvview]").dataset.lvview); render(); return; }
    if (t.closest("[data-lvtips]")) { localStorage.setItem(LV_TIPS, lvTipsOn() ? "0" : "1"); render(); return; }
    if (t.closest("[data-lvovl]")) { lvToggleOverlay(); return; }
    if (t.closest("[data-lvpos]")) { const K = Object.keys(LV_CORNER); localStorage.setItem(LV_POS, K[(K.indexOf(lvPos()) + 1) % K.length]); lvTest(); render(); return; }
    if (t.closest("[data-lvntf]")) { lvToggleNotify(); return; }
    if (t.closest("[data-lvsnd]")) { const on = !lvSoundOn(); localStorage.setItem(LV_SND, on ? "1" : "0"); if (on) lvBeep(); render(); return; }
    const lvs = t.closest("[data-lvsort]"); if (lvs) { const k = lvs.dataset.lvsort; S.lvDir = S.lvSort === k ? -(S.lvDir || -1) : -1; S.lvSort = k; render(); return; }
    const tph = t.closest("[data-tph]"); if (tph) { switchPhase(tph.dataset.tph, "tph"); return; }
    const mdv = t.closest("[data-md-view]"); if (mdv) { S.mdView = mdv.dataset.mdView; render(); return; }
    const ms_ = t.closest("[data-mt-side]"); if (ms_) { mtState().side = ms_.dataset.mtSide; render(); return; }
    const fm_ = t.closest("[data-formation]"); if (fm_) { S.formation = fm_.dataset.formation; persist(); render(); return; }
    const rf = t.closest("[data-reinforce]");
    if (rf) { Object.assign(S.f, { profile: rf.dataset.reinforce, wage: String(Math.round(+rf.dataset.cap * moneyK())), ageMax: 30, min: 900, hideMine: true }); S.sort = "cb"; persist(); location.hash = "#moneyball"; return; }
    const prof = t.closest("[data-profile]"); if (prof) { setF("profile", prof.dataset.profile); location.hash = "#moneyball"; return; }
    const open = t.closest("[data-open]"); if (open) { S.opener = open; S.sel = +open.dataset.open; renderSheet(); $("sheet").focus({ preventScroll: true }); return; }
    if (t.closest("#shClose") || t.id === "scrim") { S.sel = null; renderSheet(); render(); backToOpener(); return; }
    if (t.closest("#shPin")) { S.ref = S.ref === S.sel ? null : S.sel; renderSheet(); return; }
    const card = t.closest(".pc, tr[data-idx]");
    if (card && card.dataset.idx) { S.sel = +card.dataset.idx; render(); }
  });
  gSearchInit();
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("gSearch").focus(); $("gSearch").select(); return; }
    if (e.key === "Escape" && S.sel != null) { S.sel = null; render(); backToOpener(); return; }
    if (e.target.matches("input, select")) return;
    if (e.key === "Enter" && e.target.closest(".pc")) { S.sel = +e.target.closest(".pc").dataset.idx; render(); }
  });
  $("btnScan").onclick = () => { if (!confirm(`Reler a base inteira do FM? Leva uns 8 minutos e o jogo continua jogável.${S.status.lastScanEnd ? ` Última leitura: ${S.status.lastScanEnd}.` : ""}`)) return; fetch("/api/scan").then(() => { S.loadedAt = -1; }); };
  window.addEventListener("hashchange", () => go(location.hash.slice(1)));
  go(location.hash.slice(1) || "inicio");
  poll();
}
init();
