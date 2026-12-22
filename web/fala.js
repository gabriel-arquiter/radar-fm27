// ---------- Analista: entender o jeito falado ----------
// "É, como é que tá o time?" vira "como esta o time". Depois vêm as perguntas do dia a dia, e por último o palpite:
// compara com perguntas que ele sabe responder e, na dúvida, pergunta "você quis dizer…?".

const AN_QW = "(?:como|quem|qual|quais|quando|onde|quantos?|quantas?|o que|por ?que|meu|minha|nosso|nossa|esta|estou|estamos|tem|tenho|da pra|da para|preciso|quero|posso|devo|monta|fala|me)";
const AN_LEAD = new RegExp(`^(?:e ai|ei|oi|ola|opa|bom|entao|ah|ahn|hum|tipo|olha|escuta|analista|radar|esta(?: bom| bem| certo)?|certo|beleza|ok|mas|e|voce sabe|sabe|(?:eu )?(?:queria|quero|gostaria de|preciso) saber|(?:pode |consegue |da para )?me (?:diz|diga|dizer|fala|falar|conta|explica|responde)(?: ai| uma coisa| so)?|pode me falar) (?=${AN_QW}\\b)`);
function anNorm(text) {
  let t = ` ${fold(text).replace(/[?!.;,:]+/g, " ").replace(/\s+/g, " ").trim()} `;
  t = t.replace(/ (?:ne|hein|por favor|mano|cara|poxa|po|por gentileza)(?= )/g, "").replace(/ ta(?= )/g, " esta").replace(/ tao(?= (?:cansad|machucad|lesionad|jogando|bem|mal|fora|insatisf))/g, " estao").replace(/ to(?= )/g, " estou").replace(/ tava(?= )/g, " estava")
    .replace(/ (?:vc|ce)(?= )/g, " voce").replace(/ eh(?= )/g, " e").replace(/ (?:equipe|equipa)(?= )/g, " time")
    .replace(/ (como|quem|qual|quais|quando|onde|quantos?|quantas?|o que|por ?que) (?:e|foi|era) que(?= )/g, " $1").replace(/ (como|quem|quando|onde|o que) que(?= )/g, " $1").replace(/\s+/g, " ").trim();
  for (let i = 0, a; i < 5 && a !== t; i++) { a = t; t = t.replace(AN_LEAD, ""); }
  return t.replace(/(.) ai$/, (m, c) => /^e ai$|^fala ai$/.test(t) ? m : c);
}

