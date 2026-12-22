// ---------- Analista: pergunte falando ou digitando, e ele responde por texto e por voz ----------
// Não é um modelo de linguagem: cada pergunta cai numa das contas que o Radar já faz (as mesmas das telas), então o número
// dito é sempre o número do save. O que ele não entende, ele diz que não entendeu.
// Microfone e voz são os do navegador da janela (Edge): a fala vira texto no serviço online dele; o Radar não grava áudio.

const AN_KEY = { voice: "radar.anVoice", name: "radar.anVoiceName", live: "radar.anLive" };
const AN = { open: false, log: [], ctx: {}, listening: false, speaking: false, byVoice: false, rec: null, interim: "", note: "" };
const anVoiceOn = () => localStorage.getItem(AN_KEY.voice) !== "0";
const AN_ASK = ["Me dá um resumo", "Qual o maior problema do elenco?", "Quem contratar para a posição mais fraca?", "Como ganhar o próximo jogo?", "Quero um ponta direita rápido que faça gol", "Quem está cansado?", "Como foi o último jogo?"];
const AN_ASK_LIVE = ["O que eu faço agora?", "Quem eu troco?", "Como está o jogo?", "Quem deles é perigoso?"];

// ===== Falar de jogador: achar nomes na frase, inclusive como o microfone escreve ("já já" = Jajá) =====
const anSnd = t => fold(t).replace(/[^a-z]/g, "").replace(/tch|ch|sh/g, "x").replace(/ph/g, "f").replace(/w/g, "u").replace(/y/g, "i").replace(/qu|q|ck/g, "k").replace(/c(?=[ei])/g, "s").replace(/c/g, "k")
  .replace(/g(?=[ei])/g, "j").replace(/z/g, "s").replace(/h/g, "").replace(/ou$/, "o").replace(/(.)\1+/g, "$1");
function anLev1(a, b) {   // no máximo uma letra de diferença
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const AN_STOP = new Set(("quem qual quais quero como contra para pelo pela meia ponta lateral zagueiro volante goleiro atacante centroavante melhor pior time elenco jogo jogador jogadores jovem jovens novo nova novos gols gol bola forte rapido barato contrato salario " +
  "treino proximo ultimo agora hoje amanha semana mais menos muito bem mal dele dela deles esse essa este esta aquele fazer faco devo posso preciso vender comprar renovar contratar emprestar escalar trocar tirar botar colocar jogar jogando joga esta estao estou lesao lesionado cansado cansados " +
  "direita esquerda meio campo ataque defesa formacao tatica problema posicao fraca fraco maior menor anos idade preco valor dinheiro folha minutos nota notas fase forma perigoso perigo chance vitoria ganhar perder perdemos ganhamos empate porque tudo nada alguem ninguem outro outra outros abrir abre mostra tela titular titulares reserva reservas banco sobre " +
  "capitao penalti penaltis escanteio falta faltas base folgas adversario rival analista radar obrigado tchau valeu pouco tempo sera antes depois ainda lugar vale pena mercado opcao opcoes quantos quantas quanto pontos gente faltam nosso nossa minha minhas torcida diretoria moral campeonato tabela subir lider eles estamos").split(/\s+/));
function anPeople(text) {
  const t = " " + fold(text).replace(/[^a-z0-9]+/g, " ").trim() + " ", words = t.trim().split(" ");
  const grams = []; for (let i = 0; i < words.length; i++) for (let n = 1; n <= 3 && i + n <= words.length; n++) { const g = words.slice(i, i + n); if (n === 1 ? !AN_STOP.has(g[0]) : !g.every(w => AN_STOP.has(w))) grams.push({ i, n, w: g.join(" "), s: anSnd(g.join("")) }); }
  const pool = [...squadPrepared().map(p => ({ p, who: "me" })), ...(S.youth || []).map(p => ({ p, who: "yt" })), ...(S.opp || []).map(p => ({ p, who: "op" }))], hits = [];
  for (const z of pool) {
    const full = fold(z.p.name).replace(/[^a-z0-9]+/g, " ").trim(), parts = full.split(" ").filter(w => w.length >= 3 && !["dos", "das", "del"].includes(w)), sh = fold(shortName(z.p.name)).replace(/[^a-z0-9]+/g, " ").trim();
    let best = null; const hit = (score, i) => { if (!best || score > best.score) best = { ...z, score, i }; };
    for (const g of grams) {
      if (g.w === full && full.length >= 3) hit(100 + g.n, g.i);
      else if (g.w === sh && sh.length >= 3) hit(80 + g.n, g.i);
      else if (g.n === 1 && parts.includes(g.w) && g.w.length >= 4) hit(60 + (g.w === parts[parts.length - 1] ? 3 : 0), g.i);
      else if (g.s.length >= 3 || (g.s.length === 2 && g.w.length >= 4)) {
        const c = [anSnd(full), anSnd(sh), ...parts.filter(w => w.length >= 4).map(anSnd)];
        if (c.some(x => x.length >= 4 && x === g.s) || (g.n <= 2 && g.s.length >= 2 && anSnd(sh) === g.s && sh.length >= 4)) hit(50 + g.n, g.i);
        else if (g.s.length >= 6 && c.some(x => x.length >= 6 && x[0] === g.s[0] && anLev1(x, g.s))) hit(40, g.i);
      }
    }
    if (best) hits.push(best);
  }
  // um jogador por trecho da frase: nome mais completo primeiro; no empate, o seu elenco
  const W = { me: 2, yt: 1, op: 0 }, used = new Set(), out = [];
  for (const h of hits.sort((a, b) => b.score - a.score || W[b.who] - W[a.who] || (b.p.minutes || 0) - (a.p.minutes || 0))) if (!used.has(h.i)) { used.add(h.i); out.push(h); }
  const top = out.length ? out[0].score : 0;
  return out.filter(h => h.score >= Math.min(top, 60) - 20).sort((a, b) => a.i - b.i).slice(0, 3);
}

// ===== Respostas =====
const anList = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} e ${a[a.length - 1]}`;
const anN = p => shortName(p.name);
const anDay = d => d == null ? "" : d === 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`;
const anEnd = t => { t = String(t || "").trim(); return t && !/[.!?]$/.test(t) ? t + "." : t; };
const anNoAge = w => String(w || "").replace(/^\d+ anos(, | e )(.)/, (_, a, c) => c === "f" || c === "s" ? `Está ${c}` : /\d/.test(c) ? `Está ${c}` : c.toUpperCase());
const anPos = p => (PROFILES[p.scoredAs || p.group] || { name: "jogador" }).name.toLowerCase();
const anRow = (p, sub, n, lbl) => ({ p, sub, n, lbl });
const anNoSquad = () => ({ say: "Ainda não li o seu elenco. Abra o FM com o save carregado e pergunte de novo." });
const anXI = () => { const sq = squadPrepared(), fname = FORMATIONS[S.formation] ? S.formation : "4-3-3"; return { sq, fname, xi: bestXI(sq, fname, true) }; };
const anTacAge = () => { const t = (S.tactic || {}).tactic; return t && t.readAt ? `Uso a sua tática lida em ${String(t.readAt).split(" ")[0]}.` : ""; };

function anLive(t) {
  if (!S.live || !S.live.live) return null;
  const M = liveModel(S.live); if (M.min < 8 && /perigos|marcar|anular|ameaca|deles/.test(t)) return anNext(t);
  const D = liveDecisions(M), hd = `${M.gf} a ${M.ga} aos ${M.min} minutos`;
  if (/troc|substitu|\btir|\bsai|quem entra|banco/.test(t)) {
    if (!M.canSub) return { say: `${M.used >= LV_SUBS ? "Você já fez as 5 trocas" : "Você já usou as 3 paradas"}. Se alguém cansar, dê a ele uma função de menos corrida.`, go: ["#aovivo", "Ao vivo"] };
    const P = lvSubPlan(M), R = P.groups.flatMap(g => g.rows.map(r => ({ ...r, when: g.ht ? "no intervalo" : r.now ? "agora" : `aos ${g.at}` })));
    const left = M.free ? "" : P.subsLeft === 1 ? " Resta 1 troca." : ` Restam ${P.subsLeft} trocas.`;
    return { say: R.length ? `${R.slice(0, 2).map(r => `${cap1(r.when)}, sai ${lvName(r.p)}${r.sub ? ` e entra ${lvName(r.sub.b)}` : ""}: ${r.why}.`).join(" ")}${left}` : `Ninguém precisa sair agora.${left}`, fm: "Tácticas → Substituições", go: ["#aovivo", "Ao vivo"] };
  }
  if (/perigos|marcar|anular|ameaca|deles/.test(t)) {
    const L = M.them.filter(x => x.onPitch && x.g !== "GOL").sort((a, b) => ((b.xg || 0) * 3 + (b.kp || 0) * .5 + (b.rating || 0)) - ((a.xg || 0) * 3 + (a.kp || 0) * .5 + (a.rating || 0)))[0];
    if (L) return { say: `O mais perigoso é ${lvName(L)}: nota ${r1(L.rating)}, ${x2(L.xg || 0)} de xG e ${L.kp || 0} passes decisivos.`, fm: `Tácticas → Adversário → ${lvName(L)}: Marcar sempre apertadamente`, go: ["#aovivo", "Ao vivo"] };
  }
  if (/amarel|cart(ao|oes)/.test(t)) { const Y = M.pitch.filter(p => p.yellow); return { say: Y.length ? `${anList(Y.map(lvName))} ${Y.length === 1 ? "tem" : "têm"} amarelo.` : "Ninguém seu tem amarelo.", go: ["#aovivo", "Ao vivo"] }; }
  const xg = `xG ${x2(M.myXg)} contra ${x2(M.opXg)}`;
  if (/como (esta|ta|vai)|placar|quanto/.test(t)) return { say: `Está ${hd}, ${xg}. ${D[0] ? `O principal agora: ${anEnd(lvPlain(D[0].title))}` : "Nada urgente."}`, fm: D[0] ? lvPlain(D[0].how) : "", go: ["#aovivo", "Ao vivo"] };
  return { say: D[0] ? `Está ${hd}. ${anEnd(lvPlain(D[0].title))} ${lvPlain(D[0].why || "")}${D[1] ? ` Depois: ${anEnd(lvPlain(D[1].title))}` : ""}` : `Está ${hd}, ${xg}. Nada urgente: mantenha o plano.`, fm: D[0] ? lvPlain(D[0].how) : "", go: ["#aovivo", "Ao vivo"] };
}

