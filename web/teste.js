// ===== Teste automático (roda antes de cada versão) =====
// Abre todas as telas com os dados reais do save e com cada dado faltando (sem partidas, sem liga, sem adversário,
// sem histórico, sem base, Sub-20 vazio...). Falha se alguma tela quebrar, se aparecer NaN, undefined ou null
// no texto, ou se der erro de JavaScript. Durante o teste nada é gravado (nem no navegador, nem no PC).
// Uso: abrir http://127.0.0.1:8765/?selftest=1 — o resultado sai em <pre id="selftest"> (installer/teste_web.py lê).

const ST_PAGES = ["inicio", "proximo", "adversario", "condicao", "minutagem", "aovivo", "painel", "elenco", "decisoes", "evolucao", "base",
  "financas", "treino", "mercado", "olheiro", "liga", "moneyball", "contratos", "jovens", "observados", "partidas", "datahub", "emprestimos", "recomendados", "academia", "financeiro", "criador", "jornal"];
const ST_KEYS = ["matches", "scoreFix", "league", "oppRaw", "opp", "status", "hist", "players", "byIdx", "squad", "youth", "youthNote", "tactic", "live", "loadedAt", "trainCal", "loanRows", "loanMoney", "page", "_idx", "_divs", "_vlFair", "_calib", "_mc", "acMem", "acTab", "acCat", "acKid", "_ac", "fin", "fnMem", "fnAt", "fnTab", "fnDr", "fnHist", "fnPen", "fnSpot", "fnMsg", "fnEf", "fnNf", "fnMv", "fnLag", "fnTry", "acMsgI", "acMf", "acSort", "acPos", "acAge", "acReg", "acNat", "acPais", "crTab", "jnTab", "jnI", "jnAllG", "crM", "crReal", "crTone"];
const ST_ASK = ["qual o maior problema do elenco", "quem contratar para a posição mais fraca", "quero um ponta direita rápido que faça gols", "mais barato", "mais jovem", "outro", "como ganhar o próximo jogo", "quem deles é perigoso", "onde atacar", "qual a chance de vitória", "quem escalar", "qual a melhor formação", "quem está cansado", "como foi o último jogo", "como o time está jogando", "quem eu devo renovar", "quem eu devo vender",
  "quais as promessas da base", "quem merece jogar", "como está a folha", "como está o treino", "o que falta fazer", "quem é o artilheiro do time", "quem está em má fase", "qual jogador evoluiu mais", "quem bate pênalti", "como está a tabela", "como está o jogo", "quem eu troco agora", "me dá um resumo", "compara meu time com o deles", "que tom usar na preleção", "como está a sequência de jogos", "quem precisa de minutos", "monta um time só com jovens", "monta o time reserva", "qual a média de idade do time", "quem pode valorizar", "quem estou observando", "quais são meus lembretes", "o que você sabe fazer", "você acertou as previsões", "é, como é que tá o time?", "tá, mas como que a gente está na colocação do campeonato", "como o adversário vai se portar", "quem deles tá machucado", "quem jogou mal no último jogo", "como tá a defesa", "por que o time não faz gol", "como tá o meio campo", "qual foi nossa maior vitória", "quem vai pro gol", "quem fica no banco", "qual é o meu orçamento", "quem tá ganhando muito e não joga", "por que a gente perdeu", "desempenho da equipe"];
// texto que nunca pode aparecer na tela (sem \b: no textContent os elementos ficam colados, como em "3NaN")
const ST_BAD = /NaN|undefined|(?<!\p{L})null(?!\p{L})|\[object Object\]|Infinity/u;