// ===== Perguntas do dia a dia =====
function anDaily(t, C) {
  if (/^(sim|isso|e isso|isso mesmo|claro|pode ser|exato|quero|uhum|aham|e)$/.test(t)) return C.maybe ? anAnswer(C.maybe) : { say: "Pode perguntar.", chips: AN_ASK };
  if (/^(nao|negativo|nada|deixa|deixa para la|esquece)$/.test(t)) return { say: "Certo.", end: true, ctx: { ...C, maybe: null } };
  if (/^(beleza|blz|ok|okay|certo|entendi|legal|show|boa|massa|perfeito|otimo|maravilha|joia)( .{0,10})?$/.test(t) && t.split(" ").length <= 2) return { say: "Às ordens.", end: true };
  if (/\babr(e|ir)\b|\bmostra\b|\bir para\b/.test(t) || /lembr|\banot/.test(t)) return null;
  const on = !!(S.live && S.live.live), them = /\b(eles|deles|neles)\b|adversari|\brival/.test(t), buy = /contrat(ar|o um|e um|a um)|reforc|compr|procur|\bquero\b|preciso de (um|uma|mais)|precisando|me (indica|arruma|acha|sugere)/.test(t);
  if (anPeople(t).length) return null;

  // com a bola rolando
  if (on) {
    if (/cansad|descans|esgotad|perna/.test(t)) { const M = liveModel(S.live), L = M.pitch.filter(p => p.cond != null).sort((a, b) => a.cond - b.cond).slice(0, 3); if (L.length) return { say: `Os mais cansados em campo: ${anList(L.map(p => `${lvName(p)}, ${Math.round(p.cond)}%`))}.`, go: ["#aovivo", "Ao vivo"], chips: ["Quem eu troco?"] }; }
    if (/^como (esta|estao|estou|estamos|vai|anda)( (o|meu|nosso|a|as))*( (time|jogo|partida|coisas|coisa|gente))?( indo)?$|(time|gente|estou|estamos|jogo).{0,12}\b(bem|mal|ganhando|perdendo)\b/.test(t)) return anLive("como esta o jogo");
    if (/como (eu |a gente )?(ganh|vir|viro|empat|melhor)|o que (eu )?(mudo|mudar|muda)|\btatica\b|segurar/.test(t)) return anLive("o que eu faco");
    if (/quem (eu )?(tenho que|preciso|devo|devemos) (marcar|parar|anular)/.test(t)) return anLive("quem marcar");
    if (/quem (eu )?(devo |posso )?(coloc|bot|ponho|por\b|uso|usar|escal)/.test(t)) return anLive("quem eu troco");
    if (/quem.{0,14}(jogando|indo|rendendo|melhor|pior|destac)/.test(t) && !them && !buy) { const bad = /\bmal\b|pior/.test(t), L = liveModel(S.live).pitch.filter(p => p.rating > 0).sort((a, b) => (bad ? 1 : -1) * (a.rating - b.rating)).slice(0, 3); if (L.length) return { say: `Neste jogo, ${bad ? "a pior nota é a de" : "o melhor é"} ${lvName(L[0])}, ${r1(L[0].rating)}.${L[1] ? ` Depois ${anList(L.slice(1).map(p => `${lvName(p)}, ${r1(p.rating)}`))}.` : ""}`, go: ["#aovivo", "Ao vivo"], chips: ["Quem eu troco?"] }; }
    if (them && /jogando|port|comport|como|atac/.test(t) && !/quem|marc|parar|ganh|perigos/.test(t)) { const M = liveModel(S.live), w = M.w10, A = anLive("quem marcar"); return { say: `Eles têm ${lvSum(M.them, "shots")} finalizações e ${x2(M.opXg)} de xG, contra ${lvSum(M.me, "shots")} e ${x2(M.myXg)} seus.${M.min >= 15 ? w.opXg - w.myXg >= .15 ? " Nos últimos 10 minutos estão melhores que você." : w.myXg - w.opXg >= .15 ? " Nos últimos 10 minutos você está melhor." : "" : ""} ${M.min >= 8 && A ? A.say : ""}`, fm: M.min >= 8 && A ? A.fm : "", go: ["#aovivo", "Ao vivo"] }; }
  }

  // o que o FM não mostra ao Radar
  if (/\bmoral\b|insatisfeit|trist|infeliz|contente|\bfeliz\b|vestiario/.test(t)) return { say: "A moral dos jogadores o Radar não lê. Veja no FM, na ficha de cada um. Posso dizer quem está jogando pouco, que costuma ser a causa.", chips: ["Quem está jogando pouco?", "Quem está jogando mal?"] };
  if (/diretoria|direcao do clube|demitid|demissao|torcida|meu emprego|meu cargo/.test(t)) return { say: "Isso o Radar não lê do FM. O que eu sei dizer é como o time vem jogando.", chips: ["Como o time está jogando?", "Como está a tabela?"] };
  if (/orcamento|tenho (dinheiro|verba|caixa|grana)|quanto (eu )?(tenho|posso (gastar|pagar))|\bverba\b|\bcaixa\b/.test(t)) { const w = olPay2(); const fb = typeof fnK === "function" ? fnK("OverallBalance") : null, ft = fb == null ? null : fnK("TransferBudget"); if (fb != null) return { say: `Na leitura de ${S.fin.date}, o caixa era de ${fnAmt(finCur(fb))}${ft != null ? ` e a verba de transferência, de ${fnAmt(finCur(ft))}` : ""}.`, go: ["#financeiro", "Financeiro"], chips: ["Como está a folha?", "Quem contratar para a posição mais fraca?"] }; return { say: `Ainda não li o caixa do clube: abra o Financeiro e toque em Ler as finanças do FM.${isFinite(w) && w > 0 ? ` Para sugerir reforço, uso os salários do seu elenco como régua: acima de ${money(w)} já é mais do que quase todo mundo ganha aí.` : ""}`, go: ["#financas", "Folha e contratos"], chips: ["Como está a folha?", "Quem contratar para a posição mais fraca?"] }; }

  // campeonato
  if (/quantos (times |clubes )?(sobem|caem|classificam|passam|vao cair|vao subir)|\b(zona|vagas?) (d[ea] )?(rebaix|queda|classific|acesso)|falta.{0,20}\bvaga\b|quantas vagas|quantos pontos|colocac|classificac|em que (posicao|lugar|colocacao)|qual (a )?(minha|nossa) (posicao|colocacao)|(no|do) campeonato|na (tabela|liga)\b|quem (e|esta) (o )?(lider|primeiro|em primeiro)( d[oa] (campeonato|liga|tabela|grupo))?$|\b(subir|cair)( de divisao)?$|subir de divisao|rebaix|\bacesso\b|ser campea/.test(t) && !/\bbase\b|\bquem\b.{0,14}subir|artilheir/.test(t)) return anTable(t);
  if (/quantos jogos (faltam|restam)/.test(t)) { const A = anCalendar(); return { ...A, say: `Quantos faltam no campeonato eu não sei dizer. ${/^Ainda/.test(A.say) ? A.say : `Os próximos: ${A.say}`}` }; }
  if (/muito(s)? jogos?|jogos? (seguid|em seguida)|\bagenda\b|calendario/.test(t)) return anCalendar();

  // próximo jogo
  if (!on) {
    if (!/\bquem\b|contra (eles|o)|ganh|venc|bat(er|o)\b|melhor|perigos|ponto fraco|fraqueza|chance|jogador/.test(t) && (them || (S.status.next || {}).opponent && t.includes(fold(S.status.next.opponent))) && /port|comport|\bjog(a|am|ar|arao)\b|\bvem\b|\bvir\b|\bentra|atua|formacao|esquema|tatica|estilo|espera|faz(er|em)?\b|ataca|defende|agir|reagir/.test(t) || /o que (eu )?(posso )?esperar (d|no)/.test(t)) return anOppPlay();
    if (them && /lesionad|machucad|desfalque|de fora|\bfora\b/.test(t)) { const C2 = cxData(), L = C2 && C2.O ? C2.O.out : null, n = (S.status.next || {}).opponent; if (L) return { say: L.length ? `No ${n}, ${L.length === 1 ? "está fora" : "estão fora"} ${anList(L.slice(0, 4).map(o => `${anN(o.p)}${o.sub ? ` (deve entrar ${anN(o.sub)})` : ""}`))}.` : `Pelo que o FM mostra, nenhum titular do ${n} está fora.`, go: ["#adversario", "Adversário"] }; }
    if (them && /\b(forte|fortes|bom|bons|fraco|fracos|ruim|ruins|melhores)\b/.test(t) && !/ponto|quem|qual|lado/.test(t)) return anTeams();
    if (/quando (eu |a gente |nos |o time )?(jog|e o (proximo )?jogo|tem jogo)|que dia.{0,16}jog|com quem (eu |a gente |nos )?(jog|e o)|contra quem/.test(t)) return anNext("quando e o proximo jogo");
    if (/quem (eu )?(tenho que|preciso|devo|devemos|temos que) (marcar|parar|anular|vigiar)|quem (me )?preocupa/.test(t)) return anNext("quem deles e perigoso");
    if (/(qual|que) (e )?(a )?(melhor )?(tatica|estrategia|abordagem)|como (eu |a gente |nos )?(devo |tenho que |posso |temos que |faco para )?(jogar|ganh\w*|venc\w*|bater)\b/.test(t)) return /(meu|nosso) (time|elenco)/.test(t) && !them ? anAnswer("melhor formação") : anNext("como ganhar o proximo jogo");
  }

  // escalação
  const alt = /jove|reserva|sub.?2|garot|alternativ/.test(t);
  if (!alt && !buy && /quem (vai|joga|fica|pega|e)( no| pro| para o| de)? (gol|goleiro)\b|qual goleiro/.test(t)) { let A = null; try { A = apNextCtx().A; } catch { } const s = squadPrepared().length && matchdayPlan(S.status.next || {}, A).xi.find(s => s.g === "GOL" && s.p); if (s) return { say: `No gol, ${anN(s.p)}${s.r ? `, nível ${lvText(s.r.v)}` : ""}.`, rows: [anRow(s.p, `${posLbl(s.p, true)} · ${s.p.age} anos`, s.r ? lvText(s.r.v) : "–", "nível")], ctx: { people: [s.p] } }; }
  if (!alt && !on && /^(monta|montar|faz|arma|escala)r? (o |meu |nosso |um )*(time|escalacao)|quem (eu )?(devo |posso )?(coloc|bot|ponho|por |uso|usar)|quem (e|sao) (o |os )*(meus )?titular/.test(t)) return anLineup();
  if (!on && /(quem|o que).{0,14}\bbanco\b|meus reservas/.test(t)) return anAltXI("reserva");
  if (!buy && !them && /lesionad|machucad|\blesao|\blesoes|desfalque|cansad|descansar|poupar|(esta|fica|estao|quem) (de )?fora/.test(t)) return anFit();

  // último jogo e fase
  if (/(quem|qual).{0,24}(jogou|foi|esteve|atuou) (o )?(melhor|bem|pior|mal)|(melhor|pior) em campo|quem (decepcion|arrebent|destru)/.test(t)) return anLastP(t);
  const why = /por ?que|motivo|\bmuito|\btanto/.test(t);
  if (!buy && !them && (/\b(tom|lev|sofr)\w+ (muito |tanto |muitos |tantos )?gol/.test(t) || (/defes|defens/.test(t) && /como|minha|nossa|esta|boa|ruim|bem|mal/.test(t) && !/trein|quem/.test(t)))) return anSector("def", why);
  if (!buy && !them && (/\bnao (esta |estou |estamos |consigo |consegue )?(faz|fac|marc)\w* (muito |muitos |nenhum )?gol|pouco gol|poucos gols|falta gol/.test(t) || (/\bataque\b|ofensiv/.test(t) && /como|meu|nosso|esta|bom|ruim|bem|mal/.test(t) && !/trein|quem/.test(t)))) return anSector("atk", why);
  if (!buy && !them && /\bmeio( de)?( |-)?campo\b|\bo meio\b/.test(t) && /^como|bom|ruim|bem|mal/.test(t) && !/trein|quem/.test(t)) return anSector("mid", why);
  if (/maior (vitoria|goleada|derrota)|quantos gols.{0,16}(fiz|fez|fizemos|marc|tom|sofr|lev)|quantas (vitorias|derrotas)|quantos (jogos|empates)/.test(t) && !on) return anSeason(t);
  if (!them && /(onde|em que|qual|aonde).{0,30}(mais frac|pior|peca|ruim|mal\b)|meu ponto fraco/.test(t) && !/posicao|setor|vaga|jogador|quem/.test(t)) return anProblem();
  if (!them && !buy && /^como (esta|estao|estou|estamos|vai|vao|anda|andam|a gente esta|eu estou)( (o|meu|nosso|a|as|eu|gente|coisas|coisa))*( time)?( indo)?$|\b(time|estou|estamos|a gente|nosso time|meu time)\b.{0,14}\b(bem|mal|bom|ruim|forte|fraco|legal)\b|^(o )?desempenho( d[aoe]( meu| nosso)? time)?$|acha d(o|a|e) (meu |nosso )?(time|campanha)|^(me )?(fala|falar|conta|diz|sobre)( um pouco)? (do|o|sobre o)( (meu|nosso))? time$/.test(t) && !/contra|cansad/.test(t)) return anAnswer("como o time esta jogando");

  // elenco e mercado
  if (/mand(o|ar|aria) embora|me livr/.test(t)) return anAnswer("quem eu devo vender");
  if (/quem (ganha|recebe|tem o) (o )?(mais|maior)( salario)?$|maior salario|mais bem pago/.test(t)) return anAnswer("como está a folha");
  if (/(ganha(ndo)?|recebe(ndo)?) (muito|demais|bem)|caro.{0,14}(banco|nao joga)/.test(t)) { const D = squadDecisions().filter(d => !d.isS && d.p.wage > 0).sort((a, b) => b.p.wage - a.p.wage).slice(0, 3); if (D.length) return { say: `Entre quem não é titular, o mais caro é ${anN(D[0].p)}, ${money(D[0].p.wage)}.${D[1] ? ` Depois, ${anList(D.slice(1).map(d => `${anN(d.p)}, ${money(d.p.wage)}`))}.` : ""}`, rows: D.map(d => anRow(d.p, DEC[d.k][0], money(d.p.wage, false), "salário")), go: ["#financas", "Folha e contratos"], ctx: { people: [D[0].p] } }; }
  if (!/contrat|compr|merc/.test(t) && /potencial|mais futuro|moleque|menino|molecada|guri/.test(t)) return anAnswer("quais as promessas da base");
  if (/quem (eu )?(contrato|compro|trago|devo (contratar|comprar|trazer))$/.test(t)) return anAnswer("quem contratar para a posicao mais fraca");
  if (/quem (faz|fez|marca|marcou|tem) mais gols?/.test(t) && !them) return anTop("artilheiro");
  if (/quem.{0,12}(rendendo|voando|brilhando|se destac)/.test(t) && !them) return anTop("jogando bem");
  if (/probabilid|(sera que|acha que).{0,20}(ganh|venc)/.test(t) && !on) return anNext("chance");
  if (/\bcraque\b/.test(t) && !them) return anTop("melhor jogador");
  if (/quem (chuta|bate|finaliza) (melhor|mais|bem)/.test(t)) return anBestAt("finaliza");
  if (!on && /(posso|da para|da pra) (continuar|avancar|seguir|passar)|(alguma coisa|algo|o que tem|que) (pra|para|a) fazer|falta (alguma coisa|algo)/.test(t)) return anAnswer("o que falta fazer");
  return null;
}