// maior problema: junta os sinais das telas e ordena pelo peso de cada um
function anProblem() {
  const { sq, xi } = anXI(); if (!sq.length) return anNoSquad();
  const L = [], add = (w, t, d, o = {}) => L.push({ w, t, d, ...o });
  const W = weakSlots(xi), w0 = W.list[0];
  if (w0) add(2 + Math.min(3, w0.gap), `a vaga de ${SLOT_NAME[w0.g].toLowerCase()}`, w0.p ? `Hoje é de ${anN(w0.p)}, nível ${lvText(w0.r.v)}, e a média do time é ${lvText(W.avg)}${w0.r.pen >= 1 ? "; ele joga improvisado" : ""}.` : "Ninguém do elenco joga ali.", { go: ["#mercado", "Plano de mercado"], p: w0.p, q: "Quem contratar para a posição mais fraca?" });
  const ms = (S.matches || []).filter(m => m.mine && !m.fixed).slice(0, 8);
  if (ms.length >= 3) {
    const sum = f => ms.reduce((a, m) => a + (f(m, m.mine, m.mine === "home" ? "away" : "home") || 0), 0), n = ms.length;
    const xf = sum((m, a) => m[a + "Xg"]), xa = sum((m, a, b) => m[b + "Xg"]), gf = sum((m, a) => m[a + "Score"]), ga = sum((m, a, b) => m[b + "Score"]);
    if (xa - xf >= .15 * n) add(3 + 3 * (xa - xf) / n, "o adversário cria mais que você", `Nos últimos ${n} jogos foram ${x2(xa / n)} de xG contra por jogo e ${x2(xf / n)} a favor.`, { go: ["#partidas", "Partidas"], q: "Como foi o último jogo?" });
    if (ga - xa >= 2) add(2.5 + (ga - xa) * .4, "gol sofrido demais para as chances que eles criam", `Foram ${ga} gols sofridos com ${nf(xa, 1)} de xG contra em ${n} jogos. Olhe o goleiro e a bola parada defensiva.`, { go: ["#partidas", "Partidas"] });
    if (xf - gf >= 2) add(2.5 + (xf - gf) * .4, "a pontaria", `Foram ${gf} gols com ${nf(xf, 1)} de xG em ${n} jogos.`, { go: ["#partidas", "Partidas"], fm: "Treino → Visão Geral → Finalização" });
  }
  const D = squadDecisions(), rn = D.filter(d => d.k === "renew");
  if (rn.length) add(3 + Math.min(1.5, rn.length * .3), `${rn.length === 1 ? "um titular" : `${rn.length} titulares`} em fim de contrato`, `${anList(rn.slice(0, 4).map(d => anN(d.p)))}: outros clubes já podem oferecer pré-contrato.`, { go: ["#decisoes", "Decisões"], fm: DEC.renew[2] });
  const days = daysToMatch(S.status.next || {}), out = [...startersOf(sq, xi)].filter(p => ["out", "hol"].includes(fitOf(p, days).st));
  if (out.length) add(1.5 + out.length, `${out.length === 1 ? "um titular fora" : `${out.length} titulares fora`}`, `${anList(out.slice(0, 4).map(anN))}.`, { go: ["#condicao", "Condição"] });
  const one = GROUP_ORDER.filter(g => xi.some(s => s.g === g) && sq.filter(p => p.group === g).length === 1);
  if (one.length) add(2 + one.length * .3, "a falta de reserva", `Só há um jogador de origem em ${anList(one.map(g => SLOT_NAME[g].toLowerCase()))}.`, { go: ["#elenco", "Time"] });
  const old = successionList(xi).filter(h => !h.inH);
  if (old.length) add(1.6 + old.length * .5, "titular veterano sem herdeiro", `${anList(old.slice(0, 3).map(h => `${anN(h.p)} (${h.p.age} anos)`))}.`, { go: ["#mercado", "Plano de mercado"] });
  L.sort((a, b) => b.w - a.w);
  if (!L.length) return { say: "Não vejo problema grande no elenco: nenhuma vaga destoa, os contratos estão em dia e ninguém do time está fora." };
  const a = L[0];
  return { say: `O maior problema ${/^\d/.test(a.t) ? "são" : "é"} ${a.t}. ${a.d}${L[1] ? ` Depois ${L[2] ? "vêm" : "vem"} ${anList(L.slice(1, 3).map(x => x.t))}.` : ""}`, fm: a.fm, go: a.go, rows: a.p ? [anRow(a.p, "dono da vaga hoje", lvText(lvAt(a.p, w0.g)), "nível")] : [], chips: [a.q, "Quem contratar para a posição mais fraca?", "Quem eu devo vender?"].filter(Boolean) };
}

// pedido de jogador: o mesmo leitor da tela Olheiro
function anScout(Q, skip = new Set(), lead = "") {
  if (!S.players.length && (S.status || {}).loaded > 0) return { say: "Ainda estou carregando a base de jogadores. Pergunte de novo em alguns segundos.", chips: AN.log.length ? [] : AN_ASK };
  if (!S.players.length) return { say: "A base de jogadores ainda não foi lida. Use Reler base com o FM aberto." };
  if (!squadPrepared().length) return anNoSquad();
  const R = olRun({ ...Q, skip }), L = R.list.slice(0, 3), prof = PROFILES[R.g], sd = Q.side && ["LAT", "PON"].includes(R.g) ? (Q.side === "D" ? " pela direita" : " pela esquerda") : "";
  const ask = [`${prof.name.toLowerCase()}${sd}`, ...Q.skills.map(s => s.label), Q.ageMax ? `até ${Q.ageMax} anos` : "", Q.ageMin ? `${Q.ageMin} anos ou mais` : "", Q.free ? "sem clube" : Q.end ? "em fim de contrato" : "", Q.cheap ? "com bom custo-benefício" : "", Q.wageMax ? `salário até ${money(Q.wageMax)}` : "", Q.world ? "de qualquer país" : ""].filter(Boolean).join(", ");
  const ctx = { Q: { ...Q, g: R.g }, shown: new Set([...skip, ...L.map(z => z.p.uid)]), top: L[0] && L[0].p, people: L[0] ? [L[0].p] : [] };
  if (!L.length) return { say: `Procurei ${ask} e ninguém cabe no seu orçamento${skip.size ? " além dos que já mostrei" : ""}. Posso buscar em qualquer país ou afrouxar o pedido.`, ctx: { ...ctx, top: AN.ctx.top, people: AN.ctx.people }, chips: ["De qualquer país", "Mais experiente", "Qual a posição mais fraca?"] };
  const z = L[0], p = z.p, rep = scoutReport(p), sk = z.sk.slice().sort((a, b) => b.v - a.v);
  const good = sk.filter(s => s.v >= 50), bad = sk.filter(s => s.v < 50);
  return {
    say: `${lead || (R.guessed ? `Sua vaga mais fraca é ${prof.name.toLowerCase()}. ` : "")}${skip.size ? "Outra opção é" : "O melhor para você é"} ${p.name}, ${p.age} anos, ${p.club ? `do ${p.club}` : "sem clube"}, ${p.wage > 0 ? `que ganha ${money(p.wage)}` : "sem salário registrado"}. ${good.length ? `Entre os ${prof.plural} da base: ${anList(good.map(s => `${s.label}, ${pctTxt(s.v)}`))}. ` : sk.length ? "" : `Índice ${Math.round(p.score)} de 100 na posição. `}${p.wage > olPay2() ? "Ganha mais que quase todo o seu elenco. " : ""}${bad.length ? `Fica devendo em ${anList(bad.map(s => `"${s.label}"`))}. ` : ""}${rep && rep.act[0] ? anEnd(rep.act[0].split(/\. (?=[A-ZO])/)[0]) : ""}`,
    sub: `Entendi: ${ask}. ${nint(R.n)} ${R.n === 1 ? "jogador cabe" : "jogadores cabem"} no pedido.${Q.skills.some(s => /rápido|forte/.test(s.label)) ? ' "Rápido" são piques por jogo e "forte", duelos pelo alto.' : ""} Quem já joga no seu país ganha pontos, porque costuma aceitar mais fácil.`,
    rows: L.map(z => anRow(z.p, z.sk.length ? z.sk.map(s => `${s.label}: ${pctTxt(s.v)}`).join(" · ") : `custo-benefício ${Math.round(z.p.cb)}`, Math.round(z.p.score), "índice")),
    fm: "ficha do jogador → Transferência → Fazer proposta", ctx, chips: ["Mais barato", "Mais jovem", "Outro", "Abre no FM"],
  };
}

function anNext(t) {
  const nx = S.status.next || {}; if (!nx.opponent) return { say: "O FM ainda não mostra o próximo jogo." };
  const C = cxData(), d = daysToMatch(nx); if (!C) return anNoSquad();
  const I = cxInsights(C), pro = I.find(i => i.tone === "pro"), bad = I.find(i => i.tone === "bad" || i.tone === "con"); let ap = null; try { ap = apNext(); } catch { }
  const hd = `${cap1(anDay(d) || "No próximo jogo")}, ${C.home ? "em casa" : "fora"}, contra o ${nx.opponent}`, go = ["#proximo", "Próximo jogo"], M = C.M;
  const odds = M && M.pW != null ? `${Math.round(100 * M.pW)}% de vitória, ${Math.round(100 * M.pD)}% de empate e ${Math.round(100 * M.pL)}% de derrota` : "";
  if (/perigos|quem (parar|marcar|anular)|como para|ameaca|craque|melhor (jogador )?deles|destaque/.test(t)) {
    const T = ((C.A || {}).threats || [])[0];
    const O = T ? [] : (S.opp || []).filter(o => o.group && o.group !== "GOL" && o.injured !== "True" && (o._lv || {})[o.group] > 0).sort((a, b) => b._lv[b.group] - a._lv[a.group]), gl = O.slice().sort((a, b) => (b.goals || 0) - (a.goals || 0))[0];
    if (O.length) return { say: `Pelos atributos, o melhor do ${nx.opponent} é ${O[0].name}, ${anPos(O[0])}, nível ${lvText(O[0]._lv[O[0].group])}.${gl && gl.goals > 1 ? ` ${gl === O[0] ? "Também é" : `${anN(gl)} é`} quem mais marcou, com ${gl.goals} gols.` : ""}`, sub: "Eles têm poucos minutos lidos nesta temporada para eu apontar uma ameaça pelos números.", go: ["#adversario", "Adversário"], ctx: { people: [O[0]] } };
    return T ? { say: `O mais perigoso do ${nx.opponent} é ${T.r.o.name}, ${(PROFILES[T.r.g] || { name: "" }).name.toLowerCase()}. ${T.plan ? `${anN(T.r.o)} ${anEnd(T.plan[0])} ${T.plan[1]}` : ""}`, go: ["#adversario", "Adversário"], ctx: { people: [T.r.o] } } : { say: `Ainda conheço pouco do ${nx.opponent}. Veja o relatório da equipa no FM e pergunte de novo.`, fm: "Tácticas → Adversário → Ver Relatório da equipa" };
  }
  if (/ponto fraco|onde atac|fraqueza|explor/.test(t)) {
    const w = ((C.A || {}).weak || [])[0];
    return { say: w ? `Ataque em cima de ${w.r.o.name}. ${anN(w.r.o)} ${anEnd(w.plan[0])} ${w.plan[1]}` : pro ? `${anEnd(pro.t)} ${pro.d}` : `Não achei um ponto fraco claro no ${nx.opponent}.`, go: ["#adversario", "Adversário"] };
  }
  if (/chance|probab|previs|palpite|placar|quanto vai/.test(t)) return { say: odds ? `${hd}: ${odds}.${M.top && M.top[0] ? ` O placar mais provável é ${M.top[0][0]} a ${M.top[0][1]}.` : ""}` : `${hd}. Ainda não tenho dados para a previsão.`, go };
  if (/quando|que dia|contra quem|qual (e )?o proximo/.test(t)) return { say: `${hd}.${nx.competition ? ` Competição: ${nx.competition}.` : ""}`, go, chips: ["Como ganhar o próximo jogo?", "Quem escalar?"] };
  return { say: `${hd}.${odds ? ` ${odds}.` : ""}${ap && ap.a ? ` Meu plano é ${ap.a.name.toLowerCase()}. ${anEnd(ap.a.idea)}` : ""}${pro ? ` A seu favor: ${anEnd(lcFirst(pro.t))}` : ""}${bad ? ` Cuidado: ${anEnd(lcFirst(bad.t))}` : ""}`.replace(/Cuidado: cuidado com/, "Cuidado com"), fm: ap && ap.a ? `Tácticas → ${ap.a.fm.join(", ")}` : "", go, chips: ["Quem deles é perigoso?", "Onde atacar?", "Quem escalar?"] };
}

