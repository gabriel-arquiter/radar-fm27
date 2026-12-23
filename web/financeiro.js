// ===== Financeiro: o dinheiro do clube, lido do FM, e as negociações que você faz com ele =====
// O que vem do FM aparece como "no FM". O que você negocia aqui corre no calendário do save: cada proposta tem prazo de
// resposta, contraproposta e assinatura. O dinheiro combinado entra num extrato do Radar, e a fila "Para levar ao FM"
// mostra o que ainda não está no save. Nada é gravado no jogo sem você apertar o botão.
// Valores do Radar: sempre na moeda da tela. Valores do FM: em libras, convertidos por moneyCfg().rate.
const FN_TABS = [["resumo", "Resumo", "pulse"], ["raiox", "Raio-X", "chart"], ["mover", "Mover dinheiro", "swap"], ["dividas", "Dívidas e empréstimos", "doc"], ["patro", "Patrocínios", "shirt"], ["estadio", "Estádio", "home"], ["tecnico", "Sua carreira", "head"], ["agenda", "Agenda e histórico", "cal"]];
const finCur = x => (+x || 0) * moneyCfg().rate;
const fnK = k => { const v = ((S.fin || {}).v || {})[k]; return typeof v === "number" ? v : null; };
const fnAmt = v => v == null || isNaN(v) ? "–" : `${v < 0 ? "−" : ""}${moneyAmt(Math.abs(v))}`, fnSgn = v => `${v < 0 ? "−" : "+"}${moneyAmt(Math.abs(v))}`;
const fnPl = (n, a, b) => `${nint(n)} ${n === 1 ? a : b}`, fnRound = v => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, Math.abs(v)))) - 1)); return Math.round(v / p) * p; };
const fnAdd = (iso, d) => acIso(acNum(iso) + d), fnDays = (a, b) => acNum(b) - acNum(a);
function fnMonth(iso, m) { const y = +iso.slice(0, 4), k = +iso.slice(5, 7) - 1 + m, d = +iso.slice(8, 10), yy = y + Math.floor(k / 12), mm = ((k % 12) + 12) % 12, last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate(); return `${yy}-${String(mm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`; }

