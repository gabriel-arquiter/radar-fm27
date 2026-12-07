// ---------- Análise do Radar: o que os números dizem e o que fazer ----------
// Relatório de olheiro por jogador (Moneyball, ficha) e, mais abaixo, o analista do adversário.

// Força da liga: posição da liga pelo salário médio dos 50 mais bem pagos (0 = mais fraca, 1 = mais forte).
function leagueTier(p) {
  const list = S.players.length ? divisionsList() : [];
  if (!list.length) return null;
  const d = list.find(x => x.key === divKey(p));
  if (!d) return null;
  const sorted = list.slice().sort((a, b) => a.rep - b.rep);
  return { d, pct: sorted.indexOf(d) / Math.max(1, sorted.length - 1), rank: sorted.length - sorted.indexOf(d), of: sorted.length };
}
const pctTxt = v => v >= 99 ? "melhor que 99%" : v >= 50 ? `melhor que ${Math.round(v)}%` : `pior que ${Math.round(100 - v)}%`;

// Relatório de um jogador pontuado (precisa de p.pcts). Devolve pontos fortes, de atenção, encaixe e ações.
function scoutReport(p) {
  const prof = PROFILES[p.scoredAs || p.group];
  if (!prof || !p.pcts) return null;
  const R = { pro: [], con: [], fit: [], act: [], tag: [] };
  const ms = prof.metrics.map((m, i) => ({ k: m[0], label: m[1], inv: m[3], pct: p.pcts[i], v: p[m[0]] }));
  // pontos fortes e fracos pela posição
  const strong = ms.filter(m => m.pct >= 85).sort((a, b) => b.pct - a.pct).slice(0, 3);
  const weak = ms.filter(m => m.pct <= 30).sort((a, b) => a.pct - b.pct).slice(0, 2);
  for (const m of strong) R.pro.push(`${m.label}: ${fm(m.k, m.v)}, ${pctTxt(m.pct)} dos ${prof.plural}.`);
  for (const m of weak) R.con.push(`${m.label}: ${fm(m.k, m.v)}, ${pctTxt(m.pct)} dos ${prof.plural}${m.inv ? " (menor é melhor)" : ""}.`);
  if (strong[0]) R.tag.push(["pro", `${strong[0].label.replace("/90", "")} top ${Math.max(1, Math.round(100 - strong[0].pct))}%`]);
  // contexto: liga, amostra, idade
  const lt = leagueTier(p);
  if (lt && lt.pct < 0.35) { R.con.push(`Liga fraca (${lt.rank}ª de ${lt.of} pela força dos salários): números costumam cair numa liga mais forte. Desconte uns 10 a 20% na produção.`); R.tag.push(["con", "liga fraca"]); }
  else if (lt && lt.pct > 0.8) R.pro.push(`Faz isso numa liga forte (${lt.rank}ª de ${lt.of}): a produção é mais confiável.`);
  if ((p.minutes || 0) < 1350) { R.con.push(`Amostra pequena: ${nint(p.minutes)} minutos. Espere mais jogos antes de pagar caro.`); R.tag.push(["con", "poucos minutos"]); }
  if ((p.age || 0) <= 21) R.pro.push(`${p.age} anos: ainda deve evoluir. Bom para revender depois.`);
  else if ((p.age || 0) >= 31) { R.con.push(`${p.age} anos: o físico tende a cair; prefira contrato curto.`); R.tag.push(["con", `${p.age} anos`]); }
  // encaixe no seu elenco
  const sq = squadPrepared(), g = p.scoredAs || p.group;
  const same = sq.filter(q => q.group === g).sort((a, b) => (b._lv[g] ?? 0) - (a._lv[g] ?? 0));
  if (!same.length) { R.fit.push(`Seu elenco não tem ${prof.name.toLowerCase()} de origem: ele entraria direto como titular.`); R.tag.unshift(["pro", "vaga aberta no seu time"]); }
  else {
    const st = same[0];
    R.fit.push(`Seu titular hoje: ${st.name} (${st.age} anos, nível ${lvText(st._lv[g])} pelos atributos)${same.length === 1 ? ", e ele é o único da posição" : ""}.`);
    if (st.age >= 32) R.fit.push(`${st.name} tem ${st.age} anos: ${p.name} serviria também como sucessor.`);
  }
  // de fora do país: vaga de estrangeiro e adaptação
  const hn = homeNation();
  if (hn && p.nation && p.nation !== hn && !p.mine) { R.fit.push(`É de ${p.nation}: ocupa vaga de estrangeiro na inscrição e precisa se adaptar ao país, o que costuma custar rendimento nos primeiros meses.`); R.tag.push(["con", "estrangeiro"]); }
  // custo
  const maxW = Math.max(...sq.map(q => q.wage || 0), 0);
  if (!(p.wage > 0)) R.fit.push("Sem salário registrado (amador ou base): contrato barato, mas confirme se aceita ser profissional.");
  else if (maxW > 0) {
    const r = p.wage / maxW;
    R.fit.push(r > 1 ? `Ganha ${money(p.wage)}: ${nf(r, 1)} vezes o maior salário do seu elenco.` : `Ganha ${money(p.wage)}: ${Math.round(r * 100)}% do maior salário do seu elenco.`);
    if (r > 1.2) R.tag.push(["con", "caro para o seu clube"]);
  }
  // contrato e próximo passo
  const cut6 = plusMonths(gameDay(), 6), cut12 = plusMonths(gameDay(), 12);
  if (p.endOld) R.act.push(`O contrato que o Radar conhecia venceu em ${p.contractEnd}: confira na ficha do FM se ele renovou ou está livre.`);
  else if (!p.end) { R.act.push("Contrato não informado: veja na ficha do jogo se ele está livre ou é amador. Se for, dá para oferecer contrato direto."); }
  else if (p.end <= cut6) { R.act.push(`Contrato até ${p.contractEnd}: já dá para oferecer pré-contrato e levar de graça.`); R.tag.unshift(["act", "pré-contrato"]); }
  else if (p.end <= cut12) R.act.push(`Contrato até ${p.contractEnd}: no último ano o clube costuma aceitar menos. Faça proposta agora ou espere a janela do pré-contrato.`);
  else if ((p.age || 99) <= 21) R.act.push("Contrato longo e jovem: tente empréstimo com opção de compra.");
  else R.act.push(`Contrato longo (${p.contractEnd}): vai exigir transferência. ${p.valueText && !/desconhec/i.test(p.valueText) ? `Valor estimado pelo jogo: ${p.valueText}.` : "O FM ainda não estima o valor dele: peça um relatório de olheiro."}`);
  if (maxW > 0 && p.wage > maxW * 5) { R.act.length = 0; R.act.push(`Fora do orçamento do seu clube hoje. Use como referência: procure em Mercado → Ranking quem tem o mesmo perfil (${(strong[0] || ms[0]).label.replace("/90", "")}) e ganha menos.`); R.tag = R.tag.filter(t => t[1] !== "caro para o seu clube"); R.tag.push(["con", "fora do orçamento"]); }
  else R.act.push("Mande um olheiro observar antes de fechar: os números mostram o que ele fez, os atributos dizem se ele aguenta o seu nível.");
  return R;
}