// como o adversário joga: formação provável, fases do jogo, jogos contra você e o duelo que mais preocupa
function anOppPlay() {
  const nx = S.status.next || {}, go = ["#adversario", "Adversário"]; if (!nx.opponent) return { say: "O FM ainda não mostra o próximo adversário." };
  const C = cxData(); if (!C) return anNoSquad(); const T = [], O = C.O;
  if (O && O.f) T.push(`O ${nx.opponent} deve vir no ${O.f}.`);
  const st = ((C.A || {}).style || [])[0]; if (st) T.push(`${anEnd(st[0])} ${anEnd(st[2] || "")}`);
  const U = O ? unitScores(O.xi.filter(s => s.p)) : [], mu = C.P ? unitScores(C.P.xi.filter(s => s.p)) : [], mine = k => (mu.find(u => u.key === k) || {}).v, w = U[0], b = U[U.length - 1];
  if (b && w && b.v - w.v >= .4) T.push(`São melhores em ${b.name.toLowerCase()}, nível ${lvText(b.v)}${mine(b.key) ? ` contra ${lvText(mine(b.key))} seu` : ""}, e piores em ${w.name.toLowerCase()}, ${lvText(w.v)}.`);
  const D = (C.D || []).slice().sort((x, y) => x.adv - y.adv)[0]; if (D && D.adv <= -1.5) T.push(`Cuidado com ${anN(D.them.p)} em cima de ${anN(D.me.p)}.`);
  const H = ((C.A || {}).h2h || []).filter(m => m.mine && m.homeScore != null); let sub = "A formação é a que melhor encaixa os jogadores deles: o FM não mostra a tática antes do jogo.";
  if (H.length) { const z = k => avgN(H.map(m => m[(m.mine === "home" ? "away" : "home") + k] || 0)); sub = `Nos ${H.length === 1 ? "90 minutos" : `${H.length} jogos`} que já li contra você, ${H.length === 1 ? "tiveram" : "a média deles foi"} ${Math.round(z("Poss"))}% de posse e ${nf(z("Shots"), 0)} finalizações. ${sub}`; }
  if (!T.length) return { say: `Ainda conheço pouco do ${nx.opponent} para dizer como eles jogam.`, fm: "Tácticas → Adversário → Ver Relatório da equipa", go };
  return { say: T.join(" "), sub, go, chips: ["Como ganhar o próximo jogo?", "Quem deles é perigoso?", "Onde atacar?"] };
}