function anLineup() {
  const nx = S.status.next || {}; if (!squadPrepared().length) return anNoSquad();
  let A = null; try { A = apNextCtx().A; } catch { }
  const P = matchdayPlan(nx, A), xi = P.xi.filter(s => s.p); if (!xi.length) return anNoSquad();
  const o = GROUP_ORDER, names = xi.slice().sort((a, b) => o.indexOf(a.g) - o.indexOf(b.g)).map(s => anN(s.p)), rp = xi.filter(s => s.repl);
  return { say: `${nx.opponent ? `Contra o ${nx.opponent}` : "Hoje"}, eu iria com ${anList(names)}.${rp.length ? ` ${rp.map(s => `${anN(s.p)} entra porque ${anN(s.repl)} está fora`).join("; ")}.` : ""}${P.subs[0] ? ` Aos ${P.subs[0].min}, troque ${anN(P.subs[0].out)} por ${anN(P.subs[0].in)}.` : ""}`, sub: anTacAge(), fm: "Tácticas → Visão Geral", go: ["#proximo", "Próximo jogo"] };
}

function anLast(want) {   // want: a última derrota ou o último empate
  const dif = x => x[x.mine + "Score"] - x[(x.mine === "home" ? "away" : "home") + "Score"], all = (S.matches || []).filter(x => x.mine && x.sides), m = (want && all.find(x => want === "d" ? dif(x) < 0 : dif(x) === 0)) || all[0]; if (!m) return { say: "Ainda não tenho nenhuma partida lida." };
  const a = m.mine, b = a === "home" ? "away" : "home", gf = m[a + "Score"], ga = m[b + "Score"], I = matchInsights(m, a, b), T = pmTrain(m);
  const res = gf > ga ? "Vitória" : gf < ga ? "Derrota" : "Empate", first = I[0], warn = I.slice(1).filter(i => i[0] === "warn").slice(0, 2);
  const top = ((m.sides[a].lu || []).filter(r => r.rating != null).sort((x, y) => y.rating - x.rating))[0];
  return { say: `${res} por ${Math.max(gf, ga)} a ${Math.min(gf, ga)} contra o ${m[b]}.${first ? ` ${first[2]}` : ""}${warn.length ? ` O que pesou: ${warn.map(w => anEnd(lcFirst(w[1]))).join(" ")}` : ""}${top ? ` Seu melhor foi ${shortName(top.name)}, nota ${r1(top.rating)}.` : ""}`, sub: T[0] ? `Treino que esse jogo pede: ${T.slice(0, 2).map(x => `${fmName(x[0])} (${x[1]})`).join("; ")}.` : "", go: ["#partidas", "Partidas"], chips: ["Como o time está jogando?", "Como ganhar o próximo jogo?"] };
}

function anPlayer(h, t) {
  const p = h.p, n = anN(p), ctx = { people: [p] };
  if (h.who === "op") {
    const A = (cxData() || {}).A, T = A && [...(A.threats || [])].find(x => x.r.o.uid === p.uid), w = A && (A.weak || []).find(x => x.r.o.uid === p.uid);
    return { say: `${p.name} é ${anPos(p)} do ${S.status.next.opponent}${p.age ? `, ${p.age} anos` : ""}. ${T && T.plan ? `É perigoso: ${n} ${anEnd(T.plan[0])} ${T.plan[1]}` : w ? `Dá para explorar: ${n} ${anEnd(w.plan[0])} ${w.plan[1]}` : p.injured === "True" ? "Está lesionado." : "Não aparece entre as ameaças nem entre os pontos fracos deles."}`, go: ["#adversario", "Adversário"], ctx };
  }
  if (h.who === "yt") { const r = bsData().rows.find(r => r.p === p || r.p.uid === p.uid); return { say: r ? `${p.name}, ${p.age} anos, é ${anPos(p)} do Sub-20, nível ${lvText(r.lv)}. Deve chegar a ${lvText(r.p12)} em 12 meses. ${r.plan[0]}: ${r.plan[2]}` : `${p.name} é do Sub-20, ${p.age} anos. Ainda não tenho atributos dele.`, go: ["#base", "Base"], ctx, rows: r ? [anRow(p, r.plan[0], lvText(r.lv), "nível")] : [] }; }
  const d = squadDecisions().find(x => x.p === p) || {}, f = fitOf(p, daysToMatch(S.status.next || {})), rt = lastRatings(p.uid, 5), row = [anRow(p, (DEC[d.k] || ["No elenco"])[0], lvText(d.my), "nível")], { xi } = anXI();
  if (/joga(r)? como|parecid|igual a|estilo d|substituto no mercado/.test(t)) {
    const D = p.group ? olTwins(p, p.group) : null, L = D ? [...D.now, ...D.mid].slice(0, 3) : [];
    return L.length ? { say: `No estilo de ${n} e no seu orçamento, eu iria em ${L[0].p.name}, ${L[0].p.age} anos, ${L[0].p.club ? `do ${L[0].p.club}` : "sem clube"}: ${Math.round(L[0].sim)}% parecido.${L[1] ? ` Depois, ${L[1].p.name}.` : ""}`, rows: L.map(z => anRow(z.p, `índice ${Math.round(z.p.score)}`, Math.round(z.sim), "% parecido")), go: ["#olheiro", "Olheiro"], ctx: { people: [L[0].p] } } : { say: `Não achei ninguém parecido com ${n} no seu orçamento.`, ctx };
  }
  if (/no lugar d|substitui|reserva d|troco/.test(t)) {
    const g = tacSlotOf(p) || p.group, days = daysToMatch(S.status.next || {}), L = squadPrepared().filter(q => q !== p && !["out", "hol"].includes(fitOf(q, days).st) && lvAt(q, g) != null && !startersOf(squadPrepared(), xi).has(q)).sort((a, b) => lvAt(b, g) - lvAt(a, g)).slice(0, 3);
    return L.length ? { say: `No lugar de ${n}, use ${anN(L[0])}: nível ${lvText(lvAt(L[0], g))} na vaga, contra ${lvText(lvAt(p, g))} dele.${L[1] ? ` A segunda opção é ${anN(L[1])}.` : ""}`, rows: L.map(q => anRow(q, `${posLbl(q, true)} · ${q.age} anos`, lvText(lvAt(q, g)), "na vaga")), fm: "Tácticas → Visão Geral", ctx } : { say: `Não há reserva disponível para a vaga de ${n}.`, ctx };
  }
  if (/renov|contrato|vend|emprest|liber|negoci|vale a pena|manter|ganha|salario/.test(t)) {
    const V = /vend|vale a pena|negoci|manter/.test(t) ? vlSell(9).find(x => x.p === p) : null; if (V) return { say: `Pode vender ${n}: ${p.age} anos, deve perder uns ${Math.round(100 * V.drop)}% do valor em 12 meses, e ${anN(V.sub.p)} cobre a vaga.${p.wage > 0 ? ` Ganha ${money(p.wage)}.` : ""}`, rows: row, fm: DEC.sell[2], go: ["#financas", "Folha e contratos"], ctx };
    const yn = /renov/.test(t) ? (["renew", "soon"].includes(d.k) ? "Sim, renove. " : ["sell", "release", "free"].includes(d.k) ? "Não. " : "Não há pressa. ") : /vend/.test(t) ? (d.k === "sell" ? "Sim. " : "Eu não venderia agora. ") : /ganha|salario/.test(t) && p.wage > 0 ? `Ganha ${money(p.wage)}. ` : "";
    return { say: `${yn}${p.name}: ${(DEC[d.k] || ["reserva"])[0].toLowerCase()}. ${d.why || ""}${/renov|contrato/.test(t) && p.contractEnd && !String(d.why).includes(p.contractEnd) ? ` O contrato vai até ${p.contractEnd}.` : ""}${p.wage > 0 && !/ganha|salario/.test(t) ? ` Ganha ${money(p.wage)}.` : ""}`, rows: row, fm: (DEC[d.k] || [])[2], go: ["#decisoes", "Decisões"], ctx };
  }
  const st = f.out ? `Está lesionado${+p.injDays > 0 ? `, volta em ${nDias(+p.injDays)}` : ""}.` : f.hol ? "Está de férias." : `Condição ${f.cond != null ? Math.round(f.cond) + "%" : "não lida"}${f.sharp != null ? ` e ritmo ${Math.round(f.sharp)}%` : ""}.`;
  if (/cansad|condic|fisic|lesao|lesion|machuc|pode jogar|aguenta/.test(t)) return { say: `${p.name}: ${lcFirst(st)} ${f.out || f.hol ? "" : { rest: "Melhor poupar.", tired: "Planeje a troca no segundo tempo.", rec: "Está se recuperando.", risk: "Tem risco de lesão.", sharp: "Precisa de minutos para pegar ritmo.", ok: "Está pronto para jogar.", back: "Volta a tempo do jogo." }[f.st] || ""}`, rows: row, go: ["#condicao", "Condição"], ctx };
  return { say: `${p.name}, ${p.age} anos, ${anPos(p)}. ${anNoAge(d.why)}${rt.length && !/nota/.test(d.why || "") ? ` Média ${r1(avgN(rt))} nos últimos ${rt.length} jogos.` : ""} ${st}`, rows: row, fm: (DEC[d.k] || [])[2], ctx, chips: [`Quem joga como ${n}?`, `Quem entra no lugar de ${n}?`, `Devo renovar com ${n}?`] };
}
function anVersus(a, b) {
  const { xi } = anXI(), g = tacSlotOf(a) || tacSlotOf(b) || a.group, va = lvAt(a, g), vb = lvAt(b, g), days = daysToMatch(S.status.next || {}), bad = p => ["out", "hol", "rest"].includes(fitOf(p, days).st);
  const av = p => { const r = lastRatings(p.uid, 5); return r.length ? avgN(r) : null; }, ra = av(a), rb = av(b);
  const s = (v, r, p) => (v ?? 0) + (r != null ? (r - 6.8) * 1.2 : 0) - (bad(p) ? 5 : 0), w = s(va, ra, a) >= s(vb, rb, b) ? a : b, o = w === a ? b : a;
  const one = (p, v, r) => `${anN(p)} tem nível ${lvText(v)} na vaga${r != null ? ` e média ${r1(r)}` : ""}${bad(p) ? ", mas não está em condição" : ""}`;
  return { say: `Eu iria com ${anN(w)} de ${SLOT_NAME[g].toLowerCase()}${!bad(o) && (lvAt(w, g) ?? 0) < (lvAt(o, g) ?? 0) ? ", que vem jogando melhor" : ""}. ${one(a, va, ra)}; ${one(b, vb, rb)}.`, rows: [w, o].map(p => anRow(p, `${posLbl(p, true)} · ${p.age} anos`, lvText(lvAt(p, g)), "na vaga")), fm: "Tácticas → Visão Geral", ctx: { people: [w] } };
}
// "quem é o mais rápido do time": atributos do seu elenco
function anBestAt(t) {
  const sq = squadPrepared().filter(p => p.group); if (!sq.length) return null;
  const D = [[/penalt/, ["PenaltyTaking"], "pênalti"], [/escanteio|\bcanto/, ["Corners"], "escanteio"], [/bate(r|dor)?.{0,6} falta|cobra(r)?.{0,6} falta/, ["FreeKicks"], "cobrança de falta"], [/capita|lider/, ["Leadership", "Determination"], "liderança"]].find(x => x[0].test(t));
  const sk = D ? null : OL_SKILL.find(x => x[0].test(t)), ks = D ? D[1] : sk ? [...new Set(sk[2].flatMap(k => OL_ATTR[k] || []))].slice(0, 3) : null; if (!ks) return null;
  const pg = OL_POS.find(([, rx]) => rx.test(t)), L = sq.filter(p => (D || p.group !== "GOL" || (pg && pg[0] === "GOL")) && (!pg || D || p.group === pg[0])).map(p => ({ p, v: avOf(p, ks) })).filter(x => x.v != null).sort((a, b) => b.v - a.v).slice(0, 3);
  if (!L.length) return null;
  const lbl = D ? D[2] : `"${sk[1]}"`;
  return { say: `Em ${lbl}, o melhor do seu elenco é ${anN(L[0].p)}, com ${nf(L[0].v, 1)} de 20.${L[1] ? ` Depois ${anList(L.slice(1).map(x => `${anN(x.p)}, ${nf(x.v, 1)}`))}.` : ""}`, sub: `Atributos usados: ${ks.map(k => ATTR_PT[k]).join(", ")}.`, rows: L.map(x => anRow(x.p, `${posLbl(x.p, true)} · ${x.p.age} anos`, nf(x.v, 1), "de 20")), ctx: { people: [L[0].p] } };
}
function anDec(keys, none, go = ["#decisoes", "Decisões"]) {
  const D = squadDecisions().filter(d => keys.includes(d.k)).sort((a, b) => keys.indexOf(a.k) - keys.indexOf(b.k)); if (!D.length) return { say: none, go };
  return { say: `${D.length === 1 ? `Só ${anN(D[0].p)}` : `${cap1(anList(D.slice(0, 4).map(d => anN(d.p))))}${D.length > 4 ? `, e mais ${D.length - 4}` : ""}`}. ${D.length > 1 ? `Comece por ${anN(D[0].p)}: ` : ""}${D.length > 1 ? lcFirst(D[0].why) : D[0].why}`, rows: D.slice(0, 4).map(d => anRow(d.p, DEC[d.k][0], lvText(d.my), "nível")), fm: DEC[D[0].k][2], go, ctx: { people: [D[0].p] } };
}
const AN_PAGES = [[/emprest/, "emprestimos"], [/proximo jogo/, "proximo"], [/ao vivo/, "aovivo"], [/adversari/, "adversario"], [/condic/, "condicao"], [/rodizio|minutagem/, "minutagem"], [/treino/, "treino"], [/decis/, "decisoes"], [/evolu/, "evolucao"], [/\bbase\b|sub.?20/, "base"], [/jornal|museu|manchete/, "jornal"], [/academia|sub.?1[0246]/, "academia"], [/financeiro|caixa|divida|patrocin/, "financeiro"], [/recomend/, "recomendados"], [/uniforme|criador|estadio/, "criador"], [/folha|contrato|financ/, "financas"], [/olheiro/, "olheiro"], [/ranking/, "moneyball"], [/mercado/, "mercado"], [/partidas|analise/, "partidas"], [/\bliga\b/, "liga"], [/data ?hub|grafico/, "datahub"], [/time|elenco|tatica/, "elenco"], [/inicio|hoje/, "inicio"]];
const AN_GLOSS = [[/\bnpxg\b/, "npxG é o xG sem contar pênaltis: mostra a qualidade das chances com bola rolando."], [/\bxa\b|xis a\b/, "xA são as assistências esperadas: quanto valem em gol os passes que ele deu para finalização."], [/\bxg\b|xis ge|gols? esperad/, "xG são os gols esperados: a chance de cada finalização virar gol, somada. 1,5 de xG quer dizer que, no normal, daria de um a dois gols."], [/\bindice\b/, "O índice vai de 0 a 100 e compara as estatísticas do jogador com quem joga na mesma posição. 80 quer dizer melhor que 80% deles."], [/\bnivel\b/, "O nível vai de 1 a 20 e é a média dos atributos que mais importam na posição, na escala do FM."], [/\britmo\b/, "Ritmo é o ritmo de jogo do FM: sobe com minutos em campo. Abaixo de 70% o jogador entra mal."]];

