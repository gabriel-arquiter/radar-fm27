// hora do computador em que a tática foi lida: "hoje, 01:31", "ontem, 22:10" ou "em 28/11, 09:00"
const readWhen = t => { const w = baseWhen(t || ""); return /^\d/.test(w) ? `em ${w}` : w; };
// ---------- Funções do FM27 (com e sem a bola) ----------
// O FM calcula a melhor função de cada jogador com a bola (BestRole) e sem a bola (BestOOPRole).
// Aqui elas viram sugestões: a vaga do time ideal combina com a função em que o FM o vê melhor?

// Posição do Radar a que cada função pertence (pelos nomes do FM em português de Portugal).
function roleGroup(name) {
  const n = String(name || "").toLowerCase();
  if (!n) return null;
  if (/guarda-redes|goleiro/.test(n)) return "GOL";
  // médios primeiro: "Médio de Cobertura Lateral" é do meio, não da lateral
  if (/médio defensivo|trinco|pivô defensivo|regista|médio recuado/.test(n)) return "VOL";
  if (/médio ofensivo|entrelinhas|número 10|enganche|segundo avançado|falso/.test(n)) return "MEI";
  if (/médio/.test(n)) return "MC";
  if (/extremo|avançado interior|ala ofensiv/.test(n)) return "PON";
  if (/lateral|^ala$|^ala |ala de|ala invertido/.test(n)) return "LAT";
  if (/central|líbero|libero|defesa/.test(n)) return "ZAG";
  if (/avançado|ponta de lança|homem-alvo|alvo/.test(n)) return "CA";
  return null;
}
// Vagas próximas: improvisar entre elas custa pouco.
const NEAR = { LAT: ["PON"], PON: ["LAT", "MEI"], VOL: ["MC", "ZAG"], MC: ["VOL", "MEI"], MEI: ["MC", "PON", "CA"], CA: ["MEI", "PON"], ZAG: ["VOL"], GOL: [] };

// "Observação Necessária": o FM ainda não conhece o jogador o bastante
const knownRole = r => r && !/observa/i.test(r) ? r : null;
function roleFit(p, slotG) {
  if (!knownRole(p.bestRole) && !knownRole(p.bestOop)) return null;
  const g = roleGroup(p.bestRole), go = roleGroup(p.bestOop);
  if (!g && !go) return null;
  const ok = g === slotG || go === slotG, near = !ok && (NEAR[slotG] || []).some(x => x === g || x === go);
  return { g, go, ok, near };
}

// Formações (das que o Radar conhece) que têm a vaga em que o jogador rende mais.
function formationsWith(g) { return Object.keys(FORMATIONS).filter(f => FORMATIONS[f].some(s => s[0] === g)); }

// Função na tabela: se a melhor dele não existe para a vaga (ex.: Central Aberto numa linha de quatro), mostra a da vaga
function roleCell(role, g, phase) {
  const ok = SLOT_ROLES[g] && SLOT_ROLES[g][phase];
  if (!role || !ok || roleGroup(role) !== g || ok.some(x => x.toLowerCase() === role.toLowerCase())) return esc(role || "–");
  return `${esc(ok[0])}<em class="rl-alt">melhor no geral: ${esc(role)} (de outra posição)</em>`;
}
function rolesCard(xi, fname) {
  const rows = xi.filter(s => s.p && (s.p.bestRole || s.p.bestOop));
  const fits = rows.map(s => roleFit(s.p, s.g)).filter(Boolean), nOk = fits.filter(f => f.ok).length;
  if (!rows.length) return "";
  const tips = [];
  const line = s => {
    const p = s.p, f = roleFit(p, s.g);
    let note = "";
    if (f && !f.ok) {
      const best = f.g || f.go, fs = formationsWith(best).filter(x => x !== fname);
      note = f.near ? `Joga perto da função ideal (${(PROFILES[best] || {}).short || best}).`
        : `Fora de onde o FM o vê melhor (${(PROFILES[best] || {}).short || best}).`;
      if (!f.near) tips.push([p, best, fs]);
    }
    return `<div class="rl-r"><span class="badge-pos xs">${PROFILES[s.g].short}${s.side ? " " + s.side : ""}</span>
      <button class="md-p" data-open="${p.idx}">${face(p, "xs")}<span>${esc(shortName(p.name))}</span></button>
      <span class="rl-c"><small>com bola</small>${roleCell(p.bestRole, s.g, "ip")}</span>
      <span class="rl-c"><small>sem bola</small>${roleCell(p.bestOop, s.g, "oop")}</span>
      <span class="rl-n ${!f ? "" : !f.ok ? (f.near ? "near" : "off") : "ok"}">${f ? (f.ok ? "Na função certa" : esc(note)) : "O FM ainda não conhece: peça ao olheiro"}</span></div>`;
  };
  const order = ["GOL", "LAT", "ZAG", "VOL", "MC", "MEI", "PON", "CA"];
  const body = rows.slice().sort((a, b) => order.indexOf(a.g) - order.indexOf(b.g)).map(line).join("");
  const tipHtml = tips.slice(0, 3).map(([p, g, fs]) => `<div class="tip"><b>${esc(shortName(p.name))}: o FM o vê melhor como ${esc(p.bestRole || p.bestOop)}</b>
    <p>${fs.length ? `Na ${fs.slice(0, 2).join(" ou ")} existe a vaga de ${esc((PROFILES[g] || {}).name || g)} para ele. ` : ""}Se mantiver a ${esc(fname)}, use na vaga atual a função mais parecida com essa e confira as estrelas no FM (Tácticas → clique no jogador → Função).</p></div>`).join("");
  return `<div class="card-plain rl"><div class="xi-top"><h2 class="card-title">Funções no FM · com e sem a bola</h2><span class="muted">a melhor função de cada um, calculada pelo próprio FM</span></div>
    <p class="fit-when">${nOk} de ${fits.length} titulares na função em que o FM os vê melhor${fits.length - nOk ? `; ${rows.filter(s => { const f = roleFit(s.p, s.g); return f && !f.ok; }).map(s => esc(shortName(s.p.name))).join(", ")} fora dela` : ""}.</p>
    <div class="rl-h"><span>Vaga</span><span>Jogador</span><span>Com bola</span><span>Sem bola</span><span>Leitura</span></div>${body}
    ${tipHtml ? `<div class="tips" style="margin-top:12px">${tipHtml}</div>` : ""}
    <p class="note">No FM27 cada vaga tem duas funções: uma com a bola e outra sem. Use estas como ponto de partida em Tácticas → Esquema Táctico.</p></div>`;
}