// notas do último jogo
function anLastP(t) {
  const m = (S.matches || []).find(x => x.mine && x.sides), L = m ? (m.sides[m.mine].lu || []).filter(r => r.rating > 0).sort((a, b) => b.rating - a.rating) : []; if (L.length < 3) return { say: "Ainda não tenho as notas do último jogo." };
  const bad = /pior|\bmal\b|decepcion/.test(t), R = (bad ? L.slice().reverse() : L).slice(0, 3), f = r => `${shortName(r.name)}, ${r1(r.rating)}`, P = R.map(r => squadPrepared().find(q => q.uid === r.uid)).filter(Boolean);
  return { say: `No último jogo, contra o ${m[m.mine === "home" ? "away" : "home"]}, ${bad ? "a pior nota foi a de" : "o melhor foi"} ${f(R[0])}. Depois ${anList(R.slice(1).map(f))}.`, rows: P.map(p => anRow(p, `${posLbl(p, true)} · ${p.age} anos`, r1(R.find(r => r.uid === p.uid).rating), "nota")), go: ["#partidas", "Partidas"], ctx: P[0] ? { people: [P[0]] } : undefined };
}

// defesa, meio ou ataque: o que os jogos mostram e o nível de quem joga ali
function anSector(k, why) {
  const { sq, xi } = anXI(); if (!sq.length) return anNoSquad();
  const ms = (S.matches || []).filter(m => m.mine && !m.fixed && m.homeScore != null).slice(0, 8), n = ms.length, s = f => ms.reduce((a, m) => a + (f(m, m.mine, m.mine === "home" ? "away" : "home") || 0), 0), T = [];
  const gs = { def: ["GOL", "ZAG", "LAT"], mid: ["VOL", "MC", "MEI"], atk: ["PON", "CA"] }[k], L = xi.filter(z => gs.includes(z.g) && z.p && z.r), av = avgN(L.map(z => z.r.v)), all = anXiAvg(xi), w = L.slice().sort((a, b) => a.r.v - b.r.v)[0];
  if (n >= 2 && k === "def") {
    const ga = s((m, a, b) => m[b + "Score"]), xa = s((m, a, b) => m[b + "Xg"]);
    T.push(`Nos últimos ${n} jogos você sofreu ${ga} ${ga === 1 ? "gol" : "gols"}, com ${x2(xa / n)} de xG contra por jogo.`, ga - xa >= 2 ? "Entrou mais bola do que as chances deles pediam: olhe o goleiro e a bola parada." : xa / n >= 1.3 ? "Eles estão chegando demais: o problema é deixar criar." : xa - ga >= 2 ? "Sofreu menos do que as chances deles pediam, e isso pode mudar." : xa / n <= .9 ? "Eles criam pouco contra você: a defesa vai bem." : "Está dentro do normal.");
  } else if (n >= 2 && k === "atk") {
    const gf = s((m, a) => m[a + "Score"]), xf = s((m, a) => m[a + "Xg"]), sh = s((m, a) => m[a + "Shots"]);
    T.push(`Nos últimos ${n} jogos você fez ${gf} ${gf === 1 ? "gol" : "gols"}, com ${x2(xf / n)} de xG e ${nf(sh / n, 0)} finalizações por jogo.`, why && gf / n >= 1.5 ? "Gol não está faltando." : xf - gf >= 2 ? "Você cria, mas falta pontaria." : xf / n < 1 ? "O time cria pouco: falta chegar com qualidade." : gf - xf >= 3 ? "Está marcando mais do que cria, e isso pode cair." : why ? "Pelos números, o ataque não é o problema." : "O ataque vai bem.");
  } else if (n >= 2) { const ps = s((m, a) => m[a + "Poss"]) / n; T.push(`Nos últimos ${n} jogos a sua posse média foi de ${Math.round(ps)}%.`); }
  if (av != null) T.push(`${{ def: "A defesa", mid: "O meio", atk: "O ataque" }[k]} titular tem nível ${lvText(av)}, e a média do time é ${lvText(all)}.${w ? ` O mais fraco ali é ${anN(w.p)}, ${lvText(w.r.v)}.` : ""}`);
  return { say: T.join(" "), rows: L.slice().sort((a, b) => a.r.v - b.r.v).slice(0, 3).map(z => anRow(z.p, SLOT_NAME[z.g], lvText(z.r.v), "na vaga")), go: ["#partidas", "Partidas"], ctx: w ? { people: [w.p] } : undefined, chips: [{ def: "Preciso de um zagueiro", mid: "Preciso de um volante", atk: "Preciso de um centroavante" }[k], "Qual o maior problema do elenco?"] };
}

