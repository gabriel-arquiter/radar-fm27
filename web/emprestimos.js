// ===== Empréstimos: quem o clube dono aceita emprestar, que melhora o seu time e cabe na folha =====
// A base dá os candidatos (posição, país, liga, idade); o FM confirma, jogador por jogador, a situação de empréstimo,
// a reputação do clube e os atributos (o nível 1–20 sai da mesma conta do seu elenco). Só leitura: nada vai para o save.
const LN_PER = 60;    // candidatos checados por posição, a cada busca
const LN_AGE = 31;
// Limites que o próprio FM aplica (o diretor de futebol recusou um lateral do Athletico, reputação 6808, salário 2x o maior
// do Macaé, reputação 1194): salário acima da estrutura do clube nem vira proposta, e clube muito maior não empresta.
const LN_WAGE = 1.3, LN_BIG = 3.5;
const lnTop = () => Math.max(1, ...squadPrepared().map(p => +p.wage || 0));
const lnOurs = () => +(S.loanMoney || S.status.money || {}).reputation || 0;
function lnReal(r) {
  const ours = lnOurs(), top = lnTop();
  if (r.wage > top * LN_WAGE) return "salário acima do que o clube paga";
  if (!(r.clubRep > 0)) return "porte do clube não veio do FM";
  if (ours && r.clubRep > ours * LN_BIG) return "clube grande demais para emprestar a vocês";
  return "";
}

// posições a reforçar, da mais urgente: ninguém de origem, um só, a mais fraca do time
function lnNeeds() {
  const sq = squadPrepared(); if (!sq.length) return [];
  const fname = FORMATIONS[S.formation] ? S.formation : "4-3-3", xi = bestXI(sq, fname, true), W = weakSlots(xi);
  const groups = [...new Set(xi.map(s => s.g))], cnt = g => sq.filter(p => p.group === g).length;
  const cur = g => { const L = xi.filter(s => s.g === g && s.p && s.r).map(s => s.r.v); return L.length ? Math.min(...L) : null; };
  const N = groups.map(g => {
    const n = cnt(g), c = cur(g), w = W.list.find(x => x.g === g);
    const why = !n ? "ninguém de origem" : n === 1 ? "um jogador só, sem reserva" : w ? `a vaga mais fraca: nível ${lvText(c)} contra ${lvText(W.avg)} do time` : `hoje nível ${lvText(c)}`;
    return { g, n, cur: n ? c : null, why, pri: !n ? 0 : n === 1 ? 1 : w ? 2 : 3, gap: w ? w.gap : 0 };
  });
  return N.sort((a, b) => a.pri - b.pri || b.gap - a.gap);
}

// candidatos da base para uma posição: do seu país, de ligas mais fortes, com pouco espaço no clube (quem o clube libera)
function lnPool(g) {
  const divs = new Map(divisionsList().map(d => [d.key, d])), home = homeNation();
  // a liga do seu clube sai da base (o elenco lido do FM nem sempre traz a divisão)
  const me = S.players.find(p => p.club === S.status.club && p.division) || squadPrepared()[0] || {}, myDiv = divs.get(divKey(me)), myRep = myDiv ? myDiv.rep : 0;
  const free = +(S.loanMoney || S.status.money || {}).remainingWageBudget || 0, seen = new Set((S.loanRows || []).map(r => r.idx));
  const L = [];
  for (const p of S.players) {
    if (p.mine || !p.club || p.club === S.status.club || p.group !== g || !fromHome(p) || !(p.age >= 17 && p.age <= LN_AGE) || p.idx == null || seen.has(p.idx)) continue;
    if (free > 0 && p.wage > free * .8 || p.wage > lnTop() * LN_WAGE) continue;   // fora da estrutura salarial: o FM nem deixa propor
    const d = divs.get(divKey(p)), str = d ? d.rep : 0; if (myRep && str < myRep) continue;
    // liga do seu país primeiro (o FM mostra os atributos de quem joga nela e o jogador não muda de país),
    // depois força da liga, pouco espaço no clube (reserva), idade e salário baixo
    const inHome = d && d.country && d.country === home, share = Math.min(1, (p.minutes || 0) / 2500);
    // liga perto da sua (clube do mesmo porte empresta; o grande prefere mandar para time melhor)
    const ratio = myRep ? str / myRep : 1;
    L.push({ p, k: (inHome ? 4 : 0) + (ratio <= 4 ? 2 : ratio <= 8 ? 0.5 : -2) + (1 - share) * 2 + (p.age <= 23 ? 1 : 0) + (p.wage <= lnTop() ? 1 : 0) });
  }
  return L.sort((a, b) => b.k - a.k).slice(0, LN_PER).map(x => x.p.idx);
}