// ---------- Com bola × sem bola no campo ----------
// No FM27 cada função tem a sua linha no campo, independente da vaga de origem: o Médio Área-a-Área
// e o Médio Defensivo partem da linha do meio defensivo, o Médio Ofensivo joga na linha da meia,
// o Ala sobe pelo lado, o Avançado Interior fecha por dentro, e sem bola os pontas voltam (menos os de transição).
// x = linha (% do comprimento, 0 = próprio gol); w = largura (> 0 abre para a lateral, < 0 fecha, −99 = centro).
const LINE = { zaga: 22, md: 41, meio: 52, meia: 62, ponta: 72, ataque: 84 };
function roleShift(role, phase) {
  const r = String(role || "").toLowerCase();
  if (!r || /observa|guarda-redes/.test(r)) return null;
  if (phase === "ip") {
    if (/^ala/.test(r)) return { x: 64, w: 2 };
    if (/lateral (invertido|interior)|ala invertido/.test(r)) return { x: LINE.md, w: -18 };
    if (/lateral de conte/.test(r)) return { x: 26, w: 0 };
    if (/lateral/.test(r)) return { x: 46, w: 0 };
    if (/central aberto/.test(r)) return { x: 25, w: 9 };
    if (/central|defesa|líbero/.test(r)) return { x: LINE.zaga, w: 0 };
    if (/médio defensivo recuado/.test(r)) return { x: 28, w: -99 };
    if (/médio defensivo|área-a-área|area-a-area|construtor|regista|trinco/.test(r)) return { x: LINE.md, w: 0 };
    if (/cobertura lateral/.test(r)) return { x: LINE.meio, w: 8 };
    if (/médio ofensivo|entrelinhas|número 10|enganche/.test(r)) return { x: LINE.meia, w: -6 };
    if (/interior/.test(r)) return { x: 76, w: -16 };
    if (/extremo/.test(r)) return { x: LINE.ponta, w: 2 };
    if (/recuado|falso/.test(r)) return { x: 72, w: -99 };
    if (/avançado|ponta de lança/.test(r)) return { x: LINE.ataque, w: 0 };
    if (/médio/.test(r)) return { x: LINE.meio, w: 0 };
    return null;
  }
  if (/^ala/.test(r)) return { x: 30, w: 0 };
  if (/lateral/.test(r)) return { x: LINE.zaga + 2, w: -3 };
  if (/central|defesa|líbero/.test(r)) return { x: LINE.zaga - 2, w: 0 };
  if (/médio defensivo recuado|de proteção/.test(r)) return { x: 34, w: -99 };
  if (/médio defensivo/.test(r)) return { x: 38, w: 0 };
  if (/cobertura lateral/.test(r)) return { x: 44, w: 8 };
  if (/médio ofensivo de ligação/.test(r)) return { x: 54, w: 0 };
  if (/médio/.test(r)) return { x: 46, w: 0 };
  if (/extremo de transição/.test(r)) return { x: 66, w: 0 };
  if (/extremo|interior/.test(r)) return { x: 50, w: -2 };
  if (/avançado|ponta de lança/.test(r)) return { x: 76, w: 0 };
  return null;
}
// Função padrão de cada vaga (usada quando o jogador está fora da posição em que o FM o vê melhor)
const SLOT_ROLE = { GOL: "Guarda-Redes", ZAG: "Defesa Central", LAT: "Lateral", VOL: "Médio Defensivo", MC: "Médio Centro", MEI: "Médio Ofensivo", PON: "Extremo", CA: "Avançado" };
// Funções que o FM27 aceita em cada vaga de uma linha de quatro, por fase (as listas da janela de função do FM).
// Vagas sem lista aqui aceitam qualquer função do grupo.
const SLOT_ROLES = {
  ZAG: { ip: ["Defesa Central", "Central Projetado", "Central de Construção", "Central Pragmático"], oop: ["Defesa Central", "Central de Antecipação", "Central de Cobertura"] },
};
// Função do jogador na fase (só as que o FM já conhece)
const phaseRole = (p, phase) => p ? knownRole(phase === "ip" ? p.bestRole : p.bestOop) : null;
// Vagas da formação com o deslocamento da função de cada um; w > 0 abre para a lateral, w < 0 fecha (−99 = centro)
function phaseXI(xi, phase) {
  if (!phase) return xi;
  // linha de três zagueiros: lá existem funções do zagueiro pelo lado (ex.: Central Aberto)
  const backThree = xi.filter(s => s.g === "ZAG").length >= 3;
  return xi.map(s => {
    let role = phaseRole(s.p, phase); if (!role) return { ...s, role: null };
    // a melhor função dele é de outra vaga (ex.: zagueiro jogando de volante): mostra a função padrão
    // da vaga onde ele está, marcada como improvisada, e o desenho não usa a função da outra posição
    if (roleGroup(role) !== s.g) return { ...s, role: `${SLOT_ROLE[s.g] || role} · improvisado`, imp: true };
    // função que não existe para esta vaga na fase (ex.: Central Aberto é do zagueiro de uma linha de três):
    // fica a função padrão da vaga
    const ok = SLOT_ROLES[s.g] && SLOT_ROLES[s.g][phase];
    if (ok && !(s.g === "ZAG" && backThree) && !ok.some(x => x.toLowerCase() === role.toLowerCase())) role = ok[0];
    const t = roleShift(role, phase);
    if (!t) return { ...s, role };
    let y = s.y;
    if (t.w === -99) y = 50;
    else if (t.w) { const side = y < 50 ? -1 : y > 50 ? 1 : 0; y = side ? Math.max(6, Math.min(94, y + side * t.w)) : y; }
    return { ...s, x: t.x, y, role };
  }).map(s => ({ ...s })).reduce((pts, _, __, all) => pts || spreadOut(all), null);
}
// Afasta jogadores que ficaram quase no mesmo ponto (repete até ninguém encostar em ninguém):
// cada par que se cobre abre na largura, metade para cada lado.
function spreadOut(pts) {
  // cartão de cada jogador (rosto, nome e função) ≈ 14 unidades de comprimento × 22 de largura do campo;
  // no desenho, 1 unidade de comprimento ≈ 1,6 da largura em pixels: separa pelo lado que custa menos
  const cy = v => Math.max(6, Math.min(94, v)), cx = v => Math.max(4, Math.min(96, v)), GX = 14, GY = 21, K = 1.6;
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
      const A = pts[a], B = pts[b], ox = GX - Math.abs(A.x - B.x), oy = GY - Math.abs(A.y - B.y);
      if (ox <= 0 || oy <= 0) continue;
      // o goleiro não sai do meio do gol: quem encosta nele é que se afasta
      if (A.g === "GOL" || B.g === "GOL") {
        const P = A.g === "GOL" ? B : A, G = A.g === "GOL" ? A : B;
        P.x = cx(G.x + GX + .3);
        moved = true; continue;
      }
      if (ox * K < oy) {
        const d = ox / 2 + .3, dir = A.x < B.x || (A.x === B.x && a < b) ? -1 : 1;
        A.x = cx(A.x + dir * d); B.x = cx(B.x - dir * d);
      } else {
        const d = oy / 2 + .3, dir = A.y < B.y || (A.y === B.y && a < b) ? -1 : 1;
        const ay = cy(A.y + dir * d), by = cy(B.y - dir * d);
        if (ay === A.y) B.y = cy(A.y - dir * GY); else if (by === B.y) A.y = cy(B.y + dir * GY); else { A.y = ay; B.y = by; }
      }
      moved = true;
    }
    if (!moved) break;
  }
  // linha cheia demais para a altura do campo (ex.: cinco atrás): quem ainda encosta vai um pouco à frente
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
    const A = pts[a], B = pts[b];
    if (A.g === "GOL" || B.g === "GOL" || Math.abs(A.x - B.x) >= GX || Math.abs(A.y - B.y) >= GY) continue;
    const F = A.x >= B.x ? A : B; F.x = cx(Math.min(A.x, B.x) + GX + .3);
  }
  return pts;
}
// Forma resultante em três linhas (defesa, meio, ataque), sem o goleiro: "2-3-5", "4-5-1"...
function shapeOf(xi) {
  const o = xi.filter(s => s.g !== "GOL");
  // linhas: defesa até a intermediária (zagueiros e laterais que ficam), ataque a partir das pontas
  const a = o.filter(s => s.x < 34).length, c = o.filter(s => s.x >= 70).length;
  return `${a}-${o.length - a - c}-${c}`;
}
// Seletor Posições · Com bola · Sem bola, usado no Time ideal e na escalação do jogo
function phaseSeg() {
  const ph = S.phase || "";
  return `<div class="seg ph-seg" aria-label="Fase do jogo">${[["", "Posições"], ["ip", "Com bola"], ["oop", "Sem bola"]].map(([k, l]) => `<button data-phase="${k}" class="${ph === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
}
function phaseNote(xi) {
  const ph = S.phase;
  if (!ph) return "";
  const shown = phaseXI(xi, ph), sh = shapeOf(shown), unk = shown.filter(s => s.p && !s.role).length;
  return `<p class="ph-note"><b>${ph === "ip" ? "Com bola" : "Sem bola"}: ${sh}</b> · função de cada um em que o FM o vê melhor nessa fase${unk ? ` (${unk} ainda sem função conhecida: peça ao olheiro)` : ""}. Desenho aproximado pela função.</p>`;
}