// sem a tabela: a posição que o FM informa e os pontos dos jogos lidos na competição do próximo jogo
function anTable(t = "") {
  const T = ((S.league || {}).table || []).filter(r => r.tableposition > 0).sort((a, b) => a.tableposition - b.tableposition), i = T.findIndex(r => r.team === S.status.club), pt = n => `${n} ${n === 1 ? "ponto" : "pontos"}`;
  if (i >= 0) {
    const me = T[i], ld = T[0], up = T[i - 1], dn = T[i + 1], gap = (a, b) => a === b ? "com os mesmos pontos" : `${pt(Math.abs(a - b))} ${a > b ? "à frente" : "atrás"}`, Q = T.filter(r => r.fateName), Z = tableZones(), done = !!S.league.tableDone;
    const zq = /\bsob(e|em)\b|subir|\bca(i|em|ir)\b|rebaix|acesso|classific(a|am|ar|ou|ado)\b|\bvagas?\b|\bzona\b|\bg ?\d\b/.test(t), p = me.tableposition;
    // vagas: a zona em que você está, a folga para quem vem atrás dela e a distância para a zona de cima
    const zu = !Z || !Z.up || !T[Z.up] ? "" : (() => {
      const many = Z.segs.length > 1, ci = Z.segs.findIndex(x => p >= x.from && p <= x.end), c = Z.segs[ci], g = c ? Z.segs[ci - 1] : Z.segs[Z.segs.length - 1], nx = c && T[c.end], gl = g && T[g.end - 1];
      const a = c ? ` Você está na zona de ${c.name}${nx ? `, ${nx.points === me.points ? "com os mesmos pontos do" : `${pt(me.points - nx.points)} à frente do`} ${nx.tableposition}º, ${nx.team}` : ""}.` : many ? " Você está fora das vagas." : " Você está fora.";
      return a + (gl ? ` ${many ? `A última vaga de ${g.name} é do` : "A última vaga é do"} ${gl.team}, em ${gl.tableposition}º, ${gl.points === me.points ? "com os mesmos pontos, na frente no desempate" : `${pt(gl.points - me.points)} à frente`}.` : "");
    })();
    // distância para a vaga e para a queda, pelas zonas que o FM pinta na tabela
    const zs = !Z ? "" : `${zonesText(Z)}${done ? ` A fase de pontos acabou e você ficou em ${p}º${me.fateName ? `, ${lcFirst(me.fateName)}` : ""}.` : `${zu}${Z.down && T[Z.n - Z.down] ? p > Z.n - Z.down ? ` Você está na zona de queda, ${T[Z.n - Z.down - 1].points === me.points ? "com os mesmos pontos do" : `${pt(T[Z.n - Z.down - 1].points - me.points)} atrás do`} ${Z.n - Z.down}º.` : (p > Z.up || /ca(i|em|ir)|rebaix/.test(t)) ? ` Para a zona de queda, a folga é de ${pt(me.points - T[Z.n - Z.down].points)}.` : "" : ""}`}`;
    const ns = tableNotStarted();
    if (ns) return { say: `${ns.text}${Z ? ` ${zonesText(Z)}` : ""}`, sub: Z && zq && Z.segs.some(x => x.name === "classificação") ? "A classificação leva para a próxima fase. Quantos sobem depois dela o FM não mostra na tabela." : "", go: ["#inicio", "Tabela"], chips: ["Como está a sequência de jogos?", "Qual o maior problema do elenco?"] };
    if (zq && Z) return { say: zs, sub: Z.segs.some(x => x.name === "classificação") ? "A classificação leva para a próxima fase. Quantos sobem depois dela o FM não mostra na tabela." : "", go: ["#inicio", "Tabela"], chips: ["Como está a tabela?", "Como está a sequência de jogos?"] };
    const lead = /lider|primeiro/.test(t) && i > 0 ? `O líder é o ${ld.team}, com ${pt(ld.points)}. ` : "";
    return { say: `${lead}Você está em ${me.tableposition}º no ${S.league.tableComp || "campeonato"}, com ${pt(me.points)} em ${me.played} ${me.played === 1 ? "jogo" : "jogos"}.${i === 0 ? ` Você lidera${dn ? `; o ${dn.team} vem ${gap(dn.points, me.points)}` : ""}.` : ` O ${up.team}, em ${up.tableposition}º, está ${gap(up.points, me.points)}${up !== ld && !lead ? `, e o líder, ${ld.team}, ${gap(ld.points, me.points)}` : ""}.${dn ? ` Logo abaixo, o ${dn.team}, ${gap(dn.points, me.points)}.` : ""}`}${me.fateName ? ` Já está definido: ${lcFirst(me.fateName)}.` : ""}`,
      sub: `${Q.length ? `Já definidos: ${Q.map(r => `${r.team} (${lcFirst(r.fateName)})`).join(", ")}. ` : ""}${zq ? "As zonas de classificação e de queda ainda não foram lidas neste campeonato." : ""}`.trim(), go: ["#proximo", "Próximo jogo"], chips: ["Como está a sequência de jogos?", "Como o time está jogando?"] };
  }
  const pos = (S.league || {}).position, comp = (S.status.next || {}).competition, go = ["#liga", "Liga"];
  if (!(pos > 0)) return { say: "Ainda não li a sua posição no campeonato. Pergunte de novo em alguns segundos.", go };
  const G = (S.matches || []).filter(m => m.mine && m.homeScore != null && comp && !isFriendly(comp) && compPt(m.comp) === comp && gameDay() && (gameDay() - new Date(m.day)) / 864e5 < 200).map(m => m[m.mine + "Score"] - m[(m.mine === "home" ? "away" : "home") + "Score"]), pts = G.reduce((a, d) => a + (d > 0 ? 3 : d === 0 ? 1 : 0), 0), sg = G.reduce((a, d) => a + d, 0);
  return { say: `Você está em ${pos}º.${G.length ? ` Nos ${G.length === 1 ? "90 minutos que li" : `${G.length} jogos que li`} no ${comp}: ${pts} ${pts === 1 ? "ponto" : "pontos"} e saldo de ${sg > 0 ? "mais " : sg < 0 ? "menos " : ""}${Math.abs(sg)}.` : ""}`, sub: "A tabela com os outros times ainda não foi lida neste momento.", go, chips: ["Como está a sequência de jogos?", "Como o time está jogando?"] };
}