// Linha curta para o cartão (até 2 motivos).
function scoutTags(p) {
  const r = scoutReport(p);
  if (!r) return "";
  return r.tag.slice(0, 2).map(([k, t]) => `<span class="why ${k}">${esc(t)}</span>`).join("");
}

// Bloco da ficha.
function scoutBlock(p) {
  const r = scoutReport(p);
  if (!r) return "";
  const list = (t, xs, cls) => xs.length ? `<div class="sr-g ${cls}"><h4>${t}</h4><ul>${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
  return `<div class="scout">
    <h3 class="sub-title">Análise do Radar</h3>
    ${list("Pontos fortes", r.pro, "pro")}${list("Pontos de atenção", r.con, "con")}${list("No seu time", r.fit, "fit")}${list("O que fazer", r.act, "act")}
  </div>`;
}

// =================== Analista do adversário ===================
// Junta tudo o que o Radar sabe do rival: estatística da temporada (base), atributos que o olheiro já viu,
// estilo do time contra a liga, confrontos já jogados, reputação e a condição do seu elenco.
const ATK_G = ["CA", "PON", "MEI"], DEF_G = ["GOL", "ZAG", "LAT", "VOL"];
// instrução de adversário sugerida pela maior força do jogador. Nomes do FM27 (Tácticas → Adversário):
// Marcação Apertada, Fazer Pressão, Desarme e Forçar Para
const THREAT_PLAN = {
  NonPenaltyExpectedGoalsPer90: ["finaliza muito de dentro da área", "Marcação Apertada: Marcar sempre apertadamente. Não deixe ele receber de frente na área."],
  ShotsPer90: ["chuta muito", "Fazer Pressão: Pressionar sempre. Feche o chute assim que ele dominar."],
  GoalsPer90: ["faz gols", "Marcação Apertada: Marcar sempre apertadamente."],
  ExpectedGoalsPerShot: ["escolhe bem o chute", "Marcação Apertada: Marcar sempre apertadamente. Ele só chuta em boa posição."],
  ExpectedAssistsPer90: ["cria chances de gol", "Fazer Pressão: Pressionar sempre. Tire o tempo de passe dele."],
  ChancesCreatedPer90: ["cria muitas jogadas", "Fazer Pressão: Pressionar sempre. Tire o tempo de passe dele."],
  KeyPassesPer90: ["dá o último passe", "Fazer Pressão: Pressionar sempre, e feche a linha de passe para o centroavante."],
  DribblesMadePer90: ["dribla muito", "Desarme: Ir com calma no desarme (não mergulhe no 1x1) e dobre a marcação pelo lado dele."],
  CrossesCompletedPer90: ["cruza bem", "Fazer Pressão: Pressionar sempre, para bloquear o cruzamento."],
  ProgressivePassesPer90: ["leva a bola para a frente", "Pressione a saída por esse lado para cortar a progressão."],
  HeadersCompletedPer90: ["ganha no alto", "Nas bolas paradas, deixe seu zagueiro mais alto com ele."],
  PressuresCompletedPer90: ["pressiona muito", "Saia jogando mais rápido ou mais direto por esse setor."],
};
const WEAK_PLAN = {
  HeaderCompletionPercentage: ["perde no alto", "Cruzamentos e escanteios na direção dele."],
  PossessionLostPer90: ["perde muitas bolas", "Fazer Pressão: Pressionar sempre. Pressione quando ele tiver a bola."],
  TackleCompletionPercentage: ["erra desarmes", "Jogue no 1x1 contra ele: seus pontas devem partir para cima."],
  PassCompletionPercentage: ["erra passes", "Pressione a saída de bola dele."],
  ExpectedGoalsPreventedPer90: ["sofre mais gols do que deveria", "Chute de fora da área e no rebote: o goleiro deles falha acima do normal."],
  InterceptionsPer90: ["intercepta pouco", "Passes em profundidade pelo setor dele."],
  TacklesCompletedPer90: ["desarma pouco", "Conduza a bola pelo setor dele."],
};
function oppAnalysis(nx, opp) {
  const byUid = new Map(S.players.map(p => [p.uid, p]));
  const rows = opp.map(o => {
    const g = groupOf(o.pos), b = byUid.get(o.uid);
    let sc = null;
    if (g && b && (b.minutes || 0) >= 450 && S.players.length) sc = scoreGroup(g, 450, false).find(x => x.uid === o.uid) || null;
    return { o, g, sc };
  });
  const prof = g => PROFILES[g] || { metrics: [] };
  const metricOf = (r, k) => { const i = prof(r.g).metrics.findIndex(m => m[0] === k); return i < 0 ? null : { pct: r.sc.pcts[i], v: r.sc[k], label: prof(r.g).metrics[i][1] }; };
  // ameaças: atacantes com melhor nota; instrução pela métrica mais forte
  // ameaça = melhor métrica ofensiva (as que têm instrução) forte de verdade; ordena pela nota
  const threats = rows.filter(r => r.sc && ATK_G.concat("MC").includes(r.g)).map(r => {
    const ms = prof(r.g).metrics.map((m, i) => ({ k: m[0], pct: r.sc.pcts[i], label: m[1], v: r.sc[m[0]] })).filter(m => THREAT_PLAN[m.k]).sort((a, b) => b.pct - a.pct);
    return { r, best: ms[0], also: ms.slice(1, 2), plan: ms[0] ? THREAT_PLAN[ms[0].k] : null };
  }).filter(t => t.best && t.best.pct >= 80).sort((a, b) => b.r.sc.score - a.r.sc.score).slice(0, 3);
  // pontos fracos: defensores com métricas ruins que dá para explorar
  const weak = [];
  for (const r of rows.filter(r => r.sc && DEF_G.includes(r.g))) {
    for (const k of Object.keys(WEAK_PLAN)) {
      const m = metricOf(r, k);
      if (m && m.pct <= 25) weak.push({ r, k, m, plan: WEAK_PLAN[k] });
    }
  }
  weak.sort((a, b) => a.m.pct - b.m.pct);
  // um cartão por jogador: a pior fraqueza manda na ação, as outras entram como linhas
  const weakBy = [];
  for (const w of weak) { const e = weakBy.find(x => x.r === w.r); if (e) e.more.push(w); else weakBy.push({ ...w, more: [] }); }
  // estilo do time contra a liga
  const any = rows.find(r => r.o.divUid || r.o.division);
  let style = [], team = null, teams = [];
  if (any && S.players.length) {
    teams = teamsOf(divKey(any.o));
    team = teams.find(t => t.clubUid && t.clubUid === any.o.clubUid) || teams.find(t => t.name === (any.o.club || nx.opponent));
    if (team && teams.length >= 6) {
      const rel = k => { const md = median(teams.map(t => t[k])); return md ? team[k] / md - 1 : 0; };
      const STY = [
        ["CrossesCompletedPer90", .2, "Cruza muito", "Zagueiros fortes no alto e laterais fechando o cruzamento (Tácticas → Adversário: Pressionar sempre nos alas deles)."],
        ["PressuresCompletedPer90", .15, "Pressiona alto", "Saída mais direta ou pelo goleiro em passe longo; evite tocar curto perto da sua área."],
        ["PossessionLostPer90", .15, "Perde muitas bolas", "Pressione alto: o time deles erra sob pressão."],
        ["DribblesMadePer90", .2, "Joga no drible", "Tácticas → Adversário: Ir com calma no desarme nos dribladores e cobertura dobrada pelos lados."],
        ["NonPenaltyExpectedGoalsPer90", .15, "Cria muito perigo", "Bloco mais baixo e compacto; não dê espaço entre as linhas."],
        ["HeadersCompletedPer90", .15, "Forte no jogo aéreo", "Evite cruzamentos altos; jogue com a bola no chão e escanteios curtos."],
        ["ProgressivePassesPer90", .15, "Avança rápido com passes", "Pressione o volante deles e feche o meio."],
      ];
      for (const [k, th, t, d] of STY) { const x = rel(k); if (x >= th) style.push([t, `${ml(k)}: ${fm(k, team[k])} por jogo, ${Math.round(x * 100)}% acima da média da liga.`, d]); }
      const LOW = [
        ["PressuresCompletedPer90", -.15, "Pressiona pouco", "Saia jogando com calma desde a defesa: haverá tempo com a bola."],
        ["HeadersCompletedPer90", -.15, "Fraco no jogo aéreo", "Cruzamentos e escanteios na área: é onde eles mais sofrem."],
        ["NonPenaltyExpectedGoalsPer90", -.15, "Cria pouco", "Pode adiantar a linha e ficar mais com a bola."],
        ["PassCompletionPercentage", -.04, "Erra passes", "Pressione a saída de bola."],
      ];
      for (const [k, th, t, d] of LOW) { const x = rel(k); if (x <= th) style.push([t, `${ml(k)}: ${fm(k, team[k])} por jogo, ${Math.round(-x * 100)}% abaixo da média da liga.`, d]); }
    }
  }
  // confrontos já lidos
  const h2h = (S.matches || []).filter(m => m.mine && (m.home === nx.opponent || m.away === nx.opponent));
  const known_ = opp.filter(known).length;
  const avgAge = opp.length ? opp.reduce((s, p) => s + (p.age || 0), 0) / opp.length : null;
  return { rows, threats, weak: weakBy.slice(0, 4), style, team, teams, h2h, statN: rows.filter(r => r.sc).length, known: known_, avgAge };
}

// Plano de jogo: o que mudar na tática, em linguagem do FM.
function gamePlan(nx, A, mineSq) {
  const P = [], a = +nx.myRep || 0, b = +nx.opponentRep || 0, ratio = a ? b / a : 1;
  const youth = A.avgAge != null && A.avgAge < 20;
  // a mentalidade vem do jeito de jogar escolhido (ou sugerido) em Próximo jogo → Resumo
  let ap = null; try { ap = apNext(); } catch { }
  if (ap && ap.a) P.push(["Mentalidade", `${ap.a.ment} · ${ap.a.name}`, `${ap.chosen ? "Sua escolha" : "Sugestão do Radar"} em Próximo jogo → Resumo${ap.a.why[0] ? `: ${ap.a.why[0][1].replace(/^./, c => c.toLowerCase())}` : ""}. ${ap.a.idea} No FM: ${ap.a.fm.join(", ")}.`]);
  else if (youth) P.push(["Mentalidade", "Positiva, com pressão alta", `Elenco deles com média de ${nf(A.avgAge, 1)} anos (time de base). Jovens erram mais sob pressão e cansam no segundo tempo: suba a linha de pressão e acelere.`]);
  else if (ratio >= 1.5) P.push(["Mentalidade", "Equilibrada ou cautelosa", `Reputação deles é ${nf(ratio, 1)} vezes a sua. Bloco médio, compacto, e saída rápida em contra-ataque quando recuperar a bola.`]);
  else if (ratio <= .67) P.push(["Mentalidade", "Positiva", `Você é favorito (reputação ${nf(1 / ratio, 1)} vezes a deles). Fique com a bola, laterais mais altos e paciência contra o bloco baixo.`]);
  else P.push(["Mentalidade", "Equilibrada", "Times de nível parecido: decida nos detalhes (bola parada, transições e banco)."]);
  for (const [t, why, d] of A.style.slice(0, 3)) P.push(["Contra o estilo deles", t, `${why} ${d}`]);
  if (A.weak[0]) P.push(["Onde atacar", `${shortName(A.weak[0].r.o.name)} ${A.weak[0].plan[0]}`, `${A.weak[0].m.label}: ${fm(A.weak[0].k, A.weak[0].m.v)}, pior que ${Math.round(100 - A.weak[0].m.pct)}% da posição. ${A.weak[0].plan[1]}`]);
  if (A.threats[0] && A.threats[0].plan) P.push(["Quem parar", `${shortName(A.threats[0].r.o.name)} ${A.threats[0].plan[0]}`, A.threats[0].plan[1]]);
  // seu elenco: quem não está 100%
  const days = daysToMatch(nx), out = mineSq.filter(p => p.injured === "True" && fitOf(p, days).st !== "back").map(p => shortName(p.name));
  const tired = mineSq.filter(p => fitOf(p, days).st === "rest" || fitOf(p, days).st === "tired").map(p => shortName(p.name));
  if (out.length || tired.length) P.push(["Seu elenco", out.length ? `Fora: ${out.join(", ")}` : "Condição", `${tired.length ? `Com condição baixa para o dia do jogo: ${tired.join(", ")}. ` : ""}Veja Próximo jogo → Condição para as trocas sugeridas.`]);
  return P;
}

