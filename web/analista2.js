// ---------- Analista, parte 2: simulações, comparações, lembretes, voz durante o jogo e o atalho de dentro do FM ----------
// Mesma regra da parte 1: toda resposta sai das contas e dos dados do Radar. Aqui nada muda o save.

const AN_HELP = [
  ["Antes do jogo", ["Me dá um resumo", "Compara meu time com o deles", "Qual tom usar na preleção?", "Como está a sequência de jogos?"]],
  ["Elenco", ["Quem precisa de minutos?", "Monta um time só com jovens", "Monta o time reserva", "Qual o maior problema do elenco?"]],
  ["Mercado", ["Quero um ponta direita rápido que faça gol", "Quem pode valorizar?", "Quem estou observando?"]],
  ["Lembretes", ["Me lembra de renovar com os titulares", "Me lembra aos 60 de olhar o banco", "Quais são meus lembretes?"]],
];
const anMine = p => (S.squad || []).find(q => q.uid && q.uid === p.uid);
const anXiAvg = xi => avgN(xi.map(s => s.r ? s.r.v : null).filter(v => v != null));
// primeiras frases que cabem em n letras
function anClip(t, n) {
  t = String(t || "").replace(/\s+/g, " ").trim(); if (t.length <= n) return t;
  const c = t.slice(0, n), i = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? "));
  return i > n * .4 ? c.slice(0, i + 1) : `${c.slice(0, c.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

// ===== Perguntas novas =====
function anMore(t, text, C) {
  if (/^(ajuda|socorro)$|o que (voce|vc) (sabe|faz|consegue|pode)|como (te )?uso|quais (perguntas|comandos)|o que (eu )?posso (te )?perguntar/.test(t)) return { say: "Pergunte do elenco, do mercado, do próximo jogo, do treino e da partida em andamento. Também simulo vendas, comparo jogadores, anoto lembretes e falo durante o jogo.", help: true };
  if (/^(repete|repita|de novo|o que|como e|nao ouvi|fala de novo)( por favor| ai)?$/.test(t)) { const m = AN.log[AN.log.length - 1]; return m ? { ...m.A, openFm: null, nav: null } : { say: "Ainda não falei nada." }; }
  const R = anRemCmd(t, text) || anDaily(t, C); if (R) return R;
  // voz durante o jogo
  if (/(narra|fala|falar|avisa|comenta|acompanha|para de falar|para de narrar|fica quieto|silencio|cala).{0,24}(jogo|partida)|^(narra|para de narrar|modo silencioso)$/.test(t) && !/ultimo|proximo|como (foi|esta|ta)|sobre/.test(t)) {
    const on = !/\bpara(r)? de\b|quieto|silenc|cala|\bnao\b|deslig/.test(t); localStorage.setItem(AN_KEY.live, on ? "1" : "0");
    return { say: on ? "Combinado. Durante os jogos eu falo os gols, as urgências e as minhas leituras. Para parar, diga: para de falar no jogo." : "Certo, fico calado durante os jogos. Os avisos escritos continuam.", quiet: true };
  }
  // observados
  if (/observa(r|dos?|ndo)?\b|acompanha(r|ndo)?\b|favorit|lista de interesse/.test(t) && !/treino|jogo|partida/.test(t)) return anWatch(t, C);
  if (/\bresumo\b|briefing|bom dia|boa (tarde|noite)|como (estamos|a gente esta)|me atualiza|novidade/.test(t)) return anBrief();
  const who = anPeople(t), me = who.find(h => h.who === "me");
  // e se…
  if (/\be se\b|simul|se eu (vend|perd|tir|emprest|fic)|\bsem o\b/.test(t)) { const p = me ? me.p : C.people && C.people[0] && squadPrepared().find(q => q.uid === C.people[0].uid); if (p && !/contrat(ar|o|asse)\b.{0,6}ele/.test(t)) return anWhatIf(p, t); }
  // ele (de fora) contra o meu
  const out = (C.people || [])[0];
  if (out && out.uid && !anMine(out) && out.group && !(S.opp || []).includes(out) && (/\b(ele|esse|este)\b.{0,16}(melhor|pior|joga mais)|compar\w* (ele )?com|melhor que o meu|vale mais que/.test(t))) return anVsOut(out, me && me.p);
  if (/^(por ?que|explica|detalha|fala mais|me explica|mais detalhes|por que ele)( melhor| isso| ele)?$/.test(t)) { const d = anDetail(C); if (d) return d; }
  if (me) { const A = anPlayerMore(me.p, t); if (A) return A; } else if (!who.length && /\b(ele|dele)\b/.test(t) && out && anMine(out)) { const A = anPlayerMore(squadPrepared().find(q => q.uid === out.uid), t); if (A) return A; }
  if (who.length) return null;
  if (/compar.{0,20}(time|elenco|eles)|meu time (e|eh) melhor|quem (e|tem o) (melhor|mais forte).{0,12}(time|elenco|a gente|nos)|eles sao melhores/.test(t)) return anTeams();
  if (/prelecao|palestra|que tom|o que (eu )?(falo|digo) (para|pro|pra|ao|com)/.test(t)) return anTalk();
  if (/sequencia|calendario|proximos jogos|proximas partidas|tabela de jogos/.test(t)) return anCalendar();
  if (/(precisa|sem|falta|dar|poucos?) (de )?(minutos|jogar|ritmo)|rodizio|quem (nao )?(esta |ta )?(jogando pouco|joga pouco|encostado)|minutagem/.test(t)) return anMinutes();
  if (/(time|escalacao|onze).{0,16}(jovens?|sub.?2\d|garot|reserva|alternativ|\bb\b)|(reservas|jovens).{0,10}(escal|time)/.test(t)) return anAltXI(t);
  if (/mais (velho|novo|jovem|valioso|caro)\b.{0,16}(time|elenco|meu)|media de idade|(time|elenco).{0,12}(velho|jovem|idade)|quem (e|eh) o (mais (velho|novo|jovem|valioso|caro))/.test(t)) return anAges(t);
  if (/valoriz|revend|lucr|joia do mercado|promessa.{0,12}(compr|contrat|mercado)|aposta/.test(t)) {
    const L = vlBuy(40).sort((a, b) => fromHome(b.p) - fromHome(a.p)).slice(0, 3); return L.length ? { say: `A melhor aposta para valorizar é ${L[0].p.name}, ${L[0].p.age} anos, do ${L[0].p.club}: ganha ${money(L[0].p.wage)}, e quem rende igual na liga dele ganha ${L[0].up >= 10 ? "mais de 10" : nf(L[0].up, 1)} vezes isso.${L[1] ? ` Depois, ${anList(L.slice(1).map(x => x.p.name))}.` : ""}`, rows: L.map(x => anRow(x.p, (PROFILES[x.g] || { name: "" }).name, Math.round(x.p.score), "índice")), go: ["#financas", "Folha e contratos"], ctx: { people: [L[0].p] }, chips: ["Observa ele", "Abre no FM"] } : { say: S.players.length ? "Não achei nenhuma aposta clara dentro do seu orçamento." : "A base de jogadores ainda não foi carregada." };
  }
  if (/previs(ao|oes).{0,14}(acert|certa|errou)|acertou|quantas (voce )?acert/.test(t)) { const P = predScore(), h = P.filter(r => r.hit).length; return { say: P.length ? `Acertei o resultado de ${h} em ${P.length} ${P.length === 1 ? "jogo" : "jogos"}. No último, contra o ${P[0].p.opp}, eu dava ${PRED_TXT[P[0].pick]} e terminou ${P[0].gf} a ${P[0].ga}.` : "Ainda não tenho previsões com o jogo terminado.", go: ["#proximo", "Próximo jogo"] }; }
  return null;
}

// ===== Cada resposta =====
function anBrief() {
  const sq = squadPrepared(); if (!sq.length) return anNoSquad();
  if (S.live && S.live.live) { const L = anLive("como esta o jogo"); if (L) return L; }
  const nx = S.status.next || {}, d = daysToMatch(nx), T = []; let C = null; try { C = cxData(); } catch { }
  if (nx.opponent) T.push(`${cap1(anDay(d) || "No próximo jogo")} tem ${nx.opponent}, ${nx.where === "Casa" ? "em casa" : "fora"}${C && C.M && C.M.pW != null ? `, com ${Math.round(100 * C.M.pW)}% de chance de vitória` : ""}.`);
  const out = sq.filter(p => fitOf(p, d).out); T.push(out.length ? `${out.length === 1 ? "Lesionado" : "Lesionados"}: ${anList(out.slice(0, 3).map(anN))}${out.length > 3 ? ` e mais ${out.length - 3}` : ""}.` : "Ninguém lesionado.");
  const m = (S.matches || []).find(x => x.mine); if (m) { const b = m.mine === "home" ? "away" : "home", g = m[m.mine + "Score"], a = m[b + "Score"]; if (g != null && a != null) T.push(`No último jogo, ${g > a ? "vitória" : g < a ? "derrota" : "empate"} por ${Math.max(g, a)} a ${Math.min(g, a)} contra o ${m[b]}.`); }
  const dn = doneIds(), L = todoItems().filter(x => !dn.has(x.id)); T.push(L.length ? `${L.length === 1 ? "Uma coisa" : `${L.length} coisas`} para fazer. ${L.length > 1 ? "A primeira é esta: " : ""}${anEnd(L.length > 1 ? lcFirst(L[0].title) : L[0].title)}` : "Nada pendente: pode continuar no FM.");
  return { say: T.join(" "), fm: (L[0] || {}).fm, go: ["#inicio", "Hoje"], chips: ["Como ganhar o próximo jogo?", "Quem escalar?", "O que falta fazer?"] };
}

function anWhatIf(p, t) {
  const { sq, fname } = anXI(), xi = bestXI(sq, fname), xi2 = bestXI(sq.filter(q => q !== p), fname), a = anXiAvg(xi), b = anXiAvg(xi2), n = anN(p), was = xi.find(s => s.p === p), inXi = new Set(xi.map(s => s.p)), nw = xi2.find(s => s.p && !inXi.has(s.p));
  const sell = /vend|emprest|liber/.test(t), drop = a != null && b != null ? a - b : 0;
  const hit = !was ? "o time ideal não muda, porque ele já é reserva." : drop < .03 ? "o time quase não sente." : `a média do time cai de ${nf(a, 2)} para ${nf(b, 2)}.`;
  const tag = was && drop >= .12 ? "É uma perda grande: só faça com reposição." : was && drop >= .05 ? "Dá para absorver, mas procure reposição." : "";
  return { say: `Sem ${n}: ${hit} ${nw ? `Quem entra é ${anN(nw.p)}${nw.r ? `, nível ${lvText(nw.r.v)}` : ""}${was && was.r ? `, contra ${lvText(was.r.v)} dele` : ""}.` : ""} ${tag} ${sell && p.wage > 0 ? `A folha alivia ${money(p.wage)}.` : ""}`, sub: `Conta feita com o time ideal no ${fname}, contando com todo o elenco, inclusive lesionados.`, rows: nw ? [anRow(nw.p, `${posLbl(nw.p, true)} · ${nw.p.age} anos`, nw.r ? lvText(nw.r.v) : "–", "na vaga")] : [], ctx: { people: [p] }, chips: [`Quem joga como ${n}?`, `Devo vender ${n}?`, "Quem contratar para a posição mais fraca?"] };
}

// jogador da base contra o seu: pelos números por jogo da posição
function anVsOut(o, mine) {
  const g = o.scoredAs || o.group, prof = PROFILES[g], B = scoreGroup(g, 900, true), { xi } = anXI(), me = mine || (xi.find(s => s.g === g && s.p) || {}).p || squadPrepared().find(p => p.group === g);
  if (!B.length || !me) return { say: `Não tenho com quem comparar ${o.name} no seu elenco.` };
  // os dois na mesma régua: os jogadores da posição com 900 minutos ou mais
  const fn = prof.metrics.map(([m]) => percentileFn(B.map(p => p[m] ?? 0))), idx = p => { const c = prof.metrics.map(([m, , , inv], i) => { const v = fn[i](p[m] ?? 0); return inv ? 100 - v : v; }), ws = prof.metrics.reduce((a, m) => a + m[2], 0); return { pcts: c, score: prof.metrics.reduce((a, m, i) => a + c[i] * m[2], 0) / ws }; };
  const x = Object.assign(Object.create(o), idx(o)), few = p => (p.minutes || 0) < 270;
  if (few(me) || few(o)) return { say: `${few(me) ? anN(me) : o.name} jogou pouco nesta temporada para comparar pelos números.${few(o) ? "" : ` ${o.name} tem índice ${Math.round(x.score)} de 100.`}`, ctx: { ...AN.ctx, people: [o] }, rows: few(o) ? [] : [anRow(x, x.club || "Sem clube", Math.round(x.score), "índice")] };
  const y = idx(me), D = prof.metrics.map((m, i) => ({ l: m[1].replace("/90", ""), d: x.pcts[i] - y.pcts[i] })).sort((a, b) => b.d - a.d), up = D.filter(z => z.d >= 12).slice(0, 2), dn = D.filter(z => z.d <= -12).reverse().slice(0, 2), w = x.score - y.score;
  return { say: `${Math.abs(w) < 4 ? `${x.name} e ${anN(me)} rendem quase igual` : w > 0 ? `Sim, ${x.name} rende mais que ${anN(me)}` : `Não, ${anN(me)} rende mais que ${x.name}`}: índice ${Math.round(x.score)} contra ${Math.round(y.score)}.${up.length ? ` ${x.name} ganha em ${anList(up.map(z => lcFirst(z.l)))}.` : ""}${dn.length ? ` ${anN(me)} ganha em ${anList(dn.map(z => lcFirst(z.l)))}.` : ""}`, sub: `Números por jogo desta temporada: ${nint(o.minutes)} minutos dele e ${nint(me.minutes)} de ${anN(me)}. Ligas diferentes pesam: desconte um pouco de quem joga em liga mais fraca.`, rows: [anRow(x, x.club || "Sem clube", Math.round(x.score), "índice"), anRow(me, "seu jogador", Math.round(y.score), "índice")], ctx: { ...AN.ctx, people: [o] } };
}

function anDetail(C) {
  const o = (C.people || [])[0]; if (!o) return null;
  const me = squadPrepared().find(q => q.uid && q.uid === o.uid); if (me) return anPlayerMore(me, "ponto forte");
  const g = o.scoredAs || o.group, x = g && scoreGroup(g, 0, false).find(p => p.uid === o.uid), r = x && scoutReport(x); if (!r) return null;
  return { say: `${x.name}. ${r.pro.length ? `A favor: ${r.pro.slice(0, 3).join(" ")}` : ""} ${r.con.length ? `Contra: ${r.con.slice(0, 2).join(" ")}` : ""} ${(r.fit || []).slice(0, 1).map(f => Array.isArray(f) ? f[f.length - 1] : f).join(" ")}`, rows: [anRow(x, x.club || "Sem clube", Math.round(x.score), "índice")], ctx: { ...C }, chips: ["Ele é melhor que o meu?", "Observa ele", "Abre no FM"] };
}

function anPlayerMore(p, t) {
  if (!p) return null; const n = anN(p), ctx = { people: [p] }, g = tacSlotOf(p) || p.group, W = Object.entries(ROLE_W[g] || {}).filter(([k]) => attr(p, k) != null && ATTR_PT[k]);
  const at = L => anList(L.map(([k]) => `${ATTR_PT[k].toLowerCase()} ${nf(attr(p, k), 0)}`));
  if (/quantos? (gols?|jogos?|minutos|assist)|quantas assist|marcou quantos|fez quantos|numeros d|estatistica/.test(t)) return { say: `${p.name} na temporada: ${p.apps || 0} ${p.apps === 1 ? "jogo" : "jogos"}, ${p.goals || 0} ${p.goals === 1 ? "gol" : "gols"} e ${p.assists || 0} ${p.assists === 1 ? "assistência" : "assistências"}${p.minutes ? `, em ${nint(p.minutes)} minutos` : ""}.${p.rating > 0 ? ` Nota média ${r1(p.rating)}.` : ""}`, rows: [anRow(p, `${posLbl(p, true)} · ${p.age} anos`, p.goals || 0, "gols")], ctx };
  if (!W.length) return null;
  if (/ponto(s)? fort|qualidad|no que .{0,20}(bom|melhor)|ponto(s)? frac|defeito|no que .{0,20}(ruim|pior)/.test(t)) {
    const up = W.slice().sort((a, b) => attr(p, b[0]) - attr(p, a[0]) || b[1] - a[1]).slice(0, 3), dn = W.filter(x => !up.includes(x)).sort((a, b) => attr(p, a[0]) - attr(p, b[0]) || b[1] - a[1]).slice(0, 2);
    return { say: `${n}, de ${(SLOT_NAME[g] || "jogador").toLowerCase()}: o forte é ${at(up)}.${dn.length ? ` O fraco é ${at(dn)}.` : ""}`, sub: "Só os atributos que contam na posição, de 1 a 20.", rows: [anRow(p, `${posLbl(p, true)} · ${p.age} anos`, lvText(lvAt(p, g)), "nível")], ctx, chips: [`O que ${n} deve treinar?`, `E se eu vender ${n}?`] };
  }
  if (/trein|melhorar|evoluir|foco/.test(t)) {
    const old = (p.age || 25) > 30, L = W.filter(([k]) => !(old && ["Pace", "Acceleration", "Stamina", "Strength", "Agility", "Balance", "JumpingReach"].includes(k))).sort((a, b) => b[1] * (20 - attr(p, b[0])) - a[1] * (20 - attr(p, a[0]))).slice(0, 2);
    return L.length ? { say: `${n} ganha mais treinando ${at(L)}: são os que mais pesam para ${(SLOT_NAME[g] || "a posição").toLowerCase()} e ainda têm espaço.${old ? ` Aos ${p.age} anos, o físico já quase não sobe.` : ""}${indOn() ? " O Radar já cuida do foco individual sozinho." : ""}`, rows: [anRow(p, `${posLbl(p, true)} · ${p.age} anos`, lvText(lvAt(p, g)), "nível")], fm: "Treino → Treino Individual", go: ["#treino", "Treino"], ctx } : null;
  }
  return null;
}

function anTeams() {
  const { sq, fname, xi } = anXI(), nx = S.status.next || {}; if (!sq.length) return anNoSquad();
  const opp = (S.opp || []).filter(p => p.group); if (opp.length < 11 || !nx.opponent) return { say: nx.opponent ? `Ainda não li jogadores suficientes do ${nx.opponent} para comparar.` : "O FM ainda não mostra o próximo adversário.", go: ["#adversario", "Adversário"] };
  const xo = bestXI(opp, fname), line = (x, gs) => avgN(x.filter(s => gs.includes(s.g) && s.r).map(s => s.r.v));
  const L = [["no gol", ["GOL"]], ["na defesa", ["ZAG", "LAT"]], ["no meio", ["VOL", "MC", "MEI"]], ["no ataque", ["PON", "CA"]]].map(([l, gs]) => ({ l, a: line(xi, gs), b: line(xo, gs) })).filter(z => z.a != null && z.b != null); if (!L.length) return { say: `Ainda não tenho os atributos do ${nx.opponent}.` };
  const up = L.filter(z => z.a - z.b >= .25), dn = L.filter(z => z.b - z.a >= .25), f = z => `${z.l} (${lvText(z.a)} contra ${lvText(z.b)})`, A = anXiAvg(xi), B = anXiAvg(xo);
  return { say: `${A - B >= .15 ? "Seu time é melhor" : B - A >= .15 ? `O time do ${nx.opponent} é melhor` : "Os dois times são parecidos"}: média ${nf(A, 1)} contra ${nf(B, 1)}.${up.length ? ` Você leva vantagem ${anList(up.map(f))}.` : ""}${dn.length ? ` Eles levam ${anList(dn.map(f))}.` : ""}`, sub: `Os melhores 11 de cada lado no ${fname}, pelos atributos que o FM mostra.`, go: ["#adversario", "Adversário"], chips: ["Como ganhar o próximo jogo?", "Quem deles é perigoso?", "Onde atacar?"] };
}

function anTalk() {
  if (S.live && S.live.live) { const M = liveModel(S.live), x = liveDecisions(M).find(d => /Preleção/.test(d.title)); if (x) return { say: `${anEnd(lvPlain(x.how))} ${lvPlain(x.why)}`, go: ["#aovivo", "Ao vivo"] }; }
  const nx = S.status.next || {}; let C = null; try { C = cxData(); } catch { } const w = C && C.M ? C.M.pW : null;
  if (!nx.opponent || w == null) return { say: "Ainda não tenho a previsão do próximo jogo para sugerir o tom." };
  const p = Math.round(100 * w);
  return { say: `Contra o ${nx.opponent} você tem ${p}% de chance. ${w >= .5 ? "Você é favorito: use um tom de cobrança leve, para ninguém relaxar." : w >= C.M.pL - .1 ? "É jogo parelho: use um tom calmo, de confiança." : "Eles são favoritos: tire a pressão e incentive."}`, sub: "É uma sugestão pela chance de vitória. O Radar não lê a moral nem a reação dos jogadores.", go: ["#proximo", "Próximo jogo"] };
}

function anCalendar() {
  const fx = ((S.league || {}).fixtures || []).filter(f => f.day).map(fixtureInfo).filter(x => (x.days == null || x.days >= 0) && x.opp).slice(0, 5); if (!fx.length) return { say: "Ainda não li o calendário.", go: ["#proximo", "Próximo jogo"] };
  const T = calendarTips(fx)[0];
  return { say: `${fx.slice(0, 3).map(x => `${anDay(x.days) || "depois"}, ${x.opp} ${x.home ? "em casa" : "fora"} (${x.diff[0].toLowerCase()})`).join("; ").replace(/^./, c => c.toUpperCase())}.${T ? ` ${anEnd(T[1])} ${T[2]}` : ""}`, sub: "Dificuldade pela reputação dos clubes e pelo mando.", go: ["#proximo", "Próximo jogo"], chips: ["Quem precisa de minutos?", "Tenho que poupar alguém?"] };
}

function anMinutes() {
  const D = squadPrepared().length ? minutesData() : null; if (!D) return anNoSquad();
  const by = k => D.rows.filter(r => r.v[0] === k), a = by("Dar minutos").sort((x, y) => (x.p.sharp ?? 99) - (y.p.sharp ?? 99)), b = by("Poupar"), c = by("Pouco usado"), T = [];
  if (a.length) T.push(`${a.length === 1 ? "Precisa" : "Precisam"} de minutos: ${anList(a.slice(0, 4).map(r => `${anN(r.p)} (ritmo ${Math.round(r.p.sharp)}%)`))}${a.length > 4 ? `, e mais ${a.length - 4}` : ""}.`);
  if (b.length) T.push(`Poupe ${anList(b.slice(0, 3).map(r => anN(r.p)))}.`);
  if (c.length) T.push(`Pouco usados, podem reclamar: ${anList(c.slice(0, 3).map(r => anN(r.p)))}.`);
  return { say: T.join(" ") || "Está tudo em dia: ninguém precisa de minutos nem de descanso.", rows: [...a, ...b].slice(0, 4).map(r => anRow(r.p, r.v[0], r.p.sharp != null ? `${Math.round(r.p.sharp)}%` : "–", "ritmo")), go: ["#minutagem", "Rodízio"] };
}

function anAltXI(t) {
  const { sq, fname, xi } = anXI(); if (!sq.length) return anNoSquad();
  const m = /sub.?(2\d)/.exec(t), young = m || /jove|garot/.test(t), max = m ? +m[1] : 23, used = new Set(xi.map(s => s.p)), pool = young ? sq.filter(p => (p.age || 99) <= max) : sq.filter(p => !used.has(p));
  const x = bestXI(pool, fname, true).filter(s => s.p), o = GROUP_ORDER, lack = 11 - x.length; if (!x.length) return { say: young ? `Você não tem jogadores de até ${max} anos disponíveis.` : "Você não tem reservas disponíveis para montar outro time." };
  return { say: `${young ? `Time até ${max} anos` : "Time reserva"}: ${anList(x.slice().sort((a, b) => o.indexOf(a.g) - o.indexOf(b.g)).map(s => anN(s.p)))}. Média ${nf(anXiAvg(x), 1)}, contra ${nf(anXiAvg(xi), 1)} do titular.${lack > 0 ? ` ${lack === 1 ? "Falta um jogador" : `Faltam ${lack} jogadores`} para completar os onze.` : ""}`, sub: `No ${fname}. Pode haver gente fora da posição de origem.`, go: ["#elenco", "Time"] };
}

function anAges(t) {
  const sq = squadPrepared().filter(p => p.age); if (!sq.length) return anNoSquad();
  if (/valios|caro/.test(t)) { const L = sq.filter(p => p.val > 0).sort((a, b) => b.val - a.val).slice(0, 3); return { say: L.length ? `O mais valioso é ${anN(L[0])}.${L[1] ? ` Depois, ${anList(L.slice(1).map(anN))}.` : ""}` : "O FM ainda não mostra o valor dos seus jogadores.", rows: L.map(p => anRow(p, `${posLbl(p, true)} · ${p.age} anos`, p.valueText || "–", "valor")), ctx: L.length ? { people: [L[0]] } : undefined }; }
  const L = sq.slice().sort((a, b) => a.age - b.age), y = L[0], o = L[L.length - 1];
  return { say: `A média de idade é ${nf(avgN(sq.map(p => p.age)), 1)} anos. O mais novo é ${anN(y)}, ${y.age}, e o mais velho é ${anN(o)}, ${o.age}.`, rows: [y, o].map(p => anRow(p, posLbl(p, true), p.age, "anos")), ctx: { people: [/velh/.test(t) ? o : y] }, chips: ["Monta um time só com jovens", "Quais as promessas da base?"] };
}

function anWatch(t, C) {
  const W = S.players.filter(p => S.watch.has(keyOf(p)) && !p.mine), off = /\b(tira|remove|para de|deixa de|apaga)/.test(t), seen = AN.log.flatMap(m => m.A.rows || []).map(r => r.p).filter(p => p && p.uid && !anMine(p)).reverse(), words = t.split(" ");
  if (/quem|quais|lista|estou|mostra/.test(t)) return W.length ? { say: `Você observa ${W.length === 1 ? "um jogador" : `${W.length} jogadores`}: ${anList(W.slice(0, 4).map(p => p.name))}${W.length > 4 ? `, e mais ${W.length - 4}` : ""}.`, rows: W.slice(0, 4).map(p => anRow(p, posLbl(p, true), p.age, "anos")), go: ["#observados", "Observados"] } : { say: "Você ainda não observa ninguém. Peça um jogador e diga: observa ele.", go: ["#observados", "Observados"] };
  const p = [...seen, ...W].find(p => fold(p.name).split(/\s+/).some(w => w.length >= 3 && words.includes(w))) || (C.people || []).find(p => p.uid && !anMine(p)); if (!p) return { say: "Quem você quer observar? Peça um jogador primeiro e depois diga: observa ele." };
  const has = S.watch.has(keyOf(p)), want = !off; if (has !== want) { want ? S.watch.add(keyOf(p)) : S.watch.delete(keyOf(p)); persist(); render(); }
  return { say: want ? `${has ? "Você já observava" : "Pronto, estou observando"} ${p.name}. Aviso em Hoje se algo mudar.` : has ? `Tirei ${p.name} dos observados.` : `${p.name} não estava nos observados.`, go: ["#observados", "Observados"], ctx: { ...C, people: [p] } };
}

// ===== Lembretes =====
// Ficam neste navegador, por clube. Sem hora: aparecem já em Hoje. "Antes do jogo", "amanhã" e "em 3 dias" contam dias do save;
// "aos 60" e "no intervalo" avisam durante a partida, no cartão do FM.
const remKey = () => `radar.lemb.${(S.status || {}).club || ""}`;
function remLoad() { try { const a = JSON.parse(localStorage.getItem(remKey()) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } }
const remSave = a => localStorage.setItem(remKey(), JSON.stringify(a.slice(-30)));
const remDel = id => remSave(remLoad().filter(r => r.id !== id));
const remWhen = r => r.k === "min" ? `aos ${r.v} minutos do jogo` : r.k === "ht" ? "no intervalo do jogo" : r.k === "match" ? "no dia do próximo jogo" : r.k === "day" ? `em ${fmtD(r.v).slice(0, 5)}` : "";
// os que já valem hoje
function remDue() {
  const d = daysToMatch((S.status || {}).next || {}), today = gameDay() ? isoDay(gameDay()) : "";
  return remLoad().filter(r => !r.k || (r.k === "match" && d === 0) || (r.k === "day" && today && today >= r.v));
}
function remParse(text) {
  const m = /(?:^|\s)(?:me\s+)?(?:lembr[ae]r?|lembrete|anot[ae]r?)(?:[-\s]me)?(?:\s+a[íi])?[\s:,]+(.+)$/i.exec(String(text).trim()); if (!m) return null;
  let s = ` ${m[1].replace(/[.!?]+$/, "")} `, k = "", v = null;
  const cut = (rx, f) => { const x = !k && rx.exec(s); if (x) { f(x); s = s.replace(rx, " "); } };
  cut(/\s(?:aos|no minuto|com)\s+(\d{1,3})(?:\s+minutos?)?(?:\s+d[oe] jogo)?(?=[\s,])/i, x => { if (+x[1] <= 120) { k = "min"; v = Math.max(1, +x[1]); } });
  cut(/\sno intervalo(?:\s+do jogo)?(?=[\s,])/i, () => { k = "ht"; });
  cut(/\s(?:antes do|no dia do|no|para o|pro)\s+(?:próximo |proximo )?jogo(?=[\s,])/i, () => { k = "match"; });
  const day = n => { const g = gameDay(); if (g) { k = "day"; const d = new Date(g); d.setDate(d.getDate() + n); v = isoDay(d); } };
  cut(/\samanh[ãa](?=[\s,])/i, () => day(1)); cut(/\s(?:em|daqui a)\s+(\d{1,3})\s+dias?(?=[\s,])/i, x => day(+x[1])); cut(/\s(?:na semana que vem|na próxima semana)(?=[\s,])/i, () => day(7));
  s = s.replace(/\s+/g, " ").trim().replace(/^(?:[,:]|de|que|para|pra)\s+/i, "").replace(/^[,:\s]+|[,:\s]+$/g, "").slice(0, 140);
  return s.length >= 3 ? { txt: cap1(s), k, v } : null;
}
function anRemCmd(t, text) {
  if (!/lembr|\banot/.test(t)) return null;
  const L = remLoad();
  if (/(apaga|limpa|remove|cancela|esquece|tira).{0,14}lembrete/.test(t)) {
    const ws = t.split(" ").filter(w => w.length >= 4 && !/lembrete|apaga|limpa|remove|cancela|esquece|todos|sobre/.test(w)), one = ws.length ? L.filter(r => ws.some(w => fold(r.txt).includes(w))) : L; if (!one.length) return { say: L.length ? "Não achei esse lembrete." : "Você não tem lembretes." };
    remSave(L.filter(r => !one.includes(r))); render(); return { say: one.length === 1 ? `Apaguei: ${anEnd(lcFirst(one[0].txt))}` : `Apaguei ${one.length} lembretes.` };
  }
  if (/(quais|meus|lista|tenho|mostra|ver).{0,16}(lembrete|anotac)|^lembretes$/.test(t)) return { say: L.length ? `${L.length === 1 ? "Um lembrete" : `${L.length} lembretes`}: ${L.slice(0, 5).map(r => `${lcFirst(r.txt)}${remWhen(r) ? `, ${remWhen(r)}` : ""}`).join("; ")}.` : "Você não tem lembretes. Diga, por exemplo: me lembra aos 60 de olhar o banco.", go: ["#inicio", "Hoje"] };
  const r = remParse(text); if (!r) return { say: "O que você quer que eu lembre? Diga, por exemplo: me lembra de renovar com o Tchow." };
  remSave([...L, { id: `lemb-${Date.now().toString(36)}`, ...r }]); render();
  return { say: `Anotado: ${lcFirst(r.txt)}${remWhen(r) ? `, ${remWhen(r)}` : ""}. ${r.k === "min" || r.k === "ht" ? "Aviso no cartão do FM." : r.k ? "Aparece em Hoje nesse dia." : "Já está em Hoje."}`, go: ["#inicio", "Hoje"], chips: ["Quais são meus lembretes?"] };
}
// durante a partida: o minuto marcado chegou, ou é intervalo
function remLive(L) {
  if (!L || !L.live || L._replay || !S._lvMatch || /[?&]selftest=/.test(location.search)) return;
  const all = remLoad(), min = liveMin(L.matchTime), ht = L.matchStatePeriod === "HalfTime", r = all.find(r => (r.k === "min" && min >= r.v && L.matchStatePeriod !== "KickOff") || (r.k === "ht" && ht)); if (!r) return;
  remDel(r.id); lvRing(`Lembrete: ${r.txt}`, r.k === "ht" ? "Você pediu para o intervalo." : `Você pediu para os ${r.v} minutos.`, `dica-${r.id}`, "info", myClubUid() ? `club.${myClubUid()}` : "");
}

// ===== Voz durante o jogo =====
const anLiveOn = () => localStorage.getItem(AN_KEY.live) === "1";
function anLiveSay(title, body) {
  if (!anLiveOn() || AN.listening || AN.speaking) return;
  anSpeak(`${anEnd(title)} ${anClip(String(body || "").replace(/^\d+:\d+ · /, "").replace(/^(Analista|Auxiliar): /, ""), 130)}`, null, true);
}

// ===== Atalho de dentro do FM (Alt+A) =====
// O plugin percebe a tecla só com o FM em primeiro plano. Esta janela fica esperando, ouve pelo microfone e responde por voz e
// no cartão dentro do jogo. Só a janela do próprio Radar atende, e uma de cada vez.
const anWait = ms => new Promise(r => setTimeout(r, ms));
const anHotSt = s => { if (AN.hk !== s) { AN.hk = s; anDraw(); } };
async function anHotLoop() {
  if (/[?&]selftest=/.test(location.search) || (!matchMedia("(display-mode: standalone)").matches && (!window.locationbar || window.locationbar.visible))) return;
  let n = -1;
  for (; ;) {
    try {
      if (document.body.classList.contains("hud-mode") || !await radarClaim("atalho-fm", 45, LV_ME)) { n = -1; await anWait(15000); continue; }
      const r = await fetch(`/api/hotkey/${n}`, { cache: "no-store" }); if (!r.ok) { n = -1; anHotSt(r.status === 404 ? "fm" : ""); await anWait(15000); continue; }   // 404: plugin antigo, o FM ainda não reiniciou
      anHotSt("ok"); const j = await r.json(); n = j.n; if (j.hit) anHotPress();
    } catch { n = -1; anHotSt(""); await anWait(5000); }
  }
}
function anHotPress() {
  if (AN.listening) { AN.hot = false; anStop(); anDraw(); lvOverlay("Analista", "Cancelado.", "info"); return; }
  if (AN.speaking) { anHush(); anDraw(); return; }
  AN.open = true; AN.hot = true; anDraw(true); lvOverlay("Analista ouvindo", "Fale sua pergunta. Alt+A de novo cancela.", "info", myClubUid() ? `club.${myClubUid()}` : ""); anListen();
}
const anHotCard = (q, A) => lvOverlay(anClip(cap1(q), 70), anClip(A.say, 175), "info", (A.rows || [])[0] && A.rows[0].p.uid ? `face.${A.rows[0].p.uid}` : "");
// só aqui: o painel e o atalho usam funções dos dois arquivos
anInit();