// ---------- Sua tática no FM (lida da tela de Tácticas) ----------
// O Radar abre Tácticas → Esquema Táctico → "Ambos" e lê, nos dois campos do próprio FM, onde cada jogador fica
// com e sem a bola, a função exata (nome do FM) e a "Capacidade para o Papel" que o FM dá a ele.
const TAT_FIT = ["fraca", "mediana", "boa", "bastante boa", "excelente", "impressionante"];
const tatFitIdx = f => TAT_FIT.indexOf(fold(f));
const tatFitColor = f => { const i = tatFitIdx(f); return i < 0 ? "var(--line-2)" : i === 0 ? "var(--red)" : i === 1 ? "var(--amber)" : i === 2 ? "var(--lime)" : "var(--green)"; };
// código de vaga do FM (GK, DCR, WBL, DMC, MCR, AML, STL...) → grupo do Radar e rótulo de posição do FM
const wideSide = c => /[^C][RL]$|^[A-Z][RL]$/.test(c) && !/C[RL]$/.test(c) ? c.slice(-1) : "";
function slotGroup(c) {
  c = String(c || "");
  if (c === "GK") return "GOL";
  const w = wideSide(c);
  if (c.startsWith("WB")) return "LAT";
  if (c.startsWith("DM")) return "VOL";
  if (c.startsWith("AM")) return w ? "PON" : "MEI";
  if (c.startsWith("ST")) return "CA";
  if (c.startsWith("D")) return w ? "LAT" : "ZAG";
  if (c.startsWith("M")) return w ? "PON" : "MC";
  return "MC";
}
function slotLabel(c) {
  c = String(c || ""); if (c === "GK") return "GR";
  const w = wideSide(c), s = w === "R" ? "(D)" : w === "L" ? "(E)" : c.endsWith("CR") ? "(CD)" : c.endsWith("CL") ? "(CE)" : "(C)";
  return c.startsWith("WB") ? `DA ${s}` : c.startsWith("DM") ? "MD" : c.startsWith("AM") ? `MO ${s}` : c.startsWith("ST") ? "PL" : c.startsWith("D") ? `D ${s}` : `M ${s}`;
}
function squadByName(name) {
  const sq = S.squad || [], f = fold(name);
  const hit = sq.find(p => fold(p.name) === f);
  if (hit) return hit;
  const last = f.split(" ").pop(), m = sq.filter(p => fold(p.name).split(" ").pop() === last);
  return m.length === 1 ? m[0] : null;
}
function tacticXI(t, ph) {
  return (t.players || []).filter(x => x[ph]).map(x => {
    const d = x[ph], g = slotGroup(d.slot), p = squadByName(x.player);
    return { g, x: Math.max(5, Math.min(95, (1 - d.y) * 100)), y: Math.max(6, Math.min(94, d.x * 100)), p, name: x.player, d };
  });
}
function tacticPitch(xi) {
  const dots = xi.map(s => `<button class="xi-dot ph" data-k="${esc(s.name)}" style="--x:${s.x};--y:${s.y};--c:${tatFitColor(s.d.fit)}" ${s.p ? `data-open="${s.p.idx}"` : ""}
      aria-label="${esc(s.name)}: ${esc(s.d.role || s.d.abbr || "")}${s.d.fit ? ", capacidade " + esc(s.d.fit) : ""}">
      <span class="xi-av">${s.p ? face(s.p) : `<span class="face"><span class="ini">?</span></span>`}<span class="xi-num">${esc(s.d.abbr || "")}</span></span>
      <span class="xi-name">${esc(shortName(s.name))}</span>
      <span class="xi-pos">${esc(s.d.role || s.d.abbr || "")}</span></button>`).join("");
  return `<div class="xi-pitch" data-pk="tat">
    <svg class="xi-lines h" viewBox="0 0 1050 680" preserveAspectRatio="none" aria-hidden="true">
      <rect x="2" y="2" width="1046" height="676" rx="10"/><path d="M525 2v676"/><circle cx="525" cy="340" r="91"/>
      <rect x="2" y="138" width="165" height="404"/><rect x="883" y="138" width="165" height="404"/>
      <rect x="2" y="248" width="55" height="184"/><rect x="993" y="248" width="55" height="184"/></svg>
    <svg class="xi-lines v" viewBox="0 0 680 1050" preserveAspectRatio="none" aria-hidden="true">
      <rect x="2" y="2" width="676" height="1046" rx="10"/><path d="M2 525h676"/><circle cx="340" cy="525" r="91"/>
      <rect x="138" y="2" width="404" height="165"/><rect x="138" y="883" width="404" height="165"/>
      <rect x="248" y="2" width="184" height="55"/><rect x="248" y="993" width="184" height="55"/></svg>${dots}</div>`;
}