const anSeen = p => AN.log.some(m => (m.A.rows || []).some(r => r.p && r.p.uid === p.uid));
// condição do elenco, em frases
function anFit() {
  const { sq, xi } = anXI(); if (!sq.length) return anNoSquad();
  const days = daysToMatch(S.status.next || {}), F = new Map(sq.map(p => [p, fitOf(p, days)])), set = startersOf(sq, xi), by = (a, b) => set.has(b) - set.has(a) || (F.get(a).cond ?? 99) - (F.get(b).cond ?? 99);
  const pick = f => sq.filter(p => f(F.get(p))).sort(by), out = pick(f => f.out), tired = pick(f => !f.out && !f.hol && f.cond != null && f.cond < 90), risk = pick(f => !f.out && f.risk >= 2), dull = pick(f => !f.out && f.sharp != null && f.sharp < 70), T = [];
  T.push(out.length ? `${out.length === 1 ? "Lesionado" : "Lesionados"}: ${anList(out.slice(0, 4).map(p => `${anN(p)}${+p.injDays > 0 ? `, ${nDias(+p.injDays)}` : ""}`))}.` : "Ninguém lesionado.");
  T.push(tired.length ? `${tired.length === 1 ? "Cansado" : "Cansados"}: ${anList(tired.slice(0, 4).map(p => `${anN(p)}, ${Math.round(F.get(p).cond)}%`))}${tired.length > 4 ? `, e mais ${tired.length - 4}` : ""}.` : "Todos com mais de 90% de condição.");
  if (risk.length) T.push(`Com risco alto de lesão: ${anList(risk.slice(0, 3).map(anN))}.`);
  return { say: T.join(" "), sub: dull.length ? `Sem ritmo de jogo (abaixo de 70%): ${anList(dull.slice(0, 6).map(p => `${anN(p)} ${Math.round(F.get(p).sharp)}%`))}.` : "", rows: [...out, ...tired, ...risk].filter((p, i, a) => a.indexOf(p) === i).slice(0, 4).map(p => anRow(p, (FIT_ST[F.get(p).st] || [""])[0] || posLbl(p, true), F.get(p).cond != null ? `${Math.round(F.get(p).cond)}%` : "–", "condição")), go: ["#condicao", "Condição"] };
}
// temporada passada: os jogos oficiais até o último jogo oficial, voltando até um intervalo de mais de 60 dias sem jogo oficial
function anLastSeason() {
  const off = (S.matches || []).filter(m => m.mine && m.day && !isFriendly(m.comp)).sort((a, b) => a.day < b.day ? 1 : -1);
  if (off.length < 2) return null;
  const P = anPreseasonInfo(), now = off[0].day, day = d => new Date(d + "T12:00");
  let L = [off[0]];
  for (let i = 1; i < off.length; i++) { if ((day(off[i - 1].day) - day(off[i].day)) / 864e5 > 60) break; L.push(off[i]); }
  if (!P && L.length === off.length) return null;   // a temporada ainda corre: a resposta dos últimos jogos serve
  const G = L.map(m => { const a = m.mine, b = a === "home" ? "away" : "home"; return [m[a + "Score"] || 0, m[b + "Score"] || 0, m.comp]; }), w = G.filter(g => g[0] > g[1]).length, d = G.filter(g => g[0] === g[1]).length, sum = i => G.reduce((x, g) => x + g[i], 0), pl = (k, o, m) => `${k} ${k === 1 ? o : m}`;
  const comps = [...new Set(G.map(g => g[2]))];
  return { say: `Na temporada passada foram ${L.length} jogos oficiais${comps.length ? ` (${anList(comps)})` : ""}: ${pl(w, "vitória", "vitórias")}, ${pl(d, "empate", "empates")} e ${pl(G.length - w - d, "derrota", "derrotas")}, com ${sum(0)} gols feitos e ${sum(1)} sofridos. O último foi em ${fmtD(now)}.`, go: ["#partidas", "Partidas"], chips: ["Como nós estamos na pré-temporada?", "Qual o maior problema do elenco?"] };
}
// pré-temporada: estreia, amistosos (jogados desde o último jogo oficial e marcados até a estreia), lesões e o que falta no elenco
function anPreseasonInfo() {
  // antes da estreia: tabela zerada, ou nenhum jogo oficial nas últimas semanas e a estreia oficial ainda longe (a tabela pode vir vazia)
  let pre = !!tableNotStarted();
  if (!pre) { try { const M = trainMode(S.status.next || {}); pre = !seasonOn() && M.mode !== "match" && M.dReal != null && M.dReal > 14; } catch { } }
  if (!pre) return null;
  const L = S.league || {}, club = S.status.club, today = gameDay(), iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, now = iso(today);
  const fx = (L.fixtures || []).filter(f => f.day && f.day >= now && (f.home === club || f.away === club || (!f.home && !f.away)))   // times ainda não lidos: os próximos jogos são sempre do seu clube
   .sort((a, b) => a.day < b.day ? -1 : 1);
  let debut = fx.find(f => f.comp === L.tableComp) || fx.find(f => !isFriendly(f.comp));
  const nx = S.status.next || {}, nd = daysToMatch(nx);   // calendário da liga ainda não lido: o próximo jogo do status serve
  if (debut && !debut.home && !debut.away && nx.opponent && !isFriendly(nx.competition)) debut = { ...debut, home: /casa/i.test(nx.where || "") ? club : nx.opponent, away: /casa/i.test(nx.where || "") ? nx.opponent : club };
  if (!debut && nx.opponent && !isFriendly(nx.competition) && nd != null) { const d = new Date(today); d.setDate(d.getDate() + nd); debut = { day: iso(d), comp: nx.competition, home: /casa/i.test(nx.where || "") ? club : nx.opponent, away: /casa/i.test(nx.where || "") ? nx.opponent : club }; }
  const mine = (S.matches || []).filter(m => m.mine && m.day && m.day <= now), lastOff = mine.filter(m => !isFriendly(m.comp)).map(m => m.day).sort().pop() || "";
  const played = mine.filter(m => m.day > lastOff).sort((a, b) => a.day < b.day ? -1 : 1);
  const booked = fx.filter(f => isFriendly(f.comp) && (!debut || f.day < debut.day));
  return { debut, lastOff, played, booked: fx.length ? booked : null, known: fx.length > 0, days: debut ? Math.round((new Date(debut.day + "T12:00") - today) / 864e5) : null };
}
function anPreseason() {
  const P = anPreseasonInfo(); if (!P) return null;
  const club = S.status.club, T = [], pl = (k, o, m) => `${k} ${k === 1 ? o : m}`, opp = f => f.home === club ? f.away : f.home, wh = f => f.home === club ? "em casa" : "fora";
  if (P.debut) T.push(`A estreia no ${P.debut.comp} é em ${fmtD(P.debut.day).slice(0, 5)}${opp(P.debut) ? `, contra o ${opp(P.debut)}, ${wh(P.debut)}` : ""}${P.days > 1 ? `, daqui a ${P.days} dias` : ""}.`);
  const H = typeof tmHoliday === "function" ? tmHoliday() : null;
  if (H) T.push(`O elenco está de férias${H.open ? ", com descanso marcado no FM pelo menos" : ""} até ${fmtD(H.to).slice(0, 5)}.`);
  const since = P.lastOff ? ` desde o último jogo oficial, em ${fmtD(P.lastOff).slice(0, 5)}` : "";
  if (P.played.length) {
    const G = P.played.map(m => { const a = m.mine, b = a === "home" ? "away" : "home"; return [m[a + "Score"] || 0, m[b + "Score"] || 0]; }), w = G.filter(g => g[0] > g[1]).length, d = G.filter(g => g[0] === g[1]).length, sum = i => G.reduce((x, g) => x + g[i], 0);
    T.push(`${P.played.length === 1 ? "Foi 1 amistoso" : `Foram ${P.played.length} amistosos`}${since}: ${pl(w, "vitória", "vitórias")}, ${pl(d, "empate", "empates")} e ${pl(G.length - w - d, "derrota", "derrotas")}, ${sum(0)} gols feitos e ${sum(1)} sofridos.`);
  } else T.push(`Nenhum amistoso jogado${since}.`);
  if (P.booked && P.booked.length) T.push(`${P.booked.length === 1 ? "Tem 1 amistoso marcado" : `Tem ${P.booked.length} amistosos marcados`} antes da estreia: o próximo é em ${fmtD(P.booked[0].day).slice(0, 5)}${opp(P.booked[0]) ? `, contra o ${opp(P.booked[0])}, ${wh(P.booked[0])}` : ""}.`);
  else if (P.debut && P.booked) T.push("E nenhum amistoso marcado até a estreia: marque alguns no FM para o elenco pegar ritmo de jogo.");
  const { sq, xi } = anXI(), rows = [];
  if (sq.length) {
    const days = daysToMatch(S.status.next || {}), out = sq.filter(p => fitOf(p, days).out);
    T.push(out.length ? `${out.length === 1 ? "Lesionado" : "Lesionados"}: ${anList(out.slice(0, 4).map(p => `${anN(p)}${+p.injDays > 0 ? `, ${nDias(+p.injDays)}` : ""}`))}.` : "Ninguém lesionado.");
    const W = weakSlots(xi), w0 = W.list[0], cnt = g => sq.filter(p => p.group === g).length, inXI = g => xi.some(s => s.g === g);
    const none = GROUP_ORDER.filter(g => inXI(g) && !cnt(g)), one = GROUP_ORDER.filter(g => inXI(g) && cnt(g) === 1), nm = g => SLOT_NAME[g].toLowerCase();
    T.push(sq.length < 11 ? `O elenco tem só ${sq.length} jogadores: faltam ${11 - sq.length} só para escalar os 11, fora o banco.` : `O elenco tem ${sq.length} jogadores.`);
    if (none.length) T.push(`Ninguém de origem para ${anList(none.map(nm))}.`);
    else if (w0) T.push(`A vaga mais fraca é ${nm(w0.g)}${w0.p ? `, hoje de ${anN(w0.p)}, nível ${lvText(w0.r.v)}; a média do time é ${lvText(W.avg)}` : ""}.`);
    if (one.length) T.push(`${cap1(anList(one.map(nm)))} ${one.length === 1 ? "tem" : "têm"} um jogador só, sem reserva.`);
    const first = none[0] || (w0 && w0.g);
    if (first) T.push(`Antes da estreia, a primeira contratação é ${nm(first)}.`);
    out.slice(0, 2).forEach(p => rows.push(anRow(p, "lesionado", +p.injDays > 0 ? nDias(+p.injDays) : "–", "fora")));
    if (w0 && w0.p) rows.push(anRow(w0.p, `vaga mais fraca · ${SLOT_NAME[w0.g]}`, lvText(w0.r.v), "nível"));
  }
  return { say: T.join(" "), rows, go: ["#mercado", "Plano de mercado"], chips: ["Quem contratar para a posição mais fraca?", "Quem está lesionado?", "Como foi a temporada passada?"] };
}
// destaques do seu elenco: gols, assistências, nota, fase, melhor de uma posição
function anTop(t) {
  const sq = squadPrepared(); if (!sq.length) return null;
  const by = (f, d, lbl, lead) => { const L = sq.map(p => ({ p, v: f(p) })).filter(x => x.v != null && x.v > 0).sort((a, b) => b.v - a.v).slice(0, 3); return L.length ? { say: `${lead} ${anN(L[0].p)}, com ${nf(L[0].v, d)}${lbl ? ` ${lbl}` : ""}.${L[1] ? ` Depois ${anList(L.slice(1).map(x => `${anN(x.p)}, ${nf(x.v, d)}`))}.` : ""}`, rows: L.map(x => anRow(x.p, `${posLbl(x.p, true)} · ${x.p.age} anos`, nf(x.v, d), lbl || "média")), ctx: { people: [L[0].p] } } : null; };
  const avg = p => { const r = lastRatings(p.uid, 5); return r.length >= 2 ? avgN(r) : null; };
  if (/artilheir|mais (fez|faz|marcou) gol|mais gols|goleador/.test(t)) return by(p => p.goals, 0, "gols", "Seu artilheiro na temporada é") || { say: "Ninguém do elenco marcou ainda nesta temporada." };
  if (/assistenc|garcom/.test(t)) return by(p => p.assists, 0, "assistências", "Quem mais deu assistência foi");
  if (/ma fase|mal nos|jogando mal|pior (jogador|do time|nota)|caindo/.test(t)) { const L = sq.map(p => ({ p, v: avg(p) })).filter(x => x.v != null).sort((a, b) => a.v - b.v).slice(0, 3); return L.length ? { say: `Pela nota dos últimos jogos, o pior momento é de ${anN(L[0].p)}, média ${r1(L[0].v)}.${L[1] ? ` Depois ${anList(L.slice(1).map(x => `${anN(x.p)}, ${r1(x.v)}`))}.` : ""}`, rows: L.map(x => anRow(x.p, `${posLbl(x.p, true)} · ${x.p.age} anos`, r1(x.v), "média")), ctx: { people: [L[0].p] } } : null; }
  const pg = OL_POS.find(([, rx]) => rx.test(t)); if (pg) return by(p => p.group === pg[0] ? p._lv[pg[0]] : null, 1, "de nível", `Seu melhor ${PROFILES[pg[0]].name.toLowerCase()} é`);
  if (/boa fase|melhor fase|jogando (bem|melhor)|melhor (jogador|do time|do elenco|nota)|destaque|craque/.test(t)) return by(avg, 1, "", "Pela nota dos últimos jogos, o melhor é");
  return null;
}
function anAnswer(text) {
  const t = anNorm(text), C = AN.ctx || {};
  if (!t) return { say: "Pode perguntar." };
  const more = anMore(t, text, C); if (more) return more;
  if (/^(tchau|obrigad[oa]|valeu|era so isso|so isso|pode parar|para|parar|chega|silencio|falou)( .{0,14})?$/.test(t)) return { say: /silencio|para|chega/.test(t) ? "Certo." : "Às ordens.", end: true };
  if (/^(oi|ola|opa|e ai|bom dia|boa tarde|boa noite|fala)( .{0,12})?$/.test(t)) return { say: "Pode falar. Elenco, mercado, próximo jogo ou treino?", chips: AN_ASK };
  if (/o que (voce|vc|tu) (faz|sabe|consegue)|^ajuda|como (voce )?funciona/.test(t)) return { say: "Respondo sobre o seu elenco, reforços, próximo jogo, escalação, condição física, contratos, treino, base e a última partida. Durante o jogo, pergunte o que fazer agora.", chips: AN_ASK };
  const gl = /o que (e|eh|significa|quer dizer)/.test(t) && AN_GLOSS.find(g => g[0].test(t)); if (gl) return { say: gl[1] };
  // abrir: no FM (a ficha) ou uma tela do Radar
  if (/\babr(e|ir|a)\b|\bmostra(r)?\b|\bir para\b|\bvai para\b/.test(t)) {
    const who = anPeople(t)[0], p = who ? who.p : /\b(ele|no fm|ficha|jogador)\b/.test(t) ? (C.people || [])[0] : null;
    if (p && p.uid) return { say: `Abrindo ${anN(p)} no FM.`, openFm: p, ctx: { people: [p] }, rows: [anRow(p, p.club || "Sem clube", p.age, "anos")], quiet: true };
    const pg = AN_PAGES.find(x => x[0].test(t)); if (pg && !OL_SKILL.some(x => x[0].test(t))) return { say: `${PAGES[pg[1]].thin} ${PAGES[pg[1]].bold}.`, nav: pg[1], quiet: true };
  }
  const live = S.live && S.live.live && !/proximo|contrat|reforc|merc|renov|treino|base|ultimo/.test(t) && /agora|troc|substitu|\btir|placar|como (esta|ta|vai) o jogo|perigos|marcar|o que (eu )?(faco|fazer)|deles|anular|quem entra|amarel|cartao/.test(t) && !anPeople(t).length ? anLive(t) : null; if (live) return live;
  if (/como (esta|ta|vai) o jogo|o que (eu )?faco no jogo/.test(t)) return { say: S.status.live ? "O jogo está começando. Pergunte de novo em alguns segundos." : "Não há jogo rolando agora.", chips: ["Como foi o último jogo?", "Como ganhar o próximo jogo?"] };
  if (/amarel|\bcart(ao|oes)\b/.test(t)) return { say: "Os cartões eu só acompanho durante o jogo." };
  // continuação do pedido de jogador: "mais barato", "outro", "e que cruze bem"
  if (C.Q) {
    const P2 = olParse(t), w = C.top, short = t.split(" ").length <= 7, who = anPeople(t).length;
    if (short && !who) {
      if (/^(e )?(tem |acha |me da |um |algum )*(mais barat|barat|menos salario|ganhe menos)/.test(t)) return anScout({ ...C.Q, wageMax: w ? w.wage * .8 : null, cheap: true });
      if (/^(e )?(tem |acha |me da |um |algum )*(mais (jovem|nov)|jovem|novinho)/.test(t)) return anScout({ ...C.Q, ageMax: P2.ageMax && /\d/.test(t) ? P2.ageMax : Math.min(21, w ? w.age - 1 : 21), ageMin: null });
      if (/mais (velho|experiente|rodado)|^experiente/.test(t)) return anScout({ ...C.Q, ageMin: 28, ageMax: null });
      if (/^(e )?(tem |mostra |me da |qual )*(o |a )?(outr|mais (um|algum|nomes|opc)|proximo$|segund)/.test(t)) return anScout(C.Q, C.shown);
      if (/qualquer pais|de fora|estrangeir|mundo/.test(t)) return anScout({ ...C.Q, world: true });
      if (/de graca|sem custo|fim de contrato|livre/.test(t) && !P2.g) return anScout({ ...C.Q, end: !P2.free, free: P2.free });
      if (/^(e|mas|com|que|tambem)\b/.test(t) && (P2.g || P2.skills.length || P2.side || P2.ageMax || P2.wageMax) && !/meu|nosso|elenco|time/.test(t)) return P2.g && P2.g !== C.Q.g ? anScout(P2) : anScout({ ...C.Q, skills: [...C.Q.skills, ...P2.skills.filter(s => !C.Q.skills.some(o => o.label === s.label))], side: P2.side || C.Q.side, ageMax: P2.ageMax || C.Q.ageMax, wageMax: P2.wageMax || C.Q.wageMax });
    }
  }
  // destaques e quem eu tenho de melhor em alguma coisa
  if (/emprest|cedid/.test(t) && !/(abr(e|ir|a)|mostra)/.test(t)) return anLoans();
  const want = /contrat|compr|reforc|quero|preciso|acha|indica|procur|merc|deles|adversari|renov|vend/.test(t);
  if (!want && /artilheir|mais (fez|faz|marcou) gol|mais gols|assistenc|fase|jogando (mal|bem|melhor)|(melhor|pior) (jogador|do (meu |nosso )?(time|elenco)|nota)|(meu|nosso|quem e o) melhor (goleir|zagueir|latera|volante|meia|ponta|centroavante|atacante|meio)|destaque/.test(t) && !/proximo|do time (joga|esta)|fase do time/.test(t)) { const b = anTop(t); if (b) return b; }
  if (!want && /evolu|cresc|subindo|melhorou/.test(t)) { const L = lcEvolution(); return L.length ? { say: L.slice(0, 2).map(i => `${cap1(lcFirst(lvPlain(i.k)))}: ${lvPlain(i.v)}${i.n ? ` (${i.n})` : ""}. ${lvPlain(i.why)}`).join(" "), go: ["#evolucao", "Evolução"] } : { say: "Ninguém mudou de nível desde a primeira leitura do elenco.", go: ["#evolucao", "Evolução"] }; }
  if (/\bquem\b.{0,24}(mais|melhor|bate|cobra|capita|lider)|\b(meu|nosso)s? (melhor|batedor|capita)|jogador mais/.test(t) && !/contrat|comprar|reforc|deles|adversari|renov|vend/.test(t)) { const b = anBestAt(t); if (b) return b; }
  // jogadores citados (ou "ele", de quem se falava)
  let who = anPeople(t); if (!who.length && /\b(ele|dele|nele)\b/.test(t) && (C.people || [])[0]) { const p = C.people[0], me = (S.squad || []).find(q => q.uid === p.uid); if (me) who = [{ p: me, who: "me" }]; }
  const mine = who.filter(h => h.who === "me");
  if (mine.length >= 2 && /\bou\b|\bcompar|\bmelhor\b|\bentre\b|\bversus\b|\bx\b/.test(t)) return anVersus(mine[0].p, mine[1].p);
  if (who.length) return anPlayer(who[0], t);
  if (/\b(quem e|conhece|fala(r)? (do|da|de|sobre)|como joga|o que acha d[oae])\b/.test(t)) {
    const q = t.replace(/.*\b(quem e|conhece|como joga|sobre|fala(r)? (do|da|de)|o que acha d[oae])\b( (o|a))?/, "").trim(), sn = q.length >= 3 ? AN.log.flatMap(m => m.A.rows || []).reverse().find(r => r.p && r.p.uid && fold(r.p.name).split(/\s+/).some(w => w === q) || (r.p && fold(r.p.name) === q)) : null, r = sn ? { p: sn.p } : q.length >= 4 && !AN_STOP.has(q.split(" ")[0]) ? gSearchFind(q).filter(x => x.r >= 3).sort((a, b) => (anSeen(b.p) - anSeen(a.p)) || b.r - a.r || (!!b.p.club - !!a.p.club))[0] : null;
    if (r) { const g = r.p.group, p = (g && scoreGroup(g, 0, false).find(x => x.uid === r.p.uid)) || r.p, rep = scoutReport(p), ok = rep && (p.minutes || 0) >= 450;
      return { say: `${p.name}, ${p.age} anos, ${anPos(p)}, ${p.club ? `do ${p.club}` : "sem clube"}. ${ok ? `Índice ${Math.round(p.score)} de 100. ${rep.pro[0] || ""} ${rep.con[0] ? `Atenção: ${lcFirst(rep.con[0])}` : ""} ${rep.act[0] || ""}` : "Jogou pouco nesta temporada da base: ainda não dá para avaliar pelos números."}`, rows: [anRow(p, `${p.club || "Sem clube"} · ${p.wage > 0 ? money(p.wage) : "sem salário"}`, ok ? Math.round(p.score) : p.age, ok ? "índice" : "anos")], ctx: { people: [p] }, chips: ["Abre no FM"] }; }
  }
  if (/(maior|principal|pior|quais?).{0,14}problema|o que (esta|ta) errado|onde (eu )?(estou|to) mal|ponto fraco do (meu |nosso )?(time|elenco)|o que melhorar/.test(t)) return anProblem();
  // mercado
  const Q = olParse(t), buy = /contrat(ar|o um|e um|acao|acoes)|reforc|comprar|compro|procur|quero|preciso|acha(r)?( um| me)?\b|me (indica|arruma|sugere|acha)|busca|tem algum/.test(t);
  if (/(posicao|vaga|setor) mais frac|onde reforcar|qual (a )?posicao/.test(t) || (buy && /quem|algum/.test(t) && !Q.g && !Q.skills.length && !/vend/.test(t))) {
    const { xi, sq } = anXI(); if (!sq.length) return anNoSquad(); const W = weakSlots(xi), w = W.list[0]; if (!w && !buy) return { say: "Nenhuma vaga destoa: o time está equilibrado." };
    return anScout({ ...Q, g: w ? w.g : null, side: w ? w.side || null : null }, new Set(), w ? `Sua vaga mais fraca é ${SLOT_NAME[w.g].toLowerCase()}${w.side ? (w.side === "E" ? " pela esquerda" : " pela direita") : ""}${w.p ? `, hoje de ${anN(w.p)}, nível ${lvText(w.r.v)} contra ${lvText(W.avg)} do time` : ", sem ninguém"}. ` : "");
  }
  if (/adversari|proximo jogo|(contra|do|no) o? ?.{0,3}(rival)|deles\b|ganh(ar|o|amos) (d|o|a)|como (eu )?(venc|ganh)|chance|palpite|previs|onde atac|quem (parar|marcar|anular)|perigos|contra quem|quando (e|eh|tem|sera) o/.test(t) || (S.status.next && S.status.next.opponent && t.includes(fold(S.status.next.opponent).split(" ")[0]))) return anNext(t);
  if (/escal|time titular|quem (joga|jogar|comeca)|melhor time|onze/.test(t)) return anLineup();
  if (/formacao|esquema/.test(t)) {
    const sq = squadPrepared(); if (!sq.length) return anNoSquad();
    const L = Object.keys(FORMATIONS).map(f => { const xi = bestXI(sq, f, true).map(s => s.r ? s.r.v : 0); return { f, v: avgN(xi) }; }).sort((a, b) => b.v - a.v);
    return { say: `Pelo nível dos jogadores disponíveis, a que mais encaixa é o ${L[0].f}, média ${nf(L[0].v, 2)}. Depois vêm ${L[1].f}, com ${nf(L[1].v, 2)}, e ${L[2].f}, com ${nf(L[2].v, 2)}.`, go: ["#elenco", "Time"] };
  }
  if (/ultim[oa] (jogo|partida)|por ?que (eu |nos |a gente )?(perd|empat|ganh)|como foi o jogo|como (a gente )?jog(ou|amos)/.test(t)) return anLast(/por ?que.{0,16}perd/.test(t) ? "d" : /por ?que.{0,16}empat/.test(t) ? "e" : "");
  if (/temporada (passada|anterior)|ultima temporada|ano passado/.test(t)) { const A = anLastSeason(); if (A) return A; }
  if (/pre.?temporada|(inicio|comeco) d[ae] temporada|antes da estreia|amistosos?\b/.test(t) && !/passad|anterior|ultima temporada/.test(t)) { const P = anPreseason(); if (P) return P; }
  if (/como (o |meu |nosso |esta |ta |vai )*(time|equipe)|fase do time|momento|ultimos jogos|temporada/.test(t)) {
    if (!/ultimos jogos|temporada|momento/.test(t)) { const P = anPreseason(); if (P) return P; }   // "como estamos?" antes da estreia: a pré-temporada, não o ano passado
    const ms = (S.matches || []).filter(m => m.mine && !m.fixed).slice(0, 8), n = ms.length; if (n < 2) return { say: "Preciso de pelo menos duas partidas lidas para responder." };
    const G = ms.map(m => { const a = m.mine, b = a === "home" ? "away" : "home"; return [m[a + "Score"] || 0, m[b + "Score"] || 0, m[a + "Xg"] || 0, m[b + "Xg"] || 0]; }), s = i => G.reduce((x, g) => x + g[i], 0), w = G.filter(g => g[0] > g[1]).length, d = G.filter(g => g[0] === g[1]).length, pl = (k, o, m) => `${k} ${k === 1 ? o : m}`;
    return { say: `Nos últimos ${n} jogos: ${pl(w, "vitória", "vitórias")}, ${pl(d, "empate", "empates")} e ${pl(n - w - d, "derrota", "derrotas")}, com ${s(0)} gols feitos e ${s(1)} sofridos. ${s(2) >= s(3) ? "Você cria mais que o adversário" : "O adversário cria mais que você"}: ${x2(s(2) / n)} de xG por jogo contra ${x2(s(3) / n)}.${s(0) - s(2) >= 3 ? " O aproveitamento está acima do normal e pode cair." : s(2) - s(0) >= 2 ? " Falta pontaria." : ""}`, go: ["#partidas", "Partidas"], chips: ["Como foi o último jogo?", "Qual o maior problema do elenco?"] };
  }
  if (/tabela|classifica|colocac|em que lugar/.test(t)) {
    return anTable(t);
  }
  if (/cansad|condic|lesion|lesoes|lesao|machuc|poupar|poupo|fisic|ritmo/.test(t)) return anFit();
  if (/renov|fim de contrato|contratos? (do|acab|venc)/.test(t) && !Q.g) return anDec(["renew", "soon"], "Nenhum titular com contrato perto do fim.");
  if (/vend|dispens|me livrar|liberar/.test(t)) {
    const V = vlSell(3); if (V.length) return { say: `Venda ${anN(V[0].p)}: ${V[0].p.age} anos, deve perder uns ${Math.round(100 * V[0].drop)}% do valor em 12 meses, e ${anN(V[0].sub.p)} cobre a vaga.${V[1] ? ` Depois, ${anN(V[1].p)}.` : ""}`, rows: V.map(x => anRow(x.p, `substituto: ${anN(x.sub.p)}`, `-${Math.round(100 * x.drop)}%`, "em 12 meses")), fm: DEC.sell[2], go: ["#financas", "Folha e contratos"], ctx: { people: [V[0].p] } };
    return anDec(["sell"], "Ninguém do elenco pede venda agora.");
  }
  if (/emprest/.test(t)) return anDec(["loan"], "Ninguém precisa ser emprestado agora.");
  if (!buy && !Q.skills.length && /base\b|sub.?20|promess|jovens|garot|joia/.test(t)) {
    const R = squadPrepared().length ? bsData().rows.filter(r => r.p.age <= 21 || r.p.youth).slice(0, 3) : []; return R.length ? { say: `O jovem mais adiantado é ${R[0].p.name}, ${R[0].p.age} anos: nível ${lvText(R[0].lv)} hoje e ${lvText(R[0].p12)} em 12 meses. ${R[0].plan[0]}: ${R[0].plan[2]}`, rows: R.map(r => anRow(r.p, `${r.plan[0]} · ${r.p.age} anos`, lvText(r.p12), "em 12 meses")), go: ["#base", "Base"], ctx: { people: [R[0].p] } } : { say: "Ainda não li jovens no elenco nem no Sub-20.", go: ["#base", "Base"] };
  }
  if (/merece (jogar|vaga|chance)|quem (deveria|devia) jogar|subir|promov/.test(t)) return anDec(["promote", "dev"], "Nenhum reserva está acima do titular da vaga dele.");
  if (/folha|financ|gast|dinheiro|salarios/.test(t) && !buy) {
    const D = squadDecisions(); if (!D.length) return anNoSquad(); const sum = L => L.reduce((a, d) => a + (d.p.wage || 0), 0), tot = sum(D) || 1, bn = sum(D.filter(d => !d.isS)), L = D.slice().sort((a, b) => (b.p.wage || 0) - (a.p.wage || 0)).slice(0, 3);
    return { say: `A folha é de ${money(tot)}, e ${Math.round(100 * bn / tot)}% vai para quem não é titular. O maior salário é o de ${anN(L[0].p)}, ${money(L[0].p.wage)}.`, rows: L.map(d => anRow(d.p, DEC[d.k][0], money(d.p.wage, false), "salário")), go: ["#financas", "Folha e contratos"], chips: ["Quem eu devo vender?", "Quem eu devo renovar?"] };
  }
  if (/trein/.test(t)) {
    const { sq, xi } = anXI(); if (!sq.length) return anNoSquad(); const U = unitScores(trainXI(sq, xi)); let n = null; try { n = ((S.status.training || {}).week || []).length >= 28 ? trainingSwapCount() : null; } catch { }
    return { say: `${U[0] ? `Treine mais ${U[0].name.toLowerCase()}: é a fase mais fraca do seu time, nível ${lvText(U[0].v)}.${U[1] ? ` Depois, ${U[1].name.toLowerCase()}, ${lvText(U[1].v)}.` : ""} ` : ""}${n === 0 ? "A semana no FM está igual ao plano do Radar." : n ? `${n === 1 ? "Uma sessão da semana está diferente" : `${n} sessões da semana estão diferentes`} do plano do Radar.` : ""}`, go: ["#treino", "Treino"] };
  }
  if (/o que (eu )?(tenho que |preciso |devo )?(faco|fazer|falta)|pendente|antes de (continuar|avancar)|tarefas/.test(t)) {
    const dn = doneIds(), L = todoItems().filter(x => !dn.has(x.id)); return { say: L.length ? `${L.length === 1 ? "Uma coisa" : `${L.length} coisas`} antes de continuar. ${L.length > 1 ? "Primeiro: " : ""}${L.length > 1 ? lcFirst(anEnd(L[0].title)) : anEnd(L[0].title)} ${anEnd(String(L[0].why).split(/\. (?=[A-ZÁÉÍÓÚÂÊÔ])/)[0])}${L[1] ? ` Depois: ${lcFirst(anEnd(L[1].title))}` : ""}` : "Tudo em dia. Pode continuar no FM.", fm: (L[0] || {}).fm, go: ["#inicio", "Hoje"] };
  }
  if (buy || Q.g || (Q.skills.length && t.split(" ").length >= 2)) return anScout(Q);
  return anMiss(t);
}

