// ---------- Ao vivo: ajuda durante a partida ----------
// O Radar lê o jogo a cada 2 s enquanto o FM está numa partida (/api/live): placar, tempo, e por jogador
// condição, nota, moral, cartões, lesão e o comentário de desempenho do FM. Aqui vira painel e recomendações.

const liveMin = t => { const m = /^(\d+):/.exec(String(t || "")); return m ? +m[1] : 0; };
const LV_PERIOD = { FirstHalf: "1º tempo", HalfTime: "Intervalo", SecondHalf: "2º tempo", FullTime: "Fim de jogo", ExtraTimeFirstHalf: "Prorrogação", ExtraTimeHalfTime: "Intervalo da prorrogação", ExtraTimeSecondHalf: "Prorrogação", Penalties: "Pênaltis" };
const lvCondColor = c => c == null ? "var(--line-2)" : c >= 75 ? "var(--green)" : c >= 62 ? "var(--lime)" : c >= 52 ? "var(--amber)" : "var(--red)";
const lvRatColor = r => !r ? "var(--line-2)" : r >= 7.2 ? "var(--green)" : r >= 6.8 ? "var(--lime)" : r >= 6.4 ? "var(--amber)" : "var(--red)";
const lvSum = (l, k) => Math.round(100 * l.reduce((a, p) => a + (+p[k] || 0), 0)) / 100;

// jogador do elenco (seu ou do adversário lido pelo Radar) pelo id do FM
function livePerson(uid, mine) {
  const pool = mine ? (S.squad || []) : (S.oppRaw || []);
  return pool.find(p => +p.uid === +uid) || null;
}
function liveSides(L) {
  const homeMine = L.isHomeTeamHuman !== false;
  const me = homeMine ? L.home || [] : L.away || [], them = homeMine ? L.away || [] : L.home || [];
  const enrich = (l, mine) => l.map(p => { const sq = livePerson(p.uid, mine); return { ...p, sq, g: sq ? (sq.group || groupOf(sq.pos)) : null, onPitch: p.tsi != null ? p.tsi >= 0 && p.tsi <= 10 && !p.red : (p.sub === false && !p.subbedOff),
    cameOn: p.subOn || p.inc === 1 ? (p.incMin || p.on || null) : null, wentOff: p.tsi === -1 && p.inc === 2 ? (p.incMin || null) : null }; });
  return { homeMine, me: enrich(me, true), them: enrich(them, false) };
}