// ---------- Leitura da tática: o que o Radar conclui dos dados do FM ----------
// Instruções individuais que pedem atributos do jogador (chave = atributo do Radar, mínimo para não ser um risco)
const INSTR_NEEDS = [
  [/chegar ainda mais longe|subir mais|avançar mais/i, ["Stamina", "WorkRate"], "subir mais vezes pede fôlego e empenho para voltar"],
  [/arriscar mais|passes? arriscad/i, ["Passing", "Vision"], "passe arriscado pede passe e visão de jogo"],
  [/fintar mais/i, ["Dribbling", "Flair"], "fintar mais pede drible e criatividade"],
  [/rematar (mais )?de (mais )?longe|remates de longe/i, ["LongShots"], "chutar de longe pede chute de longe"],
  [/pressionar mais|press[aã]o com mais frequ/i, ["WorkRate", "Stamina"], "pressionar mais pede empenho e resistência"],
  [/segurar (a )?bola|segura a bola: sim/i, ["Strength", "Composure"], "segurar a bola de costas pede força e compostura"],
  [/cruzar mais/i, ["Crossing"], "cruzar mais pede cruzamento"],
  [/rematar mais/i, ["Finishing", "LongShots"], "chutar mais vezes pede finalização e chute de longe"],
  [/mais directos|passes? directos?/i, ["Passing", "Vision"], "passe mais direto pede passe e visão de jogo"],
  [/fazer mais corridas|mais desmarca|mais arrancadas/i, ["Movement", "Stamina"], "mais corridas sem bola pede movimentação e fôlego"],
  [/marcar mais apertado|marca[çc][aã]o apertada/i, ["Marking", "Pace"], "marcar em cima pede marcação e velocidade"],
  [/desarmes? mais (fortes|duros)|entradas mais duras/i, ["Tackling", "Aggression"], "carrinho forte pede desarme (e arrisca cartões)"],
];
const has = (arr, re) => (arr || []).some(x => re.test(x));
// Instruções de Jogador completas (painel do FM): só as que fogem do padrão; cadeado = a função define, não dá para mudar
const PI_DEFAULT = /^(padrão|normal|não|respeitar o posicionamento t[aá]c?tico)$/i;
const piTitle = t => { const s = String(t || "").toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
const piSet = d => ((d && d.pi) || []).filter(x => x.v && !PI_DEFAULT.test(x.v));
// tudo o que o jogador recebe de instrução numa fase (painel completo; se não houver, o resumo da ficha da função)
const instrOf = d => d ? [...new Set([...(d.instructions || []), ...piSet(d).map(x => `${piTitle(x.t)}: ${x.v}`)])] : [];
// Instruções individuais que valem a pena, pelos atributos do jogador. Só nas peças que a função deixa livres
// (sem cadeado) e só quando a escolha atual é diferente. Cada regra: título da peça no FM, condição, sugestão e motivo.
function piSuggest(d, p, g) {
  if (!d || !d.pi || !p) return [];
  const A = k => attr(p, k) ?? 0, L = k => `${ATTR_PT[k] || k} ${attr(p, k) ?? "?"}`;
  const field = g !== "GOL", wide = ["LAT", "PON"].includes(g), att = ["MEI", "PON", "CA", "MC"].includes(g), def = ["ZAG", "LAT", "VOL"].includes(g);
  // [peça do FM, () => [sugestão, já-está-assim, motivo, impacto] ou falso]; impacto = distância do atributo ao limite
  const mn = (...ks) => Math.min(...ks.map(A));
  const R = [
    [/frequ[eê]ncia da finta/i, () => field && A("Dribbling") >= 13 && (A("Flair") >= 12 || A("Agility") >= 13) && ["Fintar Mais", /mais/i, `${L("Dribbling")}, ${L("Flair")}`, A("Dribbling") - 12]
      || ["MEI", "PON", "CA", "LAT"].includes(g) && A("Dribbling") <= 8 && ["Fintar Menos", /menos/i, L("Dribbling"), 9 - A("Dribbling")]],
    [/^remates$/i, () => ["MC", "MEI", "PON", "VOL"].includes(g) && A("LongShots") >= 13 && ["Rematar Mais", /mais/i, L("LongShots"), A("LongShots") - 12]
      || ["MC", "MEI", "PON"].includes(g) && A("LongShots") <= 8 && ["Rematar Menos", /menos/i, L("LongShots"), 9 - A("LongShots")]],
    [/risco do passe/i, () => field && A("Vision") >= 13 && A("Passing") >= 13 && ["Correr Mais Riscos", /mais/i, `${L("Vision")}, ${L("Passing")}`, mn("Vision", "Passing") - 12]
      || field && (A("Passing") <= 9 || A("Decisions") <= 8) && ["Correr Menos Riscos", /menos/i, `${L("Passing")}, ${L("Decisions")}`, Math.max(10 - A("Passing"), 9 - A("Decisions"))]],
    [/estrat[eé]gia de passe/i, () => field && A("Passing") <= 9 && ["Mais curtos", /curt/i, L("Passing"), 10 - A("Passing")]
      || field && A("Passing") >= 14 && A("Vision") >= 13 && ["Mais directos", /direct/i, `${L("Passing")}, ${L("Vision")}`, mn("Passing", "Vision") - 12]],
    [/desmarca/i, () => att && A("Movement") >= 13 && A("Pace") >= 13 && A("Stamina") >= 12 && ["Fazer Mais Arrancadas", /mais/i, `${L("Movement")}, ${L("Pace")}, ${L("Stamina")}`, mn("Movement", "Pace") - 12]
      || field && (A("Stamina") <= 9 || A("WorkRate") <= 8) && ["Fazer menos corridas", /menos/i, `${L("Stamina")}, ${L("WorkRate")}`, Math.max(10 - A("Stamina"), 9 - A("WorkRate"))]],
    [/segura a bola/i, () => g === "CA" && A("Strength") >= 14 && A("Composure") >= 12 && ["Sim", /sim/i, `${L("Strength")}, ${L("Composure")}`, A("Strength") - 13]],
    [/cruzamento desde|estrat[eé]gia de cruzamento/i, () => wide && A("Crossing") >= 13 && ["Cruzar mais", /mais|cedo|linha/i, L("Crossing"), A("Crossing") - 12]
      || wide && A("Crossing") <= 8 && ["Cruzar Menos Vezes", /menos/i, L("Crossing"), 9 - A("Crossing")]],
    [/liberdade de movimento/i, () => ["MEI", "PON", "CA"].includes(g) && A("Flair") >= 13 && A("Decisions") >= 12 && ["Deambular da posição", /deambul|liberd|desloc|vague/i, `${L("Flair")}, ${L("Decisions")}`, A("Flair") - 12]],
    [/largura ofensiva/i, () => wide && A("Crossing") >= 13 && A("Pace") >= 13 && ["Mais largo", /larg|abert/i, `${L("Crossing")}, ${L("Pace")}`, mn("Crossing", "Pace") - 12]],
    [/iniciar press/i, () => field && A("WorkRate") >= 13 && A("Stamina") >= 13 && ["Com Mais Frequência", /maior|mais/i, `${L("WorkRate")}, ${L("Stamina")}`, mn("WorkRate", "Stamina") - 12]
      || field && (A("WorkRate") <= 8 || A("Stamina") <= 8) && ["Com Menor Frequência", /menor|menos/i, `${L("WorkRate")}, ${L("Stamina")}`, Math.max(9 - A("WorkRate"), 9 - A("Stamina"))]],
    [/^marca[çc][aã]o$/i, () => def && A("Marking") >= 13 && A("Strength") >= 12 && ["Marcar Mais Em Cima", /apert|em cima/i, `${L("Marking")}, ${L("Strength")}`, A("Marking") - 12]],
    [/^desarme$/i, () => def && A("Tackling") >= 14 && A("Aggression") >= 12 && ["Desarme Mais Duro", /dur|fort|agress/i, `${L("Tackling")}, ${L("Aggression")}`, A("Tackling") - 13]
      || field && A("Tackling") <= 10 && A("Aggression") >= 14 && ["Evitar Grandes Desarmes", /evitar|contid|menos|suav/i, `${L("Tackling")} com ${L("Aggression")}: risco de cartão`, A("Aggression") - 13]],
  ];
  const out = [];
  for (const tile of d.pi) {
    if (tile.lock) continue;
    const r = R.find(x => x[0].test(tile.t)); if (!r) continue;
    const want = r[1](); if (!want) continue;
    if (want[1].test(tile.v || "")) continue;   // já está assim
    out.push({ t: piTitle(tile.t), now: tile.v, want: want[0], why: want[2], score: want[3] || 1 });
  }
  return out.sort((a, b) => b.score - a.score);
}

function tacticInsights(t) {
  const P = (t.players || []).filter(x => x.ip && x.oop), out = [];
  // a ação depende da velocidade do ataque deles: o Radar decide com o que sabe, ou pede o relatório
  const speedCall = (goFit, holders, nm) => {
    const base = { where: "Tácticas → clique no jogador → Instruções de Jogador", why: `Com a bola, só ${holders.length} seguram a posição atrás.` };
    if (!goFit.length) return { ...base, act: null };
    const opp = S.opp || [], oN = esc(((S.status || {}).next || {}).opponent || "adversário"), k = opp.filter(known).length;
    const tira = `tire o "Chegar Ainda Mais Longe" de ${nm(goFit[0])}`;
    if (!opp.length) return { ...base, act: `Se o adversário for rápido na frente: ${tira}` };
    if (k / opp.length < .6) return { act: `Abra o relatório do ${oN} antes de decidir: se o ataque deles for rápido, ${tira}`, where: "Tácticas → Adversário → Ver Relatório da equipa", why: `${base.why} Os olheiros conhecem ${k} de ${opp.length} jogadores deles: sem a velocidade do ataque, não dá para saber se a defesa fica exposta.` };
    const opA = sectorAvg(opp, sectorOf("atk"), "Pace"), myD = sectorAvg(squadPrepared(), sectorOf("def"), "Pace");
    if (opA != null && myD != null && opA - myD >= 1.5) return { ...base, act: tira[0].toUpperCase() + tira.slice(1), why: `${base.why} Os atacantes do ${oN} são mais rápidos que a sua defesa (${nf(opA, 1)} × ${nf(myD, 1)} de velocidade).` };
    return { ...base, act: null };
  };
  const nm = x => esc(shortName(x.player)), list = a => a.length > 1 ? a.slice(0, -1).join(", ") + " e " + a[a.length - 1] : a.join("");
  const field = P.filter(x => x.ip.slot !== "GK");
  // 1) Quem segura atrás quando o time tem a bola (resto defensivo)
  // fora do próximo jogo de verdade (quem volta a tempo conta como disponível, a mesma regra da Condição)
  const dNx = daysToMatch((S.status || {}).next || {});
  const injuredX = x => { const q = squadByName(x.player); return !!q && q.injured === "True" && fitOf(q, dNx).st !== "back"; };
  const goers = field.filter(x => has(x.ip.traits, /chega-se mais à frente|avança|ameaça de golo/i) || has(instrOf(x.ip), /chegar ainda mais longe/i));
  const holders = field.filter(x => !goers.includes(x) && (slotGroup(x.ip.slot) === "ZAG" || has(x.ip.traits, /mantém posição|com cuidado|cauteloso|perto do md/i)));
  const weakHolder = holders.find(x => tatFitIdx(x.ip.fit) >= 0 && tatFitIdx(x.ip.fit) <= 1);
  // quem tem a instrução "Chegar Ainda Mais Longe" (não só quem sobe pela função), sem lesionados, alas primeiro
  const goFit = goers.filter(x => !injuredX(x) && has(instrOf(x.ip), /chegar ainda mais longe/i)).sort((a, b) => (slotGroup(b.ip.slot) === "LAT") - (slotGroup(a.ip.slot) === "LAT"));
  if (holders.length <= 3) out.push({ k: "risk", t: `Com a bola, só ${holders.length} seguram a posição atrás`, d: `${list(holders.map(nm))} seguram a posição; ${list(goers.map(nm))} ${goers.length === 1 ? "sobe" : "sobem"}. Num contra-ataque rápido a defesa fica exposta${weakHolder ? `, e ${nm(weakHolder)} tem capacidade ${esc(weakHolder.ip.fit.toLowerCase())} como ${esc(weakHolder.ip.role)}` : ""}. Se o adversário for rápido na frente, tire o "Chegar Ainda Mais Longe" de um dos alas.`, ...speedCall(goFit, holders, nm) });
  else out.push({ k: "ok", t: `Resto defensivo com ${holders.length}`, d: `${list(holders.map(nm))} ficam atrás da bola quando o time ataca.` });
  // 2) Largura e quem ataca por dentro
  const wide = field.filter(x => has(x.ip.traits, /aberto/i)), inside = field.filter(x => has(x.ip.traits, /interior/i));
  if (!wide.length) out.push({ k: "warn", t: "Ninguém dá largura com a bola", d: `Nenhuma função fica aberta${inside.length ? ` e ${list(inside.map(nm))} ${inside.length === 1 ? "fecha" : "fecham"} por dentro` : ""}: o ataque tende a afunilar. Use um ala ou extremo que "mantém-se aberto".` });
  else if (inside.length) out.push({ k: "ok", t: "Largura e infiltração combinam", d: `${list(wide.map(nm))} ${wide.length === 1 ? "abre" : "abrem"} o campo e ${list(inside.map(nm))} ${inside.length === 1 ? "entra" : "entram"} por dentro: cada corredor tem um jogador só.` });
  // 3) Quem ameaça o gol
  const threat = field.filter(x => has(x.ip.traits, /ameaça de golo|espaço vazio|desmarca/i)), striker = field.find(x => slotGroup(x.ip.slot) === "CA");
  if (striker && has(striker.ip.traits, /ligação|recua/i) && threat.filter(x => x !== striker).length < 2)
    out.push({ k: "warn", t: "Pouca gente atacando a área", d: `${nm(striker)} sai da área para ligar o jogo (${esc(striker.ip.role)}) e só ${list(threat.filter(x => x !== striker).map(nm)) || "ninguém"} ${threat.length === 1 ? "ataca" : "atacam"} o espaço. Um avançado interior ou médio área-a-área a mais resolve.` });
  else if (threat.length) out.push({ k: "ok", t: "Ameaça de gol distribuída", d: `${list(threat.map(x => `${nm(x)} (${esc(x.ip.role)})`))}.` });
  // 4) Sem a bola: quem fica na frente e quem cobre
  const high = P.filter(x => has(x.oop.traits, /defesa alta|contra-ataque/i));
  if (high.length >= 2) {
    const exposed = P.filter(x => slotGroup(x.oop.slot) === "LAT" && (attr(squadByName(x.player) || {}, "Positioning") ?? 20) < 11);
    out.push({ k: exposed.length ? "warn" : "nt", t: `Sem a bola, ${high.length} não voltam para marcar`, d: `${list(high.map(nm))} não voltam para marcar. ${exposed.length ? `Os laterais ${list(exposed.map(x => `${nm(x)} (posicionamento ${attr(squadByName(x.player), "Positioning")})`))} ficam no um contra um com o ala deles.` : "Os laterais seguram bem o corredor."}` });
  }
  // 5) Função em que o FM acha o jogador fraco
  for (const x of P) for (const k of ["ip", "oop"]) {
    const d = x[k], i = tatFitIdx(d.fit); if (i < 0 || i > 1) continue;
    const p = squadByName(x.player), best = p ? knownRole(k === "ip" ? p.bestRole : p.bestOop) : null;
    const opts = (d.options || []).map(o => o.name || o), alt = best && opts.find(o => fold(o) === fold(best));
    out.push({ k: i === 0 ? "risk" : "warn", t: `${nm(x)}: capacidade ${esc(d.fit.toLowerCase())} como ${esc(d.role)} (${k === "ip" ? "com" : "sem"} bola)`,
      act: alt ? `${nm(x)}: troque ${esc(d.role)} por ${esc(alt)}` : null, where: "Tácticas → clique no jogador → Função", why: `O FM dá capacidade ${esc(d.fit.toLowerCase())} na função atual (${k === "ip" ? "com" : "sem"} bola).`,
      d: alt ? `Na mesma vaga o FM o vê melhor como ${esc(alt)}.` : `${best ? `O FM o vê melhor como ${esc(best)}, função de outra vaga. ` : ""}Outras funções da vaga: ${esc(opts.filter(o => fold(o) !== fold(d.role)).join(", ") || "–")}. Se nenhuma servir, outro jogador rende mais nessa vaga.` });
  }
  // 6) Instruções que pedem atributo que o jogador não tem (agrupadas: um item por jogador e por exigência)
  const hits = new Map();
  for (const x of P) for (const k of ["ip", "oop"]) {
    const d = x[k], p = squadByName(x.player); if (!p) continue;
    const items = [...(d.instructions || []).map(s => ({ s, lock: null })), ...piSet(d).map(i => ({ s: `${piTitle(i.t)}: ${i.v}`, v: i.v, lock: i.lock }))];
    for (const it of items) {
      const ri = INSTR_NEEDS.findIndex(r => r[0].test(it.s)); if (ri < 0) continue;
      const low = INSTR_NEEDS[ri][1].map(a => [a, attr(p, a)]).filter(([, v]) => v != null && v < 11); if (!low.length) continue;
      const key = x.player + "|" + ri, h = hits.get(key) || { x, k, rule: INSTR_NEEDS[ri], low, names: [], lock: true };
      const label = it.v && !/^(sim|não)$/i.test(it.v) ? it.v : it.s; if (!h.names.length) h.names.push(label);
      if (it.lock !== null) { h.pi = true; h.lock = h.lock && it.lock; } hits.set(key, h);
    }
  }
  if (hits.size) {
    const rows = [...hits.values()].map(h => `<span class="ti-row"><b>${nm(h.x)}</b> · ${h.names.map(esc).join(", ")} → ${h.low.map(([a, v]) => `${esc(ATTR_PT[a] || a)} ${v}`).join(", ")}${!h.pi ? "" : h.lock ? ` <em>(vem da função ${esc(h.x[h.k].role)}: se pesar, troque a função)</em>` : " <em>(instrução sua: dá para tirar)</em>"}</span>`);
    out.push({ k: "warn", t: `Instruções que pedem mais do que o jogador tem (${hits.size})`, d: rows.join("") });
  }
  // 6b) Instruções individuais que valem a pena (pelos atributos, nas peças livres da função)
  const sug = [];
  for (const x of P) { const p = squadByName(x.player); for (const k of ["ip", "oop"]) for (const s of piSuggest(x[k], p, slotGroup(x[k].slot))) sug.push({ x, k, s }); }
  sug.sort((a, b) => b.s.score - a.s.score);
  { const t0 = sug.find(({ x }) => !injuredX(x)); if (t0) out.sugTop = t0; }
  if (sug.length) out.push({ k: "ok", t: `Instruções individuais que valem a pena (${Math.min(sug.length, 8)} mais fortes)`, d: sug.slice(0, 8).map(({ x, s }) => `<span class="ti-row"><b>${nm(x)}</b> · ${esc(s.t)}: <b>${esc(s.want)}</b> <em>(${esc(s.why)}; hoje: ${esc(s.now)})</em></span>`).join("") + (sug.length > 8 ? `<span class="ti-row"><em>Outras ${sug.length - 8} menores nos cartões dos jogadores abaixo.</em></span>` : "") });
  // 7) Atributo-chave muito baixo na função (o FM lista os atributos-chave de cada função)
  const lows = [];
  for (const x of P) for (const k of ["ip", "oop"]) for (const a of x[k].keyAttrs || []) if (a.value && a.value <= 7 && !lows.some(l => l[0] === x && l[2].name === a.name)) lows.push([x, k, a]);
  lows.sort((a, b) => a[2].value - b[2].value);
  if (lows.length) out.push({ k: "warn", t: "Atributos-chave fracos na função", d: lows.slice(0, 5).map(([x, k, a]) => `${nm(x)}: ${esc(a.name)} ${a.value} (${k === "ip" ? "com bola" : "sem bola"}: ${esc(x[k].role)})`).join(" · ") + "." });
  // 8) Resumo da capacidade
  const all = P.flatMap(x => [x.ip, x.oop]).filter(d => tatFitIdx(d.fit) >= 0), good = all.filter(d => tatFitIdx(d.fit) >= 2).length;
  if (all.length) out.unshift({ k: good === all.length ? "ok" : "nt", t: `${good} de ${all.length} funções com capacidade boa ou melhor`, d: `É a "Capacidade para o Papel" que o FM dá a cada jogador na função escolhida (com e sem bola).` });
  const order = { risk: 0, warn: 1, nt: 2, ok: 3 };
  const sorted = out.sort((a, b) => order[a.k] - order[b.k]);
  // até 3 mudanças para fazer agora: os riscos com ação e a instrução individual mais forte
  const now = sorted.filter(i => i.act && i.k !== "ok").slice(0, 2);
  if (out.sugTop) { const { x, s: g, k } = out.sugTop; now.push({ k: "ok", act: `${nm(x)}: ${esc(g.t)} → ${esc(g.want)}`, where: "Tácticas → clique no jogador → Instruções de Jogador", why: `${esc(g.why)}; hoje: ${esc(g.now)} (${k === "ip" ? "com" : "sem"} bola).` }); }
  sorted.now = now.slice(0, 3);
  return sorted;
}

function tacticCard() {
  const T = S.tactic || {}, t = T.tactic, busy = T.state === "lendo";
  const btn = `<button class="btn${t ? "" : " primary"}" data-tactic-read${busy ? " disabled" : ""}>${busy ? "Lendo no FM…" : t ? "Ler de novo" : "Ler tática do FM"}</button>`;
  if (!t || !(t.players || []).length) return `<div class="card-plain tat"><div class="xi-top"><h2 class="card-title">Sua tática no FM</h2>${btn}</div>
    <p class="note">${T.state === "erro" ? esc(T.error) + ". " : ""}O Radar abre no FM Tácticas → Esquema Táctico e lê, vaga por vaga, a função com e sem a bola, as instruções individuais e a capacidade que o FM dá a cada jogador. Só lê: a tática não é alterada. Leva uns 30 segundos.</p></div>`;
  const ph = S.tph === "oop" ? "oop" : "ip", xi = tacticXI(t, ph), other = tacticXI(t, ph === "ip" ? "oop" : "ip");
  const seg = `<div class="seg ph-seg" aria-label="Fase">${[["ip", "Com bola"], ["oop", "Sem bola"]].map(([k, l]) => `<button data-tph="${k}" class="${ph === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const ins = tacticInsights(t);
  const tiH = i => `<div class="ti ${i.k}"><b>${i.t}</b><p>${i.d}</p></div>`;
  const main = ins.filter(i => i.k === "risk" || i.k === "warn"), more = ins.filter(i => !main.includes(i));
  const insHtml = main.map(tiH).join("") + (more.length ? `<details class="ti-more" data-fold="tat-more"${(S.folds || {})["tat-more"] ? " open" : ""}><summary>Mais leituras (${more.length})</summary>${more.map(tiH).join("")}</details>` : "");
  const nowHtml = (ins.now || []).length ? `<div class="tat-now"><h3 class="sub-title">Para mudar no FM</h3><ol>${ins.now.map(n => `<li class="${n.k}"><b>${n.act}</b><span>${n.why}</span><small>${esc(n.where)}</small></li>`).join("")}</ol></div>` : "";
  // cartões dos jogadores, na ordem do campo (do gol para a frente)
  const cards = (t.players || []).slice().sort((a, b) => (b.ip ? b.ip.y : 0) - (a.ip ? a.ip.y : 0)).map(x => {
    const p = squadByName(x.player);
    const line = (d, lab) => d && d.role ? `<div class="tp-l"><small>${lab}</small><span><i class="fitdot" style="background:${tatFitColor(d.fit)}"></i><b>${esc(d.role)}</b></span><em>${esc(d.fit || "")} · ${esc(slotLabel(d.slot))}</em></div>` : "";
    // instruções: as que você escolheu (destaque) e as que a função já fixa (texto discreto), por fase
    const instrBlock = (d, lab) => {
      if (!d) return "";
      if (d.pi) {
        const set = piSet(d), own = set.filter(i => !i.lock), role = set.filter(i => i.lock);
        if (!set.length) return "";
        return `<div class="tp-pi"><small>${lab}</small>${own.map(i => `<span class="pi-own"><em>${esc(piTitle(i.t))}</em> ${esc(i.v)}</span>`).join("")}${role.length ? `<span class="pi-role">Da função: ${role.map(i => esc(String(i.v).replace(/\.$/, ""))).join(" · ")}</span>` : ""}</div>`;
      }
      return (d.instructions || []).length ? `<div class="tp-pi"><small>${lab}</small>${d.instructions.map(i => `<span class="pi-own">${esc(i)}</span>`).join("")}</div>` : "";
    };
    const instrHtml = instrBlock(x.ip, "Com bola") + instrBlock(x.oop, "Sem bola");
    const sugs = [...piSuggest(x.ip, p, slotGroup(x.ip && x.ip.slot)).map(s => ({ ...s, ph: "com bola" })), ...piSuggest(x.oop, p, slotGroup(x.oop && x.oop.slot)).map(s => ({ ...s, ph: "sem bola" }))].sort((a, b) => b.score - a.score).slice(0, 2);
    const sugHtml = sugs.length ? `<div class="tp-sug"><small>Sugestão do Radar</small>${sugs.map(s => `<div class="sug"><b>${esc(s.t)} → ${esc(s.want)}</b><span>${esc(s.why)} · hoje: ${esc(s.now)} · ${s.ph}</span></div>`).join("")}</div>` : "";
    const weak = [...(x.ip && x.ip.keyAttrs || []), ...(x.oop && x.oop.keyAttrs || [])].filter((a, i, arr) => arr.findIndex(b => b.name === a.name) === i && a.value && a.value <= 9).sort((a, b) => a.value - b.value).slice(0, 3);
    return `<div class="tp">
      <div class="tp-h">${p ? `<button class="md-p" data-open="${p.idx}">${face(p, "sm")}<span>${esc(x.player)}</span></button>` : `<span class="md-p"><span>${esc(x.player)}</span></span>`}</div>
      ${line(x.ip, "Com bola")}${line(x.oop, "Sem bola")}
      ${instrHtml || `<div class="tp-i"><span class="muted">sem instruções fora do padrão</span></div>`}
      ${sugHtml}
      ${weak.length ? `<div class="tp-w">Fraco na função: ${weak.map(a => `${esc(a.name)} <b>${a.value}</b>`).join(" · ")}</div>` : ""}</div>`;
  }).join("");
  return `<div class="card-plain tat">
    <div class="xi-top"><div><h2 class="card-title">Sua tática no FM</h2><span class="muted">${esc(t.name || "")} · lida ${esc(readWhen(t.readAt))}</span></div>${btn}</div>
    ${nowHtml}
    <div class="tat-grid">
      <div class="tat-pitch">
        <div class="tat-bar">${seg}<span class="tat-shape"><b>${shapeOf(xi)}</b> ${ph === "ip" ? "com bola" : "sem bola"} <span class="muted">· ${shapeOf(other)} ${ph === "ip" ? "sem" : "com"}</span></span></div>
        ${tacticPitch(xi)}
        <p class="tat-legend"><i class="fitdot" style="background:var(--green)"></i>boa ou melhor <i class="fitdot" style="background:var(--amber)"></i>mediana <i class="fitdot" style="background:var(--red)"></i>fraca · capacidade que o FM dá ao jogador na função</p>
        ${fillWeb(xi)}
      </div>
      <div class="tat-ins"><h3 class="sub-title">Leitura da tática</h3>${insHtml}</div>
    </div>
    ${foldSec("tat-pp", "Jogador por jogador", `<div class="tps">${cards}</div>`, "função, instruções e sugestão de cada um")}
    ${T.state === "erro" ? `<p class="note out-note">${esc(T.error)}</p>` : T.error ? `<p class="note">${esc(T.error)}</p>` : ""}</div>`;
}

async function readTactic() {
  if ((S.tactic || {}).state === "lendo") return;
  const r = await fetch("/api/tactic/read", { cache: "no-store", headers: { "X-Radar": "1" } }).then(x => x.json()).catch(() => null);
  if (!r || !r.ok) return;
  S.tactic = { ...(S.tactic || {}), state: "lendo" }; render();
  for (const t0 = Date.now(); Date.now() - t0 < 120000;) {
    await new Promise(res => setTimeout(res, 1000));
    const t = await getJson("/api/tactic").catch(() => null);
    if (t && t.state !== "lendo") { S.tactic = t; render(); return; }
  }
}