// Academia fundada há N dias e um clube com contas, para as telas novas não dependerem do save de quem testa
function stAcademy(days) { const d = new Date(gameDay()); d.setDate(d.getDate() - days); S.acMem = { inicio: { v: 1, seed: "teste", d0: isoDay(d), club: S.status.club, clubUid: 0, nat: "Brasil", niv: { tre: 2, est: 2, rec: 3 }, verba: 300000, div: Array.from({ length: 11 }, (_, i) => [0, `Clube ${i + 1}`]) } }; S._ac = null; S.acKid = null; }
// valores no formato que o FM manda de verdade: libras em número, telas em texto ("88,88m R$"), datas empacotadas
function stFinance(i) {
  const n = i % 2 ? -1 : 1, b = [["Receitas de Bilheteira", 90000], ["Patrocínio", 60000], ["Prémios em Dinheiro", 240000], ["Impostos", 0]].map(([Name, PropertyValue]) => ({ Name, PropertyValue, DisplayValue: "" })), t = acToday(), ago = d => fnAdd(t, -d), L = { v: 90000, n: 24, rate: 1.6, comp: 1 };
  S.fnAt = 1; S.fnMsg = i % 3 ? "" : "Guardado."; S.fnHist = i % 4 === 3 ? [] : Array.from({ length: 33 }, (_, k) => [(k - 15) * 9000 * n, 9000 * n, 60000, 60000 - 9000 * n]); S.fnPen = [{ on: false, ok: false }, { on: true, ok: true }, { on: true, ok: false, why: "não achei a ficha do seu clube" }, { on: true, ok: true }, { on: true, ok: false, busy: true }][i % 5];
  S.fnMem = { c20270101: [1, 2, 3], tsal: 9000, tpc: 30, tini: ago(200), nome: "Arena Nova", aloc: { res: 5000, obra: 1000 }, fila: { transfer: 1000 }, lancado: [[ago(5), 700]], x1: [ago(20), -3000, "Obra", "obra:gramado"], e1: { nm: "Salário atrasado", who: "Ex-jogador", v: 40000, d: ago(9) },
    g1: { k: "loan", cred: "banco", who: "Banco", dias: 7, st: "fechada", sd: ago(70), t: L, h: [["eu", ago(80), L]] }, g2: { k: "loan", cred: "clube", who: "Outro clube", dias: 3, st: "aberta", h: [["eu", ago(9), { ...L, rate: .7 }]] },
    g3: { k: "spon", ref: "naming", who: "Hotel Mirante", seg: "turismo", dias: 7, st: "aberta", h: [["eles", ago(9), { v: 9000, y: 2, up: 20 }], ["eu", ago(8), { v: fnRound(fnFair ? 1e4 : 1), y: 2, up: 20 }]] }, g4: { k: "spon", ref: "ct", who: "Fibra Litoral", dias: 7, st: "fechada", sd: ago(40), fim: fnMonth(t, 20), t: { v: 12000, y: 2, up: 30 }, h: [["eu", ago(50), { v: 12000, y: 2, up: 30 }]] },
    g5: { k: "debt", ref: "fm0", nm: "Empréstimo bancário", cred: "banco", who: "Banco", rem: 50000, mon: 2000, dias: 7, st: "aberta", h: [["eu", ago(1), { down: 9000, n: 24, rate: 1.2, comp: 1 }]] }, g6: { k: "rent", who: "Clube vizinho", dias: 7, st: "recusada", sd: ago(2), h: [["eu", ago(20), { v: 900, y: 1 }]] }, g7: { k: "sell", who: "Fundo", dias: 15, st: "aberta", h: [["eles", ago(20), { v: 9e5, al: 4000 }], ["eu", ago(19), { v: 9e6, al: 1000 }]] }, g8: { k: "emb", ref: "e1", nm: "Salário atrasado", who: "Ex-jogador", rem: 40000, dias: 7, st: "desistiu", sd: ago(3), h: [["eu", ago(5), { down: 36000, n: 0, rate: 1, comp: 0 }]] } };
  if (i % 3 === 0) delete S.fnMem.g3, delete S.fnMem.g7; S.fnDr = i % 3 === 1 ? { g: { k: "loan", cred: "banco", who: "Banco", dias: 7 }, t: { ...L } } : i % 3 === 2 ? { g: { ...S.fnMem.g5 }, t: { down: 40000, n: 0, rate: 1, comp: 1 } } : null; S.fnSpot = i % 2 ? "peito" : "barra";
  const inS = b, v = { OverallBalance: 200000 * n, TotalIncomeThisSeason: 250000, TotalExpenditureThisSeason: 270000, TotalIncomeLastSeason: 250000, TotalExpenditureLastSeason: 290000, WageBudget: 6000, CurrentWageSpending: 5200, TransferBudget: 20000, TransferDebt: 90000, TotalDebt: 50000, FinancialStatus: "SI.Bindable.DynamicReference", "Stadium.Name": "Estádio", "Stadium.Capacity": "15.000 sentados", "Stadium.OwnedByString": i % 2 ? "Clube" : "Concelho", "Stadium.Rent": "99,99m\u00a0R$ por ano", "Stadium.YearBuilt": 1982, AverageAttendance: 4200, HumanTotalCareerEarnings: "491m\u00a0R$", ContextContractWeeklyWage: "SI.Bindable.DynamicReference", "TrainingFacilityRating.Rating": 13, "TrainingFacilityRating.DescriptionShort": "Abaixo da média", "CoachingBadges.CoachingQualificationBadgeString": "Licença Continental C", DaysUntilYouthIntake: 127 };
  S.fin = { date: S.status.gameDate, v, lists: { debts: [{ Title: "Empréstimo bancário", OriginalDebt: "80m\u00a0R$", RemainingDebt: "50m\u00a0R$", PayablePerMonth: "2m\u00a0R$", Interest: "5m\u00a0R$", EndDate: "GameDate { Data1 = 266130944, Type = FmdateSiDate }" }, { Title: "Global", OriginalDebt: "80m\u00a0R$", RemainingDebt: "50m\u00a0R$" }],
    sponsors: [{ Name: "Equipamento Principal", Duration: "2 Anos", DateString: "2/8/2030", SponsorshipValuePerSeason: "88,88m\u00a0R$" }, { Name: "Patrocínio de Equipamentos Adicional", DateString: "11/12/2029", SponsorshipValuePerSeason: "1,09M\u00a0R$" }], inSeason: inS, outSeason: b, inPrev: b, outPrev: b, inLast: [], outLast: [] } };
}
function stScenarios() {
  return [
    ["dados reais", () => { }],
    ...AC_TABS.map(([k], i) => [`Academia, ${k}`, () => { stAcademy(i % 2 ? 900 : 80); S.acTab = k; S.acCat = i % 2 ? 18 : 12; }]),
    ...FN_TABS.map(([k], i) => [`Financeiro, ${k}`, () => { stFinance(i); S.fnTab = k; S.crTab = CR_TABS[i % CR_TABS.length][0]; }]),
    ...JN_TABS.map(([k], i) => [`Jornal, ${k}`, () => { S.jnTab = k; S.jnI = i * 5; S.jnAllG = i === 1; S.crTab = "uniforme"; S.crReal = { state: "pronto", kits: ["home"] }; S.crTone = {}; }]),
    ["Financeiro sem dados", () => { S.fin = { date: "1/1/2028", v: {}, lists: {} }; S.fnMem = {}; S.fnDr = null; S.fnHist = []; S.fnAt = 1; S.fnTab = "resumo"; }],
    ["sem partidas", () => { S.matches = []; }],
    ["placares corrigidos", () => { S.scoreFix = {}; for (const i of [0, 1, 3]) { const m = (S.matchesRaw || [])[i]; if (m) S.scoreFix[m.day] = { h: 0, a: +m.awayScore + 1 }; } S.matches = cleanMatches(S.matchesRaw || []); }],
    ["sem liga", () => { S.league = null; }],
    ["sem adversário", () => { S.oppRaw = []; S.opp = []; }],
    ["sem próximo jogo", () => { S.status = { ...S.status, next: {} }; }],
    ["sem histórico", () => { S.hist = null; }],
    ["sem tática", () => { S.tactic = null; S.trainCal = null; }],
    ["dias sem treino", () => {
      const na = ["Não disponível", "Não disponível", "Não disponível"], cal = {}, d0 = tmMonday(gameDay()), off = new Set();
      for (let k = 0; k < 42; k++) { const d = new Date(d0); d.setDate(d.getDate() + k); const iso = isoDay(d), o = (S.trainCal || {})[iso]; const shut = [0, 2, 4].includes(k % 7) && !calGame(o); if (shut) off.add(iso); cal[iso] = shut ? na : o && !calShut(iso) ? o : ["Descanso", "Descanso", "Descanso"]; }
      S.trainCal = cal;
      // controle: dia fechado não recebe troca
      const P = tmPlan(), bad = P && tmDiff(P).flatMap(r => r.cells).filter(c => off.has(c.date) && c.change); if (bad && bad.length) throw new Error("o plano quis treinar num dia fechado");
    }],
    ["Sub-20 vazio", () => { bsSetYouth({ players: [], note: "lista vazia no FM: Sub-20" }); }],
    ["Sub-20 com jogadores", () => { bsSetYouth({ players: (S.squad || []).slice(0, 4).map((p, i) => ({ ...p, uid: 9e8 + i, age: 16 + i, team: "Sub-20", _lv: undefined, idx: undefined })) }); }],
    ["sem base de jogadores", () => { S.players = []; S.byIdx = new Map(); S.loadedAt = -7; S._idx = null; S._divs = null; S._vlFair = null; }],
    ["sem elenco", () => { S.squad = []; S._mc = null; }],
    ["tudo vazio", () => { S.matches = []; S.league = null; S.oppRaw = []; S.opp = []; S.hist = null; S.squad = []; S.players = []; S.byIdx = new Map(); S.loadedAt = -8; S._idx = null; S._divs = null; S._vlFair = null; S._mc = null; S.youth = []; }],
  ];
}