// contas das partidas lidas
function anSeason(t) {
  const G = (S.matches || []).filter(m => m.mine && m.homeScore != null).map(m => { const b = m.mine === "home" ? "away" : "home"; return { o: m[b], f: m[m.mine + "Score"], a: m[b + "Score"] }; }), n = G.length; if (!n) return { say: "Ainda não tenho partidas lidas." };
  const go = ["#partidas", "Partidas"], sub = `Conta as ${n} partidas que o Radar guardou, com amistosos.`;
  if (/maior/.test(t)) { const d = /derrota/.test(t) ? -1 : 1, x = G.slice().sort((p, q) => d * ((q.f - q.a) - (p.f - p.a)) || q.f - p.f)[0]; return d * (x.f - x.a) > 0 ? { say: `A maior ${d > 0 ? "vitória" : "derrota"} foi ${Math.max(x.f, x.a)} a ${Math.min(x.f, x.a)} contra o ${x.o}.`, sub, go } : { say: d > 0 ? "Nenhuma vitória nas partidas que eu li." : "Nenhuma derrota nas partidas que eu li.", sub, go }; }
  const w = G.filter(g => g.f > g.a).length, e = G.filter(g => g.f === g.a).length, f = G.reduce((x, g) => x + g.f, 0), a = G.reduce((x, g) => x + g.a, 0), pl = (k, o, m) => `${k} ${k === 1 ? o : m}`;
  return { say: `Em ${pl(n, "jogo lido", "jogos lidos")}: ${pl(w, "vitória", "vitórias")}, ${pl(e, "empate", "empates")} e ${pl(n - w - e, "derrota", "derrotas")}, com ${pl(f, "gol feito", "gols feitos")} e ${a} ${a === 1 ? "sofrido" : "sofridos"}.`, sub, go };
}