// ---------- Ler e guardar ----------
// depois de gravar, a tela do FM demora a atualizar: valem os números lidos direto da ficha do clube
function fnFresh(q) {
  const v = ((q || {}).data || {}).v, n = (q || {}).now; S.fnLag = null; if (!v || !n) return; const K = ["OverallBalance", "TransferBudget", "WageBudget", "CurrentWageSpending"];
  S.fnLag = K.some((k, i) => v[k] !== n[i]); K.forEach((k, i) => v[k] = n[i]); S._fnD = null;
}
async function fnLoad() {
  if (S._fnLd || !(S.status || {}).club && !S.fin) return; S._fnLd = 1;
  const [r, a] = await Promise.all([getJson("/api/finance").catch(e => ({ err: String(e.message) })), getJson("/api/kv/acordos").catch(() => S.fnMem || {})]); S._fnLd = 0;
  fnFresh(r); S.fnOld = r.err === "404"; S.fnState = r.state || ""; S.fnErr = r.error || ""; S.fin = r.data || null; S.fnPen = r.pen || null; S.fnHist = r.months || []; S.fnMem = a || {}; S.fnAt = 1;
  if (S.page === "financeiro" || S.page === "academia") render(); fnAuto();
}
// liga ao FM sozinho: com o Financeiro aberto, lê as contas quando o dia do save muda ou quando a ficha do clube ainda não foi achada
const fnOn = W => !!W && (W.on != null ? W.on : W.found != null);
const fnTyping = () => S.fnDr || S._fnPd || /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");
async function fnAuto() {
  const st = S.status || {}, off = () => S.page !== "financeiro" || S._fnAu || S.fnState === "lendo" || !st.club || !st.gameDate || st.live || /selftest/.test(location.search);
  if (off() || /procurando|completando|estat|lendo a base/i.test(st.phase || "")) return;
  const q = await getJson("/api/finance").catch(() => null); if (!q || off() || q.state === "lendo") return;
  const W = q.pen || {}, was = JSON.stringify(S.fnPen), old = !q.data || q.data.date !== st.gameDate, lost = fnOn(W) && !W.found && !W.busy; S.fnPen = q.pen || null;
  if (!old && !lost) { S.fnTry = null; if (JSON.stringify(S.fnPen) !== was && !fnTyping()) render(); return; }
  const T = S.fnTry && S.fnTry.d === st.gameDate ? S.fnTry : S.fnTry = { d: st.gameDate, n: 0, t: 0 }; if (T.n >= 3 || Date.now() - T.t < 20000) return;
  T.n++; T.t = Date.now(); S._fnAu = 1; try { await fnRead(true); } finally { S._fnAu = 0; } if (!fnTyping() && S.page === "financeiro") render();
}
setInterval(fnAuto, 8000); document.addEventListener("pointerdown", () => S._fnPd = 1, true); for (const e of ["pointerup", "pointercancel"]) document.addEventListener(e, () => S._fnPd = 0, true);
async function fnRead(quiet) {
  const r = await fetch("/api/finance/read", { headers: { "X-Radar": "1" } }).then(x => x.json()).catch(() => null);
  if (quiet && (!r || !r.ok)) return; if (!r || !r.ok) { S.fnErr = "o Radar não respondeu. Confira se o FM está aberto com o save carregado"; render(); return; }
  if (!quiet) { S.fnState = "lendo"; S.fnErr = ""; render(); }
  for (let i = 0; i < 20; i++) {
    await new Promise(z => setTimeout(z, 700)); const q = await getJson("/api/finance").catch(() => null); if (!q || q.state === "lendo" || (q.state === "parado" && i < 6)) continue;
    S.fnState = q.state; S.fnErr = quiet && S.fin ? "" : q.error || ""; if (q.data) { fnFresh(q); S.fin = q.data; S.fnPen = q.pen || null; if (q.state === "pronto") { fnSnap(); fnMonths(); } } break;
  }
  if (S.fnState === "lendo") { S.fnState = "erro"; S.fnErr = "o FM demorou demais para responder"; } if (!quiet) render();
}
// os meses fechados chegam alguns segundos depois, de outra parte do FM
async function fnMonths() { for (let i = 0; i < 40; i++) { const q = await getJson("/api/finance").catch(() => null); if (q && !(q.pen || {}).busy) { S.fnPen = q.pen || null; S.fnHist = q.months || []; if (S.page === "financeiro" && !fnTyping()) render(); return; } await new Promise(z => setTimeout(z, 1500)); } }
const FN_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function fnHist() {   // [{ m: "2029-08", bal, net, inc, out }], do mais antigo ao mais novo
  const H = S.fnHist || [], d = fnDate((S.fin || {}).date) || acToday(), r = moneyCfg().rate; return H.map((h, i) => ({ m: fnMonth(d.slice(0, 8) + "01", i - H.length).slice(0, 7), bal: h[0] * r, net: h[1] * r, inc: h[2] * r, out: h[3] * r }));
}
const fnMes = m => `${FN_MES[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;
// uma foto por dia de save: vira a linha do caixa
function fnSnap() { const v = S.fin.v || {}; if (typeof v.OverallBalance !== "number") return; const k = "c" + acToday(), x = [v.OverallBalance, v.TransferBudget || 0, 0]; (S.fnMem = S.fnMem || {})[k] = x; fnSet(k, x); }
const fnSet = (k, x) => fetch(`/api/kv/acordos/set/${encodeURIComponent(k)}/${encodeURIComponent(x == null ? "" : JSON.stringify(x))}`, { headers: { "X-Radar": "1" } }).then(r => r.ok).catch(() => false);
async function fnSave(k, x, msg = "") {
  S.fnMem = S.fnMem || {}; const was = S.fnMem[k]; if (x == null) delete S.fnMem[k]; else S.fnMem[k] = x; const ok = await fnSet(k, x);
  if (!ok) { if (was === undefined) delete S.fnMem[k]; else S.fnMem[k] = was; }
  S.fnMsg = ok ? msg : "Não consegui guardar. Confira se o FM está aberto com o save carregado e tente de novo."; S.fnMsgBad = !ok; render(); return ok;
}
// o FM manda dinheiro como número (libras) ou como texto da tela ("88,88m R$", "1,09M R$": m é mil, M é milhão)
function fnMon(x) {
  if (typeof x === "number") return x * moneyCfg().rate; const m = /(-?[\d.,]+)\s*(m|M|mM|B|mil|k)?/.exec(String(x || "").replace(/[\u00a0\u202f]/g, " ")); if (!m) return null;
  const n = parseFloat(m[1].replace(/\./g, "").replace(",", ".")); return isNaN(n) ? null : n * ({ m: 1e3, mil: 1e3, k: 1e3, M: 1e6, mM: 1e9, B: 1e9 }[m[2]] || 1);
}
// datas: "2/8/2030" ou o número empacotado do FM (ano em 2^17, dia do ano em 2^8)
function fnDate(x) {
  const s = String(x || ""), a = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); if (a) return `${a[3]}-${a[2].padStart(2, "0")}-${a[1].padStart(2, "0")}`;
  const g = /Data1 = (\d+)/.exec(s); if (!g) return ""; const n = +g[1], y = n >> 17, d = (n >> 8) & 511; return y > 1900 && y < 2200 && d > 0 && d < 367 ? acIso(acNum(`${y}-01-01`) + d - 1) : "";
}
const fnInt = x => typeof x === "number" ? x : (m => m ? +m[0].replace(/\D/g, "") : null)(/\d[\d.\u00a0]*/.exec(String(x || "")));
const fnTxt = x => typeof x === "string" && !/DynamicReference|GameDate|^N\/D$/.test(x) ? x : "";

// tudo que as telas usam, já na moeda da tela
function fnData() {
  if (S._fnD && S._fnD.f === S.fin && S._fnD.r === moneyCfg().rate) return S._fnD;
  const F = S.fin || {}, v = F.v || {}, L = F.lists || {}, n = k => typeof v[k] === "number" ? v[k] * moneyCfg().rate : null, sum = (k, re) => (L[k] || []).filter(x => !re || re.test(x.Name)).reduce((s, x) => s + (+x.PropertyValue || 0), 0) * moneyCfg().rate;
  const rev = n("TotalIncomeLastSeason") || n("TotalIncomeThisSeason") || 0, exp = n("TotalExpenditureLastSeason") || n("TotalExpenditureThisSeason") || 0;
  const debts = (L.debts || []).map((d, i) => ({ id: "fm" + i, t: d.Title || "Dívida", orig: fnMon(d.OriginalDebt) || 0, rem: fnMon(d.RemainingDebt) || 0, mon: fnMon(d.PayablePerMonth) || 0, juros: fnMon(d.Interest) || 0, end: fnDate(d.EndDate) })).filter(d => d.rem > 0 && !/^global$|^total$/i.test(d.t));
  const spons = (L.sponsors || []).map(s => ({ n: s.Name || "Patrocínio", v: fnMon(s.SponsorshipValuePerSeason) || 0, dur: s.Duration || "", end: fnDate(s.DateString) || fnDate(s.EndDate) }));
  const own = fnTxt(v["Stadium.OwnedByString"]), city = /concelho|câmara|camara|município|municipio|municipal|prefeitura|council|estado|governo/i.test(own);
  return S._fnD = { f: S.fin, r: moneyCfg().rate, cash: n("OverallBalance"), transfer: n("TransferBudget"), transferNext: n("TransferBudgetNextSeason"), wageW: n("WageBudget"), spendW: n("CurrentWageSpending"), rev, exp, revNow: n("TotalIncomeThisSeason"), expNow: n("TotalExpenditureThisSeason"), expM: exp / 12, trend: (rev - exp) / 12, transferDebt: n("TransferDebt") || 0,
    debts, debt: debts.reduce((s, d) => s + d.rem, 0), debtM: debts.reduce((s, d) => s + d.mon, 0), spons, taxes: sum("outSeason", /impost/i),
    st: { n: fnTxt(v["Stadium.Name"]) || "Estádio do clube", cap: fnInt(v["Stadium.Capacity"]) || 0, own, city, mine: !!own && !city && (/clube|club/i.test(own) || fold(own) === fold((S.status || {}).club || "")), rent: fnMon(v["Stadium.Rent"]) || 0, year: fnInt(v["Stadium.YearBuilt"]), att: fnInt(v.AverageAttendance) || fnInt(v.AverageOrExpectedAttendance) || 0, town: fnTxt(v["Stadium.City.Name"]) },
    sal: typeof v.ContextContractWeeklyWage === "number" ? v.ContextContractWeeklyWage * moneyCfg().rate * 52 / 12 : null, career: fnMon(v.HumanTotalCareerEarnings), badge: fnTxt(v["CoachingBadges.CoachingQualificationBadgeString"]), chair: fnTxt(v.ChairmanStatusString), intake: +v.DaysUntilYouthIntake || 0,
    fac: [["Treino", v["TrainingFacilityRating.Rating"], fnTxt(v["TrainingFacilityRating.DescriptionShort"])], ["Base", v["YouthFacilityRating.Rating"], fnTxt(v["YouthFacilityRating.DescriptionShort"])], ["Camarotes", v["CorporateFacilityRating.Rating"], fnTxt(v["CorporateFacilityRating.DescriptionShort"])]].filter(x => x[2]) };
}

// ---------- Quem está do outro lado ----------
// max: parcelas · rate: juros ao mês que ele pede · cap: quanto empresta, em fatia da receita anual · min: entrada mínima · cut: desconto à vista
const FN_CRED = {
  banco: { n: "Banco", ic: "money", max: 60, min: .1, rate: 1.4, cap: .45, cut: .12, d: "Empresta mais e em mais tempo. Cobra juros por isso." },
  publico: { n: "Órgão público", ic: "doc", max: 60, min: .05, rate: .7, cap: .2, cut: .3, d: "Os juros mais baixos. Empresta pouco e quer o clube em dia." },
  clube: { n: "Outro clube", ic: "shield", max: 18, min: .3, rate: .9, cap: .1, cut: .15, d: "Prazo curto e valor pequeno." },
  parceiro: { n: "Investidor", ic: "team", max: 36, min: .15, rate: 1.9, cap: .35, cut: .2, d: "Aceita clube em aperto, com os juros mais altos." },
};
const FN_BRANDS = [["Café Serra Alta", "alimentos"], ["Tintas Boreal", "construção"], ["Mercado Baía Sul", "varejo"], ["Banco Ipê Azul", "banco"], ["Águas da Nascente", "bebidas"], ["Drogaria Bom Vale", "saúde"], ["Rota Leste Transportes", "logística"], ["Fibra Litoral", "internet"], ["Solar Meridiano", "energia"], ["Construtora Pedra Viva", "construção"], ["Moto Farol", "veículos"], ["Clínica Passo Firme", "saúde"], ["Colégio Novo Porto", "educação"], ["Padaria Trigo Dourado", "alimentos"], ["Seguros Âncora Norte", "seguros"], ["Pneus Estrada Real", "veículos"], ["Óptica Lince", "varejo"], ["Hotel Mirante", "turismo"]];
// f: fatia do valor do máster · x, y: onde fica o alfinete na camisa (em %)
const FN_SPOT = {
  peito: { n: "Peito (máster)", f: 1, x: 50, y: 40 }, manga: { n: "Mangas", f: .28, x: 14, y: 30 }, costas: { n: "Costas", f: .45, x: 86, y: 30 }, barra: { n: "Barra da camisa", f: .16, x: 50, y: 82 },
  calcao: { n: "Calção", f: .15, ic: "shirt" }, treino: { n: "Uniforme de treino", f: .3, ic: "bolt" }, placas: { n: "Placas do campo", f: .22, ic: "wall" }, naming: { n: "Nome do estádio", f: .9, ic: "home" }, ct: { n: "Nome do CT", f: .35, ic: "gym" }, redes: { n: "Redes sociais", f: .12, ic: "pulse" },
};
const fnSeed = w => acRng(`${(S.status || {}).club}|${w}`), fnQuarter = iso => `${iso.slice(0, 4)}.${Math.floor((+iso.slice(5, 7) - 1) / 3)}`, fnQEnd = iso => { const q = Math.floor((+iso.slice(5, 7) - 1) / 3); return acIso(Math.round(Date.UTC(+iso.slice(0, 4), q * 3 + 3, 1) / 864e5) - 1); };
const fnBase = () => { const D = fnData(), m = D.spons.find(s => /principal/i.test(s.n)) || D.spons.slice().sort((a, b) => b.v - a.v)[0]; return Math.max(1500, m && m.v ? m.v : D.rev * .03); };
const fnFair = spot => fnBase() * FN_SPOT[spot].f;
function fnTaken(spot) {
  const D = fnData(), t = acToday(), g = fnNegs().find(x => x.k === "spon" && x.ref === spot && x.st === "fechada" && x.fim > t); if (g) return { who: g.who, v: g.t.v, end: g.fim, g };
  const ad = D.spons.filter(s => /adicional/i.test(s.n)), f = spot === "peito" ? D.spons.find(s => /principal/i.test(s.n)) : spot === "costas" ? ad[0] : spot === "manga" ? ad[1] : null; return f && (!f.end || f.end > t) ? { who: "Contrato do FM", v: f.v, end: f.end, fm: f.n } : null;
}
// marcas interessadas em cada espaço: mudam a cada trimestre do save
function fnOffers(spot) {
  const q = fnQuarter(acToday()), r = fnSeed(`marca|${spot}|${q}`), L = [], used = new Set(fnNegs().filter(g => g.k === "spon" && (g.st === "aberta" || g.st === "fechada" && g.fim > acToday())).map(g => g.who)), n = 2 + (r() < .5 ? 1 : 0);
  for (let i = 0; i < 40 && L.length < n; i++) { const b = r.pick(FN_BRANDS), id = `${spot}.${q}.${L.length}`; if (L.some(x => x.b === b[0])) continue; L.push({ id, spot, b: b[0], seg: b[1], v: fnRound(fnFair(spot) * (.62 + r() * .36)), y: 1 + Math.floor(r() * 3), up: r.pick([0, 0, 20, 30, 40]) }); }
  return L.filter(o => !used.has(o.b) && !fnNegs().some(g => g.of === o.id));
}
const fnSeat = () => 220 * moneyCfg().rate, fnStValue = () => fnData().st.cap * fnSeat() * .8;
function fnBuyers() { const q = fnQuarter(acToday()), r = fnSeed("compra|" + q), v = fnStValue(); return ["Grupo Arena Costeira", "Fundo Quatro Linhas", "Construtora Pedra Viva"].map((b, i) => ({ id: `est.${q}.${i}`, b, v: fnRound(v * (.6 + r() * .35)), al: fnRound(v * (.004 + r() * .003)) })).slice(0, 2 + (r() < .5 ? 1 : 0)).filter(o => !fnNegs().some(g => g.of === o.id)); }

// ---------- A mesa: propostas, respostas e assinatura ----------
// g = { k: tipo, who, ref, of, dias, h: [[quem, dia, termos]...], st, sd, t (termos fechados), fim, pg: parcelas pagas }
const fnNegs = () => { const t = acToday(); return Object.entries(S.fnMem || {}).filter(([k, g]) => /^g\d+$/.test(k) && g && g.h && g.h[0][1] <= t).map(([id, g]) => ({ ...g, id })).sort((a, b) => a.h[0][1] < b.h[0][1] ? 1 : -1); };
const FN_KIND = { loan: ["Empréstimo", "money"], debt: ["Dívida", "doc"], emb: ["Embargo", "block"], spon: ["Patrocínio", "star"], sell: ["Venda do estádio", "home"], buy: ["Compra do estádio", "home"], rent: ["Estádio alugado", "home"] };
function fnPay(v, n, rate, comp) { if (!(v > 0) || !(n > 0)) return { m: 0, tot: 0 }; const i = rate / 100, m = comp ? (i ? v * i / (1 - Math.pow(1 + i, -n)) : v / n) : v * (1 + i * n) / n; return { m, tot: m * n }; }
const fnTight = () => { const D = fnData(); return acClamp((D.debt + fnOwed()) / Math.max(1, D.rev), 0, 1.5); };   // quanto o clube já deve, em receitas
// o limite de quem está do outro lado; com `r` tem o humor daquele negociador, sem `r` é o que dá para esperar
function fnLimit(g, r) {
  const D = fnData(), z = r ? r.n() * .05 : 0, calm = g.dias >= 15 ? 1.05 : g.dias <= 3 ? .94 : 1, c = FN_CRED[g.cred] || FN_CRED.banco, tight = fnTight();
  if (g.k === "loan") return { rate: c.rate * (1 + tight * .6) * (1 + z) / calm, v: Math.max(D.rev * c.cap * (1 - tight * .6) * (1 + z) * calm, D.rev * .02), n: c.max };
  if (g.k === "debt") return { down: g.rem * c.min * (1 + z) / calm, rate: c.rate * .85 * (1 + z) / calm, n: c.max, cash: g.rem * (1 - c.cut * calm * (1 + z)) };
  if (g.k === "emb") return { down: g.rem * .35 * (1 + z) / calm, rate: 1, n: 12, cash: g.rem * .95 };
  if (g.k === "spon") { const f = fnFair(g.ref); return { v: f * (1.02 + z * 2) * calm }; }
  if (g.k === "sell") return { v: fnStValue() * (.97 + z * 2) * calm };
  if (g.k === "buy") return { v: fnStValue() * (1.1 + z * 2) / calm };
  return { v: fnData().rev * .012 * (1 + z * 2) / calm };
}
// > 0: você pede além do limite deles; <= 0: eles topam
function fnGap(g, t, L) {
  if (g.k === "loan") return Math.max((L.rate - t.rate) / L.rate, t.v / L.v - 1, t.n / L.n - 1);
  if (g.k === "debt" || g.k === "emb") return t.n ? Math.max((L.down - t.down) / Math.max(1, L.down) * .6, (L.rate - t.rate) / L.rate, t.n / L.n - 1) : (L.cash - t.down) / L.cash * 2;
  if (g.k === "spon") { const pull = 1 + (t.y - 1) * .025 - t.up / 100 * .18; return t.v / (L.v * pull) - 1; }
  if (g.k === "sell") return (t.v / L.v - 1) + (t.al ? (L.v * .005 - t.al) / (L.v * .005) * .12 : .06);
  return (L.v - t.v) / L.v;
}
function fnMeet(g, t, L, round) {   // a contraproposta: perto do limite deles, cedendo mais a cada rodada
  const s = [.06, .035, .015][Math.min(2, round - 1)], c = { ...t };
  if (g.k === "loan") { c.rate = +Math.max(t.rate, L.rate * (1 + s)).toFixed(1) || t.rate; if (c.rate < L.rate) c.rate = +(c.rate + .1).toFixed(1); c.v = fnRound(Math.min(t.v, L.v * (1 - s))); c.n = Math.min(t.n, L.n); }
  else if (g.k === "debt" || g.k === "emb") { if (t.n) { c.down = Math.ceil(Math.max(t.down, L.down * (1 + s))); c.rate = Math.max(t.rate, Math.ceil(L.rate * (1 + s) * 10) / 10); c.n = Math.min(t.n, L.n); } else c.down = Math.ceil(Math.max(t.down, L.cash * (1 + s))); }
  else if (g.k === "spon") c.v = fnRound(Math.min(t.v, L.v * (1 + (t.y - 1) * .025 - t.up / 100 * .18) * (1 - s)));
  else if (g.k === "sell") { c.v = fnRound(Math.min(t.v, L.v * (.94 - s))); c.al = fnRound(Math.max(t.al || 0, L.v * .005)); }
  else c.v = fnRound(Math.max(t.v, L.v * (1 + s)));
  return c;
}
const FN_WHY = { loan: ["O risco do clube não permite esses termos.", "Topamos, com estes números."], debt: ["Assim é melhor cobrar pela via normal.", "Dá para renegociar, desde que a entrada e os juros subam um pouco."], emb: ["Sem um sinal mais forte, o embargo continua.", "Com esta entrada, retiramos o embargo na assinatura."], spon: ["A marca vai investir em outro lugar.", "Gostamos do clube, mas o retorno não paga esse valor."], sell: ["O preço está fora do nosso alcance.", "Fechamos por este valor, com você pagando aluguel para continuar jogando aqui."], buy: ["O dono não vende por isso.", "Podemos conversar a partir deste valor."], rent: ["Preferimos manter o estádio livre.", "Por este aluguel, o estádio é de vocês nos dias de jogo."] };
function fnState(g) {
  const t = acToday(), last = g.h[g.h.length - 1], round = g.h.filter(x => x[0] === "eu").length; if (g.st !== "aberta") return { s: g.st, t: g.t || last[2], d: g.sd || last[1] };
  const due = fnAdd(last[1], g.dias); if (t < due) return { s: "espera", t: last[2], d: due };
  const r = fnSeed(`${g.id}|${g.who}|${round}`), L = fnLimit(g, r), gap = fnGap(g, last[2], L), lim = fnAdd(due, 21); if (t > lim) return { s: "venceu", t: last[2], d: lim };
  if (gap <= .001) return { s: "aceita", t: last[2], d: due, lim, why: "Fechado. É só assinar." }; if (gap > .65 || round > 4) return { s: "recusa", t: last[2], d: due, why: round > 4 ? "Foram rodadas demais. A conversa acabou." : FN_WHY[g.k][0] };
  return { s: "contra", t: fnMeet(g, last[2], L, round), was: last[2], d: due, lim, why: FN_WHY[g.k][1] };
}
const fnMood = (g, t) => { const x = fnGap(g, t, fnLimit(g)); return x <= -.04 ? ["Devem aceitar", "good", 92] : x <= .04 ? ["Podem aceitar", "good", 68] : x <= .3 ? ["Vão pedir mais", "warn", 42] : x <= .65 ? ["Longe do que eles querem", "warn", 22] : ["Devem recusar", "bad", 6]; };
// dinheiro de um negócio: [dia, valor, rótulo] do começo ao fim
function fnFlow(g) {
  const t = g.t, d = g.sd, L = [], nm = fnTitle(g); if (!t || !d) return L;
  if (g.k === "loan") { L.push([d, t.v, nm + ": dinheiro recebido"]); const p = fnPay(t.v, t.n, t.rate, t.comp).m; for (let i = 1; i <= t.n; i++) L.push([fnMonth(d, i), -p, `${nm}: parcela ${i} de ${t.n}`]); }
  else if (g.k === "debt" || g.k === "emb") { if (t.down) L.push([d, -t.down, nm + (t.n ? ": entrada" : ": à vista")]); const p = fnPay(g.rem - t.down, t.n, t.rate, t.comp).m; for (let i = 1; i <= t.n; i++) L.push([fnMonth(d, i), -p, `${nm}: parcela ${i} de ${t.n}`]); }
  else if (g.k === "spon") { const tot = t.v * t.y, up = tot * t.up / 100; if (up) L.push([d, up, nm + ": luvas"]); for (let i = 1; i <= t.y * 12; i++) L.push([fnMonth(d, i), (tot - up) / (t.y * 12), nm + ": mensalidade"]); }
  else if (g.k === "sell") { L.push([d, t.v, nm]); for (let i = 1; i <= 60 && t.al; i++) L.push([fnMonth(d, i), -t.al, "Aluguel do estádio"]); }
  else if (g.k === "buy") L.push([d, -t.v, nm]);
  else if (g.k === "rent") for (let i = 1; i <= t.y * 12; i++) L.push([fnMonth(d, i), -t.v, nm]);
  return g.quit ? L.filter(x => x[0] <= g.quit) : L;
}
const fnTitle = g => g.k === "spon" ? `${g.who}, ${lcFirst(FN_SPOT[g.ref].n)}` : g.k === "loan" ? `Empréstimo: ${g.who}` : g.k === "debt" ? g.nm : g.k === "emb" ? `Embargo: ${g.nm}` : g.k === "rent" ? `Jogos no estádio: ${g.who}` : `${FN_KIND[g.k][0]}: ${g.who}`;
// obras, reserva para a Academia e quitação antecipada: lançamentos avulsos
const fnLoose = () => Object.entries(S.fnMem || {}).filter(([k, x]) => /^x\d+$/.test(k) && Array.isArray(x) && x[0] <= acToday()).map(([id, x]) => ({ id, d: x[0], v: x[1], l: x[2], tag: x[3] || "" }));
function fnLedger() {   // tudo que já aconteceu e o que ainda vai acontecer
  const t = acToday(), all = [...fnNegs().filter(g => g.st === "fechada").flatMap(g => fnFlow(g).map(x => ({ d: x[0], v: x[1], l: x[2], g: g.id }))), ...fnLoose()].sort((a, b) => a.d < b.d ? -1 : 1);
  return { past: all.filter(x => x.d <= t), next: all.filter(x => x.d > t), sum: all.filter(x => x.d <= t).reduce((s, x) => s + x.v, 0) };
}
const fnOwed = () => fnNegs().filter(g => g.st === "fechada" && ["loan", "debt", "emb"].includes(g.k)).reduce((s, g) => s + fnFlow(g).filter(x => x[0] > acToday() && x[1] < 0).reduce((a, x) => a - x[1], 0), 0);
const fnPost = () => ((S.fnMem || {}).lancado || []).filter(x => x[0] <= acToday()), fnPosted = () => fnPost().reduce((s, x) => s + x[1], 0), fnPend = () => fnLedger().sum - fnPosted(), fnAloc = () => ({ res: 0, obra: 0, ...((S.fnMem || {}).aloc || {}) });
const fnCash = () => { const c = fnData().cash; return c == null ? null : c + fnPend(); }, fnFree = () => { const c = fnCash(), a = fnAloc(); return c == null ? null : c - a.res - a.obra; };
const fnEmb = () => Object.entries(S.fnMem || {}).filter(([k, x]) => /^e\d+$/.test(k) && x && x.d <= acToday()).map(([id, x]) => ({ id, ...x })), fnEmbOn = () => fnEmb().filter(e => !fnNegs().some(g => g.k === "emb" && g.ref === e.id && g.st === "fechada") && !e.fim);
const fnDone = id => fnNegs().find(g => g.k === "debt" && g.ref === id && g.st === "fechada");
const fnNew = p => p + String(Date.now()).slice(-10);

// ---------- Risco e conselho ----------
function fnRisks() {
  const D = fnData(), c = fnCash(), m = D.expM ? c / D.expM : null, owe = fnDebtRows().reduce((s, d) => s + d.rem, 0) + fnOwed(), rr = D.rev ? owe / D.rev : 0, use = D.wageW ? D.spendW / D.wageW : 0, soon = fnLedger().next.filter(x => x.d <= fnAdd(acToday(), 90)).reduce((s, x) => s + Math.min(0, x.v), 0) - fnDebtRows().reduce((s, d) => s + d.mon * 3, 0), em = fnEmbOn();
  const lv = i => [["Tranquilo", "good"], ["Atenção", "warn"], ["Crítico", "bad"]][i], X = [];
  X.push(["Caixa", "bat", c < 0 || m != null && m < 1 ? 2 : m != null && m < 3 ? 1 : 0, c < 0 ? "No vermelho" : m == null ? fnAmt(c) : `Paga ${nf(m, 1)} ${m < 2 ? "mês" : "meses"} de despesa`, D.expM ? `O clube gasta em média ${moneyAmt(D.expM)} por mês.` : "Sem despesas de uma temporada inteira para comparar."]);
  X.push(["Salários", "team", use > 1 ? 2 : use > .92 ? 1 : 0, D.wageW ? `${nf(use * 100, 0)}% do teto usado` : "Sem teto definido", D.wageW ? `Cabem ${moneyAmt((D.wageW - D.spendW) * 52 / 12)} por mês.` : ""]);
  X.push(["Dívidas", "doc", rr > .8 ? 2 : rr > .35 ? 1 : 0, owe > 0 ? `${moneyAmt(owe)} em aberto` : "Nada em aberto", owe > 0 ? `Equivale a ${nf(rr * 100, 0)}% do que entra num ano.` : "O clube tem crédito para negociar."]);
  X.push(["Próximos 90 dias", "cal", soon < 0 && -soon > c ? 2 : soon < 0 && -soon > c * .5 ? 1 : 0, soon < 0 ? `${moneyAmt(-soon)} a pagar` : "Nenhuma parcela", D.transferDebt > 0 ? `Mais ${moneyAmt(D.transferDebt)} de jogadores parcelados no FM.` : "Contando dívidas e acordos."]);
  if (em.length) X.push(["Embargo", "block", 2, fnPl(em.length, "embargo ativo", "embargos ativos"), "O clube fica marcado até o acordo sair."]);
  return X.map(([t, ic, i, h, d]) => ({ t, ic, i, w: lv(i), h, d }));
}
function fnDebtRows() { return fnData().debts.filter(d => !fnDone(d.id)); }
function fnEffect(g, t) {   // o que muda se fechar assim
  const D = fnData(), c = fnCash() || 0; let now = 0, mon = 0, owe = 0;
  if (g.k === "loan") { const p = fnPay(t.v, t.n, t.rate, t.comp); now = t.v; mon = -p.m; owe = p.tot; }
  else if (g.k === "debt" || g.k === "emb") { const p = fnPay(g.rem - t.down, t.n, t.rate, t.comp); now = -t.down; mon = (g.mon || 0) - p.m; owe = p.tot - g.rem; }
  else if (g.k === "spon") { now = t.v * t.y * t.up / 100; mon = t.v * (1 - t.up / 100) / 12; }
  else if (g.k === "sell") { now = t.v; mon = -(t.al || 0); } else if (g.k === "buy") { now = -t.v; mon = D.st.rent / 12; } else mon = -t.v + D.st.rent / 12;
  return { c0: c, c1: c + now, now, mon, owe };
}
function fnAdvice(g, t) {
  const D = fnData(), E = fnEffect(g, t), low = D.expM && E.c1 < D.expM;
  if (E.c1 < 0) return ["bad", "Não cabe no caixa", `O clube ficaria com ${fnAmt(E.c1)}. Baixe a entrada ou busque dinheiro antes.`];
  if (g.k === "loan") { const cost = E.owe - t.v, w = -E.mon / Math.max(1, D.rev / 12); return w > .15 ? ["bad", "Parcela pesada", `Ela leva ${nf(w * 100, 0)}% do que entra por mês. Peça menos ou alongue.`] : cost > t.v * .5 ? ["warn", "Dinheiro caro", `Você paga ${moneyAmt(cost)} só de juros. Prazo menor custa menos.`] : ["ok", "Cabe no orçamento", `A parcela leva ${nf(w * 100, 0)}% do que entra por mês, e os juros somam ${moneyAmt(cost)}.`]; }
  if (g.k === "debt" || g.k === "emb") { if (!t.n) { const s = g.rem - t.down; return low ? ["warn", "Limpa a dívida e seca o caixa", `Sobram ${fnAmt(E.c1)}, menos de um mês de despesas.`] : s > 0 ? ["ok", "Bom negócio", `Você deixa de pagar ${moneyAmt(s)} e se livra da parcela.`] : ["warn", "Sem desconto", "À vista, peça abatimento."]; } return E.mon > 0 && !low ? ["ok", "Alivia o mês", `Sobram ${moneyAmt(E.mon)} a mais por mês${E.owe > 0 ? `, e o total sobe ${moneyAmt(E.owe)}` : ""}.`] : ["warn", low ? "Entrada alta demais" : "A parcela sobe", low ? `Sobram ${fnAmt(E.c1)}, menos de um mês de despesas.` : `São ${moneyAmt(-E.mon)} a mais por mês. Alongue o prazo.`]; }
  if (g.k === "spon") { const f = fnFair(g.ref), x = t.v / f; return x < .8 ? ["warn", "Abaixo do que o espaço vale", `Este espaço vale perto de ${moneyAmt(f)} por temporada. Dá para pedir mais.`] : t.y >= 4 ? ["warn", "Contrato longo", "Se o clube subir de divisão, este valor vai parecer baixo. Prefira 1 a 3 temporadas."] : ["ok", "Preço justo", `O espaço vale perto de ${moneyAmt(f)} por temporada.`]; }
  if (g.k === "sell") { const y = t.al ? t.v / (t.al * 12) : 99; return y < 12 ? ["bad", "O aluguel come a venda", `Em ${nf(y, 0)} anos você devolve tudo em aluguel.`] : ["warn", "Só em emergência", `Resolve o caixa hoje e deixa uma conta para sempre. Em ${nf(y, 0)} anos o aluguel empata com o preço.`]; }
  if (g.k === "buy") return ["warn", "Compra para o futuro", `Acaba o aluguel de ${moneyAmt(D.st.rent)} por ano. No dia a dia muda pouco.`];
  return E.mon < 0 ? ["warn", "Custa mais que hoje", `São ${moneyAmt(-E.mon)} a mais por mês do que o aluguel atual.`] : ["ok", "Mais barato que hoje", `Sobram ${moneyAmt(E.mon)} por mês.`];
}

// ---------- Peças de tela ----------
const fnBtn = (a, l, x = "", cls = "", dis = "") => `<button class="btn ${cls}" data-fn="${a}" ${x}${dis ? ` disabled title="${esc(dis)}"` : ""}>${l}</button>`;
const fnEmpty = (ic, t, d, b = "") => `<div class="fn-empty">${vtile(ic, "", "lg")}<b>${t}</b><p>${d}</p>${b}</div>`;
const fnSrc = fm => fm ? `<span class="fn-src fm">no FM</span>` : `<span class="fn-src">no Radar</span>`;
function fnTerms(g, t) {
  const P = [];
  if (g.k === "loan") { const p = fnPay(t.v, t.n, t.rate, t.comp); P.push(["Recebe", moneyAmt(t.v)], ["Paga", `${t.n}× de ${moneyAmt(p.m)}`], ["Juros", `${nf(t.rate, 1)}% ao mês`]); }
  else if (g.k === "debt" || g.k === "emb") { if (!t.n) P.push(["À vista", moneyAmt(t.down)], ["Desconto", `${nf(100 * (1 - t.down / g.rem), 0)}%`]); else { const p = fnPay(g.rem - t.down, t.n, t.rate, t.comp); P.push(["Entrada", moneyAmt(t.down)], ["Depois", `${t.n}× de ${moneyAmt(p.m)}`], ["Juros", `${nf(t.rate, 1)}% ao mês`]); } }
  else if (g.k === "spon") P.push(["Por temporada", moneyAmt(t.v)], ["Duração", fnPl(t.y, "temporada", "temporadas")], ["Na assinatura", t.up ? moneyAmt(t.v * t.y * t.up / 100) : "nada"]);
  else if (g.k === "sell") P.push(["Preço", moneyAmt(t.v)], ["Aluguel", `${moneyAmt(t.al || 0)}/mês`]); else if (g.k === "buy") P.push(["Preço", moneyAmt(t.v)]); else P.push(["Aluguel", `${moneyAmt(t.v)}/mês`], ["Duração", fnPl(t.y, "temporada", "temporadas")]);
  return `<div class="fn-terms">${P.map(([a, b]) => `<span><small>${a}</small><b>${b}</b></span>`).join("")}</div>`;
}
const FN_ST = { espera: ["Esperando a resposta", ""], aceita: ["Aceitaram", "ok"], contra: ["Fizeram contraproposta", "warn"], recusa: ["Recusaram", "bad"], venceu: ["A resposta venceu", "bad"], fechada: ["Assinado", "ok"], recusada: ["Encerrado", "bad"], desistiu: ["Você desistiu", ""] };
function fnNegCard(g) {
  const s = fnState(g), F = FN_ST[s.s], [, ic] = FN_KIND[g.k]; const day = acBr(s.d).slice(0, 5);
  const acts = s.s === "aceita" ? fnBtn("assina", "Assinar", `data-a="${g.id}"`, "sm primary") + fnBtn("desiste", "Desistir", `data-a="${g.id}"`, "sm") : s.s === "contra" ? fnBtn("assina", "Aceitar a proposta deles", `data-a="${g.id}"`, "sm primary") + fnBtn("responde", "Responder", `data-a="${g.id}"`, "sm") + fnBtn("desiste", "Desistir", `data-a="${g.id}"`, "sm") : s.s === "recusa" || s.s === "venceu" ? fnBtn("tenta", "Tentar outra proposta", `data-a="${g.id}"`, "sm primary") + fnBtn("fecha", "Tirar da lista", `data-a="${g.id}"`, "sm") : fnBtn("desiste", "Retirar a proposta", `data-a="${g.id}"`, "sm");
  return `<div class="fn-neg">${vtile(ic, F[1], "sm")}<div><div class="fn-nh"><b>${esc(fnTitle(g))}</b><span class="fn-tag ${F[1]}">${s.s === "espera" ? `Resposta em ${day}` : F[0]}</span></div>${s.why ? `<p>“${esc(s.why)}”</p>` : ""}${fnTerms(g, s.t)}${s.lim ? `<small class="muted">Vale até ${acBr(s.lim).slice(0, 5)}.</small>` : ""}<div class="chips">${acts}</div></div></div>`;
}
// o caixa mês a mês: o que já passou (lido do FM), hoje e a projeção de 12 meses, com e sem os acordos
function fnLine() {
  const D = fnData(), c0 = D.cash == null ? 0 : D.cash + fnPend(), t = acToday(), N = fnLedger().next, A = [c0], B = [c0], H = fnHist().slice(-24), q = H.length, all0 = fnHist(), tr = all0.length > 11 ? all0.reduce((s, h) => s + h.net, 0) / all0.length : D.trend; for (let m = 1; m <= 12; m++) { const d = fnMonth(t, m), x = N.filter(y => y.d <= d).reduce((s, y) => s + y.v, 0); A.push(c0 + tr * m + x); B.push(c0 + tr * m); }
  const past = [...H.map(h => h.bal), c0], all = [...past, ...A, ...B, 0], lo = Math.min(...all), hi = Math.max(...all, 1), W = 560, HH = 190, n = q + 12, X = i => 8 + i * (W - 16) / n, Y = v => 10 + (HH - 34) * (hi - v) / Math.max(1, hi - lo), P = (L, o) => L.map((v, i) => `${X(i + o).toFixed(1)},${Y(v).toFixed(1)}`).join(" "), diff = N.length > 0, z = Y(0);
  const lb = i => i === q ? "hoje" : i < q ? fnMes(H[i].m) : fnMes(fnMonth(t, i - q)), ticks = q >= 12 ? [0, Math.round(q / 2), q, q + 6, n] : [q, q + 3, q + 6, q + 9, n];
  const F = fnHist(), red = F.filter(h => h.bal < 0), worst = red.slice().sort((a, b) => a.bal - b.bal)[0];
  return { end: A[12], low: Math.min(...A), mid: F.length > 5 ? F.slice(-12).map(h => h.net).sort((a, b) => a - b)[Math.floor(Math.min(12, F.length) / 2)] : null, story: worst ? `Fechou no vermelho ${red.length} dos últimos ${F.length} meses. O pior foi ${fnMes(worst.m)}, com ${fnAmt(worst.bal)}.` : "", svg: `<svg class="fn-line" viewBox="0 0 ${W} ${HH}" role="img" aria-label="Caixa: ${fnAmt(c0)} hoje, ${fnAmt(A[12])} previstos em 12 meses"><rect x="${X(q)}" y="4" width="${X(n) - X(q)}" height="${HH - 28}" rx="10" class="p"/><line x1="0" x2="${W}" y1="${z}" y2="${z}" class="z"/>${q ? `<polyline points="${P(past, 0)}" class="h"/>` : ""}${worst && H.includes(worst) ? `<circle cx="${X(H.indexOf(worst))}" cy="${Y(worst.bal)}" r="4" class="w"/>` : ""}${diff ? `<polyline points="${P(B, q)}" class="b"/>` : ""}<polyline points="${P(A, q)}" class="a"/><circle cx="${X(q)}" cy="${Y(c0)}" r="4.500"/><circle cx="${X(n)}" cy="${Y(A[12])}" r="4"/>${ticks.map(i => `<text x="${X(i)}" y="${HH - 6}" text-anchor="${i === 0 ? "start" : i === n ? "end" : "middle"}">${lb(i)}</text>`).join("")}</svg><p class="note">${q ? `<i class="fn-k h"></i>lido do FM ` : ""}<i class="fn-k a"></i>previsão${diff ? ` com os seus acordos <i class="fn-k b"></i>sem eles` : ""}</p>` };
}

// ---------- Resumo ----------
function fnWaiting() {   // o que espera por você, do mais urgente ao menos
  const L = [], open = fnNegs().filter(g => g.st === "aberta"), D = fnData(), t = acToday();
  for (const g of open) if (fnState(g).s !== "espera") L.push(fnNegCard(g));
  for (const e of fnEmbOn()) if (!open.some(g => g.k === "emb" && g.ref === e.id)) L.push(`<div class="fn-neg">${vtile("block", "bad", "sm")}<div><b>Embargo: ${esc(e.nm)}</b><p>${moneyAmt(e.v)} a favor de ${esc(e.who)}. Ofereça uma entrada para sair.</p><div class="chips">${fnBtn("emb", "Negociar a saída", `data-a="${e.id}"`, "sm primary")}</div></div></div>`);
  for (const s of D.spons) if (s.end && s.end > t && fnDays(t, s.end) <= 45) L.push(`<div class="fn-neg">${vtile("clock", "warn", "sm")}<div><b>${esc(s.n)} acaba em ${fnDays(t, s.end)} dias</b><p>Vale ${moneyAmt(s.v)} por temporada no FM. A renovação sai na tela de patrocínios do jogo.</p></div></div>`);
  return L;
}
function fnIdeas() {   // próximos passos que rendem dinheiro, calculados com os dados do clube
  const D = fnData(), L = [], free = Object.keys(FN_SPOT).filter(s => !fnTaken(s)), best = free.flatMap(s => fnOffers(s)).sort((a, b) => b.v - a.v)[0], R = fnRisks(), debt = fnDebtRows().sort((a, b) => b.rem - a.rem)[0];
  if (best) L.push(["shirt", `${fnPl(free.length, "espaço livre", "espaços livres")} para patrocínio`, `A maior proposta é da ${best.b}: ${moneyAmt(best.v)} por temporada (${lcFirst(FN_SPOT[best.spot].n)}).`, "patro", "Ver propostas", best.spot]);
  if (debt) L.push(["doc", `Renegocie: ${esc(debt.t)}`, `Faltam ${moneyAmt(debt.rem)}. Um prazo maior baixa a parcela de ${moneyAmt(debt.mon)}.`, "dividas", "Negociar"]);
  const end = D.spons.filter(s => s.end > acToday() && fnDays(acToday(), s.end) <= 150).sort((a, b) => b.v - a.v)[0]; if (end) L.push(["clock", `Um contrato do FM acaba em ${fnDays(acToday(), end.end)} dias`, `${esc(end.n)}, de ${moneyAmt(end.v)} por temporada. A renovação sai no jogo.`, "patro", "Ver contratos"]);
  if (!debt && R[0].i > 0) L.push(["money", "O caixa está curto", `Sem dívidas, o clube consegue crédito. Um banco empresta até perto de ${moneyAmt(fnLimit({ k: "loan", cred: "banco", dias: 7 }).v)}.`, "dividas", "Simular empréstimo"]);
  if (!fnAloc().res && (fnFree() || 0) > 0) L.push(["shield", "Separe uma reserva", `Um mês de despesas são ${moneyAmt(D.expM)}. Guardado, ele não some na próxima compra.`, "mover", "Separar"]);
  return L.slice(0, 4);
}
function fnSummary() {
  const R = fnRisks(), W = fnWaiting(), I = fnIdeas(), Q = fnNegs().filter(g => g.st === "aberta" && fnState(g).s === "espera"), ln = fnLine(), D = fnData();
  return `<div class="fn-risks">${R.map(r => `<div class="card-plain fn-risk ${r.w[1]}">${vtile(r.ic, r.w[1] === "good" ? "ok" : r.w[1])}<span><small>${r.t}</small><b>${r.w[0]}</b></span><h3>${r.h}</h3><p>${r.d}</p></div>`).join("")}</div>
    <div class="fin-grid b"><div class="card-plain"><h2 class="card-title">Esperando por você</h2>${W.length ? W.join("") : `<div class="fn-ok">${vtile("check", "ok")}<span><b>Nada pendente agora</b><small>${Q.length ? `${fnPl(Q.length, "proposta sua espera", "propostas suas esperam")} resposta.` : "Respostas e vencimentos aparecem aqui."}</small></span></div>`}
      ${I.length ? `<h3 class="fn-sub">Onde há dinheiro</h3>${I.map(([ic, t, d, tab, b, spot]) => `<div class="fn-idea">${vtile(ic, "", "sm")}<span><b>${t}</b><small>${d}</small></span>${fnBtn("ir", b, `data-a="${tab}"${spot ? ` data-b="${spot}"` : ""}`, "sm")}</div>`).join("")}` : ""}</div>
      <div class="card-plain"><h2 class="card-title">O caixa do clube</h2><p class="fn-big">${fnAmt(ln.end)} <small>${ln.low < 0 ? "e fica no vermelho no caminho" : "daqui a um ano"}</small></p>${ln.svg}<p class="note">${ln.story} ${ln.mid != null ? `Num mês comum ${ln.mid < 0 ? "perde" : "sobra"} ${moneyAmt(Math.abs(ln.mid))}: prêmios, cotas de TV e vendas fecham a conta. ` : ""}A previsão segue a média ${ln.mid != null ? "de todo esse período" : "da temporada passada"}.</p></div></div>${Q.length ? `<div class="card-plain ac-gap"><h2 class="card-title">Propostas na mesa deles</h2><div class="fn-two">${Q.map(fnNegCard).join("")}</div></div>` : ""}${fnQueue()}`;
}

// ---------- Raio-X ----------
const FN_PER = [["Month", "Este mês"], ["Last", "Mês passado"], ["Season", "Temporada"], ["Prev", "Temporada passada"]];
function fnXray() {
  const per = S.fnPer || "Season", L = (S.fin || {}).lists || {}, side = (k, t, cls) => { const R = (L[k + per] || []).map(x => ({ n: x.Name, v: finCur(x.PropertyValue) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v), tot = R.reduce((s, x) => s + x.v, 0), mx = Math.max(1, ...R.map(x => x.v)); return [tot, `<div class="card-plain"><div class="xi-top"><h2 class="card-title">${t}</h2><b class="fn-t">${moneyAmt(tot)}</b></div>${R.map(x => `<div class="fn-x"><span>${esc(x.n)}</span><span class="lvbar ${cls}"><i style="width:${(100 * x.v / mx).toFixed(0)}%"></i></span><b>${moneyAmt(x.v)}</b><small>${nf(100 * x.v / tot, 0)}%</small></div>`).join("") || `<p class="muted">Nada neste período.</p>`}</div>`]; };
  const [i, a] = side("in", "Entrou", "in"), [o, b] = side("out", "Saiu", "out"), n = i - o, top = (L["out" + per] || []).slice().sort((x, y) => (y.PropertyValue || 0) - (x.PropertyValue || 0))[0], one = (L["in" + per] || []).find(x => /pr[ée]mios/i.test(x.Name)), pz = one ? finCur(one.PropertyValue) : 0;
  return `<div class="ac-bar"><div class="seg" role="group" aria-label="Período">${FN_PER.map(([k, t]) => `<button data-fn="per" data-a="${k}" class="${k === per ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div class="card-plain fn-bal"><div><small>${n >= 0 ? "Sobrou" : "Faltou"}</small><b class="${n >= 0 ? "good" : "bad"}">${moneyAmt(Math.abs(n))}</b></div><div class="fn-vs" role="img" aria-label="Entrou ${moneyAmt(i)}, saiu ${moneyAmt(o)}"><span><i class="in" style="width:${(100 * i / Math.max(i, o, 1)).toFixed(0)}%"></i></span><span><i class="out" style="width:${(100 * o / Math.max(i, o, 1)).toFixed(0)}%"></i></span></div><p>${top && o ? `O maior gasto é <b>${esc(lcFirst(top.Name))}</b>, com ${nf(100 * finCur(top.PropertyValue) / o, 0)}% da despesa.` : "Sem despesas no período."}${pz > n && n > 0 ? ` Sem os prêmios de ${moneyAmt(pz)}, o período fecharia no vermelho.` : ""}</p></div>${fnHist().length ? (() => { const H = fnHist().slice(-12), mx = Math.max(1, ...H.flatMap(h => [h.inc, h.out])); return `<div class="card-plain ac-gap"><h2 class="card-title">Mês a mês</h2><div class="ac-flow fn-ag">${H.map(h => `<span><span><i class="in" style="height:${(100 * h.inc / mx).toFixed(0)}%" title="Entrou ${moneyAmt(h.inc)}"></i><i style="height:${(100 * h.out / mx).toFixed(0)}%" title="Saiu ${moneyAmt(h.out)}"></i></span><small>${fnMes(h.m)}</small><b class="${h.net < 0 ? "bad" : "good"}">${fnSgn(h.net)}</b></span>`).join("")}</div><p class="note">Azul entrou, cinza saiu. Em ${fnPl(H.filter(h => h.net < 0).length, "mês", "meses")} dos últimos ${H.length} o clube gastou mais do que recebeu.</p></div>`; })() : ""}<div class="fin-grid b">${a}${b}</div>`;
}

// ---------- Mover dinheiro ----------
const FN_POT = { livre: ["Caixa livre", "money"], res: ["Reserva de emergência", "shield"], obra: ["Fundo de obras", "home"], base: ["Academia", "seed"], transfer: ["Verba de transferências", "swap"], wage: ["Teto da folha", "team"] };
const fnPots = () => { const D = fnData(), a = fnAloc(), q = (S.fnMem || {}).fila || {}; return { livre: fnFree() || 0, res: a.res, obra: a.obra, transfer: q.transfer != null ? q.transfer : D.transfer || 0, wage: q.wage != null ? q.wage : (D.wageW || 0) * 52 / 12, base: typeof acData === "function" && S.acMem && acData() && !acData().early ? acData().cash : null }; };
const FN_WAY = { livre: ["res", "obra", "base", "transfer"], res: ["livre", "obra"], obra: ["livre", "res"], transfer: ["wage", "livre"], wage: ["transfer"] };
function fnMove() {
  const P = fnPots(), M = S.fnMv = { f: "livre", t: "res", p: 25, ...(S.fnMv || {}) }; if (!FN_WAY[M.f].includes(M.t)) M.t = FN_WAY[M.f][0];
  const max = Math.max(0, M.f === "wage" ? P.wage - (fnData().spendW || 0) * 52 / 12 : P[M.f]), v = fnRound(max * M.p / 100), mult = M.f === "transfer" && M.t === "wage" ? 1 / 12 : M.f === "wage" && M.t === "transfer" ? 12 : 1, noAc = M.t === "base" && P.base == null, lim = M.f === "livre" && M.t === "transfer" || M.f === "transfer" && M.t === "livre";
  const pot = k => `<div class="fn-pot ${k === M.f ? "f" : k === M.t ? "t" : ""}">${vtile(FN_POT[k][1], k === M.t ? "ok" : "", "sm")}<span><small>${FN_POT[k][0]}</small><b>${P[k] == null ? "–" : fnAmt(P[k])}${k === "wage" ? "<em>/mês</em>" : ""}</b></span>${fnSrc(k === "transfer" || k === "wage")}</div>`;
  const sel = (n, L, on) => `<div class="fn-pick" role="group">${L.map(k => `<button class="${k === on ? "on" : ""}" data-fn="mv" data-a="${n}" data-b="${k}">${vic(FN_POT[k][1])}${FN_POT[k][0]}</button>`).join("")}</div>`;
  return `<div class="fn-pots">${Object.keys(FN_POT).map(pot).join("")}</div><div class="fin-grid b"><div class="card-plain"><h2 class="card-title">De onde sai</h2>${sel("f", Object.keys(FN_WAY), M.f)}<h2 class="card-title fn-h2">Para onde vai</h2>${sel("t", FN_WAY[M.f], M.t)}
      <label class="fn-rg"><span>Mover <b>${moneyAmt(v)}</b>${M.f === "wage" ? " por mês" : ""} (${M.p}%)</span><input type="range" min="5" max="100" step="5" value="${M.p}" data-fnr="mv"></label></div>
      <div class="card-plain" data-live><h2 class="card-title">Antes e depois</h2><div class="fn-ba">${[[M.f, -v], [M.t, v * mult]].map(([k, d]) => `<div><small>${FN_POT[k][0]}</small><span>${P[k] == null ? "–" : fnAmt(P[k])}</span>${vic("fwd")}<b class="${d < 0 ? "bad" : "good"}">${P[k] == null ? "–" : fnAmt(P[k] + d)}</b></div>`).join("")}</div>
      <p>${M.t === "res" ? `Com isso a reserva cobre ${nf((P.res + v) / Math.max(1, fnData().expM), 1)} ${(P.res + v) / Math.max(1, fnData().expM) < 2 ? "mês" : "meses"} de despesas.` : M.t === "base" ? "Entra no caixa da Academia hoje, para olheiros, obras e contratos dos garotos." : lim ? "No FM a verba é um limite de compra: o dinheiro continua no caixa até você contratar." : M.t === "wage" ? "Doze meses de folha custam o valor tirado da verba." : M.f === "wage" ? "Um mês de folga na folha vale doze de verba. O gasto atual fica protegido." : M.t === "obra" ? "As obras do estádio saem primeiro deste fundo." : "Volta a ficar disponível para gastar."}</p>
      <div class="chips">${fnBtn("move", "Mover", `data-v="${v}"`, "primary", noAc ? "Funde a Academia primeiro" : v <= 0 ? "Não há saldo para mover" : "")}</div>${noAc ? `<p class="note"><a href="#academia">Abra a Academia</a> para mandar dinheiro à base.</p>` : ""}</div></div>${fnQueue(true)}`;
}
// o que ainda não está no FM: saldo combinado e tetos pedidos
const fnTrying = W => W.busy || !!S._fnAu || !W.why && !(S.fnTry && S.fnTry.n >= 3);
function fnQueue(show) {
  const D = fnData(), q = (S.fnMem || {}).fila || {}, p = Math.round(fnPend()), W = S.fnPen || {}, R = []; if (D.cash == null) return "";
  if (Math.abs(p) >= 1) R.push(["balance", "Saldo do clube", D.cash, D.cash + p]); if (q.transfer != null && Math.abs(q.transfer - D.transfer) >= 1) R.push(["transfer", "Verba de transferências", D.transfer, q.transfer]); if (q.wage != null && Math.abs(q.wage - D.wageW * 52 / 12) >= 1) R.push(["wage", "Teto da folha, por mês", D.wageW * 52 / 12, q.wage]);
  const lag = S.fnLag ? `<p class="note ac-foot">Gravado no FM. A tela do jogo pode mostrar o número antigo até ele atualizar. Salve o jogo para manter.</p>` : "";
  if (!R.length) return lag || (show ? `<p class="note ac-foot">O FM e o Radar estão com os mesmos números.</p>` : "");
  return `<div class="card-plain ac-gap fn-q"><div class="xi-top"><h2 class="card-title">Para levar ao FM</h2>${W.ok ? "" : fnOn(W) ? (fnTrying(W) ? `<span class="fn-tag">ligando ao FM…</span>` : fnBtn("ler", "Tentar de novo", "", "sm primary")) : `<span class="fn-tag warn">gravação desligada</span>`}</div>${R.map(([k, n, a, b]) => `<div class="fn-qr"><span>${n}</span><span class="muted">${fnAmt(a)}</span>${vic("fwd")}<b>${fnAmt(b)}</b><em class="${b < a ? "bad" : "good"}">${fnSgn(b - a)}</em>${W.ok ? fnBtn("grava", "Gravar no FM", `data-a="${k}"`, "sm primary") : ""}</div>`).join("")}<p class="note">${W.ok ? "O Radar copia o save antes, grava, lê de novo e confere. Para manter, salve o jogo depois." : fnOn(W) ? (fnTrying(W) ? "O Radar está achando o seu clube no FM. O botão de gravar aparece sozinho em alguns segundos." : `Não liguei ao FM${W.why ? `: ${esc(W.why)}` : ""}. Estes valores continuam guardados aqui.`) : "Estes valores só existem no Radar: a gravação no FM está desligada neste computador."} ${fnBtn("limpa", "Descartar pedidos de verba", "", "sm")}</p></div>`.replace(q.transfer == null && q.wage == null ? / <button class="btn sm" data-fn="limpa"[^]*?<\/button>/ : /$^/, "");
}

// ---------- Mesa de negociação (abre sobre qualquer aba) ----------
function fnDraft(g, t) { S.fnDr = { g, t }; render(); const el = document.querySelector(".fn-desk"); if (el) el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
const fnR = (k, l, v, a, b, s) => `<label class="fn-rg"><span>${l}</span><input type="range" min="${a}" max="${b}" step="${s}" value="${v}" data-fnr="t.${k}"></label>`;
function fnDesk() {
  const { g, t } = S.fnDr, D = fnData(), L0 = fnLimit(g), A = fnAdvice(g, t), E = fnEffect(g, t), M = fnMood(g, t), st = x => Math.max(1, fnRound(x / 60)), f = [];
  if (g.k === "loan") f.push(fnR("v", `Valor <b>${moneyAmt(t.v)}</b>`, t.v, fnRound(L0.v * .05), fnRound(Math.max(L0.v * 1.6, t.v)), st(L0.v)), fnR("n", `Pagar em <b>${t.n} meses</b>`, t.n, 3, 72, 1), fnR("rate", `Juros <b>${nf(t.rate, 1)}% ao mês</b>`, t.rate, .1, 4, .1));
  if (g.k === "debt" || g.k === "emb") { f.push(`<div class="seg" role="group" aria-label="Como pagar"><button data-fn="modo" data-a="0" class="${t.n ? "" : "on"}">À vista, com desconto</button><button data-fn="modo" data-a="1" class="${t.n ? "on" : ""}">Entrada e parcelas</button></div>`, fnR("down", `${t.n ? "Entrada" : "Oferta"} <b>${moneyAmt(t.down)}</b> (${nf(100 * t.down / g.rem, 0)}%)`, t.down, 0, Math.ceil(g.rem), st(g.rem))); if (t.n) f.push(fnR("n", `Resto em <b>${t.n} meses</b>`, t.n, 2, 72, 1), fnR("rate", `Juros <b>${nf(t.rate, 1)}% ao mês</b>`, t.rate, .1, 4, .1)); }
  if (g.k === "spon") { const x = fnFair(g.ref); f.push(fnR("v", `Por temporada <b>${moneyAmt(t.v)}</b>`, t.v, fnRound(x * .3), fnRound(Math.max(x * 2, t.v)), st(x)), fnR("y", `Duração <b>${fnPl(t.y, "temporada", "temporadas")}</b>`, t.y, 1, 5, 1), fnR("up", `Na assinatura <b>${t.up}%</b> (${moneyAmt(t.v * t.y * t.up / 100)})`, t.up, 0, 60, 10)); }
  if (g.k === "sell") { const x = fnStValue(); f.push(fnR("v", `Preço <b>${moneyAmt(t.v)}</b>`, t.v, fnRound(x * .4), fnRound(x * 1.6), st(x)), fnR("al", `Aluguel que você paga <b>${moneyAmt(t.al)}/mês</b>`, t.al, 0, fnRound(x * .015), st(x * .015))); }
  if (g.k === "buy") { const x = fnStValue(); f.push(fnR("v", `Sua oferta <b>${moneyAmt(t.v)}</b>`, t.v, fnRound(x * .3), fnRound(x * 1.6), st(x))); }
  if (g.k === "rent") f.push(fnR("v", `Aluguel <b>${moneyAmt(t.v)}/mês</b>`, t.v, fnRound(L0.v * .3), fnRound(L0.v * 2.5), st(L0.v)), fnR("y", `Duração <b>${fnPl(t.y, "temporada", "temporadas")}</b>`, t.y, 1, 5, 1));
  const comp = ["loan", "debt", "emb"].includes(g.k) && t.n ? `<div class="seg" role="group" aria-label="Tipo de juros"><button data-fn="comp" data-a="1" class="${t.comp ? "on" : ""}">Compostos</button><button data-fn="comp" data-a="0" class="${t.comp ? "" : "on"}">Simples</button></div>` : "";
  const h = g.h || [], owe = ["loan", "debt", "emb"].includes(g.k);
  return `<div class="card-plain fn-desk"><div class="fn-dh">${vtile(FN_KIND[g.k][1], "", "lg")}<span><h2>${esc(fnTitle(g))}</h2><small>${g.k === "loan" ? FN_CRED[g.cred].d : g.k === "debt" ? `Faltam ${moneyAmt(g.rem)}${g.mon ? `, hoje a parcela é ${moneyAmt(g.mon)}` : ""}.` : g.k === "spon" ? `Setor: ${esc(g.seg || "")}. O espaço vale perto de ${moneyAmt(fnFair(g.ref))} por temporada.` : g.k === "emb" ? `${moneyAmt(g.rem)} a favor de ${esc(g.who)}.` : `Valor estimado pelo Radar: ${moneyAmt(g.k === "rent" ? L0.v : fnStValue())}${g.k === "rent" ? " por mês" : ""}.`}</small></span>${fnBtn("volta", "Fechar", "", "sm")}</div>
    ${g.k === "loan" && !h.length ? `<div class="fn-pick">${Object.entries(FN_CRED).map(([k, c]) => `<button class="${k === g.cred ? "on" : ""}" data-fn="cred" data-a="${k}">${vic(c.ic)}${c.n}</button>`).join("")}</div>` : ""}
    ${h.length ? `<div class="fn-talk">${h.map(([w, d, x]) => `<div class="${w}"><small>${w === "eu" ? "Você" : esc(g.who)}, ${acBr(d).slice(0, 5)}</small>${fnTerms(g, x)}</div>`).join("")}</div>` : ""}
    <div class="fn-dk"><div class="fn-fs">${f.join("")}${comp}<div><small class="fn-lb">Prazo para responderem</small><div class="seg" role="group" aria-label="Prazo de resposta">${[[3, "3 dias"], [7, "7 dias"], [15, "15 dias"]].map(([d, l]) => `<button data-fn="dias" data-a="${d}" class="${g.dias === d ? "on" : ""}">${l}</button>`).join("")}</div><small class="muted">${g.dias === 3 ? "Com pressa, eles cedem menos." : g.dias === 15 ? "Com calma, eles cedem um pouco mais." : "Prazo normal."}</small></div></div>
      <div class="fn-rs" data-live><div class="fn-mood ${M[1]}"><span><b>${M[0]}</b><small>estimativa do Radar</small></span><span class="fn-mb"><i style="width:${M[2]}%"></i></span></div>
        <div class="fn-ba"><div><small>Caixa na assinatura</small><span>${fnAmt(E.c0)}</span>${vic("fwd")}<b class="${E.c1 < 0 ? "bad" : ""}">${fnAmt(E.c1)}</b></div><div><small>Por mês</small><span></span><i></i><b class="${E.mon < 0 ? "bad" : "good"}">${fnSgn(E.mon)}</b></div>${owe && t.n ? `<div><small>Total até o fim</small><span></span><i></i><b>${moneyAmt(g.k === "loan" ? E.owe : E.owe + g.rem + t.down)}</b></div>` : ""}</div>
        <div class="fn-adv ${A[0]}">${vic(A[0] === "ok" ? "check" : "alert")}<span><b>${A[1]}</b><small>${A[2]}</small></span></div>${fnBtn("envia", h.length ? "Enviar resposta" : "Enviar proposta", "", "primary", E.c1 < 0 ? "Não cabe no caixa" : "")}</div></div></div>`;
}

// ---------- Dívidas e empréstimos ----------
function fnDebts() {
  const D = fnData(), rows = fnDebtRows(), mine = fnNegs().filter(g => g.st === "fechada" && ["loan", "debt", "emb"].includes(g.k) && fnFlow(g).some(x => x[0] > acToday())), open = fnNegs().filter(g => g.st === "aberta" && ["loan", "debt", "emb"].includes(g.k)), em = fnEmbOn();
  const ring = p => vring(p, 44, "var(--green)", `${nf(p, 0)}%`);
  const cr = Object.entries(FN_CRED).map(([k, c]) => { const L = fnLimit({ k: "loan", cred: k, dias: 7 }); return `<div class="fn-cr">${vtile(c.ic)}<b>${c.n}</b><p>${c.d}</p><div class="ac-two"><span><small>Empresta até</small><b>${moneyAmt(fnRound(L.v))}</b></span><span><small>Juros ao mês</small><b>${nf(L.rate, 1)}%</b></span></div>${fnBtn("loan", "Pedir empréstimo", `data-a="${k}"`, "sm primary")}</div>`; }).join("");
  return `${open.length ? `<div class="card-plain fn-gapb"><h2 class="card-title">Em negociação</h2><div class="fn-two">${open.map(fnNegCard).join("")}</div></div>` : ""}<div class="fin-grid b fn-top0"><div class="card-plain"><div class="xi-top"><h2 class="card-title">Dívidas do clube</h2>${fnSrc(true)}</div>${rows.length ? rows.map(d => `<div class="fn-debt">${ring(100 * (1 - d.rem / Math.max(d.orig, d.rem)))}<span><b>${esc(d.t)}</b><small>${d.mon ? `${moneyAmt(d.mon)} por mês` : ""}${d.end ? `, até ${acBr(d.end)}` : ""}</small></span><b>${moneyAmt(d.rem)}</b><div class="chips">${open.some(g => g.ref === d.id) ? `<span class="fn-tag">em negociação</span>` : fnBtn("debt", "Negociar", `data-a="${d.id}"`, "sm primary") + fnBtn("debt", "Quitar", `data-a="${d.id}" data-b="0"`, "sm")}</div></div>`).join("") : fnEmpty("check", "O clube não deve nada", `${D.debt ? "Tudo foi renegociado aqui." : "Nenhum empréstimo ou dívida no FM."} Isso ajuda a conseguir juros melhores.`)}</div>
      <div class="card-plain"><div class="xi-top"><h2 class="card-title">Acordos em andamento</h2>${fnSrc(false)}</div>${mine.length ? mine.map(g => { const F = fnFlow(g).filter(x => x[1] < 0), pd = F.filter(x => x[0] <= acToday()).length, nx = F.find(x => x[0] > acToday()), left = F.filter(x => x[0] > acToday()).reduce((s, x) => s - x[1], 0); return `<div class="fn-debt">${ring(100 * pd / F.length)}<span><b>${esc(fnTitle(g))}</b><small>próxima: ${moneyAmt(-nx[1])} em ${acBr(nx[0])}</small></span><b>${moneyAmt(left)}</b><div class="chips">${fnBtn("quita", "Antecipar tudo", `data-a="${g.id}"`, "sm", (fnCash() || 0) < left * .92 ? "O caixa não cobre" : "")}</div></div>`; }).join("") : fnEmpty("doc", "Nenhum acordo ainda", "Empréstimos e dívidas renegociadas aparecem aqui, com cada parcela.")}</div></div>
    <div class="card-plain ac-gap"><h2 class="card-title">Precisa de dinheiro?</h2><div class="fn-crs">${cr}</div><p class="note">Limites calculados pela receita de ${moneyAmt(D.rev)} na última temporada e pelo que o clube já deve.</p></div>
    <div class="card-plain ac-gap"><div class="xi-top"><h2 class="card-title">Embargos</h2>${fnBtn("embform", S.fnEf ? "Cancelar" : "Registrar embargo", "", "sm")}</div>${S.fnEf ? `<div class="fn-ef"><label>Motivo<input id="fnE1" maxlength="60" placeholder="Salário atrasado de ex-jogador"></label><label>Quem cobra<input id="fnE2" maxlength="40" placeholder="Nome do credor"></label><label>Valor<input id="fnE3" inputmode="numeric" placeholder="50000"></label>${fnBtn("embsave", "Registrar", "", "primary")}</div>` : em.length ? em.map(e => `<div class="fn-debt">${vtile("block", "bad")}<span><b>${esc(e.nm)}</b><small>${esc(e.who)}, desde ${acBr(e.d)}</small></span><b>${moneyAmt(e.v)}</b><div class="chips">${open.some(g => g.ref === e.id) ? `<span class="fn-tag">em negociação</span>` : fnBtn("emb", "Negociar a saída", `data-a="${e.id}"`, "sm primary")}${fnBtn("embfim", "Já foi retirado", `data-a="${e.id}"`, "sm")}</div></div>`).join("") : `<p class="muted">Nenhum embargo ativo. Se o FM ou a sua história impedir o clube de contratar, registre aqui para negociar a saída.</p>`}</div>`;
}

// ---------- Patrocínios ----------
function fnShirt(on) {
  const uid = ((S.squad || []).find(p => p.mine || p.club === (S.status || {}).club) || (S.squad || [])[0] || {}).clubUid || 0;
  const pin = k => { const s = FN_SPOT[k], T = fnTaken(k), n = T ? 0 : fnOffers(k).length; return `<button class="fn-pin ${T ? "tk" : "vago"} ${on === k ? "on" : ""}" style="left:${s.x}%;top:${s.y}%" data-fn="spot" data-a="${k}"><b>${s.n}</b><small>${T ? "ocupado" : n ? fnPl(n, "proposta", "propostas") : "livre"}</small></button>`; };
  return `<div class="fn-shirt"><svg viewBox="0 0 200 200" aria-hidden="true"><path d="M66 22 24 44 8 92l32 12 8-20v98h104V84l8 20 32-12-16-48-42-22c-6 12-18 18-34 18S72 34 66 22Z" fill="var(--bg-2)" stroke="var(--line-2)" stroke-width="2"/></svg>${uid ? `<img src="/img/kit_home/${uid}" alt="" onload="this.previousElementSibling.style.visibility='hidden'" onerror="this.remove()">` : ""}${Object.keys(FN_SPOT).filter(k => FN_SPOT[k].x).map(pin).join("")}</div>`;
}
function fnSponsors() {
  const D = fnData(), on = S.fnSpot && FN_SPOT[S.fnSpot] ? S.fnSpot : Object.keys(FN_SPOT).find(k => !fnTaken(k)) || "peito", T = fnTaken(on), O = T ? [] : fnOffers(on), open = fnNegs().filter(g => g.st === "aberta" && g.k === "spon"), act = fnNegs().filter(g => g.st === "fechada" && g.k === "spon" && g.fim > acToday()), fair = fnFair(on), tot = D.spons.reduce((s, x) => s + x.v, 0) + act.reduce((s, g) => s + g.t.v, 0);
  const tile = k => { const x = fnTaken(k), n = x ? 0 : fnOffers(k).length; return `<button class="fn-sp ${k === on ? "on" : ""}" data-fn="spot" data-a="${k}">${vtile(FN_SPOT[k].ic, x ? "ok" : "", "sm")}<span><b>${FN_SPOT[k].n}</b><small>${x ? `${moneyAmt(x.v)} por temporada` : n ? fnPl(n, "proposta", "propostas") : "sem proposta agora"}</small></span></button>`; };
  const off = o => `<div class="fn-off"><span class="fn-lg" style="--h:${Math.floor(acRng(o.b)() * 360)}">${esc(o.b.split(" ").filter(w => w.length > 2).map(w => w[0]).slice(0, 2).join(""))}</span><span><b>${esc(o.b)}</b><small>${esc(o.seg)}, ${fnPl(o.y, "temporada", "temporadas")}${o.up ? `, ${o.up}% na assinatura` : ""}</small></span><span class="fn-ov"><b>${moneyAmt(o.v)}</b><small>por temporada</small><span class="fn-fair"><i style="width:${Math.min(100, 100 * o.v / fair / 1.2).toFixed(0)}%"></i><u></u></span></span><div class="chips">${fnBtn("spneg", "Pedir mais", `data-a="${o.id}"`, "sm primary")}${fnBtn("spok", "Assinar assim", `data-a="${o.id}"`, "sm")}</div></div>`;
  return `${open.length ? `<div class="card-plain fn-gapb"><h2 class="card-title">Em negociação</h2><div class="fn-two">${open.map(fnNegCard).join("")}</div></div>` : ""}<div class="fin-grid b fn-top0 fn-spg"><div class="card-plain"><h2 class="card-title">Escolha um espaço</h2>${fnShirt(on)}<div class="fn-sps">${Object.keys(FN_SPOT).filter(k => !FN_SPOT[k].x).map(tile).join("")}</div></div>
      <div class="card-plain"><div class="xi-top"><h2 class="card-title">${FN_SPOT[on].n}</h2>${T ? fnSrc(!!T.fm) : `<span class="fn-tag ok">livre</span>`}</div>${T ? `<div class="fn-now">${vtile("check", "ok", "lg")}<h3>${esc(T.fm || T.who)}</h3><b class="fn-big">${moneyAmt(T.v)} <small>por temporada</small></b><p class="muted">${T.end ? `Contrato até ${acBr(T.end)}, faltam ${nint(Math.max(0, fnDays(acToday(), T.end)))} dias.` : ""} Espaço ocupado: novas marcas aparecem quando o contrato acabar.</p></div>` : O.length ? `<p class="muted">Vale perto de <b>${moneyAmt(fair)}</b> por temporada, pelo que o máster rende no FM. O traço marca esse preço justo.</p>${O.map(off).join("")}<p class="note">Propostas até ${acBr(fnQEnd(acToday()))}. As marcas são fictícias.</p>` : fnEmpty("star", "Nenhuma marca esperando", `Novas propostas chegam em ${acBr(fnAdd(fnQEnd(acToday()), 1))}.`)}</div></div>
    <div class="card-plain ac-gap"><div class="xi-top"><h2 class="card-title">Contratos ativos</h2><b class="fn-t">${moneyAmt(tot)} por temporada</b></div><div class="fn-cts">${D.spons.map(s => ({ n: s.n, v: s.v, e: s.end, fm: 1 })).concat(act.map(g => ({ n: fnTitle(g), v: g.t.v, e: g.fim }))).sort((a, b) => b.v - a.v).map(s => `<div><span>${esc(s.n)}</span>${fnSrc(s.fm)}<span class="lvbar"><i style="width:${(100 * s.v / Math.max(1, tot)).toFixed(0)}%"></i></span><b>${moneyAmt(s.v)}</b><small>${s.e ? `até ${acBr(s.e)}` : ""}</small></div>`).join("") || `<p class="muted">Nenhum contrato ainda.</p>`}</div></div>`;
}

// ---------- Estádio ----------
const FN_WORK = [["lugares", "Ampliar 1.000 lugares", "up", D => 1000 * fnSeat(), 240], ["gramado", "Trocar o gramado", "seed", () => 45000 * moneyCfg().rate, 45], ["luz", "Refletores novos", "bolt", () => 38000 * moneyCfg().rate, 60], ["camarote", "Camarotes", "star", () => 70000 * moneyCfg().rate, 120]];
function fnStadium() {
  const D = fnData(), s = D.st, nm = (S.fnMem || {}).nome || s.n, use = s.cap ? s.att / s.cap : 0, open = fnNegs().filter(g => g.st === "aberta" && ["sell", "buy", "rent"].includes(g.k)), sold = fnNegs().find(g => g.k === "sell" && g.st === "fechada"), bought = fnNegs().find(g => g.k === "buy" && g.st === "fechada"), mine = (s.mine || bought) && !sold, away = fnNegs().find(g => g.k === "rent" && g.st === "fechada" && g.fim > acToday()), W = Object.fromEntries(fnLoose().filter(x => /^obra:/.test(x.tag)).map(x => [x.tag.slice(5), x]));
  const seats = Array.from({ length: 60 }, (_, i) => `<i class="${i < Math.round(use * 60) ? "on" : ""}"></i>`).join(""), advW = { lugares: use > .85 ? ["ok", "Vale a pena", "A casa está quase cheia: lugar novo vira ingresso."] : ["bad", "Não faça agora", `Só ${nf(use * 100, 0)}% dos lugares são usados. Mais arquibancada não traz público.`], gramado: ["warn", "Ajuda o time", "Campo melhor cansa menos. Não traz dinheiro."], luz: ["warn", "Depende da liga", "Só compensa se você joga à noite ou a liga exigir."], camarote: use > .5 ? ["ok", "Costuma se pagar", "Público fiel sustenta venda de camarote."] : ["warn", "Cedo demais", "Encha a casa antes de vender camarote."] };
  const near = (S._fnNear && S._fnNear.p === S.players ? S._fnNear : (S._fnNear = { p: S.players, L: (() => { const me = (S.squad || []).find(p => p.club === S.status.club) || (S.squad || [])[0] || {}, my = me.division, home = homeNation(), dv = new Map(divisionsList().map(d => [d.key, d])), seen = new Set([S.status.club]), L = []; for (const p of S.players || []) if (p.club && p.clubUid && !seen.has(p.club) && (dv.get(divKey(p)) || {}).country === home) { seen.add(p.club); L.push({ n: p.club, u: p.clubUid, d: p.division === my ? 0 : 1, r: Math.abs(((dv.get(divKey(p)) || {}).rep || 0) - ((dv.get(divKey(me)) || {}).rep || 0)) }); } return L.sort((a, b) => a.d - b.d || a.r - b.r || acRng(S.status.club + a.n)() - acRng(S.status.club + b.n)()).slice(0, 4); })() })).L;
  return `${open.length ? `<div class="card-plain fn-gapb"><h2 class="card-title">Em negociação</h2><div class="fn-two">${open.map(fnNegCard).join("")}</div></div>` : ""}<div class="fin-grid b fn-top0"><div class="card-plain"><div class="xi-top"><h2 class="card-title">${esc(nm)}</h2>${fnBtn("nomeform", S.fnNf ? "Cancelar" : "Trocar o nome", "", "sm")}</div>${S.fnNf ? `<div class="fn-ef"><label>Novo nome<input id="fnNome" maxlength="50" value="${esc(nm)}"></label>${fnBtn("nomesave", "Guardar", "", "primary")}</div><p class="note">O nome muda nas telas do Radar. No FM continua ${esc(s.n)}.</p>` : ""}
      <div class="fn-seats" role="img" aria-label="${nf(use * 100, 0)}% dos lugares ocupados">${seats}</div><p class="fn-big">${nint(s.att)} <small>torcedores por jogo em ${nint(s.cap)} lugares, ${nf(use * 100, 0)}% da casa</small></p>
      <div class="ac-two fn-3"><span><small>Dono</small><b>${sold ? esc(sold.who) : bought ? "Seu clube" : s.city ? "Prefeitura" : esc(s.own || "–")}</b></span><span><small>Aluguel por ano</small><b>${sold ? moneyAmt(sold.t.al * 12) : mine ? "não paga" : moneyAmt(s.rent)}</b></span>${s.year ? `<span><small>Construído em</small><b>${s.year}</b></span>` : ""}${D.fac.map(([n, , d]) => `<span><small>${n}</small><b>${esc(d)}</b></span>`).join("")}</div>${away ? `<p class="note">Seus jogos estão no estádio: ${esc(away.who)}, até ${acBr(away.fim)}.</p>` : ""}</div>
      <div class="card-plain">${mine ? `<h2 class="card-title">Vender o estádio</h2><p class="muted">O Radar estima ${moneyAmt(fnStValue())}. Depois da venda você paga aluguel para jogar nele.</p>${fnBuyers().map(o => `<div class="fn-off"><span class="fn-lg" style="--h:${Math.floor(acRng(o.b)() * 360)}">${esc(o.b.split(" ").map(w => w[0]).slice(0, 2).join(""))}</span><span><b>${esc(o.b)}</b><small>aluguel de ${moneyAmt(o.al)} por mês</small></span><span class="fn-ov"><b>${moneyAmt(o.v)}</b><small>oferta</small></span><div class="chips">${fnBtn("sell", "Negociar", `data-a="${o.id}"`, "sm primary")}</div></div>`).join("") || `<p class="muted">Sem compradores neste trimestre.</p>`}` : `<h2 class="card-title">${sold ? "Vendido" : "O estádio não é seu"}</h2><p>${sold ? `Você vendeu para ${esc(sold.who)} em ${acBr(sold.sd)}.` : `Por isso não dá para vendê-lo. Dá para vender o <button class="linklike" data-fn="ir" data-a="patro" data-b="naming">nome dele</button>, ou tentar a compra.`}</p><div class="fn-idea">${vtile("money", "", "sm")}<span><b>Comprar o estádio</b><small>Valor estimado: ${moneyAmt(fnStValue())}. ${(fnCash() || 0) < fnStValue() ? "Hoje não cabe no caixa." : "Cabe no caixa."}</small></span>${fnBtn("buy", "Fazer oferta", "", "sm", (fnCash() || 0) < fnStValue() * .3 ? "O caixa está longe do valor" : "")}</div>`}
        <h3 class="fn-sub">Jogar em outro estádio</h3>${away ? `<p class="muted">Contrato em vigor. Para voltar para casa: ${fnBtn("volt", "Encerrar o aluguel", `data-a="${away.id}"`, "sm")}</p>` : near.map(c => `<div class="fn-idea">${crest(c.u, "sm")}<span><b>${esc(c.n)}</b><small>aluguel perto de ${moneyAmt(fnLimit({ k: "rent", dias: 7 }).v)} por mês</small></span>${fnBtn("rent", "Propor", `data-a="${esc(c.n)}"`, "sm")}</div>`).join("") || `<p class="muted">Os clubes do seu país aparecem com a base de jogadores carregada.</p>`}</div></div>
    <div class="card-plain ac-gap"><h2 class="card-title">Obras</h2><div class="fn-crs">${FN_WORK.map(([k, t, ic, c, d]) => { const v = c(D), a = advW[k], w = W[k], end = w ? fnAdd(w.d, d) : ""; return `<div class="fn-cr">${vtile(ic)}<b>${t}</b><div class="fn-adv ${a[0]}">${vic(a[0] === "ok" ? "check" : "alert")}<span><b>${a[1]}</b><small>${a[2]}</small></span></div>${w ? `<span class="fn-tag ok">${end > acToday() ? `pronta em ${acBr(end)}` : `pronta desde ${acBr(end)}`}</span>` : fnBtn("obra", `Fazer por ${moneyAmt(v)}`, `data-a="${k}" data-v="${Math.round(v)}"`, "sm", (fnCash() || 0) - fnAloc().res < v ? "O caixa não cobre" : "")}</div>`; }).join("")}</div><p class="note">Obras são da história no Radar: o custo sai do caixa combinado, e o estádio do FM não muda sozinho. Preços estimados.</p></div>`;
}

// ---------- Sua carreira ----------
const FN_LIC = [["Nacional C", 300], ["Nacional B", 600], ["Nacional A", 1200], ["Continental C", 2500], ["Continental B", 4000], ["Continental A", 7000], ["Continental Pro", 12000]];
function fnCareer() {
  const D = fnData(), M = S.fnMem || {}, sal = D.sal || M.tsal || 0, pc = M.tpc == null ? 20 : +M.tpc, ini = M.tini, mon = ini ? Math.max(0, Math.floor(fnDays(ini, acToday()) / 30.44)) : 0, saved = (M.tgua || 0) + mon * sal * pc / 100, cur = FN_LIC.findIndex(l => fold(D.badge).includes(fold(l[0]))), nx = FN_LIC[cur + 1], cost = nx ? nx[1] * moneyCfg().rate : 0, pct = cost ? Math.min(100, 100 * saved / cost) : 100, left = sal * pc ? Math.max(0, Math.ceil((cost - saved) / (sal * pc / 100))) : null;
  return `<div class="fin-grid b fn-top0"><div class="card-plain"><h2 class="card-title">Seu dinheiro</h2><div class="ac-two"><span><small>Salário por mês</small><b>${sal ? moneyAmt(sal) : "–"}</b></span><span><small>Por ano</small><b>${sal ? moneyAmt(sal * 12) : "–"}</b></span><span><small>Ganhos na carreira</small><b>${D.career ? moneyAmt(D.career) : "–"}</b></span></div>${D.sal ? "" : `<div class="fn-ef"><label>Seu salário por mês<input id="fnSal" inputmode="numeric" value="${M.tsal || ""}" placeholder="12000"></label>${fnBtn("salsave", "Guardar", "", "primary")}</div><p class="note">O FM não entregou o salário na leitura. Ele está no seu contrato, na tela do treinador.</p>`}
      <label class="fn-rg"><span>Guardar <b>${pc}%</b> do salário${sal ? `, ${moneyAmt(sal * pc / 100)} por mês` : ""}</span><input type="range" min="0" max="80" step="5" value="${pc}" data-fnr="tpc"></label>${ini ? "" : fnBtn("tini", "Começar a guardar hoje", "", "primary", sal ? "" : "Informe o salário")}${ini ? `<p class="fn-big">${moneyAmt(saved)} <small>guardados desde ${acBr(ini)}</small></p>` : ""}</div>
    <div class="card-plain" data-live><h2 class="card-title">Licenças de treinador</h2><ol class="fn-lic">${FN_LIC.map(([n, c], i) => `<li class="${i <= cur ? "ok" : i === cur + 1 ? "nx" : ""}"><span>${i <= cur ? vic("check") : i + 1}</span><b>${n}</b><small>${i <= cur ? i === cur ? "a sua, no FM" : "feita" : moneyAmt(c * moneyCfg().rate)}</small></li>`).join("")}</ol>
      ${nx ? `<div class="fn-mood good"><span><b>Próxima: ${nx[0]}</b><small>${pct >= 100 ? "Você já tem o valor." : left ? `faltam ${fnPl(left, "mês", "meses")} guardando` : "comece a guardar para chegar lá"}</small></span><span class="fn-mb"><i style="width:${pct.toFixed(0)}%"></i></span></div>${fnBtn("lic", `Pagar com a reserva`, `data-v="${Math.round(cost)}"`, "primary", pct < 100 ? "Ainda não há dinheiro guardado" : "")}<p class="note">O curso em si você pede à direção no FM. Aqui você paga a sua parte. Preços estimados.</p>` : `<p class="muted">Você já tem a licença mais alta.</p>`}</div></div>`;
}

// ---------- Agenda e histórico ----------
function fnAgenda() {
  const L = fnLedger(), t = acToday(), D = fnData(), dm = D.debts.filter(d => !fnDone(d.id)), M = Array.from({ length: 12 }, (_, i) => { const a = fnMonth(t.slice(0, 8) + "01", i), k = a.slice(0, 7), X = L.next.filter(x => x.d.slice(0, 7) === k); return { k, i: X.filter(x => x.v > 0).reduce((s, x) => s + x.v, 0), o: X.filter(x => x.v < 0).reduce((s, x) => s - x.v, 0) + dm.filter(d => !d.end || d.end.slice(0, 7) >= k).reduce((s, d) => s + d.mon, 0) }; }), mx = Math.max(1, ...M.flatMap(m => [m.i, m.o])), any = M.some(m => m.i || m.o), nm = FN_MES, H = fnNegs().filter(g => g.st !== "aberta");
  return `<div class="card-plain"><h2 class="card-title">O que entra e sai nos próximos 12 meses</h2>${any ? `<div class="ac-flow fn-ag">${M.map(m => `<span><span><i class="in" style="height:${(100 * m.i / mx).toFixed(0)}%" title="Entra ${moneyAmt(m.i)}"></i><i style="height:${(100 * m.o / mx).toFixed(0)}%" title="Sai ${moneyAmt(m.o)}"></i></span><small>${nm[+m.k.slice(5) - 1]}</small></span>`).join("")}</div><p class="note">Azul entra, cinza sai. Só acordos e dívidas: bilheteria, folha e prêmios ficam de fora.</p>` : fnEmpty("cal", "Agenda vazia", "Assine um patrocínio ou um acordo e cada parcela aparece no mês certo.")}</div>
    <div class="fin-grid b"><div class="card-plain"><h2 class="card-title">Próximos vencimentos</h2>${L.next.slice(0, 10).map(x => `<div class="fn-ev"><small>${acBr(x.d).slice(0, 5)}</small><span>${esc(x.l)}</span><b class="${x.v < 0 ? "bad" : "good"}">${fnSgn(x.v)}</b></div>`).join("") || `<p class="muted">Nenhum.</p>`}</div>
      <div class="card-plain"><h2 class="card-title">Extrato do Radar</h2>${L.past.slice(-10).reverse().map(x => `<div class="fn-ev"><small>${acBr(x.d).slice(0, 5)}</small><span>${esc(x.l)}</span><b class="${x.v < 0 ? "bad" : "good"}">${fnSgn(x.v)}</b></div>`).join("") || `<p class="muted">Nada recebido nem pago ainda.</p>`}${fnPost().length ? `<p class="note">Último lançamento no FM: ${fnSgn(fnPost().slice(-1)[0][1])} em ${acBr(fnPost().slice(-1)[0][0])}. <button class="linklike" data-fn="relanca">Não salvei o jogo, devolver à fila</button></p>` : ""}</div></div>
    <div class="card-plain ac-gap"><h2 class="card-title">Histórico de negociações</h2>${H.length ? H.map(g => { const s = fnState(g), F = FN_ST[g.st]; return `<details class="fn-his"><summary>${vtile(FN_KIND[g.k][1], F[1], "sm")}<b>${esc(fnTitle(g))}</b><span class="fn-tag ${F[1]}">${F[0]}</span><small>${acBr(s.d)}</small></summary><div class="fn-talk">${g.h.map(([w, d, x]) => `<div class="${w}"><small>${w === "eu" ? "Você" : esc(g.who)}, ${acBr(d).slice(0, 5)}</small>${fnTerms(g, x)}</div>`).join("")}</div></details>`; }).join("") : `<p class="muted">As conversas encerradas ficam aqui, com cada proposta trocada.</p>`}</div>`;
}

// ---------- Página ----------
function pageFinance() {
  const D = S.fin ? fnData() : null, head = kp => `<section class="hero"><div>${hero("financeiro", D ? `Lido do FM em ${esc(S.fin.date || "–")}. O que você negocia corre no calendário do save.` : "Caixa, dívidas, patrocínios e estádio, lidos do FM.")}</div>${kp || ""}</section>${groupTabs()}`;
  if (!S.fnAt) { fnLoad(); if (!S.fin) return head() + stateCard("Abrindo o financeiro", "Buscando a última leitura do clube."); }
  const busy = S.fnState === "lendo", err = S.fnErr ? `<div class="notice" role="status">Não consegui ler: ${esc(S.fnErr)}.</div>` : "", msg = S.fnMsg ? `<div class="notice ${S.fnMsgBad ? "" : "okn"}" role="status">${esc(S.fnMsg)}</div>` : "";
  if (!S.fin) return head() + err + `<div class="card-plain ac-found">${vtile("money", "", "lg")}<h2>O dinheiro do clube, sem planilha</h2><p>O Radar lê caixa, verbas, dívidas, patrocínios e estádio nas telas do próprio FM. Leva poucos segundos e não muda nada no save.</p>${S.fnOld ? `<p class="note warn">Reabra o FM para ligar esta parte do Radar.</p>` : `<button class="btn primary" data-fn="ler"${busy ? " disabled" : ""}>${busy ? "Lendo o FM…" : "Ler agora"}</button><p class="note">Salve o jogo antes da primeira leitura.</p>`}</div>`;
  if (D.cash == null) return head() + err + `<div class="card-plain ac-found">${vtile("money", "", "lg")}<h2>A leitura veio sem o caixa</h2><p>Abra a tela de finanças do clube no FM e leia de novo.</p><button class="btn primary" data-fn="ler"${busy ? " disabled" : ""}>${busy ? "Lendo o FM…" : "Ler de novo"}</button></div>`;
  if (S.page === "financeiro" && !S.acMem) acLoad();
  const tab = FN_TABS.some(t => t[0] === S.fnTab) ? S.fnTab : "resumo", W = fnWaiting().length, pend = fnPend(), body = { resumo: fnSummary, raiox: fnXray, mover: fnMove, dividas: fnDebts, patro: fnSponsors, estadio: fnStadium, tecnico: fnCareer, agenda: fnAgenda }[tab](), sp = D.spons.reduce((s, x) => s + x.v, 0) + fnNegs().filter(g => g.k === "spon" && g.st === "fechada" && g.fim > acToday()).reduce((s, g) => s + g.t.v, 0);
  const kp = `<div class="kpis">${kpi("Caixa", (fnCash() < 0 ? "−" : "") + moneyKpi(Math.abs(fnCash())), Math.abs(pend) >= 1 ? `${fnSgn(pend)} em acordos` : "igual ao FM")}${kpi("Patrocínios", moneyKpi(sp), "por temporada")}${kpi("Pedem resposta", W, W ? "propostas e avisos" : "nada pendente")}</div>`;
  return head(kp) + err + msg + `<div class="ac-tabs" role="tablist">${FN_TABS.map(([k, l, ic]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? "on" : ""}" data-fn="tab" data-a="${k}">${vic(ic)}${l}${k === "resumo" && W ? `<em>${W}</em>` : ""}</button>`).join("")}<span class="spacer"></span><button class="btn sm" data-fn="ler"${busy ? " disabled" : ""}>${busy ? "Lendo o FM…" : "Atualizar"}</button></div>${S.fnDr ? fnDesk() : ""}${body}`;
}

// ---------- Ações ----------
const fnToday = () => acToday();
async function fnSend() {
  const { g, t } = S.fnDr, id = g.id || fnNew("g"), h = [...(g.h || []), ["eu", fnToday(), t]]; if (id !== g.id && (S.fnMem || {})[id]) return;
  const o = { k: g.k, who: g.who, dias: g.dias, h, st: "aberta" }; for (const k of ["ref", "of", "cred", "rem", "mon", "nm", "seg"]) if (g[k] != null) o[k] = g[k]; S.fnDr = null;
  await fnSave(id, o, `Proposta enviada. ${g.who} responde até ${acBr(fnAdd(fnToday(), g.dias))}. Avance o save para ver a resposta.`);
}
async function fnSign(g, t, extra) {
  const E = fnEffect(g, t); if (E.c1 < 0) { S.fnMsg = "Não assinei: o caixa ficaria no vermelho."; S.fnMsgBad = 1; render(); return; }
  const o = { ...g }; delete o.id; o.st = "fechada"; o.sd = fnToday(); o.t = t; if (extra) o.h = [...o.h, extra]; if (t.y) o.fim = fnMonth(o.sd, t.y * 12);
  await fnSave(g.id, o, `Assinado: ${fnTitle(g)}.`);
}
const fnGet = id => fnNegs().find(g => g.id === id), fnClose = (g, st) => { const o = { ...g }; delete o.id; o.st = st; o.sd = fnToday(); return fnSave(g.id, o); };
async function fnMoveDo(v) {
  const { f, t } = S.fnMv, a = fnAloc(), q = { ...((S.fnMem || {}).fila || {}) }, P = fnPots();
  if (t === "base") { if (!confirm(`Mandar ${moneyAmt(v)} do caixa para a Academia? O valor sai do caixa combinado e entra na base hoje.`)) return; const ok = await acDo("din", Math.round(v)); if (ok) await fnSave(fnNew("x"), [fnToday(), -Math.round(v), "Repasse para a Academia", "base"], "Dinheiro na Academia."); return; }
  if (f === "transfer" && t === "wage") { q.transfer = Math.round(P.transfer - v); q.wage = Math.round(P.wage + v / 12); } else if (f === "wage") { q.wage = Math.round(P.wage - v); q.transfer = Math.round(P.transfer + v * 12); } else if (t === "transfer") q.transfer = Math.round(P.transfer + v); else if (f === "transfer") q.transfer = Math.round(P.transfer - v);
  if (f === "transfer" || t === "transfer") return fnSave("fila", q, "Pedido guardado na fila para o FM.");
  if (a[f] != null) a[f] = Math.max(0, Math.round(a[f] - v)); if (a[t] != null) a[t] = Math.round(a[t] + v); return fnSave("aloc", a, `${moneyAmt(v)} em ${lcFirst(FN_POT[t][0])}.`);
}
// grava no FM: o serviço confere o valor antigo, copia o save, grava e lê de novo
async function fnWrite(k) {
  const V = S.fin.v, r = moneyCfg().rate, q = (S.fnMem || {}).fila || {}, was = { balance: V.OverallBalance, transfer: V.TransferBudget, wage: V.WageBudget }[k], pend = fnPend(), now = Math.round(k === "balance" ? was + pend / r : k === "transfer" ? q.transfer / r : q.wage * 12 / 52 / r);
  if (!confirm(`Gravar no FM: ${{ balance: "saldo do clube", transfer: "verba de transferências", wage: "teto da folha" }[k]} de ${fnAmt(finCur(was))} para ${fnAmt(finCur(now))}${k === "wage" ? " por semana" : ""}? O Radar copia o save antes.`)) return;
  S.fnBusy = 1; const x = await fetch(`/api/finance/write/${k}/${was}/${now}`, { headers: { "X-Radar": "1" } }).then(z => z.json()).catch(() => null); S.fnBusy = 0;
  if (!x || !x.ok) { S.fnMsg = `Não gravei: ${(x && x.error) || "o Radar não respondeu"}.`; S.fnMsgBad = 1; render(); return; }
  S.fnLag = true; V[{ balance: "OverallBalance", transfer: "TransferBudget", wage: "WageBudget" }[k]] = x.now; S._fnD = null;
  if (k === "balance") await fnSave("lancado", [...((S.fnMem || {}).lancado || []), [fnToday(), Math.round(pend)]].slice(-40), "Saldo gravado e conferido no FM. Salve o jogo para manter."); else { delete q[k]; await fnSave("fila", Object.keys(q).length ? q : null, "Gravado e conferido no FM. Salve o jogo para manter."); }
}
function fnClick(t) {
  const b = t.closest("[data-fn]"); if (!b || b.disabled) return false; const { fn, a, b: x } = b.dataset, D = S.fin ? fnData() : null, val = id => (document.getElementById(id) || {}).value || ""; if (!["tab", "per", "spot", "ir", "volta", "mv", "modo", "comp", "dias", "cred"].includes(fn)) S.fnMsg = "";
  if (fn === "tab") { S.fnTab = a; S.fnDr = null; S.fnMsg = ""; render(); }
  else if (fn === "ir") { S.fnTab = a; if (x) S.fnSpot = x; render(); window.scrollTo({ top: 0 }); }
  else if (fn === "ler") fnRead(); else if (fn === "per") { S.fnPer = a; render(); } else if (fn === "spot") { S.fnSpot = a; render(); } else if (fn === "volta") { S.fnDr = null; render(); }
  else if (fn === "mv") { (S.fnMv = S.fnMv || {})[a] = x; render(); } else if (fn === "move") fnMoveDo(+b.dataset.v); else if (fn === "limpa") fnSave("fila", null); else if (fn === "grava") fnWrite(a); else if (fn === "relanca") { if (confirm("Devolver o último lançamento à fila? Faça isso só se você fechou o FM sem salvar.")) { const l = fnPost().slice(-1)[0]; fnSave("lancado", S.fnMem.lancado.filter(z => z !== l), "De volta à fila."); } }
  else if (fn === "dias") { S.fnDr.g.dias = +a; render(); } else if (fn === "comp") { S.fnDr.t.comp = +a; render(); } else if (fn === "modo") { S.fnDr.t.n = +a ? 24 : 0; if (!+a) S.fnDr.t.down = Math.round(S.fnDr.g.rem * .9); else S.fnDr.t.down = Math.round(S.fnDr.g.rem * .15); render(); }
  else if (fn === "cred" || fn === "loan") { const g = { k: "loan", cred: a, who: FN_CRED[a].n, dias: 7 }, L = fnLimit(g); fnDraft(g, { v: fnRound(L.v * .5), n: Math.min(24, L.n), rate: +(L.rate + .05).toFixed(1), comp: 1 }); }
  else if (fn === "debt") { const d = D.debts.find(z => z.id === a), cred = /públic|public|fisco|imposto|estado/i.test(d.t) ? "publico" : /clube/i.test(d.t) ? "clube" : "banco"; fnDraft({ k: "debt", ref: d.id, nm: d.t, cred, who: FN_CRED[cred].n, rem: Math.round(d.rem), mon: Math.round(d.mon), dias: 7 }, x === "0" ? { down: Math.round(d.rem * .88), n: 0, rate: 1, comp: 1 } : { down: Math.round(d.rem * .12), n: Math.min(36, FN_CRED[cred].max), rate: +(FN_CRED[cred].rate * .9).toFixed(1), comp: 1 }); }
  else if (fn === "emb") { const e = fnEmb().find(z => z.id === a); fnDraft({ k: "emb", ref: e.id, nm: e.nm, who: e.who, rem: e.v, dias: 7 }, { down: Math.round(e.v * .35), n: 6, rate: 1, comp: 0 }); }
  else if (fn === "embform") { S.fnEf = !S.fnEf; render(); } else if (fn === "embsave") { const nm = val("fnE1").trim(), who = val("fnE2").trim() || "Credor", v = +val("fnE3").replace(/\D/g, ""); if (!nm || !(v > 0)) { S.fnMsg = "Preencha o motivo e o valor."; S.fnMsgBad = 1; render(); return true; } S.fnEf = 0; fnSave(fnNew("e"), { nm, who, v, d: fnToday() }, "Embargo registrado."); } else if (fn === "embfim") { const e = { ...(S.fnMem || {})[a], fim: fnToday() }; fnSave(a, e, "Embargo encerrado."); }
  else if (fn === "spneg" || fn === "spok") { const o = fnOffers(a.split(".")[0]).find(z => z.id === a); if (!o) return true; const g = { k: "spon", ref: o.spot, of: o.id, who: o.b, seg: o.seg, dias: 7, h: [["eles", fnToday(), { v: o.v, y: o.y, up: o.up }]] }; if (fn === "spneg") fnDraft(g, { v: fnRound(Math.max(o.v * 1.1, fnFair(o.spot))), y: o.y, up: o.up }); else if (confirm(`Assinar com ${o.b}: ${moneyAmt(o.v)} por temporada, ${fnPl(o.y, "temporada", "temporadas")}?`)) fnSign({ ...g, st: "aberta", id: fnNew("g") }, { v: o.v, y: o.y, up: o.up }); }
  else if (fn === "sell") { const o = fnBuyers().find(z => z.id === a); fnDraft({ k: "sell", of: o.id, who: o.b, dias: 15, h: [["eles", fnToday(), { v: o.v, al: o.al }]] }, { v: fnRound(o.v * 1.15), al: o.al }); } else if (fn === "buy") fnDraft({ k: "buy", who: "Dono do estádio", dias: 15 }, { v: fnRound(fnStValue()) }); else if (fn === "rent") fnDraft({ k: "rent", who: a, dias: 7 }, { v: fnRound(fnLimit({ k: "rent", dias: 7 }).v), y: 1 });
  else if (fn === "volt") { const g = fnGet(a), o = { ...g, fim: fnToday(), quit: fnToday() }; delete o.id; fnSave(a, o, "Você voltou para casa."); }
  else if (fn === "obra") { const w = FN_WORK.find(z => z[0] === a), v = +b.dataset.v; if (!confirm(`${w[1]} por ${moneyAmt(v)}?`)) return true; const al = fnAloc(), use = Math.min(al.obra, v); fnSave(fnNew("x"), [fnToday(), -v, w[1], "obra:" + a], "Obra contratada.").then(ok => { if (ok && use) { al.obra -= use; fnSave("aloc", al, "Obra contratada, paga com o fundo de obras."); } }); }
  else if (fn === "nomeform") { S.fnNf = !S.fnNf; render(); } else if (fn === "nomesave") { const n = val("fnNome").trim(); S.fnNf = 0; fnSave("nome", n && n !== D.st.n ? n : null, "Nome guardado."); }
  else if (fn === "salsave") { const v = +val("fnSal").replace(/\D/g, ""); fnSave("tsal", v > 0 ? v : null).then(ok => { if (ok) { S.fnMsg = v > 0 ? "Salário guardado." : "Salário apagado."; render(); } }); } else if (fn === "tini") fnSave("tini", fnToday()); else if (fn === "lic") { const M = S.fnMem, mon = Math.max(0, Math.floor(fnDays(M.tini, fnToday()) / 30.44)), s = (M.tgua || 0) + mon * (D.sal || M.tsal || 0) * (M.tpc == null ? 20 : +M.tpc) / 100; fnSave("tini", fnToday()).then(ok => ok && fnSave("tgua", Math.round(s - +b.dataset.v), "Parte paga. Peça o curso à direção no FM.")); }
  else if (fn === "envia") fnSend();
  else { const g = fnGet(a); if (!g) return true; const s = fnState(g);
    if (fn === "assina") { if (confirm(`Assinar: ${fnTitle(g)}?`)) fnSign(g, s.t, s.s === "contra" ? ["eles", s.d, s.t] : null); }
    else if (fn === "responde") fnDraft({ ...g, h: [...g.h, ["eles", s.d, s.t]] }, { ...s.t });
    else if (fn === "tenta") fnClose(g, "recusada").then(ok => { if (!ok) return; const n = { ...g, h: g.of ? [g.h[0]] : [] }; delete n.id; delete n.st; fnDraft(n, { ...g.h[g.h.length - 1][2] }); });
    else if (fn === "fecha") fnClose(g, "recusada"); else if (fn === "desiste") { if (confirm("Encerrar esta conversa?")) fnClose(g, "desistiu"); }
    else if (fn === "quita") { const F = fnFlow(g).filter(z => z[0] > fnToday() && z[1] < 0), left = F.reduce((q, z) => q - z[1], 0), v = Math.round(left * .92); if (confirm(`Antecipar tudo por ${moneyAmt(v)}? São 8% de desconto sobre ${moneyAmt(left)}.`)) { const o = { ...g, quit: fnToday() }; delete o.id; fnSave(a, o).then(ok => ok && fnSave(fnNew("x"), [fnToday(), -v, `${fnTitle(g)}: quitado antes`, ""], "Acordo quitado.")); } } }
  return true;
}
// deslizadores: enquanto você arrasta, só os números mudam (o controle fica no lugar); ao soltar, a tela inteira
document.addEventListener("input", e => { const r = e.target.closest && e.target.closest("[data-fnr]"); if (!r) return; const k = r.dataset.fnr, v = +r.value; if (k === "mv") (S.fnMv = S.fnMv || {}).p = v; else if (k === "tpc") (S.fnMem = S.fnMem || {}).tpc = v; else if (S.fnDr) S.fnDr.t[k.slice(2)] = v;
  const box = document.createElement("div"); box.innerHTML = k === "mv" ? fnMove() : k === "tpc" ? fnCareer() : S.fnDr ? fnDesk() : ""; const root = r.closest(".fn-desk") || document.getElementById("view");
  root.querySelectorAll(".fn-desk [data-live], :scope [data-live]").forEach((el, i) => { const n = box.querySelectorAll("[data-live]")[i]; if (n) el.innerHTML = n.innerHTML; }); const A = [...root.querySelectorAll(".fn-rg > span")], B = [...box.querySelectorAll(".fn-rg > span")]; A.forEach((el, i) => { if (B[i]) el.innerHTML = B[i].innerHTML; }); });
document.addEventListener("change", e => { const r = e.target.closest && e.target.closest("[data-fnr]"); if (!r) return; const k = r.dataset.fnr; if (k === "tpc") fnSave("tpc", +r.value); else { render(); const n = document.querySelector(`[data-fnr="${k}"]`); if (n) n.focus({ preventScroll: true }); } });
