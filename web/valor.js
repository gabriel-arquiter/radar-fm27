// ===== Compre barato, venda caro =====
// Compre: jovens que já jogam como titulares caros, mas custam como reservas. O preço de quem rende igual é o
// salário mediano dos estabelecidos (24 a 29 anos) com o mesmo índice, na mesma posição e na mesma liga: o FM
// paga pela liga, então a comparação fica dentro dela. (O valor de mercado só aparece para quem o olheiro viu;
// o salário quase todo mundo tem.) Quando o jovem renovar ou for vendido, vai custar perto disso.
// Venda: quem vai perder valor (idade, contrato acabando) e já tem substituto no elenco ou na base.

const VL_DROP = [[27, 0], [28, .1], [29, .15], [30, .2], [32, .3], [99, .4]];   // queda provável do valor em 12 meses, pela idade

// salário mediano por liga e faixa de índice (10 pontos), na posição, entre os estabelecidos
const vlBin = p => `${divKey(p)}|${Math.floor(p.score / 10)}`;
function vlFair(g) {
  S._vlFair = S._vlFair && S._vlFair.at === S.loadedAt ? S._vlFair : { at: S.loadedAt, by: {} };
  if (S._vlFair.by[g]) return S._vlFair.by[g];
  const bins = {};
  for (const p of scoreGroup(g, 900, true)) {
    if (!(p.wage > 0) || p.age == null || p.age < 24 || p.age > 29 || !p.club) continue;
    const b = vlBin(p); (bins[b] = bins[b] || []).push(p.wage);
  }
  const med = {}; for (const [b, a] of Object.entries(bins)) if (a.length >= 4) { a.sort((x, y) => x - y); med[b] = a[Math.floor(a.length / 2)]; }
  return S._vlFair.by[g] = med;
}
const vlUp = up => up >= 10 ? "10×+" : `${nf(up, 1)}×`;

function vlBuy(max = 6) {
  if (!S.players.length) return [];
  const sq = S.squad || [], cap = Math.max(...sq.map(p => p.wage || 0), 1);
  const reach = Math.max(...sq.map(p => p.val || 0), 1) * 3;   // até 3× o jogador mais valioso do seu elenco
  const out = [];
  for (const g of GROUP_ORDER) {
    const fair = vlFair(g);
    for (const p of scoreGroup(g, 900, true)) {
      if (p.mine || (p.age ?? 99) > 23 || p.score < 62 || !(p.wage > 0) || p.wage > cap * 1.5 || !p.club) continue;
      if (p.val > reach) continue;
      // liga em que quem rende igual ganha até 2× o seu maior salário: dá para pagar depois que ele subir
      const f = fair[vlBin(p)]; if (!f || f > cap * 2) continue;
      const up = f / p.wage; if (up < 2) continue;
      out.push({ p, g, fair: f, up, rank: Math.min(up, 8) * p.score * (p.age <= 21 ? 1.15 : 1) });
    }
  }
  const per = {};
  return out.sort((a, b) => b.rank - a.rank).filter(x => (per[x.g] = (per[x.g] || 0) + 1) <= 2).slice(0, max);
}

function vlSell(max = 5) {
  const sq = squadPrepared(); if (!sq.length) return [];
  const m12 = plusMonths(gameDay(), 12), m6 = plusMonths(gameDay(), 6);
  let yt = []; try { yt = (typeof bsData === "function" ? bsData().rows : []); } catch { }
  const out = [];
  for (const p of sq) {
    // até 27 anos com contrato acabando, a conta é renovar (Folha e contratos), não vender
    if (!(p.val > 0) || p.age == null || p.age < 28) continue;
    const g = p.group, lv = p._lv[g]; if (lv == null) continue;
    const ageDrop = VL_DROP.find(([a]) => p.age <= a)[1], end = p.end || parseDate(p.contractEnd);
    const short = end && end <= m12, free = end && end <= m6;
    const drop = Math.min(.9, ageDrop + (short ? .3 : 0));
    if (drop < .15) continue;
    // substituto: alguém do elenco (ou um jovem projetado) com nível parecido na mesma posição
    const mates = sq.filter(q => q !== p && q.group === g && (q._lv[g] ?? 0) >= lv - .8).sort((a, b) => (b._lv[g] ?? 0) - (a._lv[g] ?? 0));
    const kid = yt.find(r => r.p !== p && r.g === g && r.p12 >= lv - .5);
    const sub = mates[0] ? { p: mates[0], lv: mates[0]._lv[g], why: "já no elenco" } : kid ? { p: kid.p, lv: kid.p12, why: "jovem que chega lá em 12 meses" } : null;
    if (!sub) continue;
    out.push({ p, g, lv, drop, free, short, sub, later: p.val * (1 - drop), rank: p.val * drop });
  }
  return out.sort((a, b) => b.rank - a.rank).slice(0, max);
}