// ===== Voz =====
// números e símbolos do jeito que se fala
function anSpoken(t) {
  const c = moneyCfg(), cur = { "R$": "reais", "£": "libras", "€": "euros", "$": "dólares", "US$": "dólares" }[c.sym] || "";
  return String(t).replace(/([\d.,]+)(m|M)? ?R\$ - ([\d.,]+)(m|M)? ?R\$/g, (_, a, x, b, y) => `${a}${x === "M" ? " milhões" : x ? " mil" : ""} a ${b}${y === "M" ? " milhões de" : y ? " mil" : ""} reais`).replace(/(R\$|US\$|£|€|\$)\s?([\d.,]+(?: mil| mi)?)(?:\/(mês|sem\.|ano))?/g, (_, s, n, per) => `${n.replace(/ mi$/, " milhões")} ${/ mi$/.test(n) ? "de " : ""}${cur || ""}${per ? ` por ${per === "sem." ? "semana" : per}` : ""}`)
    .replace(/(\d)\s?×\s?(\d)/g, "$1 a $2").replace(/\bnpxG\b/g, "xis gê sem pênalti").replace(/\bxG\b/g, "xis gê").replace(/\bxA\b/g, "xis á").replace(/\/90/g, " por jogo").replace(/(\d+)º/g, "$1º").replace(/(\d+)'/g, "$1 minutos").replace(/\s*→\s*/g, ", ").replace(/\s·\s/g, ", ").replace(/["“”]/g, "").replace(/\s+/g, " ").trim();
}
const anVoices = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => /^pt[-_]BR/i.test(v.lang)).sort((a, b) => anVRank(b) - anVRank(a));
const anVRank = v => (/natural/i.test(v.name) ? 4 : /google/i.test(v.name) ? 2 : 0) + (/francisca|thalita|antonio/i.test(v.name) ? 1 : 0);
const anVoice = () => { const L = anVoices(), n = localStorage.getItem(AN_KEY.name); return L.find(v => v.name === n) || L[0] || null; };
function anHush() { AN.say = (AN.say || 0) + 1; AN.speaking = false; if (window.speechSynthesis) speechSynthesis.cancel(); }
// frase por frase: o navegador corta falas longas
function anSpeak(text, done, force = false) {
  anHush(); if (!(force || anVoiceOn()) || !window.speechSynthesis) { done && done(); return; }
  const id = AN.say, v = anVoice(), parts = anSpoken(text).match(/[^.!?;]+(?:[.](?=\d)[^.!?;]*)*[.!?;]*\s*/g) || [text]; let i = 0;
  AN.speaking = true; anDraw();
  const next = () => {
    if (id !== AN.say) return;
    if (i >= parts.length) { AN.speaking = false; anDraw(); done && done(); return; }
    const u = new SpeechSynthesisUtterance(parts[i++]); AN.utt = u; u.lang = "pt-BR"; if (v) u.voice = v; u.rate = 1.15;
    u.onend = next; u.onerror = e => { if (id !== AN.say) return; if (e.error === "not-allowed") AN.note = "O navegador bloqueou a voz até o próximo clique."; i = e.error === "not-allowed" ? parts.length : i; next(); };
    speechSynthesis.speak(u);
  };
  next();
}
const AN_ERR = { "not-allowed": "O microfone está bloqueado para o Radar. Libere em Configurações do Windows → Privacidade → Microfone e no aviso da janela.", "service-not-allowed": "Esta janela não deixa usar o reconhecimento de voz. Digite a pergunta.", "audio-capture": "Nenhum microfone encontrado no Windows.", network: "O reconhecimento de voz precisa de internet. Digite a pergunta.", "language-not-supported": "O reconhecimento de voz deste navegador não tem português." };
function anStop() { const r = AN.rec; AN.rec = null; AN.listening = false; AN.interim = ""; if (r) try { r.abort(); } catch { } }
function anListen(again = false) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  anHush(); anStop(); AN.note = "";
  if (!SR) { AN.note = "Este navegador não reconhece voz. Abra o Radar pelo atalho dele, que usa o Edge, ou digite."; anDraw(); return; }
  const r = AN.rec = new SR(); let txt = "", alt = []; r.lang = "pt-BR"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 4;
  r.onresult = e => { if (AN.rec !== r) return; txt = [...e.results].map(x => x[0].transcript).join(" ").trim(); alt = e.results.length === 1 ? [...e.results[0]].slice(1).map(a => a.transcript.trim()) : []; AN.interim = txt; anDraw(); };
  r.onerror = e => { if (AN.rec !== r) return; if (e.error === "no-speech") { if (!again) AN.note = AN.hot ? "Não ouvi nada. Aperte Alt+A e fale." : "Não ouvi nada. Clique no microfone e fale."; } else if (e.error !== "aborted") AN.note = AN_ERR[e.error] || `O microfone falhou (${e.error}).`; };
  r.onend = () => { if (AN.rec !== r) return; AN.rec = null; AN.listening = false; AN.interim = ""; if (txt) anAsk(txt, true, alt); else { if (AN.hot && AN.note) lvOverlay("Analista", AN.note, "info"); AN.hot = false; anDraw(); } };
  AN.listening = true; try { r.start(); } catch (e) { AN.listening = false; AN.rec = null; AN.note = "O microfone não abriu. Tente de novo."; if (AN.hot) lvOverlay("Analista", AN.note, "info"); AN.hot = false; }
  anDraw();
}