// ===== Palpite: a pergunta conhecida mais parecida =====
const AN_LIKE = [
  ["Como o time está jogando?", "time jogando fase momento desempenho campanha resultados rendimento temporada"], ["Me dá um resumo", "resumo situacao geral atualiza novidades panorama"],
  ["Qual o maior problema do elenco?", "problema elenco errado melhorar falha defeito dificuldade"], ["Quem contratar para a posição mais fraca?", "contratar reforco comprar mercado posicao fraca transferencia"],
  ["Como ganhar o próximo jogo?", "ganhar vencer proximo jogo plano estrategia tatica abordagem"], ["Como o adversário joga?", "adversario rival joga estilo comportamento postura formacao eles"], ["Quem deles é perigoso?", "perigoso perigo marcar ameaca craque adversario atencao"],
  ["Onde atacar?", "atacar explorar fraqueza lado brecha adversario"], ["Qual a chance de vitória?", "chance vitoria probabilidade previsao palpite placar"], ["Quem escalar?", "escalar escalacao titular titulares time jogar onze"],
  ["Qual a melhor formação?", "formacao esquema desenho sistema tatico"], ["Quem está cansado?", "cansado cansaco condicao fisica lesionado machucado descanso fadiga"], ["Como foi o último jogo?", "ultimo jogo partida passada ontem aconteceu resultado"],
  ["Quem eu devo renovar?", "renovar renovacao contrato acabando vencendo"], ["Quem eu devo vender?", "vender venda negociar dispensar sobrando"], ["Quais as promessas da base?", "promessa base jovem jovens garoto futuro talento"],
  ["Como está a folha?", "folha salario salarios gasto financas pagamento"], ["Como está o treino?", "treino treinar treinamento sessao semana"], ["O que falta fazer?", "falta fazer pendente tarefa pendencia"], ["Quem é o artilheiro do time?", "artilheiro gols marcou goleador"],
  ["Como está a tabela?", "tabela classificacao campeonato pontos lider colocacao"], ["Quem precisa de minutos?", "minutos rodizio ritmo jogando pouco encostado"], ["Compara meu time com o deles", "compara comparacao comparar times melhor"],
  ["Qual tom usar na preleção?", "prelecao palestra conversa motivar discurso vestiario"], ["Como está a sequência de jogos?", "sequencia calendario proximos jogos agenda"], ["Quem pode valorizar?", "valorizar lucro revender investimento aposta"],
];
const AN_WEAK = new Set("jogo time jogar jogando melhor proximo eles quem como qual esta para pouco geral semana".split(" "));
function anGuess(t) {
  const ws = [...new Set(t.split(" ").filter(w => w.length >= 4))], st = w => w.length >= 6 ? w.slice(0, Math.max(5, w.length - 2)) : w;
  const same = (a, b) => a === b || st(a) === st(b) || (a.length >= 6 && b.length >= 6 && a[0] === b[0] && anLev1(a, b));
  return AN_LIKE.map(([q, k]) => { const K = k.split(" "); return { q, v: ws.reduce((x, w) => x + (K.some(y => same(w, y)) ? (AN_WEAK.has(w) ? .4 : 1) : 0), 0) }; }).filter(x => x.v >= 1).sort((a, b) => b.v - a.v).slice(0, 3);
}
function anMiss(t) {
  const G = anGuess(t), sure = G[0] && G[0].v >= 2 && (!G[1] || G[0].v - G[1].v >= .9);
  if (sure) { const A = anAnswer(G[0].q); if (!A.miss) return { ...A, sub: `Entendi como: ${G[0].q} ${A.sub || ""}`.trim() }; }
  if (G.length) return { say: `Não entendi bem. Você quis dizer: ${lcFirst(G[0].q)}`, ctx: { ...(AN.ctx || {}), maybe: G[0].q }, chips: G.map(x => x.q), ask: true };
  return { say: "Não entendi essa. Pergunte do time, do próximo jogo, de reforço, escalação, contratos ou treino.", miss: true, chips: AN_ASK };
}
