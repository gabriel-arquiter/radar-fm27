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
