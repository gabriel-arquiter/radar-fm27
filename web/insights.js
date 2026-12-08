// ---------- Ao vivo: auxiliar técnico e analista de desempenho ----------
// Leituras do jogo que o FM não entrega prontas, sempre com a ação no FM e os números que a sustentam.
// Auxiliar: gente e momento (fôlego, trocas, quem entrou, cartões, poupar). Analista: os números (de onde vêm as
// chances, qualidade dos chutes, quem arma o jogo deles, perdas de bola). Cada leitura tem um id: avisa uma vez por jogo.
// Posição média: ax em metros a partir do centro, positivo = direita de quem ataca (a direita deles é a sua esquerda).

const INS_SIDE = p => p.ax == null ? null : p.ax > 6 ? "d" : p.ax < -6 ? "e" : "m";
const insMed = l => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const insAvg = (l, k) => l.length ? l.reduce((a, p) => a + (+p[k] || 0), 0) / l.length : 0;
const insPl = (n, a, b) => `${n} ${n === 1 ? a : b}`;

function liveInsights(M) {
  const out = [], { min, diff, pitch, w10, gf, ga } = M;
  if (M.ft || M.hist.length < 3) return out;
  const add = (id, by, score, tone, title, how, why, n, side) => out.push({ id, by, score, tone, title, how, why, n, side });
  const AN = "Analista", AU = "Auxiliar";
  const op = M.them.filter(t => t.onPitch), opL = op.filter(t => t.tsi !== 0 && t.g !== "GOL"), meL = pitch.filter(p => p.tsi !== 0 && p.g !== "GOL");
  const mySh = lvSum(M.me, "shots"), opSh = lvSum(M.them, "shots"), mySot = lvSum(M.me, "sot"), mx = M.myXg, ox = M.opXg, nums = `xG ${x2(mx)} × ${x2(ox)}, finalizações ${mySh} × ${opSh}`;
  const prod = p => (p.xg || 0) * 3 + (p.kp || 0) * 0.5 + (p.chances || 0) * 0.5;
  const sides = l => { const r = { e: 0, m: 0, d: 0, t: 0 }; for (const p of l) { const s = INS_SIDE(p); if (s) { r[s] += prod(p); r.t += prod(p); } } return r; };
  const by = (l, s) => l.filter(p => INS_SIDE(p) === s).sort((a, b) => prod(b) - prod(a));

  // ---- Analista: leitura dos primeiros 15 minutos ----
  if (min >= 15 && min <= 24) {
    const top = mx - ox >= 0.15 || (mySh - opSh >= 3 && mx >= ox) ? 1 : ox - mx >= 0.15 || (opSh - mySh >= 3 && ox >= mx) ? -1 : 0;
    add("leitura15", AN, 46, top > 0 ? "ok" : top < 0 ? "warn" : "nt", top > 0 ? "Começo seu" : top < 0 ? "Começo deles" : "Começo equilibrado",
      top > 0 ? "Mantenha o plano" : top < 0 ? "Instruções à Equipa → Ritmo Mais Baixo até o time se assentar" : "Siga o plano e espere o jogo abrir", `${min} minutos: ${nums}.`, `${nums}.`);
  }
  // ---- Analista: de onde vêm as chances ----
  if (min >= 22) {
    const T = sides(opL), my = sides(meL);
    for (const [s, mine, txt] of [["d", "e", "sua esquerda"], ["e", "d", "sua direita"]]) if (T.t >= 2 && T[s] / T.t >= 0.5) {
      const w = by(opL, s)[0], lat = pitch.filter(p => INS_SIDE(p) === mine && LV_DEF.includes(p.g)).sort((a, b) => Math.abs(b.ax) - Math.abs(a.ax))[0];
      add(`lado-op-${M.period === "SecondHalf" ? 2 : 1}`, AN, 58, "warn", `Eles criam pela ${txt} (${Math.round(100 * T[s] / T.t)}%)`,
        `${w ? `Tácticas → Adversário → ${lvName(w)}: Pressionar sempre` : "Feche esse lado"}${lat ? `; ${lvName(lat)}: Correr Menos Riscos` : ""}`, `Parte do perigo deles que nasce nesse lado${w ? `: ${lvName(w)} tem ${insPl(w.kp || 0, "passe decisivo", "passes decisivos")} e xG ${x2(w.xg || 0)}` : ""}.`);
    }
    // um conselho de lado por tempo; se ele muda no segundo, diz que mudou
    const half = min > 45 && M.period !== "FirstHalf" ? 2 : 1, was = S._lvFoco;
    for (const [s, adj, fm] of [["d", "direito", "Focar o Jogo pela Direita"], ["e", "esquerdo", "Focar o Jogo pela Esquerda"]]) if (my.t >= 2.5 && my[s] / my.t >= 0.55 && !(half === 2 && diff >= 2)) {
      const w = by(meL, s).slice(0, 2).map(lvName).join(" e "), turn = half === 2 && was && was !== s;
      add(turn ? "foco-2" : "foco", AN, 49, "ok", `${turn ? "Mudou: agora rende" : "Rende mais"} o lado ${adj} (${Math.round(100 * my[s] / my.t)}%)`, `Instruções à Equipa → ${fm}`, `Mais da metade do que você criou saiu por ali${w ? `, com ${w}` : ""}.`, w ? `Com ${w}.` : "", s);
    }
  }
  // ---- Analista: qualidade dos chutes ----
  if (mySh >= 7 && mx / mySh < 0.065) {
    const far = meL.filter(p => p.shots >= 2 && (p.xg || 0) / p.shots < 0.06).sort((a, b) => b.shots - a.shots).slice(0, 2).map(lvName).join(" e ");
    add("chute-longe", AN, 56, "warn", "Chutes ruins demais", `${far ? `Instruções de Jogador de ${far} → Remates: Rematar Menos` : "Instruções de Jogador → Remates: Rematar Menos para quem chuta de longe"}`, `${mySh} finalizações valem só ${x2(mx)} de xG (${x2(mx / mySh)} cada uma). Vale entrar mais na área.`);
  }
  if (opSh >= 7 && ox / opSh < 0.06) add("op-longe", AN, 40, "ok", "Eles só chutam de longe", "Não mexa na defesa", `${opSh} finalizações deles somam ${x2(ox)} de xG: sua área está protegida.`);
  if (min >= 30 && mySot >= 4 && mx - gf >= 0.8 && mx / mySh >= 0.065) add("falta-entrar", AN, 47, "ok", "Falta a bola entrar", "Não mude o plano; grito Encorajar", `Você criou para ${x2(mx)} gols e fez ${gf}: ${mySot} no alvo. O caminho está certo.`);
  if (ga - ox >= 0.8) add("op-eficaz", AN, 45, "nt", "Placar pior que o jogo", "Não desmonte o time por causa do placar", `Eles fizeram ${ga} com ${x2(ox)} de xG. O que eles criam não sustenta esse ritmo.`);
  for (const p of meL) if (p.shots >= 3 && (p.xg || 0) >= 0.6 && !p.goals) { const sw = min >= 60 ? lvSwap(M, p) : null; add(`perdeu-${p.uid}`, AN, 44, "nt", `${lvName(p)} não converte`, sw ? sw.how : "Mantenha: ele está chegando nas chances", `${p.shots} finalizações, xG ${x2(p.xg)} e nenhum gol.${sw ? ` Opção: ${sw.who}.` : ""}`); }
  // ---- Analista: bola ----
  const lost = insMed(meL.map(p => p.lost || 0));
  const lp = meL.filter(p => p.lost >= 8 && p.lost >= lost * 2).sort((a, b) => b.lost - a.lost)[0];
  if (lp) add(`perdas-${lp.uid}`, AN, 53, "warn", `${lvName(lp)} perdeu ${lp.lost} bolas`, `Instruções de Jogador de ${lvName(lp)} → Passe Mais Curto e Correr Menos Riscos`, `O dobro do normal do time (${lost}). Cada perda vira contra-ataque.`);
  const pa = meL.reduce((a, p) => a + (p.passes || 0), 0), pc = pa ? meL.reduce((a, p) => a + (p.passes || 0) * (p.passPct || 0), 0) / pa : 0;
  if (min >= 25 && pa >= 60 && pc < 72) add("passes", AN, 51, "warn", `Só ${Math.round(pc)}% de passes certos`, "Instruções à Equipa → Passe Mais Curto", `${pa} passes tentados. O time devolve a bola rápido demais e corre atrás dela.`);
  const oMed = insMed(opL.map(t => t.passes || 0)), hub = opL.filter(t => !["ZAG"].includes(t.g) && t.passes >= 20 && t.passes >= oMed * 1.45 && t.passPct >= 84).sort((a, b) => b.passes - a.passes)[0];
  if (min >= 25 && hub) add("cerebro", AN, 52, "warn", `O jogo deles passa por ${lvName(hub)}`, `Tácticas → Adversário → ${lvName(hub)}: Pressionar sempre`, `${hub.passes} passes com ${Math.round(hub.passPct)}% de acerto; a média do time deles é ${oMed}.`, `${hub.passes} passes, ${Math.round(hub.passPct)}% certos.`);
  // defensor deles que erra passe sob pressão
  const weak = min >= 20 && opL.filter(t => ["ZAG", "LAT"].includes(t.g) && t.passes >= 10 && t.passPct <= 65).sort((a, b) => a.passPct - b.passPct)[0];
  if (weak) add("elo-fraco", AN, 51, "ok", `Pressione ${lvName(weak)}`, `Tácticas → Adversário → ${lvName(weak)}: Pressionar sempre`, `Acerta só ${Math.round(weak.passPct)}% dos ${weak.passes} passes: é por ele que a bola volta para você.`, `Ele erra ${Math.round(100 - weak.passPct)}% dos passes.`);
  const st = meL.find(p => p.g === "CA" && !p.cameOn && min >= 35 && (p.passes || 0) <= min * 0.17 && (p.shots || 0) <= 1);
  if (st) add(`isolado-${st.uid}`, AN, 54, "warn", `${lvName(st)} isolado`, "Aproxime um meia: função mais ofensiva para o médio mais próximo dele", `${insPl(st.passes || 0, "passe", "passes")} e ${insPl(st.shots || 0, "finalização", "finalizações")} em ${min} minutos: a bola não chega.`);
  const star = meL.filter(p => p.rating >= 7.5 && (p.kp || 0) + (p.chances || 0) + (p.goals || 0) >= 2 && (p.cond ?? 100) >= 65).sort((a, b) => b.rating - a.rating)[0];
  // a nota sobe com gol: serve para não mexer nele, não para mudar o lado do jogo (só na página)
  if (star && min >= 25) add("craque", AN, 34, "ok", `${lvName(star)} é o melhor em campo (${r1(star.rating)})`, "Não tire e não mude a função dele", `${[star.goals ? insPl(star.goals, "gol", "gols") : "", star.kp ? insPl(star.kp, "passe decisivo", "passes decisivos") : "", star.chances ? insPl(star.chances, "chance criada", "chances criadas") : ""].filter(Boolean).join(", ")}. É o melhor em campo do seu lado.`);
  // ---- Analista: o segundo tempo contra o primeiro ----
  if (M.period === "SecondHalf" && min >= 54 && min <= 61) {
    const h = M.hist.filter(x => x.m <= 45).pop();
    if (h) {
      const a = mx - (h[M.k + "xg"] || 0), o = ox - (h[M.o + "xg"] || 0), sa = mySh - (h[M.k + "sh"] || 0), so = opSh - (h[M.o + "sh"] || 0), t = a - o >= 0.12 ? 1 : o - a >= 0.12 ? -1 : 0;
      add("leitura55", AN, 46, t > 0 ? "ok" : t < 0 ? "warn" : "nt", t > 0 ? "Você voltou melhor" : t < 0 ? "Eles voltaram melhor" : "Volta equilibrada", t < 0 ? "Instruções à Equipa → Linha de Pressão Mais Baixa até o time se assentar" : "Mantenha o plano", `Desde o intervalo: xG ${x2(a)} × ${x2(o)}, finalizações ${sa} × ${so}.`, `xG ${x2(a)} × ${x2(o)} desde o intervalo.`);
    }
  }
  const h45 = M.hist.filter(h => h.m <= 45).pop();
  if (min >= 62 && min <= 85 && h45) {
    const m1 = (h45[M.k + "xg"] || 0) / 45, o1 = (h45[M.o + "xg"] || 0) / 45, m2 = (mx - (h45[M.k + "xg"] || 0)) / (min - 45), o2 = (ox - (h45[M.o + "xg"] || 0)) / (min - 45);
    const a = `Segundo tempo: xG ${x2(m2 * (min - 45))} × ${x2(o2 * (min - 45))}. No primeiro foi ${x2(m1 * 45)} × ${x2(o1 * 45)}.`;
    if (m1 - o1 > 0 && o2 - m2 >= 0.008) add("virou-contra", AN, 62, "warn", "O jogo virou no segundo tempo", M.canSub ? "Troque quem cansou no meio e use Linha de Pressão Mais Baixa" : "Instruções à Equipa → Linha de Pressão Mais Baixa", a, `xG ${x2(m2 * (min - 45))} × ${x2(o2 * (min - 45))} no segundo tempo.`);
    else if (o1 - m1 > 0 && m2 - o2 >= 0.008) add("virou-favor", AN, 43, "ok", "O intervalo funcionou", "Mantenha o que você mudou", a);
  }
  // ---- Auxiliar: quem entrou neles ----
  for (const t of op.filter(t => t.cameOn && min < 88 && min - t.cameOn >= 0 && min - t.cameOn <= 8)) {
    const at = t.sq ? Object.keys(INS_ATT).map(k => [k, attr(t.sq, k)]).filter(x => x[1] >= 11).sort((a, b) => b[1] - a[1]).slice(0, 2) : [];
    const fast = t.sq && Math.max(attr(t.sq, "Pace") || 0, attr(t.sq, "Acceleration") || 0) >= 13, front = ["CA", "PON", "MEI"].includes(t.g);
    add(`entrou-${t.uid}`, AU, front ? 57 : 38, front ? "warn" : "nt", `Entrou ${lvName(t)}${t.g ? ` (${(PROFILES[t.g] || {}).short || t.g})` : ""}`,
      !front ? "Troca de marcação ou de fôlego: siga o plano" : fast ? "Linha Defensiva Mais Baixa: ele ganha na corrida" : `Tácticas → Adversário → ${lvName(t)}: Marcar sempre apertadamente`,
      at.length ? `Pontos fortes: ${at.map(([k, v]) => `${INS_ATT[k]} ${Math.round(v)}`).join(" e ")}. Vem com ${Math.round(t.cond ?? 100)}% de condição.` : `Descansado (${Math.round(t.cond ?? 100)}%) contra quem corre há ${min} minutos.`);
  }
  // ---- Auxiliar: expulsões ----
  const oRed = M.them.filter(t => t.red), mRed = M.me.filter(p => p.red);
  if (oRed.length) add(`op-vermelho-${oRed.length}`, AU, 88, "ok", "Eles estão com um a menos", "Instruções à Equipa → Maior Largura e Ritmo Mais Alto", `${lvName(oRed[oRed.length - 1])} foi expulso. Abra o campo e faça eles correrem.`);
  if (mRed.length) add(`me-vermelho-${mRed.length}`, AU, 95, "risk", "Você está com um a menos", "Mentalidade Cautelosa, Mais Compacto e Contra-ataque", `${lvName(mRed[mRed.length - 1])} foi expulso. Tire um atacante e refaça a linha que ficou aberta.`);
  // ---- Auxiliar: fôlego dos dois times ----
  const mc = insAvg(meL, "cond"), oc = insAvg(opL, "cond");
  if (min >= 55 && mc - oc >= 5 && diff <= 1) add("folego-me", AU, 50, "ok", "Eles cansaram mais", "Instruções à Equipa → Ritmo Mais Alto e Linha de Pressão Mais Alta", `Condição média: ${Math.round(mc)}% sua, ${Math.round(oc)}% deles. É a hora de acelerar.`, `Condição ${Math.round(mc)}% × ${Math.round(oc)}%.`);
  if (min >= 55 && oc - mc >= 5) add("folego-op", AU, 59, "warn", "Seu time cansou mais", `Instruções à Equipa → Ritmo Mais Baixo${M.canSub ? `; troque ${meL.filter(p => !p.cameOn).sort((a, b) => (a.cond ?? 100) - (b.cond ?? 100)).slice(0, 2).map(lvName).join(" e ")}` : ""}`, `Condição média: ${Math.round(mc)}% sua, ${Math.round(oc)}% deles.`);
  const rusty = min >= 52 && min <= 75 && M.canSub ? meL.filter(p => !p.cameOn && p.sharp != null && p.sharp > 0 && p.sharp < 60).sort((a, b) => a.sharp - b.sharp)[0] : null, rs = rusty ? lvSwap(M, rusty) : null;
  if (rusty && rs) add("sem-ritmo", AU, 45, "warn", `${lvName(rusty)} sem ritmo de jogo (${Math.round(rusty.sharp)}%)`, rs.how, `Quem está sem ritmo costuma cair na reta final. Condição agora: ${Math.round(rusty.cond ?? 100)}%.`, `Condição ${Math.round(rusty.cond ?? 100)}%.`);
  const tired = meL.filter(p => (p.cond ?? 100) < 68).sort((a, b) => a.cond - b.cond);
  if (min >= 66 && M.canSub && M.used <= 1 && tired.length >= 2) add("banco", AU, 61, "warn", `${insPl(LV_SUBS - M.used, "troca parada", "trocas paradas")} no banco`, `Comece por ${tired.slice(0, 2).map(lvName).join(" e ")}`, `${tired.slice(0, 3).map(p => `${lvName(p)} ${Math.round(p.cond)}%`).join(", ")}. Perna nova decide os últimos 25 minutos.`);
  const yl = pitch.filter(p => p.yellow && !p.red);
  if (yl.length >= 3 && min < 85) add("amarelos", AU, 52, "warn", `${yl.length} amarelados em campo`, "Instruções de Jogador → Desarme: Evitar Grandes Desarmes para eles", `${yl.map(lvName).join(", ")}. Uma chegada forte e o time fica com 10.`);
  // ---- Auxiliar: placar e relógio ----
  if (diff === 0 && min >= 72 && min <= 86) {
    const go = w10.myXg - w10.opXg + (mc - oc) / 50;
    add("empate", AU, 63, go >= 0 ? "ok" : "warn", go >= 0 ? "Empate: dá para buscar" : "Empate: segure antes de buscar", go >= 0 ? "Mentalidade Positiva e um atacante descansado" : "Mentalidade Equilibrada e perna nova no meio; saia no contra-ataque", `Últimos 10': xG ${x2(w10.myXg)} × ${x2(w10.opXg)}. Condição média ${Math.round(mc)}% × ${Math.round(oc)}%.`);
  }
  if (diff >= 2 && min >= 62 && M.canSub) {
    const r = meL.filter(p => !p.cameOn).map(p => ({ p, s: lvSubFor(M, p) })).filter(x => x.s).sort((a, b) => (a.p.cond ?? 100) - (b.p.cond ?? 100)).slice(0, 2);
    if (r.length) add("poupar", AU, 55, "ok", `${gf}×${ga}: hora de poupar`, r.map(x => `${lvName(x.p)} sai, ${esc(shortName(x.s.b.name))} entra`).join("; "), `${r.map(x => `${lvName(x.p)} ${Math.round(x.p.cond ?? 100)}%`).join(", ")}. Guarde as pernas para o próximo jogo.`);
  }
  return out;
}
const INS_ATT = { Pace: "velocidade", Acceleration: "aceleração", Finishing: "finalização", Dribbling: "drible", Heading: "cabeceio", JumpingReach: "impulsão", Passing: "passe", Crossing: "cruzamento", Strength: "força", LongShots: "chute de longe", Technique: "técnica", Tackling: "desarme", Marking: "marcação", Vision: "visão de jogo" };

// Fim de jogo em um aviso: o placar contra o que cada time criou e o melhor em campo
function insFinal(M) {
  const d = M.diff, best = M.me.filter(p => p.rating).sort((a, b) => b.rating - a.rating)[0];
  const v = d > 0 && M.gf - M.myXg >= 2 ? `Aproveitamento alto: ${M.gf} gols com ${x2(M.myXg)} de xG.` : d > 0 && M.opXg > M.myXg + 0.3 ? "Venceu criando menos: ajuste a defesa." : d <= 0 && M.myXg > M.opXg + 0.3 ? "Criou mais: o plano estava certo." : "O placar acompanhou o jogo.";
  return { title: `${d > 0 ? "Vitória" : d < 0 ? "Derrota" : "Empate"}: ${M.gf}×${M.ga}`, body: `xG ${x2(M.myXg)} × ${x2(M.opXg)}. ${v}${best ? ` Melhor: ${shortName(best.name)} (${r1(best.rating)}).` : ""}`, tone: d > 0 ? "good" : d < 0 ? "bad" : "info", img: best && best.uid != null ? `face.${Math.round(best.uid)}` : "" };
}