// reputação: 1 é a maior (mundial), 6 a menor. Quem tem reputação bem acima da do seu elenco tende a recusar.
// Jovem e quem quase não joga no clube dele aceitam mais fácil (querem minutos); titular absoluto, menos.
function lnChance(r) {
  const mine = squadPrepared().map(p => +p.reputation).filter(x => x > 0).sort((a, b) => a - b), med = mine.length ? mine[mine.length >> 1] : 4;
  const gap = med - (+r.reputation || med), m = r.minutes || 0;
  // clube muito maior que o seu e liga de fora pesam contra: o jogador desce de patamar e de país
  const ours = +(S.loanMoney || S.status.money || {}).reputation || 0, d = divisionsList().find(x => x.key === divKey(r)), away = d && d.country && homeNation() && d.country !== homeNation();
  const pts = 2 - Math.max(0, gap) + (r.age <= 23 ? 1 : 0) + (m < 900 ? 1 : 0) - (m > 2000 ? 1 : 0) - (ours && r.clubRep > ours * 2.5 ? 1 : 0) - (r.wage > lnTop() ? 1 : 0) - (away ? 2 : 0);
  return pts >= 2 ? ["boa", "good"] : pts === 1 ? ["média", "warn"] : ["baixa", "bad"];
}
// livres e contratos no fim: brasileiros e, sem clube, também de países perto (ocupam vaga de estrangeiro)
const LN_NEAR = new Set(["Argentina", "Uruguai", "Paraguai", "Bolívia", "Chile", "Peru", "Colômbia", "Venezuela", "Equador", "Portugal", "Angola"]);
const LN_FREE_PER = 40;
// contrato acaba em até 60 dias do save: assina de graça quando terminar
const lnSoon = p => { const d = parseDate(p.contractEnd), t = gameDay(); return !!d && !!t && d >= t && (d - t) / 864e5 <= 60; };
const lnFreeOk = p => !p.club ? fromHome(p) || LN_NEAR.has(p.nation) : fromHome(p) && lnSoon(p);
function lnFreePool(g) {
  const seen = new Set((S.loanRows || []).map(r => r.idx)), L = [];
  for (const p of S.players) {
    if (p.mine || p.club === S.status.club || p.group !== g || !(p.age >= 18 && p.age <= 32) || p.idx == null || seen.has(p.idx) || !lnFreeOk(p)) continue;
    if (p.club && p.wage > lnTop() * LN_WAGE) continue;
    const share = Math.min(1, (p.minutes || 0) / 2500);
    L.push({ p, k: (!p.club ? 2 : 0) + (fromHome(p) ? 2 : 0) + share * 2 + (p.age <= 26 ? 1 : 0) + Math.max(0, (p.rating || 6.5) - 6.5) * 2 });
  }
  return L.sort((a, b) => b.k - a.k).slice(0, LN_FREE_PER).map(x => x.p.idx);
}
// contrato de um ano: quem está sem clube ou com o contrato no fim, que melhora a vaga
function lnFreeEval(need) {
  const rows = (S.loanRows || []).filter(r => groupOf(r.pos) === need.g && r.club !== S.status.club && (r.age || 99) <= 32 && !(S.lnMem || {})[r.uid] && lnFreeOk(r) && !(r.club && r.wage > lnTop() * LN_WAGE));
  return rows.map(r => {
    const lv = roleLevel(r, need.g); if (lv == null) return null;
    const gain = need.cur == null ? lv : lv - need.cur; if (need.cur != null && gain <= .3) return null;
    const ch = lnChance(r), away = !fromHome(r);
    return { r, lv, gain, ch, share: null, free: true, away, score: gain * 2 + (ch[0] === "boa" ? 3 : ch[0] === "média" ? 1.5 : -3) + (!r.club ? 1 : 0) - (away ? 1.5 : 0) };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
}
// salário na escala que o próprio FM mostra (a folha livre vem com o texto dele, por exemplo "27m R$")
function lnMoneyTxt(v) {
  const f = S.loanMoney || S.status.money || {}, m = /([\d.,]+)\s*(mil|m|M)\b/.exec(String(f.remainingWageBudgetWithText || "")), u = +f.remainingWageBudget;
  if (!m || !(u > 0)) return money(v, false);
  const x = v * +m[1].replace(/\./g, "").replace(",", ".") / u;
  return `${nf(x, x < 10 ? 1 : 0)}${m[2]} R$`;
}
const LN_CLUB = { 0: ["Listado para empréstimo", "good"], 2: ["Clube não listou: dá para propor", ""], 1: ["Indisponível", "bad"] };

function lnEval(need) {
  const money = (S.loanMoney || S.status.money || {}), free = +money.remainingWageBudget || 0;
  const rows = (S.loanRows || []).filter(r => r.club && groupOf(r.pos) === need.g && r.loan !== 1 && r.club !== S.status.club && (r.age || 99) <= LN_AGE && !(free > 0 && r.wage > free * .8) && !lnReal(r) && !(S.lnMem || {})[r.uid]);
  return rows.map(r => {
    const lv = roleLevel(r, need.g); if (lv == null) return null;
    const gain = need.cur == null ? lv : lv - need.cur; if (need.cur != null && gain <= .3) return null;
    const ch = lnChance(r), share = free > 0 && r.wage > 0 ? r.wage / free : null;
    const score = gain * 2 + (ch[0] === "boa" ? 3 : ch[0] === "média" ? 1.5 : -3) - (share != null ? share * 4 : 0);
    return { r, lv, gain, ch, share, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
}

async function lnStart(needs, free = []) {
  if (/[?&]selftest=/.test(location.search)) return;
  S.lnAskedG = S.lnAskedG || new Set(); needs.forEach(n => S.lnAskedG.add(n.g));
  S.lnAskedF = S.lnAskedF || new Set(); free.forEach(n => S.lnAskedF.add(n.g));
  const ids = [...new Set([...needs.flatMap(n => lnPool(n.g)), ...free.flatMap(n => lnFreePool(n.g))])];
  if (!ids.length) return;
  for (let k = 0; k < ids.length; k += 400) await fetch(`/api/loans/check/${ids.slice(k, k + 400).join(",")}`).catch(() => null);
  S.loanPending = ids.length; render();
}
async function lnLoad() {
  if (!S.lnMem) S.lnMem = await getJson("/api/kv/emprest").catch(() => null) || {};
  const d = await getJson("/api/loans").catch(() => null); if (!d) return;
  // leitura em branco (FM ocupado) ou índice que já não é o mesmo jogador da base: fica de fora e é checado de novo
  const base = new Map(S.players.map(p => [p.idx, p]));
  S.loanRows = (d.rows || []).filter(r => r.name && base.has(r.idx) && String(base.get(r.idx).uid) === String(r.uid) && (r.club || !base.get(r.idx).club));   // sem clube só quando a base também diz que está livre S.loanMoney = d.money; S.loanPending = d.pending || 0; S.loanRevSeen = d.rev;
}

function pageLoans() {
  const head = `<section class="hero"><div>${hero("emprestimos")}</div></section><nav class="subtabs" aria-label="Mercado">${MB_TABS.map(([k, l]) => `<a href="#${k}" class="${S.page === k ? "on" : ""}">${l}</a>`).join("")}</nav>`;
  const sq = squadPrepared(); if (!sq.length || !S.players.length) return head + noDataState();
  if (S.loanRows == null && !S._lnLd) { S._lnLd = 1; lnLoad().then(() => { S._lnLd = 0; if (S.page === "emprestimos") render(); }); }
  const needs = lnNeeds(), top = needs.filter(n => n.pri <= 2 || sq.length < 22).slice(0, 6), fin = S.loanMoney || S.status.money || {};   // não chamar de money: é a função que formata dinheiro
  const checked = (S.loanRows || []).length, pend = S.loanPending || 0;
  // automático: com o FM livre e nada checado para as posições que faltam, a página já pede a checagem
  // (uma vez por posição a cada abertura do Radar; com poucas opções boas, a próxima busca pega os seguintes da fila)
  const missing = top.filter(n => !(S.lnAskedG && S.lnAskedG.has(n.g)) && lnEval(n).length < 4);
  const missF = top.filter(n => !(S.lnAskedF && S.lnAskedF.has(n.g)) && lnFreeEval(n).length < 3);
  if (S.loanRows && (missing.length || missF.length) && !pend && !S.status.live) lnStart(missing, missF);
  const sum = `<div class="kpis">
    ${kpi("Elenco", sq.length, sq.length < 11 ? `faltam ${11 - sq.length} para os 11` : "jogadores")}
    ${kpi("Folha livre", fin.remainingWageBudgetWithText ? esc(String(fin.remainingWageBudgetWithText).replace(/\s*p\/m$/, "")) : "–", "por mês, para salários")}
    ${kpi("Teto de salário", esc(lnMoneyTxt(lnTop() * LN_WAGE)), `por ${esc(moneyPer())} para cada jogador: acima disso o diretor nem propõe`)}
    ${kpi("Checados no FM", checked, pend ? `checando mais ${pend}…` : "jogadores")}
  </div>`;
  const card = n => {
    const L = lnEval(n).slice(0, 6), wait = pend && !L.length;
    return `<div class="card-plain ln-need"><div class="xi-top"><h2 class="card-title">${esc(SLOT_NAME[n.g])}</h2><span class="muted">${esc(n.why)}</span></div>
      ${L.length ? `<div class="ln-list">${L.map(lnRow).join("")}</div>` : `<p class="muted">${wait ? "Checando no FM quem o clube libera e qual o nível de cada um…" : (S.loanRows || []).some(r => groupOf(r.pos) === n.g) ? "Dos checados, ninguém melhora esta vaga, está disponível e cabe na folha. Na próxima abertura do Radar ele checa os seguintes." : "Ainda não checado."}</p>`}</div>`;
  };
  const how = `<p class="note">Como ler: <b>nível</b> é a mesma conta do seu elenco, pelos atributos que o FM mostra (faixas viram o meio, porque o seu olheiro ainda não viu o jogador). <b>Clube</b> é a situação de empréstimo no FM: listado é quem o clube quer emprestar; "não definiu" aceita proposta. <b>Chance de aceitar</b> é estimativa pela reputação dele contra a do seu elenco e pelo porte do clube dele: o FM só diz de verdade quando você propõe. Ficam de fora quem ganha mais de ${nf(LN_WAGE * 100 - 100, 0)}% acima do maior salário do seu elenco (o diretor de futebol nem apresenta a proposta) e quem joga em clube com reputação mais de ${nf(LN_BIG, 1).replace(".", ",")} vezes a sua (o clube prefere emprestar para time melhor). Na proposta, deixe as taxas mensais em 0 e ofereça pagar 100% do salário (utilizado e não utilizado): o salário desses jogadores é pequeno perto da sua folha livre, e é isso que faz o clube emprestar de graça. Proposta com 0% de salário o FM nem considera. Na dúvida, use "Sugerir Termos" na tela da proposta e veja o que o diretor de futebol diz antes de apresentar. Clique no jogador para abrir a ficha.</p>`;
  const fcard = n => {
    const L = lnFreeEval(n).slice(0, 4);
    return `<div class="card-plain ln-need"><div class="xi-top"><h2 class="card-title">${esc(SLOT_NAME[n.g])}</h2><span class="muted">${esc(n.why)}</span></div>
      ${L.length ? `<div class="ln-list">${L.map(lnRow).join("")}</div>` : `<p class="muted">${pend ? "Checando no FM quem está sem clube e qual o nível de cada um…" : "Dos checados, ninguém sem clube ou com contrato no fim melhora esta vaga."}</p>`}</div>`;
  };
  const freeSec = `<div class="ln-sec"><h2>Para assinar por um ano</h2><p class="muted">Sem clube, ou com o contrato acabando em até 60 dias. Não tem clube para convencer: o que pesa é o salário que ele pede. Estrangeiro ocupa vaga de estrangeiro.</p></div>
    <div class="ln-grid">${top.map(fcard).join("")}</div>`;
  return head + sum + lnTried() + `<div class="ln-sec"><h2>Por empréstimo</h2></div><div class="ln-grid">${top.map(card).join("")}</div>` + freeSec + how;
}
function lnRow(z) {
  const r = z.r, end = parseDate(r.contractEnd);
  const club = z.free ? (!r.club ? ["Sem clube", "good"] : [`Contrato até ${fmtD(isoDay(end)).slice(0, 5)}: livre depois`, "good"]) : LN_CLUB[r.loan] || ["", ""];
  const where = r.club ? `${crest(r.clubUid, "xs")}${esc(r.club)} · ${r.age} anos · ${esc(r.division || "")}` : `${r.age} anos · ${esc(r.nation || "")}${r.minutes ? ` · ${nf(r.minutes, 0)} min na temporada passada` : ""}`;
  return `<div class="ln-item"><button class="mini-p ln-row" data-open="${r.idx}">${face(r, "sm")}<span class="mp-t"><b>${esc(r.name)}</b><small>${where}</small>
    <small class="ln-tags"><span class="tag ${club[1]}">${esc(club[0])}</span>${z.away ? `<span class="tag warn">Estrangeiro</span>` : ""}<span class="tag ${z.ch[1]}">Chance de aceitar: ${z.ch[0]}</span>${r.club && r.wageText ? `<span class="tag">${esc(r.wageText)}${z.share != null ? ` · ${Math.round(z.share * 100)}% da folha livre` : ""}</span>` : ""}</small></span>
    <span class="mp-n"><b>${lvText(z.lv)}</b><small>${z.gain != null && z.r && z.lv !== z.gain ? `+${lvText(z.gain)}` : "nível"}</small></span></button>
    <div class="ln-act">${fmGo(r)}<button class="linklike" data-lnres="${r.uid}:sim:${esc(r.name)}">Aceitou</button><button class="linklike" data-lnres="${r.uid}:nao:${esc(r.name)}">Recusou</button></div></div>`;
}
// Resultado da proposta (você conta): quem aceitou ou recusou sai da lista e o próximo da fila aparece
async function lnMark(uid, res, name) {
  S.lnMem = S.lnMem || {};
  const v = res ? { r: res, n: name, d: S.status.gameDate } : null;
  if (v) S.lnMem[uid] = v; else delete S.lnMem[uid];
  await fetch(`/api/kv/emprest/set/${encodeURIComponent(uid)}/${encodeURIComponent(v ? JSON.stringify(v) : "")}`, { headers: { "X-Radar": "1" } }).catch(() => null);
  render();
}
function lnClick(t) {
  const b = t.closest("[data-lnres]"); if (b) { const [u, r, ...n] = b.dataset.lnres.split(":"); lnMark(u, r, n.join(":")); return true; }
  const x = t.closest("[data-lnundo]"); if (x) { lnMark(x.dataset.lnundo, null); return true; }
  return false;
}
function lnTried() {
  const M = Object.entries(S.lnMem || {}).filter(([, v]) => v && v.r); if (!M.length) return "";
  const yes = M.filter(([, v]) => v.r === "sim"), no = M.filter(([, v]) => v.r === "nao");
  const L = A => A.map(([u, v]) => `${esc(v.n || u)} <button class="linklike" data-lnundo="${u}" aria-label="Voltar ${esc(v.n || u)} para a lista">desfazer</button>`).join(", ");
  return `<p class="note ln-tried">${yes.length ? `<b>Fechados:</b> ${L(yes)}. ` : ""}${no.length ? `<b>Recusaram:</b> ${L(no)}. ` : ""}Quem já foi tentado sai da lista; o próximo da fila aparece no lugar.</p>`;
}

// Analista: "quem posso pegar emprestado?"
function anLoans() {
  if (!squadPrepared().length || !S.players.length) return { say: "Preciso do elenco e da base lidos para procurar empréstimos." };
  const needs = lnNeeds().filter(n => n.pri <= 2).slice(0, 6);
  if (!S.loanRows) { lnLoad().then(() => { if (!(S.loanRows || []).length && !S.status.live) lnStart(needs); }); return { say: "Vou checar no FM quem os clubes liberam para as posições que faltam. Pergunte de novo em um minuto, ou abra a tela de empréstimos.", chips: ["Abrir empréstimos"] }; }
  const pick = needs.map(n => ({ n, z: lnEval(n)[0] })).filter(x => x.z);
  if (!pick.length) { if (!S.loanPending && !S.status.live) lnStart(needs); return { say: "Ainda não achei ninguém que melhore o time, esteja disponível e caiba na folha. Mandei o FM checar mais nomes: pergunte de novo em um minuto.", chips: ["Abrir empréstimos"] }; }
  const m = S.loanMoney || S.status.money || {}, free = m.remainingWageBudgetWithText ? ` A folha livre é de ${String(m.remainingWageBudgetWithText).replace(/\s*p\/m$/, "")} por mês.` : "";
  const line = x => { const r = x.z.r; return `${SLOT_NAME[x.n.g].toLowerCase()}: ${r.name}, ${r.age} anos, do ${r.club}, nível ${lvText(x.z.lv)}${x.n.cur != null ? ` contra ${lvText(x.n.cur)} do seu` : ""}, chance ${x.z.ch[0]} de aceitar${r.loan === 0 ? ", e o clube já o listou para empréstimo" : ""}`; };
  return {
    say: `Para a temporada, comece pelo que falta. ${cap1(pick.slice(0, 3).map(line).join(". Para "))}.${free}`,
    sub: `Na proposta, taxas mensais em 0 e 100% do salário pago por vocês: o salário é pequeno perto da folha livre, e é assim que o clube empresta de graça. Com 0% de salário o FM nem considera a proposta. A chance de aceitar é estimativa pela reputação, idade e minutos de cada um; o FM só confirma quando você propõe.`,
    ctx: { people: pick.map(x => x.z.r), top: pick[0].z.r },
    chips: ["Abrir empréstimos"],
  };
}
