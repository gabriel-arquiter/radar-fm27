// ---------- Funções do FM27 (com e sem a bola) ----------
// O FM calcula a melhor função de cada jogador com a bola (BestRole) e sem a bola (BestOOPRole).
// Aqui elas viram sugestões: a vaga do time ideal combina com a função em que o FM o vê melhor?

// Posição do Radar a que cada função pertence (pelos nomes do FM em português de Portugal).
function roleGroup(name) {
  const n = String(name || "").toLowerCase();
  if (!n) return null;
  if (/guarda-redes|goleiro/.test(n)) return "GOL";
  if (/extremo|avançado interior|ala ofensiv/.test(n)) return "PON";
  if (/lateral|^ala\b|ala de/.test(n)) return "LAT";
  if (/central|líbero|libero|defesa/.test(n)) return "ZAG";
  if (/médio defensivo|trinco|pivô defensivo|regista|médio recuado/.test(n)) return "VOL";
  if (/médio ofensivo|entrelinhas|número 10|enganche|segundo avançado|falso/.test(n)) return "MEI";
  if (/avançado|ponta de lança|homem-alvo|alvo/.test(n)) return "CA";
  if (/médio/.test(n)) return "MC";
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
      <span class="rl-c"><small>com bola</small>${esc(p.bestRole || "–")}</span>
      <span class="rl-c"><small>sem bola</small>${esc(p.bestOop || "–")}</span>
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