// Recomendações do momento, da mais urgente para a menos
function liveTips(L) {
  const { homeMine, me, them } = liveSides(L), out = [];
  const min = liveMin(L.matchTime), period = L.matchStatePeriod || "";
  const gf = homeMine ? L.matchHomeScore : L.matchAwayScore, ga = homeMine ? L.matchAwayScore : L.matchHomeScore, diff = (gf ?? 0) - (ga ?? 0);
  const pitch = me.filter(p => p.onPitch), bench = me.filter(p => !p.onPitch && !p.cameOn && !p.wentOff && !p.red);
  const nm = p => esc(shortName(p.name));
  const subFor = p => {
    if (!p.g) return null;
    return bench.filter(b => b.sq && (b.g === p.g || (NEAR[p.g] || []).includes(b.g)))
      .map(b => ({ b, lv: roleLevel(b.sq, p.g) ?? 0 })).sort((a, z) => z.lv - a.lv)[0] || null;
  };
  const subTxt = p => { const s = subFor(p); return s ? ` Quem entra: <b>${esc(shortName(s.b.name))}</b> (nível ${lvText(s.lv)} na posição, condição ${Math.round(s.b.cond ?? 100)}%).` : " Não há reserva da mesma posição no banco."; };
  const used = me.filter(p => p.cameOn).length;
  // fim de jogo: no lugar das dicas do momento, o resumo e o que fazer depois
  if (period === "FullTime" || L.ended) {
    const mx = lvSum(me, "xg"), ox = lvSum(them, "xg"), ms = lvSum(me, "shots"), mot = lvSum(me, "sot"), os = lvSum(them, "shots");
    const played = me.filter(p => p.onPitch || p.wentOff).filter(p => p.rating), rated = played.slice().sort((a, b) => b.rating - a.rating);
    const scorers = me.filter(p => p.goals > 0).map(p => `${nm(p)}${p.goals > 1 ? ` (${p.goals})` : ""}`);
    const res = diff > 0 ? "Vitória" : diff < 0 ? "Derrota" : "Empate";
    const gk = them.find(p => p.g === "GOL") || them[0];
    const why = ms && mot / ms >= 0.4 ? `pontaria houve (${mot} no alvo em ${ms} finalizações): parou no goleiro deles${gk && gk.rating ? `, ${nm(gk)} (nota ${nf(gk.rating, 1)})` : ""}` : `faltou pontaria (${mot} no alvo em ${ms} finalizações)`;
    const luck = diff < 0 && mx > ox + 0.3 ? `Você criou mais (xG ${nf(mx, 2)} × ${nf(ox, 2)}) e perdeu: ${why}. O plano de jogo funcionou.` : diff > 0 && ox > mx + 0.3 ? `Vitória com o adversário criando mais (xG ${nf(ox, 2)} × ${nf(mx, 2)}): ajuste a defesa antes do próximo jogo.` : `xG ${nf(mx, 2)} × ${nf(ox, 2)}, finalizações ${ms} × ${os}: o placar acompanhou o que cada time criou.`;
    out.push({ k: diff > 0 ? "ok" : diff < 0 ? "risk" : "nt", t: `${res}: ${gf ?? 0}×${ga ?? 0}`, d: `${luck}${scorers.length ? ` Gols: ${scorers.join(", ")}.` : ""}` });
    if (rated.length) out.push({ k: "nt", t: `Melhor: ${nm(rated[0])} (${nf(rated[0].rating, 1)})`, d: `Abaixo: ${rated.slice(-3).reverse().map(p => `${nm(p)} (${nf(p.rating, 1)})`).join(", ")}.` });
    const tiredEnd = me.filter(p => (p.onPitch || p.wentOff) && (p.cond ?? 100) < 70).sort((a, b) => a.cond - b.cond);
    if (tiredEnd.length) out.push({ k: "warn", t: `${tiredEnd.length} terminaram abaixo de 70%`, d: `${tiredEnd.map(p => `${nm(p)} ${Math.round(p.cond)}%`).join(", ")}. Amanhã é dia de Recuperação: o Radar já monta isso na aba Treino.` });
    const booked = me.filter(p => p.yellow || p.red);
    if (booked.length) out.push({ k: "nt", t: `Cartões: ${booked.length}`, d: `${booked.map(p => `${nm(p)}${p.red ? " (vermelho)" : ""}`).join(", ")}. Em jogo oficial, confira suspensões antes da próxima escalação.` });
    out.push({ k: "nt", t: "Análise completa em Partidas", d: "Mapa de finalizações, rede de passes e posições médias ficam na aba Partidas assim que você sair da partida no FM." });
    return out;
  }
  // lesão
  for (const p of pitch) if (p.injury) out.push({ k: "risk", t: `${nm(p)} se machucou`, d: `Tire agora para não agravar a lesão.${subTxt(p)}` });
  // condição física
  for (const p of pitch.slice().sort((a, b) => (a.cond ?? 100) - (b.cond ?? 100))) {
    const c = p.cond ?? 100;
    if (c < 55) out.push({ k: "risk", t: `${nm(p)} está esgotado (${Math.round(c)}%)`, d: `Abaixo de 55% o rendimento despenca e o risco de lesão sobe.${subTxt(p)}` });
    else if (c < 65 && min >= 55) out.push({ k: "warn", t: `${nm(p)} cansando (${Math.round(c)}%)`, d: `Prepare a troca para os próximos minutos.${subTxt(p)}` });
  }
  // cartão amarelo em quem faz falta / defende
  for (const p of pitch) if (p.yellow && !p.red && ["ZAG", "LAT", "VOL"].includes(p.g)) out.push({ k: "warn", t: `${nm(p)} tem amarelo`, d: `Defensor amarelado corre risco de expulsão: peça desarmes menos duros (instrução individual) ou troque no intervalo.${subTxt(p)}` });
  for (const p of pitch) if (p.yellow && !p.red && !["ZAG", "LAT", "VOL"].includes(p.g)) out.push({ k: "nt", t: `${nm(p)} tem amarelo`, d: "Menos risco que um defensor, mas evite que ele pressione com falta: se estiver cansado no 2º tempo, é o primeiro a sair." });
  // jogo ruim
  if (min >= 30) for (const p of pitch) if (p.rating && p.rating < 6.3) out.push({ k: "warn", t: `${nm(p)} mal no jogo (nota ${nf(p.rating, 1)})`, d: `${esc(p.perf || "")} ${min >= 55 ? "Já vale trocar." : "Se não melhorar até o intervalo, troque."}` });
  // placar e tempo
  const myXg = lvSum(me, "xg"), opXg = lvSum(them, "xg");
  if (period === "HalfTime") {
    const rated = pitch.filter(p => p.rating).sort((a, b) => b.rating - a.rating), best = rated[0], worst = rated.slice(-2).reverse().filter(p => p.rating < 6.75);
    const low = pitch.slice().sort((a, b) => (a.cond ?? 100) - (b.cond ?? 100)).slice(0, 2);
    const myS = lvSum(me, "shots"), opS = lvSum(them, "shots");
    const talk = diff > 0 ? "Tom de cobrança leve: peça concentração para não relaxar." : diff < 0 ? (myXg >= opXg ? "Tom de incentivo: o time cria mais e o gol vem." : "Tom de cobrança: o adversário está melhor, peça mais.") : myXg > opXg + 0.2 ? "Tom de incentivo: o empate está barato para eles, o time está melhor." : opXg > myXg + 0.2 ? "Tom de cobrança: eles criaram mais, peça mais intensidade." : "Tom calmo: jogo parelho, mantenha o plano.";
    out.push({ k: "nt", t: `Intervalo: ${gf ?? 0}×${ga ?? 0}, xG ${nf(myXg, 2)} × ${nf(opXg, 2)}`, d: `Finalizações ${myS} × ${opS}. Preleção: ${talk}${best ? ` Melhor em campo: ${nm(best)} (${nf(best.rating, 1)}).` : ""}${worst.length ? ` Abaixo: ${worst.map(p => `${nm(p)} (${nf(p.rating, 1)}${p.yellow ? ", amarelado" : ""})`).join(", ")}.` : ""} Mais gastos para o 2º tempo: ${low.map(p => `${nm(p)} ${Math.round(p.cond)}%`).join(", ")}.` });
  }
  if (diff < 0 && min >= 60) out.push({ k: "warn", t: `Perdendo aos ${min}'`, d: `Suba a mentalidade e troque um defensivo por um atacante${bench.some(b => b.g === "CA" || b.g === "PON") ? ` (no banco: ${bench.filter(b => b.g === "CA" || b.g === "PON").map(nm).join(", ")})` : ""}.` });
  if (diff === 1 && min >= 75) out.push({ k: "nt", t: `Segurando o ${gf}x${ga} aos ${min}'`, d: "Mentalidade mais cautelosa, mais tempo de posse e troque atacantes cansados por jogadores de marcação." });
  if (opXg - myXg >= 0.6 && min >= 20) out.push({ k: "warn", t: `Adversário criando mais (xG ${nf(opXg, 2)} × ${nf(myXg, 2)})`, d: "Baixe a linha de pressão ou reforce o meio com um volante; confira quem deles mais finaliza abaixo." });
  else if (myXg - opXg >= 0.6 && diff <= 0 && min >= 25) out.push({ k: "ok", t: `Você cria mais (xG ${nf(myXg, 2)} × ${nf(opXg, 2)})`, d: "O gol tende a sair: mantenha o plano, sem desmontar o time." });
  // adversário: quem é perigoso e onde atacar
  const danger = them.filter(p => p.onPitch).sort((a, b) => ((b.xg || 0) * 3 + (b.kp || 0) + (b.rating || 0) / 3) - ((a.xg || 0) * 3 + (a.kp || 0) + (a.rating || 0) / 3))[0];
  if (danger && min >= 15 && ((danger.xg || 0) > 0.2 || (danger.kp || 0) >= 2 || (danger.rating || 0) >= 7.3)) out.push({ k: "nt", t: `Perigo deles: ${nm(danger)}`, d: `Nota ${nf(danger.rating, 1)}, xG ${nf(danger.xg || 0, 2)}, ${danger.kp || 0} passes decisivos. Marcação individual nele (Instruções de Adversário) ou mais pressão.` });
  const tired = them.filter(p => p.onPitch && (p.cond ?? 100) < 66 && ["ZAG", "LAT", "VOL"].includes(p.g));
  for (const p of tired.slice(0, 2)) out.push({ k: "ok", t: `${nm(p)} deles está cansado (${Math.round(p.cond)}%)`, d: `${esc((PROFILES[p.g] || {}).name || "Defensor")} sem fôlego: ataque por esse setor com drible e velocidade, e troque o seu ponta por alguém descansado se precisar.` });
  const booked = them.filter(p => p.onPitch && p.yellow && ["ZAG", "LAT", "VOL"].includes(p.g));
  for (const p of booked.slice(0, 2)) out.push({ k: "ok", t: `${nm(p)} deles tem amarelo`, d: "Mande o seu jogador mais driblador para cima dele: ele não pode chegar forte." });
  const order = { risk: 0, warn: 1, nt: 2, ok: 3 };
  return out.sort((a, b) => order[a.k] - order[b.k]);
}