async function radarSelfTest() {
  let nSc = 0;
  const keep = {}; for (const k of ST_KEYS) keep[k] = S[k];
  const fails = RADAR_ERR.map(e => ({ cen: "carga", tela: "-", erro: "erro ao carregar a página: " + e })), jsErr = [];
  // nada é gravado durante o teste
  const setItem = Storage.prototype.setItem, fetch0 = window.fetch;
  Storage.prototype.setItem = function () { };
  window.fetch = (u, o) => /\/set\/|\/api\/(train|tactic\/read|scan|apply|overlay|finance\/(read|write)|visual)/.test(String(u)) ? Promise.reject(new Error("bloqueado no teste")) : fetch0(u, o);
  const onErr = e => jsErr.push(String(e.message || e.reason || e));
  window.addEventListener("error", onErr); window.addEventListener("unhandledrejection", onErr);
  const cErr = console.error; console.error = (...a) => { jsErr.push(a.map(x => x && x.message ? x.message : String(x)).join(" ")); };
  let n = 0;
  try {
    // toda tela com título precisa estar na lista do teste (a de empréstimos ficou de fora e quebrou sem ninguém ver)
    for (const k of Object.keys(PAGES)) if (!ST_PAGES.includes(k)) fails.push({ cen: "controle", tela: k, erro: "a tela não está na lista do teste" });
    await lnLoad(); keep.loanRows = S.loanRows; keep.loanMoney = S.loanMoney;
    // ?parte=1/3 roda só um terço dos cenários: o teste_web.py abre as partes ao mesmo tempo
    const pt = /^(\d+)\/(\d+)$/.exec(new URLSearchParams(location.search).get("parte") || "1/1") || [0, 1, 1], SC = stScenarios().filter((_, i) => i % +pt[2] === +pt[1] - 1);
    nSc = SC.length;
    for (const [name, mut] of SC) {
      for (const k of ST_KEYS) S[k] = keep[k];
      scoreCache.clear(); if (typeof teamCache !== "undefined") teamCache.clear();
      try { mut(); } catch (e) { fails.push({ cen: name, tela: "-", erro: "preparar o cenário: " + e.message }); continue; }
      // o analista também responde com cada dado faltando
      const log0 = AN.log, ctx0 = AN.ctx; AN.log = []; AN.ctx = {};
      for (const q of ST_ASK) {
        try { const A = anAnswer(q); if (A.ctx) AN.ctx = A.ctx; AN.log.push({ q, A }); const bad = ST_BAD.exec(anMsg({ q, A }, true).replace(/<[^>]+>/g, " ") + anSpoken(A.say)); if (bad) fails.push({ cen: name, tela: "analista", erro: `"${q}": texto com "${bad[0]}": ${A.say.slice(0, 200)}` }); }
        catch (e) { fails.push({ cen: name, tela: "analista", erro: `"${q}": ${e.message}` }); }
      }
      AN.log = log0; AN.ctx = ctx0;
      for (const pg of ST_PAGES) {
        S.page = pg; n++; jsErr.length = 0;
        try { render(); } catch (e) { fails.push({ cen: name, tela: pg, erro: "render: " + e.message }); continue; }
        await Promise.resolve();   // (sem setTimeout: aba em segundo plano atrasa cada um em 1 s)
        // textContent: o innerText vem vazio no Chrome sem janela
        const v = $("view"), txt = v.textContent || "";
        if (v.querySelector("[data-retry]")) fails.push({ cen: name, tela: pg, erro: "a tela não abriu: " + ((v.querySelector(".state small") || {}).textContent || "") });
        const bad = ST_BAD.exec(txt);
        if (bad) fails.push({ cen: name, tela: pg, erro: `texto com "${bad[0]}": …${txt.slice(Math.max(0, bad.index - 60), bad.index + 30).replace(/\s+/g, " ")}…` });
        if (pg === "inicio") { try { const hr = hsRows(); if (hr.some(r => ST_BAD.test(r.txt + r.since + r.fix))) fails.push({ cen: name, tela: "saúde da leitura", erro: "texto com NaN/undefined/null" }); } catch (e) { fails.push({ cen: name, tela: "saúde da leitura", erro: e.message }); } }
        const real = jsErr.filter(x => !/bloqueado no teste|Failed to fetch|NetworkError/.test(x));
        if (real.length) fails.push({ cen: name, tela: pg, erro: "erro de JavaScript: " + real[0].slice(0, 200) });
      }
    }
    // controle: o próprio teste precisa pegar uma tela que quebra e uma que mostra NaN
    for (const k of ST_KEYS) S[k] = keep[k];
    const pb = window.pageBase, probe = (fn, want) => { window.pageBase = fn; S.page = "base"; render(); const v = $("view"); window.pageBase = pb; return want === "quebra" ? !!v.querySelector("[data-retry]") : ST_BAD.test(v.textContent); };
    try {
      if (!probe(() => { throw new Error("controle"); }, "quebra")) fails.push({ cen: "controle", tela: "base", erro: "o teste não percebeu uma tela quebrada" });
      if (!probe(() => "<p>nível NaN</p>", "nan")) fails.push({ cen: "controle", tela: "base", erro: "o teste não percebeu um NaN na tela" });
    } finally { window.pageBase = pb; }
  } finally {
    for (const k of ST_KEYS) S[k] = keep[k];
    scoreCache.clear(); if (typeof teamCache !== "undefined") teamCache.clear();
    Storage.prototype.setItem = setItem; window.fetch = fetch0; console.error = cErr;
    window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onErr);
    render();
  }
  return { ok: !fails.length, telas: n, cenarios: nSc, controles: 2, falhas: fails.slice(0, 40), total: fails.length, versao: S.status.version || "" };
}

// ?selftest=1: espera os dados chegarem e escreve o resultado na página
if (new URLSearchParams(location.search).get("selftest")) {
  const t0 = Date.now(), out = r => { const pre = document.createElement("pre"); pre.id = "selftest"; pre.textContent = JSON.stringify(r); document.body.append(pre); document.title = r.ok ? "TESTE OK" : "TESTE FALHOU"; };
  const wait = setInterval(async () => {
    const ready = S.polled && (S.squad || []).length && (S.players || []).length && !S.loading;
    if (ready) { clearInterval(wait); await new Promise(r => setTimeout(r, 1500)); try { out(await radarSelfTest()); } catch (e) { out({ ok: false, total: 1, falhas: [{ cen: "-", tela: "-", erro: "o teste quebrou: " + e.message }] }); } }
    else if (Date.now() - t0 > 120000) { clearInterval(wait); out({ ok: false, total: 1, falhas: [{ cen: "-", tela: "-", erro: "os dados do Radar não carregaram em 2 minutos (o FM está aberto com um save?)" }] }); }
  }, 500);
}