function vlCard() {
  let B = [], V = []; try { B = vlBuy(); } catch (e) { console.warn("compre", e); } try { V = vlSell(); } catch (e) { console.warn("venda", e); }
  if (!B.length && !V.length) return "";
  const buy = B.map(({ p, g, fair, up }) => `<button class="op-r" data-open="${p.idx}">${face(p, "sm")}
    <span class="op-n"><b>${esc(p.name)}</b><small>${crest(p.clubUid, "xs")}${esc(p.club || "Sem clube")} · ${p.age} anos · ${esc((PROFILES[g] || {}).short || g)}</small><small class="op-w">Ganha ${money(p.wage)}; quem rende igual na liga dele ganha ${money(fair)}${p.val > 0 ? ` · valor ${moneyAmt(p.val)}` : ""}</small></span>
    <span class="op-t"><span class="why pro">${vlUp(up)}</span><small>de margem</small></span>
    <span class="score-pill">${Math.round(p.score)}</span></button>`).join("");
  const sell = V.map(({ p, g, lv, drop, free, short, sub, later }) => `<button class="op-r" data-open="${p.idx}">${face(p, "sm")}
    <span class="op-n"><b>${esc(p.name)}</b><small>${p.age} anos · ${esc((PROFILES[g] || {}).short || g)} · nível ${lvText(lv)}${short ? ` · contrato até ${esc(p.contractEnd || "")}` : ""}</small>
      <small class="op-w">Vale ${moneyAmt(p.val)} hoje; em 12 meses ~${moneyAmt(later)}${free ? ", e sai de graça se não renovar" : ""}. No lugar: ${esc(shortName(sub.p.name))} (${lvText(sub.lv)}, ${sub.why}).</small></span>
    <span class="op-t"><span class="why con">−${Math.round(100 * drop)}%</span><small>em 12 meses</small></span></button>`).join("");
  const c1 = `<div class="card-plain op" data-fit="2" data-fit-item=".op-r"><div class="xi-top"><h2 class="card-title">Compre barato</h2><span class="muted">até 23 anos · rendem como titulares caros</span></div>
    ${buy || `<p class="muted">Nenhum jovem barato rendendo acima do preço agora.</p>`}
    <p class="note">Margem = salário de quem rende igual na mesma posição e liga (24 a 29 anos) ÷ salário dele. Compre antes da renovação dele, que encarece. No FM: ficha do jogador → Transferência → Fazer proposta.</p></div>`;
  const c2 = `<div class="card-plain op" data-fit="2" data-fit-item=".op-r"><div class="xi-top"><h2 class="card-title">Venda caro</h2><span class="muted">perdem valor e já têm substituto</span></div>
    ${sell || `<p class="muted">Ninguém do elenco perdendo valor com substituto pronto.</p>`}
    <p class="note">Queda estimada pela idade (a partir dos 28) e pelo contrato (último ano derruba o preço). No FM: ficha do jogador → Transferência → Colocar na lista de transferências.</p></div>`;
  return pair(c1, B.length, c2, V.length);
}

function vlLances() {
  const L = []; let B = [], V = [];
  try { B = vlBuy(1); V = vlSell(1); } catch { return L; }
  if (B[0]) L.push({ k: "Compre barato", tone: "pro", n: vlUp(B[0].up), v: esc(B[0].p.name), why: `${B[0].p.age} anos, índice ${Math.round(B[0].p.score)}: ganha ${money(B[0].p.wage)} e rende como quem ganha ${money(B[0].fair)}.`, fm: "ficha do jogador → Transferência → Fazer proposta", open: B[0].p.idx });
  if (V[0]) L.push({ k: "Venda caro", tone: "warn", n: `−${Math.round(100 * V[0].drop)}%`, v: esc(V[0].p.name), why: `Vale ${moneyAmt(V[0].p.val)} hoje e perde valor em 12 meses. ${esc(shortName(V[0].sub.p.name))} assume a vaga.`, fm: "ficha do jogador → Transferência → Colocar na lista de transferências", open: V[0].p.idx });
  return L;
}