function pageLive() {
  const L = S.live || {};
  if (!S.live && S.status && S.status.live) { getJson("/api/live").then(d => { S.live = d; if (S.page === "aovivo") render(); }).catch(() => {}); return `<section class="hero"><div>${hero("aovivo", "")}</div></section>${stateCard("Carregando o jogo…", "Lendo placar, tempo e jogadores no FM.")}`; }
  if (!L.live && !L.ended) return `<section class="hero"><div>${hero("aovivo", "Quando você estiver numa partida no FM, esta tela mostra o jogo ao vivo e o que fazer: trocas, cartões, cansaço e o perigo do adversário.")}</div></section>
    ${stateCard("Nenhum jogo agora", "Comece uma partida no FM (oficial ou amistoso). O Radar percebe sozinho e esta tela passa a atualizar a cada 2 segundos.")}`;
  const { homeMine, me, them } = liveSides(L);
  const hUid = L["homeTeam.UniqueId"], aUid = L["awayTeam.UniqueId"];
  const H = homeMine ? me : them, A = homeMine ? them : me;
  const stat = (lab, h, a, fmt = v => v) => { const t = (+h || 0) + (+a || 0); return `<div class="lv-st"><b>${fmt(h)}</b><span><i style="width:${t ? (100 * (+h || 0) / t).toFixed(0) : 50}%"></i></span><small>${lab}</small><span class="r"><i style="width:${t ? (100 * (+a || 0) / t).toFixed(0) : 50}%"></i></span><b>${fmt(a)}</b></div>`; };
  const score = `<div class="lv-score card-plain">
    <div class="lv-team">${hUid ? crest(hUid) : ""}<b>${esc(L.matchHomeTeamName || "")}</b></div>
    <div class="lv-mid"><div class="lv-num">${L.matchHomeScore ?? 0}<span>×</span>${L.matchAwayScore ?? 0}</div>
      <div class="lv-clock">${L.ended ? "Fim de jogo" : `<i class="lv-dot"></i>${esc(L.matchTime || "")} · ${esc(LV_PERIOD[L.matchStatePeriod] || L.matchStatePeriod || "")}`}</div>
      <small class="muted">${esc(L["competition.Name"] || "")}</small></div>
    <div class="lv-team r">${aUid ? crest(aUid) : ""}<b>${esc(L.matchAwayTeamName || "")}</b></div>
    <div class="lv-stats">${stat("xG", lvSum(H, "xg"), lvSum(A, "xg"), v => nf(v, 2))}${stat("Finalizações", lvSum(H, "shots"), lvSum(A, "shots"))}${stat("No alvo", lvSum(H, "sot"), lvSum(A, "sot"))}${stat("Passes decisivos", lvSum(H, "kp"), lvSum(A, "kp"))}${stat("Desarmes", lvSum(H, "tackles"), lvSum(A, "tackles"))}</div></div>`;
  const tips = liveTips(L);
  const tipsHtml = `<div class="card-plain lv-tips"><h2 class="card-title">${L.matchStatePeriod === "FullTime" || L.ended ? "Resumo do jogo" : "O que fazer agora"}</h2>${tips.length ? tips.map(i => `<div class="ti ${i.k}"><b>${i.t}</b><p>${i.d}</p></div>`).join("") : `<div class="ti ok"><b>Tudo sob controle</b><p>Ninguém cansado, sem cartões perigosos e o jogo equilibrado. O Radar avisa aqui quando algo mudar.</p></div>`}</div>`;
  const row = (p, mine) => `<div class="lv-r${p.onPitch ? "" : " bench"}">
      <span class="lv-n">${p.sq ? `<button class="md-p" data-open="${p.sq.idx}">${face(p.sq, "xs")}<span>${esc(shortName(p.name))}</span></button>` : `<span class="md-p"><span>${esc(shortName(p.name))}</span></span>`}
        ${p.yellow ? `<i class="lvcard y" title="Amarelo"></i>` : ""}${p.red ? `<i class="lvcard r" title="Vermelho"></i>` : ""}${p.injury ? `<i class="inj" title="Lesionado">+</i>` : ""}${p.cameOn ? `<small class="lv-in">▲ entrou ${p.cameOn}'</small>` : ""}${p.wentOff ? `<small class="lv-out">▼ saiu ${p.wentOff}'</small>` : ""}</span>
      <span class="lv-c" title="Condição"><i style="width:${Math.max(0, Math.min(100, p.cond ?? 0))}%;background:${lvCondColor(p.cond)}"></i><b>${p.cond != null ? Math.round(p.cond) + "%" : "–"}</b></span>
      <span class="lv-rt" style="--c:${lvRatColor(p.onPitch || p.wentOff ? p.rating : 0)}">${(p.onPitch || p.wentOff) && p.rating ? nf(p.rating, 1) : "–"}</span>
      <span class="lv-p muted">${p.onPitch || p.wentOff ? esc(p.perf && p.perf !== "-" ? p.perf : "") : "no banco"}${p.xg ? ` · xG ${nf(p.xg, 2)}` : ""}${p.kp ? ` · ${p.kp} passes decisivos` : ""}</span></div>`;
  const table = (l, mine, title) => `<div class="card-plain lv-tab"><h2 class="card-title">${title}</h2>
    <div class="lv-h"><span>Jogador</span><span>Condição</span><span>Nota</span><span>Desempenho</span></div>
    ${l.filter(p => p.onPitch).map(p => row(p, mine)).join("")}${l.filter(p => !p.onPitch).map(p => row(p, mine)).join("")}</div>`;
  return `<section class="hero"><div>${hero("aovivo", `${L.ended ? "Jogo encerrado" : "Atualiza a cada 2 segundos"}: condição, nota e o comentário do FM para cada jogador, e as trocas que o momento pede.`)}</div></section>
    ${score}
    <div class="lv-grid">${tipsHtml}${table(me, true, "Seu time")}</div>
    ${table(them, false, `${esc(homeMine ? L.matchAwayTeamName || "Adversário" : L.matchHomeTeamName || "Adversário")}`)}`;
}