// ===== Painel =====
function anAsk(text, byVoice = false, alt = []) {
  text = String(text || "").trim(); if (!text) return; anHush(); anStop(); AN.note = "";
  let A; try { A = anAnswer(text); for (const a of alt) if (A.miss || A.ask) { const B = a && anAnswer(a); if (B && !B.miss && !B.ask) { A = B; text = a; } } } catch (e) { console.warn("analista", e); A = { say: "Não consegui calcular essa resposta com os dados de agora.", miss: true }; }
  A.say = A.say.replace(/([\d.,]+)([mM])? ?R\$ - ([\d.,]+)([mM])? ?R\$/g, (_, a, x, b, y) => [[a, x], [b, y]].map(([n, u]) => `R$ ${n}${u === "M" ? " mi" : u ? " mil" : ""}`).join(" a ")).replace(/\s+/g, " ").replace(/ ([.,;:])/g, "$1").replace(/\.\.+/g, ".").trim();
  if (A.ctx) AN.ctx = A.ctx;
  AN.log.push({ q: text, A }); if (AN.log.length > 20) AN.log.shift();
  anDraw(true);
  if (A.nav) location.hash = "#" + A.nav;
  if (A.openFm) { const b = [...document.querySelectorAll("#an .an-m:last-child [data-fmgo]")].pop(); if (b) fmGoClick(b); }
  // conversa por voz: depois de responder, ouve de novo uma vez; o silêncio encerra
  if (AN.hot && byVoice) anHotCard(text, A);
  anSpeak(A.say, () => { if (byVoice && AN.open && !A.end && !A.quiet && anVoiceOn()) anListen(true); else AN.hot = false; });
}
const AN_MIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>`;
const AN_SPK = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>${on ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5M21 9.5l-5 5"/>'}</svg>`;
function anMsg(m, last) {
  const A = m.A, rows = (A.rows || []).filter(r => r.p);
  return `<div class="an-m"><p class="an-q">${esc(m.q)}</p><div class="an-a${A.miss ? " miss" : ""}"><p>${esc(A.say)}</p>
    ${rows.map(r => `<div class="an-r"><button type="button" class="an-p" data-open="${r.p.idx}">${face(r.p, "sm")}<span><b>${esc(r.p.name)}</b><small>${r.p.mine || !r.p.club ? "" : `${esc(r.p.club)} · ${r.p.age} anos${r.p.wage > 0 ? ` · ${money(r.p.wage)}` : ""}<br>`}${esc(r.sub || "")}</small></span><span class="an-n"><b>${esc(r.n)}</b><small>${esc(r.lbl)}</small></span></button>${fmGo(r.p)}</div>`).join("")}
    ${A.fm ? `<p class="an-fm"><em>No FM</em>${esc(A.fm)}</p>` : ""}${A.sub ? `<p class="an-sub">${esc(A.sub)}</p>` : ""}${A.help ? AN_HELP.map(([h, L]) => `<div class="an-hp"><b>${h}</b><div class="chips an-ch">${L.map(c => `<button type="button" class="chip" data-anask="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>`).join("") : ""}${A.go ? `<a class="an-go" href="${A.go[0]}">Ver em ${esc(A.go[1])}</a>` : ""}</div>
    ${last && (A.chips || []).length ? `<div class="chips an-ch">${[...new Set(A.chips)].map(c => `<button type="button" class="chip" data-anask="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}</div>`;
}
function anDraw(scroll = false) {
  const el = document.getElementById("an"), fab = document.getElementById("anFab"); if (!el || !fab) return;
  el.hidden = !AN.open; fab.hidden = AN.open; fab.setAttribute("aria-expanded", AN.open); if (!AN.open) return;
  const st = AN.listening ? "Ouvindo…" : AN.speaking ? "Falando…" : "Pergunte falando ou digitando", live = S.live && S.live.live;
  el.querySelector(".an-st").textContent = st; el.classList.toggle("on", AN.listening); el.classList.toggle("talk", AN.speaking);
  const mic = el.querySelector("[data-anmic]"); mic.setAttribute("aria-pressed", AN.listening); mic.setAttribute("aria-label", AN.listening ? "Parar de ouvir" : "Falar com o analista");
  const vb = el.querySelector("[data-anvoice]"), on = anVoiceOn(); vb.innerHTML = AN_SPK(on); vb.setAttribute("aria-pressed", on); vb.setAttribute("aria-label", vb.title = on ? "Desligar a voz" : "Ligar a voz");
  el.querySelector("[data-anlive]").setAttribute("aria-checked", anLiveOn());
  const hk = el.querySelector(".an-hk"); hk.hidden = !AN.hk; hk.classList.toggle("ok", AN.hk === "ok"); hk.textContent = AN.hk === "ok" ? "Alt+A dentro do FM: pronto." : "Alt+A dentro do FM: reinicie o FM para ligar.";
  const V = anVoices(), sel = el.querySelector("select"), cur = anVoice(), key = V.map(v => v.name).join("|"); sel.hidden = V.length < 2 || !on;
  if (sel.dataset.k !== key) { sel.dataset.k = key; sel.innerHTML = V.map(v => `<option value="${esc(v.name)}">${esc(v.name.replace(/Microsoft |Online |\(Natural\)| - Portuguese \(Brazil\)| - Português \(Brasil\)/g, "").trim())}${/natural/i.test(v.name) ? " (natural)" : ""}</option>`).join(""); } if (cur) sel.value = cur.name;
  const key2 = `${AN.log.length}|${AN.log.length ? AN.log[AN.log.length - 1].q : ""}|${!!live}`, box = el.querySelector(".an-log");
  if (box.dataset.k !== key2) { box.dataset.k = key2; box.innerHTML = AN.log.length ? AN.log.map((m, i) => anMsg(m, i === AN.log.length - 1)).join("") : `<p class="an-hi">${live ? "Jogo rolando. O que você quer saber?" : "O que você quer saber do seu time?"}</p><div class="chips an-ch col">${[...(live ? AN_ASK_LIVE : AN_ASK), "O que você sabe fazer?"].map(c => `<button type="button" class="chip" data-anask="${esc(c)}">${esc(c)}</button>`).join("")}</div>`; }
  const it = el.querySelector(".an-it"); it.textContent = AN.interim || AN.note; it.hidden = !it.textContent; it.classList.toggle("warn", !AN.interim && !!AN.note);
  if (scroll) { const l = box.lastElementChild; if (l) box.scrollTop = l.offsetTop - box.offsetTop - 8; }
}
function anToggle(open, mic = false) { AN.open = open; if (!open) { anHush(); anStop(); } anDraw(true); if (open) mic ? anListen() : document.getElementById("anQ").focus(); else document.getElementById("anFab").focus({ preventScroll: true }); }
function anInit() {
  document.body.insertAdjacentHTML("beforeend", `<button type="button" id="anFab" class="an-fab" aria-controls="an" aria-expanded="false" title="Perguntar ao analista (Alt+A)">${AN_MIC}<span>Analista</span></button>
    <aside id="an" class="anp" aria-label="Analista" hidden><header class="an-h"><span class="an-ic">${AN_MIC}</span><span class="an-t"><b>Analista</b><small class="an-st" role="status"></small></span><select aria-label="Voz do analista" hidden></select><button type="button" class="round" data-anvoice></button><button type="button" class="round" data-anclose aria-label="Fechar o analista"><svg><use href="#i-close"/></svg></button></header>
    <div class="an-log" aria-live="polite"></div><p class="an-it" hidden></p>
    <form class="an-f"><button type="button" class="an-mic" data-anmic>${AN_MIC}</button><input id="anQ" type="text" placeholder="Ex.: volante até 23 anos" autocomplete="off" aria-label="Pergunta para o analista"><button class="btn primary">Perguntar</button></form>
    <button type="button" class="an-lv" role="switch" data-anlive><i></i><span>Falar durante o jogo<small>gols, urgências e leituras em voz alta</small></span></button>
    <p class="an-hk" hidden></p><p class="an-priv">A voz usa o serviço online do navegador. O Radar não grava áudio.</p></aside>`);
  const el = document.getElementById("an");
  document.getElementById("anFab").onclick = () => anToggle(true);
  el.addEventListener("click", e => {
    const t = e.target, a = t.closest("[data-anask]");
    if (a) anAsk(a.dataset.anask); else if (t.closest("[data-anmic]")) { if (AN.listening) { const r = AN.rec; if (r) try { r.stop(); } catch { } } else anListen(); }
    else if (t.closest("[data-anlive]")) { const on = !anLiveOn(); localStorage.setItem(AN_KEY.live, on ? "1" : "0"); if (on) anSpeak("Vou falar durante os jogos.", null, true); anDraw(); }
    else if (t.closest("[data-anclose]")) anToggle(false);
    else if (t.closest("[data-anvoice]")) { const on = !anVoiceOn(); localStorage.setItem(AN_KEY.voice, on ? "1" : "0"); if (!on) anHush(); anDraw(); }
  });
  el.querySelector("select").onchange = e => { localStorage.setItem(AN_KEY.name, e.target.value); anSpeak("Pronto. Vou falar com esta voz."); };
  el.querySelector("form").onsubmit = e => { e.preventDefault(); const i = document.getElementById("anQ"); anAsk(i.value); i.value = ""; };
  document.addEventListener("keydown", e => {
    if (e.altKey && !e.ctrlKey && e.key.toLowerCase() === "a") { e.preventDefault(); if (AN.open && AN.listening) anToggle(false); else anToggle(true, true); }
    else if (e.key === "Escape" && AN.open && S.sel == null && el.contains(document.activeElement)) anToggle(false);
  });
  anHotLoop();
  if (window.speechSynthesis) speechSynthesis.addEventListener("voiceschanged", () => anDraw());
  anDraw();
}
