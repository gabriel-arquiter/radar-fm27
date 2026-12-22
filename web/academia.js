// ===== Academia: as categorias que o FM não simula (Sub-10, 12, 14 e 16) =====
// O FM só cria o garoto na peneira. Antes disso ele vive aqui: treina, joga, assina e muda de categoria no mesmo
// calendário do save. O Sub-18 em diante é o time de verdade do FM, lido do save.
// Nada disto fica gravado como "estado": o Radar guarda só a fundação e as suas decisões, e refaz a história até o dia
// do save. Por isso, voltar para um save antigo leva a Academia de volta junto, sem conta errada.

const AC_CATS = [10, 12, 14, 16], AC_FOCI = { eq: ["Equilibrado", "auto"], tec: ["Técnico", "ball"], fis: ["Físico", "gym"], tat: ["Tático", "board"], men: ["Mental", "brain"] };
const AC_KEYS = {
  tec: ["Crossing", "Dribbling", "Finishing", "FirstTouch", "Heading", "Passing", "Tackling", "Technique", "Marking", "Handling", "Reflexes", "Kicking"],
  fis: ["Acceleration", "Agility", "Balance", "JumpingReach", "Pace", "Stamina", "Strength", "NaturalFitness", "AerialReach"],
  tat: ["Positioning", "Movement", "Anticipation", "Decisions", "Teamwork", "Vision", "OneOnOnes", "CommandOfArea"],
  men: ["Determination", "WorkRate", "Concentration", "Composure", "Bravery", "Aggression", "Flair", "Leadership"],
};
const AC_FAM = Object.fromEntries(Object.entries(AC_KEYS).flatMap(([f, ks]) => ks.map(k => [k, f])));
const AC_GKK = new Set(["Handling", "Reflexes", "Kicking", "AerialReach", "OneOnOnes", "CommandOfArea"]);
const AC_NAMES = {
  br: ["Arthur Davi Miguel Heitor Gael Bernardo Samuel Ravi Pedro Lorenzo Kauã Ryan Caio Enzo Murilo Breno Yuri Igor Vitor Luan Wesley Otávio Danilo Erick Thiago Jonas Renan Nathan Cauê Emanuel Anderson Marcelo Juan Diego Everton", "Silva Souza Oliveira Pereira Lima Costa Ribeiro Alves Rocha Barbosa Nunes Moreira Teixeira Cardoso Batista Freitas Campos Moura Pinto Ramos Santana Rezende Azevedo Borges Coutinho Farias Guimarães Peixoto Viana Xavier"],
  pt: ["Tomás Duarte Afonso Martim Rodrigo Gonçalo Simão Diogo Salvador Tiago Francisco Guilherme Dinis Rafael Nuno André Rúben Bernardo Hugo Filipe", "Ferreira Carvalho Marques Lopes Correia Matos Pinheiro Tavares Neves Fonseca Machado Leite Antunes Cunha Brito Simões Pires Baptista Figueiredo Vieira"],
  es: ["Mateo Thiago Joaquín Bautista Lautaro Santino Benjamín Valentín Tomás Facundo Nicolás Iker Hugo Álvaro Adrián Emiliano Franco Ramiro Bruno Julián", "García Fernández Romero Acosta Benítez Medina Herrera Molina Castro Ortiz Suárez Vega Ríos Cabrera Paredes Ibarra Navarro Salinas Quiroga Peralta"],
  it: ["Leonardo Francesco Alessandro Lorenzo Mattia Andrea Gabriele Riccardo Tommaso Edoardo Matteo Giuseppe Antonio Federico Samuele", "Rossi Russo Ferrari Esposito Bianchi Romano Colombo Ricci Marino Greco Bruno Gallo Conti Costa Giordano"],
  fr: ["Gabriel Léo Raphaël Louis Lucas Adam Jules Hugo Maël Noah Nathan Théo Enzo Sacha Yanis", "Martin Bernard Dubois Thomas Robert Petit Durand Leroy Moreau Laurent Fournier Girard Mercier Dupont Lambert"],
  de: ["Leon Paul Jonas Ben Finn Elias Felix Lukas Maximilian Noah Luis Emil Anton Theo Jakob", "Müller Schmidt Schneider Fischer Weber Meyer Wagner Becker Schulz Hoffmann Koch Bauer Richter Klein Wolf"],
  en: ["Oliver George Harry Jack Noah Leo Oscar Archie Theo Freddie Alfie Henry Arthur Tyler Mason Callum Ethan Jude Kai Finley", "Smith Jones Taylor Brown Wilson Evans Walker Wright Green Hall Wood Clarke Turner Hill Cooper Ward Morris King Baker Cook"],
};
const acLang = n => /brasil/i.test(n) ? "br" : /portugal|angola|moçambique|cabo verde/i.test(n) ? "pt" : /itália/i.test(n) ? "it" : /frança|bélgica|senegal|costa do marfim/i.test(n) ? "fr" : /alemanha|áustria|suíça/i.test(n) ? "de" : /espanha|argentina|uruguai|paraguai|chile|peru|colômbia|bolívia|equador|venezuela|méxico/i.test(n) ? "es" : "en";

// ---------- Sorte com semente: a mesma decisão no mesmo dia dá sempre o mesmo resultado ----------
function acRng(key) {
  let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  const f = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.n = () => Math.sqrt(-2 * Math.log(1 - f() * .999999)) * Math.cos(2 * Math.PI * f());
  f.pick = a => a[Math.floor(f() * a.length)];
  f.pois = l => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= f(); } while (p > L); return k - 1; };
  return f;
}
const acNum = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5), acIso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const acBr = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`, acToday = () => isoDay(gameDay());
const acClamp = (v, a, b) => Math.max(a, Math.min(b, v));

// quanto do potencial um garoto já mostra em cada idade
const AC_CURVE = [[8, .28], [10, .36], [12, .46], [14, .58], [16, .70], [18, .80], [20, .89], [23, 1]];
function acShare(a) { if (a <= 8) return .28; for (let i = 1; i < AC_CURVE.length; i++) if (a <= AC_CURVE[i][0]) { const [x0, y0] = AC_CURVE[i - 1], [x1, y1] = AC_CURVE[i]; return y0 + (y1 - y0) * (a - x0) / (x1 - x0); } return 1; }
const acAge = (k, n) => (n - k.born) / 365.25, acCatOf = (k, y) => { const a = y - k.by; return a <= 10 ? 10 : a <= 12 ? 12 : a <= 14 ? 14 : a <= 16 ? 16 : 18; };

function acKid(rng, id, year, birthYear, G, day, bonus = 0) {
  const nm = AC_NAMES[G.lang], g = rng.pick(["GOL", "ZAG", "ZAG", "LAT", "LAT", "VOL", "MC", "MC", "MEI", "PON", "PON", "CA", "CA"]);
  const born = acNum(`${birthYear}-01-01`) + Math.floor(rng() * 364);
  // potencial: a maioria não chega ao profissional; a estrutura sobe a média e a chance da joia
  let pot = 7.2 + G.niv.rec * .45 + bonus + rng.n() * 1.9; if (rng() < .012 + G.niv.rec * .004) pot += 3 + rng() * 2.5;
  pot = acClamp(pot, 4, 19);
  const off = {}, W = ROLE_W[g];
  for (const k of Object.keys(AC_FAM)) off[k] = AC_GKK.has(k) && g !== "GOL" ? -9 : rng.n() * 1.6 - (W[k] ? 0 : .9);
  const ws = Object.entries(W).filter(([k]) => off[k] != null), m = ws.reduce((s, [k, w]) => s + off[k] * w, 0) / ws.reduce((s, [, w]) => s + w, 0);
  for (const [k] of ws) off[k] -= m;
  const mat = rng.n() * .035, k = { id, n: `${rng.pick(nm[0].split(" "))} ${rng.pick(nm[1].split(" "))}`, nat: G.nat, by: birthYear, born, g, side: rng() < .5 ? "D" : "E", foot: rng() < .76 ? "direito" : "esquerdo", ht: Math.round(acClamp((g === "GOL" || g === "ZAG" ? 185 : g === "CA" ? 181 : 175) + rng.n() * 5, 164, 201)),
    pot, mat, off, prof: acClamp(rng.n() * .06, -.14, .14), err: rng.n(), mor: 70, prog: "", up: 0, in: day, st: "ativo", s: { j: 0, g: 0, a: 0, r: 0 }, t: { j: 0, g: 0, a: 0 }, inj: 0, ct: "", hist: [] };
  k.lv = pot * acClamp(acShare(acAge(k, day)) + mat, .2, 1);
  return k;
}
const acAttr = (k, a) => k.off[a] == null ? null : acClamp(k.lv + k.off[a], 1, 20);
// o olheiro não enxerga o potencial: estima uma faixa, que aperta com a idade
function acPot(k, day) { const e = Math.max(.6, (18.5 - acAge(k, day)) * .3), c = k.pot + k.err * e * .8; return { lo: acClamp(c - e, k.lv, 20), hi: acClamp(c + e, k.lv + .4, 20), mid: acClamp(c, k.lv, 20) }; }
const acGrade = v => v >= 14 ? "A" : v >= 11.5 ? "B" : v >= 9.5 ? "C" : v >= 7.5 ? "D" : "E";

// ---------- Situações que pedem resposta: vence no último dia do mês ----------
const AC_EV = {
  emp: { ic: "money", t: k => `Um empresário procurou a família de ${k.n}`, d: () => "Ele promete teste em clube grande. Sem resposta, a família fica sozinha com ele.", o: [["Reunir com a família", 0, 10, .04], ["Oferecer bolsa", 1, 16, .01], ["Deixar como está", 0, -8, .16]], ok: k => k.a >= 12 },
  club: { ic: "door", t: (k, e) => `${e.club} quer levar ${k.n}`, d: k => k.ct ? "Ele tem contrato com você: o outro clube precisa pagar pela formação." : "Ele não tem contrato: pode sair sem pagar nada.", o: [["Segurar com plano de carreira", .6, 12, .12], ["Subir o auxílio", 1.6, 18, .05], ["Negociar a saída", -3, 0, 1]], ok: k => k.a >= 13 },
  fam: { ic: "home", t: k => `A família de ${k.n} pode mudar de cidade`, d: () => "O pai recebeu proposta de trabalho longe daqui.", o: [["Oferecer alojamento", 1.4, 12, .04], ["Ajudar no transporte", .5, 4, .18], ["Desejar boa sorte", 0, 0, .75]], ok: k => k.a >= 11 },
  esc: { ic: "doc", t: k => `As notas de ${k.n} caíram na escola`, d: () => "A escola pediu uma conversa. Treinar demais nesta idade cobra seu preço.", o: [["Pagar reforço escolar", .5, 8, .01], ["Dar uma semana de folga", 0, 4, .02], ["Não mexer", 0, -10, .05]], ok: () => true },
  res: { ic: "clock", t: k => `${k.n} quer jogar mais`, d: () => "Ele treina bem e não entende por que fica no banco.", o: [["Prometer minutos", 0, 14, .01], ["Explicar o plano dele", 0, 5, .02], ["Ignorar", 0, -14, .07]], ok: () => true },
  cre: { ic: "med", t: k => `${k.n} cresceu rápido e sente dores`, d: () => "Estirão de crescimento: joelho e calcanhar reclamam.", o: [["Poupar por um mês", 0, 2, 0, 30], ["Fisioterapia", .7, 6, 0, 10], ["Seguir treinando", 0, -6, .02, 60]], ok: k => k.a >= 11 && k.a < 16 },
  sob: { ic: "up", t: k => `O treinador quer ${k.n} na categoria de cima`, d: () => "Ele sobra entre os da idade dele. Lá em cima vai sofrer no começo e crescer mais depressa.", o: [["Subir agora", 0, 10, 0, 0, 1], ["Esperar o fim do ano", 0, -2, 0]], ok: k => k.a < 15.5 && !k.up },
};

// ---------- A história inteira, do dia da fundação até `until` ----------
function acRun(mem, until, projFrom) {
  const G0 = mem.inicio; if (!G0) return null;
  const G = { ...G0, niv: { ...G0.niv }, lang: acLang(G0.nat || "") }, d0 = acNum(G0.d0), end = Math.min(acNum(until), d0 + 365 * 40), unit = G0.verba / 12 / 100;   // 1 unidade = 1% da verba do mês
  const dec = Object.keys(mem).filter(k => /^\d{4}-\d\d$/.test(k)).sort().flatMap(k => mem[k]).filter(x => x[0] >= G0.d0 && x[0] <= until);
  const R = { G, kids: [], cand: new Map(), log: [], ev: [], cups: [], foc: { 10: "eq", 12: "eq", 14: "eq", 16: "eq" }, scouts: new Set(["cidade"]), watch: new Set(), cash: G0.verba / 4, flow: [], T: {}, last: [], next: [], unit, today: end, inv: 0, seasons: [] };
  let nid = 1, di = 0;
  const seedAt = n => G0.seed + (projFrom && n > projFrom ? "p" : ""), rng = (n, w) => acRng(`${seedAt(n)}|${n}|${w}`);
  const note = (n, ic, t, k, tone = "") => R.log.push({ d: acIso(n), ic, t, id: k && k.id, tone });
  const kid = id => R.kids.find(k => k.id === +id), act = () => R.kids.filter(k => k.st === "ativo"), pay = (n, v, l) => { R.cash -= v; R.flow.push([acIso(n).slice(0, 7), -v, l]); };
  const catNow = (k, y) => { const c = acCatOf(k, y); return k.up && c < 18 ? Math.min(18, c + 2) : c; };
  const add = (n, y, by, w, bonus) => { const k = acKid(rng(n, "novo" + w + nid), nid++, y, by, G, n, bonus); k.cat = catNow(k, y); R.kids.push(k); return k; };
  const leave = (n, k, why, tone) => { k.st = "saiu"; k.out = acIso(n); k.why = why; note(n, "door", `${k.n} deixou a Academia: ${why}.`, k, tone); };
  const y0 = +G0.d0.slice(0, 4);
  for (const c of AC_CATS) for (let i = 0; i < 16; i++) { const k = add(d0, y0, y0 - c + (i % 2), "f" + c); if (i < 2) { k.g = "GOL"; for (const a of AC_GKK) k.off[a] = 0; } }
  note(d0, "seed", "A Academia abriu as portas com 64 garotos, do Sub-10 ao Sub-16.");

  // campeonato: 12 clubes em turno único, um por semestre
  const cup = (n, y, half) => {
    for (const c of AC_CATS) {
      const r = rng(n, "tab" + c), T = [{ me: true, name: G.club, uid: G.clubUid }, ...G0.div.map(([uid, name]) => ({ uid, name }))];
      T.forEach(t => { Object.assign(t, { p: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, f: 1 + r.n() * .11 }); });
      const o = T.map((_, i) => i).slice(1).sort((a, b) => acRng(`${n}|${c}|${a}`)() - acRng(`${n}|${c}|${b}`)()), ring_ = [0, ...o];
      const rounds = []; for (let q = 0; q < T.length - 1; q++) { const L = []; for (let i = 0; i < T.length / 2; i++) { const a = ring_[i], b = ring_[T.length - 1 - i]; L.push((q + i) % 2 ? [a, b] : [b, a]); } rounds.push(L); ring_.splice(1, 0, ring_.pop()); }
      R.T[c] = { y, half, T, rounds, i: 0, res: [] };
    }
  };
  const lineup = c => act().filter(k => k.cat === c && !(k.inj > 0)).sort((a, b) => b.lv - a.lv);
  const typical = c => (7.2 + 3 * .45) * acShare(c - .4);
  const round = (n, y) => {
    for (const c of AC_CATS) {
      const C = R.T[c]; if (!C || C.i >= C.rounds.length) continue;
      const pl = lineup(c), xi = []; const gk = pl.find(k => k.g === "GOL"); if (gk) xi.push(gk); for (const k of pl) if (xi.length < 11 && k !== gk && k.g !== "GOL") xi.push(k);
      const bench = pl.filter(k => !xi.includes(k)).slice(0, 5), mine = xi.length >= 7 ? xi.reduce((s, k) => s + k.lv, 0) / xi.length / typical(c) * (gk ? 1 : .8) : .5;
      for (const [a, b] of C.rounds[C.i]) {
        const A = C.T[a], B = C.T[b], r = rng(n, `jg${c}.${a}.${b}`), fa = A.me ? mine : A.f, fb = B.me ? mine : B.f, d = acClamp((fa - fb) * 2.4, -1.3, 1.3);
        const ga = r.pois(1.45 * Math.exp(d)), gb = r.pois(1.2 * Math.exp(-d));
        A.j++; B.j++; A.gp += ga; A.gc += gb; B.gp += gb; B.gc += ga; if (ga > gb) { A.p += 3; A.v++; B.d++; } else if (gb > ga) { B.p += 3; B.v++; A.d++; } else { A.p++; B.p++; A.e++; B.e++; }
        if (!A.me && !B.me) continue;
        const gf = A.me ? ga : gb, gs = A.me ? gb : ga, opp = A.me ? B : A, sc = [], wG = { GOL: 0, ZAG: .5, LAT: .5, VOL: .6, MC: 1.2, MEI: 2, PON: 3, CA: 4.5 };
        const used = [...xi, ...bench.slice(0, 3)], draw = (ex, w) => { const L = used.filter(k => k !== ex), tot = L.reduce((s, k) => s + w[k.g] * k.lv, 0); let x = r() * tot; for (const k of L) { x -= w[k.g] * k.lv; if (x <= 0) return k; } return L[0]; };
        const pts = new Map(used.map(k => [k, 6.6 + (gf - gs) * .13 + r.n() * .42 + (k.lv / typical(c) - 1) * 1.1]));
        if (used.length) for (let q = 0; q < gf; q++) { const s = draw(null, wG); sc.push(s.id); s.s.g++; s.t.g++; pts.set(s, pts.get(s) + .9); if (r() < .72) { const h = draw(s, { ...wG, MEI: 4, PON: 3.5, MC: 2.5, LAT: 1.6, CA: 1.5 }); if (h) { h.s.a++; h.t.a++; pts.set(h, pts.get(h) + .5); } } }
        for (const [k, v] of pts) { k.s.j++; k.t.j++; k.s.r += acClamp(v, 4.5, 10); k.pl = n; k.mor = acClamp(k.mor + (gf > gs ? .8 : gf < gs ? -.5 : .1), 20, 100); }
        const best = [...pts].sort((x, z) => z[1] - x[1])[0];
        const g = { d: acIso(n), c, opp: opp.name, uid: opp.uid, home: A.me, gf, gs, sc, best: best && best[0].id, r: best && acClamp(best[1], 4.5, 10) };
        C.res.push(g); R.last.push(g);
      }
      if (++C.i === C.rounds.length) {
        const L = C.T.slice().sort((a, b) => b.p - a.p || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp), pos = L.findIndex(t => t.me) + 1;
        R.seasons.push({ y: C.y, half: C.half, c, pos });
        if (pos === 1) { R.cups.push({ y: C.y, half: C.half, c, d: acIso(n) }); note(n, "trophy", `Campeão! O Sub-${c} venceu o ${C.half}º turno de ${C.y}.`, null, "ok"); for (const k of act()) if (k.cat === c) k.mor = Math.min(100, k.mor + 10); }
        else note(n, "flag", `O Sub-${c} fechou o ${C.half}º turno em ${pos}º lugar.`);
      }
    }
  };
  const answer = (n, e, oi, auto) => {
    const k = kid(e.kid), o = AC_EV[e.t].o[oi]; e.done = acIso(n); e.opt = oi; if (!k || k.st !== "ativo") return;
    const r = rng(e.n, `rsp${e.id}.${oi}`), sell = e.t === "club" && oi === 2;
    if (o[1] > 0) pay(n, o[1] * unit * 3, `${o[0]} (${k.n})`);
    k.mor = acClamp(k.mor + o[2], 10, 100); if (o[4]) k.inj = Math.max(k.inj, r() < .5 && oi === 2 ? o[4] : oi === 2 ? 0 : o[4]); if (o[5]) { k.up = 1; k.cat = catNow(k, +acIso(n).slice(0, 4)); }
    if (sell) { const v = k.ct ? unit * 60 * Math.pow(k.pot / 9, 3) : unit * 4; R.cash += v; R.flow.push([acIso(n).slice(0, 7), v, `Saída de ${k.n}`]); leave(n, k, `foi para ${e.club}${k.ct ? ", com pagamento pela formação" : " por um valor simbólico: não tinha contrato"}`); return; }
    if (r() < o[3] * (k.ct ? .35 : 1) * (auto ? 2.5 : 1)) return leave(n, k, e.t === "club" ? `foi para ${e.club}${k.ct ? "" : ", sem pagar nada"}` : e.t === "fam" ? "a família se mudou" : "a família decidiu parar", "bad");
    note(n, AC_EV[e.t].ic, auto ? `${k.n} ficou sem a sua resposta. Ele segue na Academia, mais desanimado.` : `${k.n}: ${lcFirst(o[0])}. Ele segue na Academia.`, k, auto ? "warn" : "");
  };
  const apply = (n, y, [, t, a, b]) => {
    const k = kid(a);
    if (t === "foco") R.foc[a] = b;
    else if (t === "prog" && k) k.prog = b;
    else if (t === "disp" && k && k.st === "ativo") leave(n, k, "dispensado por você");
    else if (t === "ct" && k && k.st === "ativo") { k.ct = b; k.ctd = acIso(n); k.mor = Math.min(100, k.mor + 12); pay(n, unit * (b === "prof" ? 6 : 2), `Contrato de ${k.n}`); note(n, "doc", `${k.n} assinou o ${b === "prof" ? "primeiro contrato profissional" : "contrato de formação"}.`, k, "ok"); }
    else if (t === "resp") { const e = R.ev.find(x => x.id === a); if (e && !e.done) answer(n, e, +b); }
    else if (t === "obs") R.watch.has(a) ? R.watch.delete(a) : R.watch.add(a);
    else if (t === "conv") {
      const c = R.cand.get(a); if (!c || c.used) return; c.used = 1; pay(n, unit * 1.5, `Teste de ${c.k.n}`);
      const pr = ({ cidade: .92, estado: .72, pais: .52, ext: .34 }[c.reg] || .7) + (G.niv.est - 2) * .06;
      if (rng(n, "conv" + a)() < pr) { const id = nid++; const nk = { ...c.k, id, in: n, cat: catNow(c.k, y) }; R.kids.push(nk); c.kid = id; note(n, "seed", `${nk.n} passou no teste e entrou no Sub-${nk.cat}.`, nk, "ok"); }
      else { c.no = 1; note(n, "door", `${c.k.n} fez o teste e escolheu outro clube.`); }
    }
    else if (t === "din" && +a > 0) { R.cash += +a; R.flow.push([acIso(n).slice(0, 7), +a, "Repasse do clube"]); note(n, "money", `O clube repassou ${moneyAmt(+a)} para a base.`, null, "ok"); }
    else if (t === "olh") { R.scouts.has(a) ? R.scouts.delete(a) : R.scouts.add(a); }
    else if (t === "inv" && G.niv[a] < 5) { pay(n, unit * 40 * G.niv[a], `Obra: ${AC_NIV[a][0].toLowerCase()}`); G.niv[a]++; note(n, "up", `${AC_NIV[a][0]} subiu para ${G.niv[a]} de 5.`, null, "ok"); }
    else if (t === "fila" && k) { k.fila = !k.fila; }
    else if (t === "fm" && k) { k.st = "fm"; k.out = acIso(n); k.fmu = b; note(n, "star", `${k.n} chegou ao FM pela peneira.`, k, "ok"); }
  };

  for (let n = d0; n <= end; n++) {
    const iso = acIso(n), y = +iso.slice(0, 4), md = iso.slice(5), wd = new Date(n * 864e5).getUTCDay();
    // virada do ano: todos sobem de categoria conforme o ano em que nasceram
    if (md === "01-01" && n > d0) {
      for (const k of act()) {
        const c0 = k.cat; k.up = 0; k.cat = catNow(k, y); k.s = { j: 0, g: 0, a: 0, r: 0 };
        if (k.cat === 18 && c0 !== 18) { k.fila = acPot(k, n).mid >= 9; note(n, "star", `${k.n} fechou o ciclo do Sub-16 e está na porta do profissional.`, k, "ok"); }
        else if (k.cat === 18 && y - k.by >= 19 && !k.fila) leave(n, k, "passou da idade sem ir para a peneira");
      }
      for (const c of AC_CATS) { const L = lineup(c); for (const k of L.slice(22)) leave(n, k, "não renovou no fim do ano"); }
      let q = 0; for (let i = 0; i < 9; i++) { add(n, y, y - 9 + (i % 2), "p" + i, 0); q++; }
      for (const c of AC_CATS) { while (act().filter(k => k.cat === c).length < 15) { add(n, y, y - c + (q % 2), "v" + q++, -.4); } if (!act().some(k => k.cat === c && k.g === "GOL")) { const k = add(n, y, y - c, "g" + c); k.g = "GOL"; for (const a of AC_GKK) k.off[a] = 0; } }
      note(n, "team", `Seletiva do ano: ${q} garotos novos.`);
    }
    // calendário: 1º turno de março a maio, 2º de agosto a outubro; quem funda no meio entra no turno seguinte que couber
    if (wd === 6) {
      const live = AC_CATS.some(c => R.T[c] && R.T[c].i < R.T[c].rounds.length), done = h => AC_CATS.some(c => R.T[c] && R.T[c].y === y && R.T[c].half === h);
      if (!live) { if (md >= "03-01" && md <= "05-20" && !done(1)) cup(n, y, 1); else if (md >= "08-01" && md <= "09-28" && !done(2)) cup(n, y, 2); }
      round(n, y);
      for (const k of act()) {
        const a = acAge(k, n), f = k.prog || R.foc[k.cat] || "eq", rate = (acShare(a + 1 / 52) - acShare(a)) * k.pot;
        const m = (.86 + .07 * G.niv.tre) * (.86 + k.mor / 500) * (1 + k.prof) * (k.pl === n ? 1.08 : .97) * (k.inj > 0 ? .3 : 1) * (k.up ? 1.12 : 1);
        k.lv = Math.min(k.pot, k.lv + rate * m);
        if (f !== "eq" && !(k.inj > 0)) { const ks = AC_KEYS[f].filter(x => k.g === "GOL" || !AC_GKK.has(x)); for (const x of ks) k.off[x] = Math.min(4, k.off[x] + .008); for (const o of Object.keys(AC_KEYS)) if (o !== f) for (const x of AC_KEYS[o]) k.off[x] -= .0027; }
        k.inj = Math.max(0, k.inj - 7); k.mor += (68 - k.mor) * .03;
        if (!k.inj && rng(n, "les" + k.id)() < .0035) { k.inj = 10 + Math.round(Math.pow(rng(n, "lt" + k.id)(), 2) * 50); note(n, "med", `${k.n} se machucou: fora por ${k.inj} dias.`, k, "warn"); }
      }
    }
    // começo do mês: contas, garotos observados e situações
    if (md.slice(3) === "01") {
      const mon = iso.slice(0, 7); R.cash += G0.verba / 12; R.flow.push([mon, G0.verba / 12, "Verba da base"]);
      const run = unit * (38 + G.niv.tre * 4 + G.niv.est * 4), people = act().length * unit * .42; pay(n, run, "Estrutura e treinadores"); pay(n, people, "Garotos: lanche, material e transporte"); pay(n, (R.scouts.size + (R.scouts.has("ext") ? .8 : 0)) * unit * 5, "Olheiros");
      const cts = act().filter(k => k.ct).length; if (cts) pay(n, cts * unit * .7, "Bolsas e salários");
      for (const reg of R.scouts) { const r0 = rng(n, "olh" + reg), q = 2 + Math.floor(r0() * 3); for (let i = 0; i < q; i++) { const r = rng(n, `cd${reg}${i}`), c = r.pick(AC_CATS), id = `${mon}.${reg}.${i}`, GG = reg === "ext" ? (z => ({ ...G, nat: z, lang: acLang(z) }))(r.pick(AC_EXT.filter(z => z !== G0.nat))) : G; R.cand.set(id, { id, reg, n, k: acKid(r, id, y, y - c + Math.floor(r() * 2), GG, n, { cidade: .1, estado: .7, pais: 1.3, ext: 1.9 }[reg]) }); } }
      for (const k of act()) if (n % 90 < 31 || !k.hist.length) k.hist.push([iso, +k.lv.toFixed(2)]);
      const r = rng(n, "sit"), pool = act().filter(k => k.cat < 18), nq = 1 + Math.floor(r() * 2.6), used = new Set();
      for (let i = 0; i < nq && pool.length; i++) {
        const L = pool.slice().sort((a, b) => b.pot - a.pot), k = r() < .55 ? L[Math.floor(r() * 12)] : r.pick(pool); if (!k || used.has(k.id)) continue; used.add(k.id);
        const v = { ...k, a: acAge(k, n) }, T = Object.keys(AC_EV).filter(t => AC_EV[t].ok(v) && !(t === "sob" && k.lv < typical(k.cat) * 1.12) && !(t === "res" && k.s.j > 6)), t = r.pick(T);
        R.ev.push({ id: `${mon}.${i}`, n, d: iso, t, kid: k.id, club: r.pick(G0.div)[1] });
      }
    }
    while (di < dec.length && dec[di][0] <= iso) apply(n, y, dec[di++]);
    // último dia do mês: quem ficou sem resposta decide sozinho
    if (acIso(n + 1).slice(8) === "01") for (const e of R.ev) if (!e.done) answer(n, e, e.t === "club" ? 0 : AC_EV[e.t].o.length - 1, true);
  }
  // próximos jogos
  const y = +acIso(end).slice(0, 4); let sat = end + 1; while (new Date(sat * 864e5).getUTCDay() !== 6) sat++;
  for (const c of AC_CATS) { const C = R.T[c]; if (C && C.i < C.rounds.length) { const m = C.rounds[C.i].find(([a, b]) => C.T[a].me || C.T[b].me), o = C.T[C.T[m[0]].me ? m[1] : m[0]]; R.next.push({ d: acIso(sat), c, opp: o.name, uid: o.uid, home: !!C.T[m[0]].me }); } }
  R.year = y; R.act = act();
  R.prest = acClamp(Math.round(18 + (G.niv.tre + G.niv.est + G.niv.rec) * 4 + R.cups.length * 4 + R.kids.filter(k => k.st === "fm").length * 3 + R.act.reduce((s, k) => s + Math.max(0, k.pot - 11), 0) * .8), 1, 100);
  return R;
}
const AC_NIV = { tre: ["Treino da base", "gym", "faz todos evoluírem mais depressa"], est: ["Instalações", "home", "convence mais garotos a ficar"], rec: ["Captação", "eye", "traz garotos melhores"] };
const AC_REG = { cidade: ["Na cidade", "perto de casa: quase todos aceitam o teste"], estado: ["No estado", "garotos melhores, 7 em 10 aceitam"], pais: ["No país", "os melhores, e metade prefere clube maior"], ext: ["No exterior", "só quem vai mudar de país com a família: 1 em 3 aceita"] };
const AC_EXT = ["Argentina", "Uruguai", "Paraguai", "Colômbia", "Chile", "Equador", "Portugal", "Espanha", "Angola", "Senegal"];
const acScCost = (R, k) => R.unit * (k === "ext" ? 9 : 5);

// ---------- Dados e gravação ----------
async function acLoad(force) {
  if ((S.acMem && !force) || S._acLd || !(S.status || {}).club) return;
  S._acLd = 1; const m = await getJson("/api/kv/academia").catch(() => null); S._acLd = 0;
  S.acMem = m || {}; S._ac = null; if (S.page === "academia") render();
}
const acSet = (k, v) => fetch(`/api/kv/academia/set/${encodeURIComponent(k)}/${encodeURIComponent(v == null ? "" : JSON.stringify(v))}`, { headers: { "X-Radar": "1" } }).then(r => r.ok).catch(() => false);
function acData() {
  const m = S.acMem; if (!m || !m.inicio) return null;
  const t = acToday(), key = `${t}|${S._acN || 0}`; if (S._ac && S._ac.key === key && S._ac.mem === m) return S._ac.R;
  if (t < m.inicio.d0) return { early: true };
  const R = acRun(m, t); S._ac = { key, mem: m, R }; return R;
}
async function acDo(t, a, b) {
  const m = S.acMem, d = acToday(), mon = d.slice(0, 7); if (!m || !m.inicio) return false;
  // voltou para um save mais antigo: o que você decidiu "no futuro" é de outra história
  const later = Object.keys(m).filter(k => /^\d{4}-\d\d$/.test(k) && (k > mon || m[k].some(x => x[0] > d)));
  if (later.length && !confirm(`Este save está em ${acBr(d)}, antes de decisões que você já tomou na Academia. Decidir agora apaga o que veio depois desta data. Continuar?`)) return false;
  for (const k of later) { m[k] = m[k].filter(x => x[0] <= d); if (!m[k].length) delete m[k]; if (k !== mon) await acSet(k, m[k] || null); }
  const L = [...(m[mon] || []), b === undefined ? [d, t, a] : [d, t, a, b]];
  if (encodeURIComponent(JSON.stringify(L)).length > 6500) { S.acMsg = "Decisões demais neste mês. Avance o save para o mês seguinte e continue."; render(); return false; }
  m[mon] = L; S._acN = (S._acN || 0) + 1;
  const ok = await acSet(mon, L); S.acMsg = ok ? "" : "Não consegui guardar esta decisão. Confira se o FM está aberto com o save carregado e tente de novo.";
  if (!ok) { m[mon] = L.slice(0, -1); S._acN++; }
  render(); return ok;
}
// a verba anual: a que o FM paga à base, quando o Financeiro já leu; senão, uma estimativa pela folha
function acBudget() {
  const F = S.fin && S.fin.v, y = F && +F.YouthGrantIncome; if (y > 0) return { v: finCur(y) * 12, src: "lida do FM" };
  const w = (S.squad || []).reduce((s, p) => s + (p.wage || 0), 0) * moneyCfg().rate * 52; return { v: Math.max(120000, Math.round(w * .15 / 1000) * 1000), src: "estimada: 15% da folha do time principal" };
}
async function acFound() {
  const st = S.status, me = (S.squad || []).find(p => p.club === st.club) || (S.squad || [])[0] || {}, home = homeNation(), seen = new Set([st.club]), P = [];
  const divs = new Map(divisionsList().map(d => [d.key, d]));
  for (const p of S.players) if (p.club && p.clubUid && !seen.has(p.club) && (divs.get(divKey(p)) || {}).country === home) { seen.add(p.club); P.push({ u: p.clubUid, n: p.club, r: (divs.get(divKey(p)) || {}).rep || 0, d: p.division === me.division ? 0 : 1 }); }
  P.sort((a, b) => a.d - b.d || a.r - b.r); const div = P.slice(0, 40).sort((a, b) => acRng(st.club + a.n)() - acRng(st.club + b.n)()).slice(0, 11).map(c => [c.u, c.n.slice(0, 22)]);
  for (let i = div.length; i < 11; i++) div.push([0, `Escolinha ${"ABCDEFGHIJK"[i]}`]);
  const rep = +((st.next || {}).myRep || (st.money || {}).reputation || 1500), base = rep > 7000 ? 4 : rep > 5000 ? 3 : 2;
  const G = { v: 1, seed: `${st.club}|${st.manager}|${acToday()}`, d0: acToday(), club: st.club, clubUid: me.clubUid || 0, nat: home || "Brasil", niv: { tre: base, est: base, rec: base }, verba: Math.round(acBudget().v), div };
  const ok = await acSet("inicio", G); S.acMsg = ok ? "" : "Não consegui guardar. Confira se o FM está aberto com o save carregado e tente de novo.";
  if (ok) { S.acMem = { inicio: G }; S._acN = (S._acN || 0) + 1; } render();
}

// ---------- Telas ----------
const AC_TABS = [["geral", "Visão geral", "pulse"], ["msgs", "Mensagens", "doc"], ["elenco", "Garotos", "team"], ["jogos", "Jogos", "trophy"], ["captacao", "Captação", "eye"], ["contratos", "Contratos", "shield"], ["historia", "História", "cal"], ["ranking", "Academias do mundo", "chart"], ["peneira", "Peneira do FM", "star"]];
// rosto desenhado (não há foto de quem não existe no FM): sempre o mesmo para o mesmo garoto
function acFace(k, cls = "") {
  const r = acRng(k.n + k.born), sk = r.pick(["#f3cfb3", "#e3b08a", "#c98d64", "#a56a43", "#7b4a2d", "#5c3622"]), hr = r.pick(["#1d1714", "#2b1d16", "#3d2818", "#6b4423", "#a87436"]), h = Math.floor(r() * 4), bg = r.pick(["#dfe9ff", "#e2f4e6", "#fdeccf", "#ece4fb", "#fde2e4"]);
  const hair = ["M11 17c0-8 5-11 9-11s9 3 9 11c-2-4-5-5-9-5s-7 1-9 5Z", "M10 19c-1-9 4-14 10-14s11 5 10 14c-1-3-2-5-3-6-4 1-10 1-14-1-2 2-2 4-3 7Z", "M12 13c1-5 4-7 8-7s7 2 8 7c-2-2-4-3-8-3s-6 1-8 3Z", "M10 18C8 9 13 4 20 4s12 5 10 14l-2-5-3-2-3 2-3-2-3 2-3-1-2 2Z"][h];
  return `<span class="face ac-f ${cls}" aria-hidden="true"><svg viewBox="0 0 40 40"><rect width="40" height="40" fill="${bg}"/><path d="M7 40c1-8 6-10 13-10s12 2 13 10Z" fill="var(--blue)"/><path d="M16.5 25h7v6a3.5 3.5 0 0 1-7 0Z" fill="${sk}"/><ellipse cx="20" cy="19" rx="8.300" ry="9.600" fill="${sk}"/><path d="${hair}" fill="${hr}"/><circle cx="16.800" cy="19.500" r="1" fill="#1b1b1f"/><circle cx="23.200" cy="19.500" r="1" fill="#1b1b1f"/><path d="M17.300 24.200c1.600 1.200 3.800 1.200 5.400 0" fill="none" stroke="#1b1b1f" stroke-width="1"/></svg></span>`;
}
const acKidBtn = k => `<button class="linklike" data-ac="kid" data-a="${k.id}">${esc(k.n)}</button>`;
const acPotBar = (k, day) => { const P = acPot(k, day), x = v => (100 * v / 20).toFixed(1); return `<span class="ac-pb" role="img" aria-label="nível ${lvText(k.lv)}, potencial estimado de ${nf(P.lo, 0)} a ${nf(P.hi, 0)}"><i style="width:${x(k.lv)}%;background:${lvColor(k.lv * 1.6)}"></i><u style="left:${x(P.lo)}%;width:${x(P.hi - P.lo)}%"></u></span>`; };
const acMor = v => v >= 80 ? ["ótimo", "good"] : v >= 60 ? ["bem", ""] : v >= 40 ? ["inquieto", "warn"] : ["quer sair", "bad"];

function acSituations(R) {
  const L = R.ev.filter(e => !e.done && R.kids.find(k => k.id === e.kid && k.st === "ativo")), last = new Date(Date.UTC(+acIso(R.today).slice(0, 4), +acIso(R.today).slice(5, 7), 0)).toISOString().slice(0, 10);
  return `<div class="card-plain"><div class="xi-top"><h2 class="card-title">Pedem uma resposta</h2>${L.length ? `<span class="muted">até ${acBr(last).slice(0, 5)}</span>` : ""}</div>
    ${L.length ? L.map(e => { const k = R.kids.find(x => x.id === e.kid), E = AC_EV[e.t]; return `<div class="ac-ev"><span class="vbd">${acFace(k)}${vtile(E.ic, e.t === "club" ? "bad" : "warn", "xs")}</span><div><b>${esc(E.t(k, e))}</b><p>${esc(E.d(k))} <span class="muted">Sub-${k.cat}, potencial ${acGrade(acPot(k, R.today).mid)}.</span></p><div class="chips">${E.o.map((o, i) => `<button class="btn sm${i ? "" : " primary"}" data-ac="resp" data-a="${e.id}" data-b="${i}">${esc(o[0])}${o[1] > 0 ? ` <small>${moneyAmt(o[1] * R.unit * 3)}</small>` : ""}</button>`).join("")}</div></div></div>`; }).join("")
      : `<p class="muted">Nada pendente. As próximas situações chegam na virada do mês.</p>`}</div>`;
}
// daqui a seis meses, no ritmo de hoje: a mesma simulação, com sorte própria, sem mexer na história de verdade
function acAhead(R) {
  const key = `${R.today}|${S._acN || 0}`; let F = S._acF && S._acF.key === key && S._acF.mem === S.acMem ? S._acF.L : null;
  if (!F) { const P = acRun(S.acMem, acIso(R.today + 182), R.today); F = R.act.filter(k => k.cat < 18).map(k => { const p = P.kids.find(x => x.id === k.id); return p ? { k, a: k.lv, b: p.lv, g: p.lv - k.lv, out: p.st === "saiu" } : null; }).filter(x => x && !x.out).sort((a, b) => b.g - a.g).slice(0, 7); S._acF = { key, mem: S.acMem, L: F }; }
  const mx = Math.max(12, ...F.map(x => x.b));
  return `<div class="card-plain"><h2 class="card-title">Daqui a seis meses</h2><p class="muted">Quem mais deve crescer com o treino de hoje.</p>${F.map(x => `<button class="ac-fw" data-ac="kid" data-a="${x.k.id}">${acFace(x.k, "sm")}<span class="mp-t"><b>${esc(x.k.n)}</b><small>Sub-${x.k.cat} · ${esc(PROFILES[x.k.g].short || x.k.g)}</small></span><span class="ac-gb"><i style="width:${(100 * x.a / mx).toFixed(1)}%"></i><u style="left:${(100 * x.a / mx).toFixed(1)}%;width:${(100 * x.g / mx).toFixed(1)}%"></u></span><b class="good">+${nf(x.g, 1)}</b></button>`).join("")}<p class="note">Previsão: lesões, jogos e as suas respostas mudam o caminho.</p></div>`;
}
// caixa de mensagens: o que pede resposta em cima, notícias embaixo, a carta aberta ao lado
function acInbox(R) {
  const f = S.acMf || "tudo", E = R.ev.filter(e => !e.done && R.kids.find(k => k.id === e.kid && k.st === "ativo")).map(e => ({ id: "e" + e.id, d: e.d, ic: AC_EV[e.t].ic, t: AC_EV[e.t].t(R.kids.find(k => k.id === e.kid), e), kid: e.kid, e, tone: "warn" })), N = R.log.map((l, i) => ({ id: "l" + i, d: l.d, ic: l.ic, t: l.t, kid: l.id, tone: l.tone })).reverse();
  const L = [...E, ...N].filter(m => f === "tudo" || (f === "resp" ? m.e : f === "med" ? m.ic === "med" : f === "camp" ? ["trophy", "flag"].includes(m.ic) : ["seed", "door", "doc", "star", "team"].includes(m.ic))).slice(0, 40), on = L.find(m => m.id === S.acMsgI) || L[0];
  const open = m => { const k = m.kid && R.kids.find(x => x.id === m.kid), D = m.e && AC_EV[m.e.t], P = k && acPot(k, R.today); return `<div class="card-plain ac-mail"><small class="muted">${acBr(m.d)}</small><h2>${esc(m.t)}</h2>${k ? `<div class="ac-mk">${acFace(k, "lg")}<span class="mp-t"><b>${acKidBtn(k)}</b><small>${esc(PROFILES[k.g].name)}, ${Math.floor(acAge(k, R.today))} anos${k.st === "ativo" ? `, Sub-${k.cat}` : ""}</small>${acPotBar(k, R.today)}</span><span class="ac-gr g${acGrade(P.mid)}">${acGrade(P.mid)}</span></div>` : ""}${D ? `<p>${esc(D.d(k))}</p><h3 class="fn-sub">O que você faz?</h3><div class="ac-ops">${D.o.map((o, i) => { const go = m.e.t === "club" && i === 2 ? "sai com certeza" : o[3] * (k.ct ? .35 : 1) > .12 ? "pode sair" : o[3] * (k.ct ? .35 : 1) > .03 ? "pequeno risco de sair" : "deve ficar", mo = o[2] > 8 ? "fica muito animado" : o[2] > 0 ? "fica animado" : o[2] < 0 ? "perde ânimo" : "ânimo igual"; return `<button data-ac="resp" data-a="${m.e.id}" data-b="${i}"><b>${esc(o[0])}</b><small>${mo}, ${go}${o[4] ? `, para por ${o[4]} dias${i === 2 ? " se piorar" : ""}` : ""}</small><em>${o[1] > 0 ? moneyAmt(o[1] * R.unit * 3) : o[1] < 0 ? "gera dinheiro" : "sem custo"}</em></button>`; }).join("")}</div>` : k ? `<div class="chips"><button class="btn sm" data-ac="kid" data-a="${k.id}">Abrir a ficha</button></div>` : ""}</div>`; };
  return `<div class="ac-bar"><div class="seg" role="group" aria-label="Filtrar mensagens">${[["tudo", "Todas"], ["resp", `Pedem resposta${E.length ? ` <small>${E.length}</small>` : ""}`], ["garotos", "Garotos"], ["camp", "Campeonatos"], ["med", "Departamento médico"]].map(([k, l]) => `<button data-ac="mf" data-a="${k}" class="${f === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
    ${L.length ? `<div class="ac-split stk"><div class="card-plain ac-ml">${L.map(m => { const k = m.kid && R.kids.find(x => x.id === m.kid); return `<button class="${on.id === m.id ? "on" : ""}" data-ac="msg" data-a="${m.id}"><span class="vbd">${k ? acFace(k) : vtile(m.ic, m.tone, "sm")}${k ? vtile(m.ic, m.tone, "xs") : ""}</span><span class="mp-t"><b>${esc(m.t)}</b><small>${acBr(m.d)}</small></span>${m.e ? `<span class="fn-tag warn">responder</span>` : ""}</button>`; }).join("")}</div><div>${open(on)}</div></div>` : stateCard("Nada por aqui", "Nenhuma mensagem deste tipo até hoje.")}`;
}
// história: quem se formou, taças e para onde foi o dinheiro
function acStory(R) {
  const day = R.today, G = R.kids.filter(k => k.st === "fm" || k.cat === 18 && k.st === "ativo"), top = R.kids.filter(k => k.t.j).sort((a, b) => b.t.g - a.t.g).slice(0, 5), mon = [...new Set(R.flow.map(f => f[0]))].slice(-12), F = R.flow.filter(f => mon.includes(f[0])), grp = l => /^Contrato|^Bolsas/.test(l) ? "Contratos e bolsas" : /^Teste/.test(l) ? "Testes" : /^Obra/.test(l) ? "Obras" : /^Saída/.test(l) ? "Venda de formação" : /\(/.test(l) ? "Respostas às famílias" : l, by = {}; for (const f of F) by[grp(f[2])] = (by[grp(f[2])] || 0) + f[1];
  const B = Object.entries(by).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...B.map(b => Math.abs(b[1]))), tot = B.reduce((s, b) => s + b[1], 0);
  return `<div class="fin-grid b fn-top0"><div class="card-plain"><h2 class="card-title">Formados na casa</h2>${G.length ? G.slice(0, 10).map(k => `<div class="ac-c">${acFace(k)}<span class="mp-t"><b>${acKidBtn(k)}</b><small>${k.st === "fm" ? `no FM desde ${acBr(k.out)}` : "na porta do profissional"}, ${k.t.j} jogos e ${k.t.g} gols na base</small></span><span class="ac-gr g${acGrade(acPot(k, day).mid)}">${acGrade(acPot(k, day).mid)}</span></div>`).join("") : fnEmpty("star", "Ninguém se formou ainda", "O primeiro grupo sai do Sub-16 em 1º de janeiro.")}</div>
    <div class="card-plain"><h2 class="card-title">Sala de troféus</h2>${R.cups.length ? `<div class="ac-cups">${R.cups.slice().reverse().map(t => `<span>${vtile("trophy", "ok")}<b>Sub-${t.c}</b><small>${t.half}º turno de ${t.y}</small></span>`).join("")}</div>` : fnEmpty("trophy", "A estante espera a primeira taça", "São dois campeonatos por ano em cada categoria.")}${R.seasons.length ? `<h3 class="fn-sub">Últimas campanhas</h3><div class="ac-camp">${R.seasons.slice(-8).reverse().map(x => `<span><em class="${x.pos <= 3 ? "w" : ""}">${x.pos}º</em><small>Sub-${x.c}, ${x.half}º/${String(x.y).slice(2)}</small></span>`).join("")}</div>` : ""}</div></div>
    <div class="fin-grid b"><div class="card-plain"><div class="xi-top"><h2 class="card-title">Balanço de ${mon.length} ${mon.length === 1 ? "mês" : "meses"}</h2><b class="fn-t ${tot < 0 ? "bad" : "good"}">${fnSgn(tot)}</b></div>${B.map(([n, v]) => `<div class="fn-x"><span>${esc(n)}</span><span class="lvbar ${v < 0 ? "out" : "in"}"><i style="width:${(100 * Math.abs(v) / mx).toFixed(0)}%"></i></span><b>${fnSgn(v)}</b><small></small></div>`).join("")}</div>
    <div class="card-plain"><h2 class="card-title">Artilheiros de todos os tempos</h2>${top.length ? top.map((k, i) => `<div class="ac-c"><em class="ac-rk">${i + 1}º</em>${acFace(k)}<span class="mp-t"><b>${acKidBtn(k)}</b><small>${k.t.j} jogos, ${k.t.a} assistências</small></span><b class="fn-t">${k.t.g}</b></div>`).join("") : `<p class="muted">Os gols entram aqui a partir do primeiro turno.</p>`}</div></div>`;
}
function acOverview(R) {
  const day = R.today, A = R.act.filter(k => k.cat < 18), gem = A.slice().sort((a, b) => acPot(b, day).mid - acPot(a, day).mid), sc = A.filter(k => k.s.g).sort((a, b) => b.s.g - a.s.g)[0], av = k => k.s.j ? k.s.r / k.s.j : 0, form = A.filter(k => k.s.j >= 3).sort((a, b) => av(b) - av(a))[0];
  const hl = (t, k, v, s) => k ? `<button class="ac-hl" data-ac="kid" data-a="${k.id}">${acFace(k, "lg")}<span><small>${t}</small><b>${esc(k.n)}</b><small>${s}</small></span><em>${v}</em></button>` : "";
  const flow = [...new Set(R.flow.map(f => f[0]))].slice(-6).map(m => ({ m, i: R.flow.filter(f => f[0] === m && f[1] > 0).reduce((s, f) => s + f[1], 0), o: -R.flow.filter(f => f[0] === m && f[1] < 0).reduce((s, f) => s + f[1], 0) })), mx = Math.max(1, ...flow.flatMap(f => [f.i, f.o]));
  return `<div class="ac-hls">${hl("Maior promessa", gem[0], gem[0] ? acGrade(acPot(gem[0], day).mid) : "", gem[0] ? `Sub-${gem[0].cat} · ${esc(PROFILES[gem[0].g].short || PROFILES[gem[0].g].name)}` : "")}${hl("Melhor fase", form, form ? r1(av(form)) : "", form ? `nota média em ${form.s.j} jogos` : "")}${hl("Artilheiro", sc, sc ? sc.s.g : "", sc ? `gols em ${sc.s.j} jogos no ano` : "")}</div>
    <div class="fin-grid b">${acSituations(R)}${acAhead(R)}</div>
    <div class="fin-grid b"><div class="card-plain"><h2 class="card-title">Estrutura</h2>${Object.entries(AC_NIV).map(([k, [t, ic, d]]) => { const v = R.G.niv[k], c = R.unit * 40 * v; return `<div class="ac-niv">${vtile(ic, "", "sm")}<span><b>${t}</b><small>${d}</small></span><span class="ac-dots" aria-label="${v} de 5">${[1, 2, 3, 4, 5].map(i => `<i${i <= v ? ' class="on"' : ""}></i>`).join("")}</span>${v < 5 ? `<button class="btn sm" data-ac="inv" data-a="${k}"${R.cash < c ? " disabled" : ""} title="${R.cash < c ? "Falta dinheiro em caixa" : ""}">Melhorar <small>${moneyAmt(c)}</small></button>` : `<span class="muted">no máximo</span>`}</div>`; }).join("")}</div>
      <div class="card-plain"><h2 class="card-title">Dinheiro da base</h2><div class="ac-flow">${flow.map(f => `<span><span><i class="in" style="height:${(100 * f.i / mx).toFixed(0)}%" title="Entrou ${moneyAmt(f.i)}"></i><i style="height:${(100 * f.o / mx).toFixed(0)}%" title="Saiu ${moneyAmt(f.o)}"></i></span><small>${f.m.slice(5)}/${f.m.slice(2, 4)}</small></span>`).join("")}</div><p class="note">Azul entrou, cinza saiu. Em caixa: <b>${moneyAmt(R.cash)}</b>. É o orçamento da Academia dentro do Radar: nada sai do caixa do clube no FM.</p></div></div>`;
}
function acDetail(R, k) {
  const day = R.today, P = acPot(k, day), a = acAge(k, day), fams = [["tec", "Técnica"], ["fis", "Físico"], ["tat", "Tática"], ["men", "Mental"]], H = [...k.hist, [acIso(day), k.lv]], lo = Math.min(...H.map(h => h[1])) - .3, hi = Math.max(...H.map(h => h[1])) + .3;
  const line = H.length > 1 ? `<svg class="ac-ln" viewBox="0 0 200 50" preserveAspectRatio="none" role="img" aria-label="Evolução do nível, de ${lvText(H[0][1])} a ${lvText(k.lv)}"><polyline points="${H.map((h, i) => `${(200 * i / (H.length - 1)).toFixed(1)},${(48 - 46 * (h[1] - lo) / (hi - lo)).toFixed(1)}`).join(" ")}" vector-effect="non-scaling-stroke"/></svg>` : "";
  const act = k.st === "ativo", can = a >= 16 ? "prof" : a >= 14 ? "form" : "", h = Math.round(k.ht * (a >= 17 ? 1 : .74 + .26 * acClamp((a - 8) / 9, 0, 1)));
  return `<div class="card-plain ac-d"><div class="ac-dh">${acFace(k, "lg")}<div><h2>${esc(k.n)}</h2><p>${Math.floor(a)} anos · ${esc(PROFILES[k.g].name)}${["LAT", "PON"].includes(k.g) ? (k.side === "D" ? " direito" : " esquerdo").replace(/o$/, k.g === "PON" ? "a" : "o") : ""} · ${h / 100 >= 1 ? (h / 100).toFixed(2).replace(".", ",") + " m" : ""} · pé ${k.foot}</p></div><span class="ac-gr g${acGrade(P.mid)}">${acGrade(P.mid)}</span></div>
    <div class="ac-two"><span><small>Nível hoje</small><b>${lvText(k.lv)}</b></span><span><small>Potencial estimado</small><b>${nf(P.lo, 0)} a ${nf(P.hi, 0)}</b></span><span><small>Moral</small><b class="${acMor(k.mor)[1]}">${acMor(k.mor)[0]}</b></span><span><small>No ano</small><b>${k.s.j} j · ${k.s.g} g · ${k.s.a} a</b></span></div>
    ${acPotBar(k, day)}${line}
    ${act ? "" : `<p class="note warn">${k.st === "fm" ? "Já está no FM." : `Saiu em ${acBr(k.out)}: ${esc(k.why)}.`}</p>`}
    <div class="ac-at">${fams.map(([f, t]) => `<div><h3>${vic(AC_FOCI[f][1])}${t}</h3>${AC_KEYS[f].filter(x => k.g === "GOL" || !AC_GKK.has(x)).map(x => { const v = Math.round(acAttr(k, x)); return `<span><em>${esc(ATTR_PT[x])}</em><b class="v${v >= 14 ? 4 : v >= 11 ? 3 : v >= 8 ? 2 : 1}">${v}</b></span>`; }).join("")}</div>`).join("")}</div>
    ${act ? `<label class="pill sel"><span class="k">Programa</span><select data-acsel="prog" data-a="${k.id}"><option value="">O da categoria (${AC_FOCI[R.foc[k.cat] || "eq"][0].toLowerCase()})</option>${Object.entries(AC_FOCI).map(([f, [t]]) => `<option value="${f}"${k.prog === f ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <div class="chips ac-acts">${can && k.ct !== can && k.ct !== "prof" ? `<button class="btn sm primary" data-ac="ct" data-a="${k.id}" data-b="${can}">${can === "prof" ? "Assinar 1º contrato profissional" : "Assinar contrato de formação"}</button>` : k.ct ? `<span class="chip up">${k.ct === "prof" ? "Contrato profissional" : "Contrato de formação"}</span>` : `<span class="chip">Sem contrato: só a partir dos 14 anos</span>`}<button class="btn sm" data-ac="disp" data-a="${k.id}">Dispensar</button></div>` : ""}</div>`;
}
function acSquad(R) {
  const day = R.today, c = S.acCat || 10, isFm = c === 18, so = S.acSort || "pot", av = k => k.s.j ? k.s.r / k.s.j : 0, KEY = { pot: k => acPot(k, day).mid, lv: k => k.lv, nota: av, gols: k => k.s.g * 100 + k.s.a, idade: k => -acAge(k, day), moral: k => -k.mor }, L = R.act.filter(k => k.cat === c).sort((a, b) => KEY[so](b) - KEY[so](a));
  const seg = `<div class="ac-bar"><div class="seg" role="group" aria-label="Categoria">${[...AC_CATS, 18].map(x => `<button data-ac="cat" data-a="${x}" class="${x === c ? "on" : ""}">Sub-${x}<small>${x === 18 ? (S.youth || []).length || "FM" : R.act.filter(k => k.cat === x).length}</small></button>`).join("")}</div>
    ${isFm ? "" : `<label class="pill sel"><span class="k">Foco do treino</span><select data-acsel="foco" data-a="${c}">${Object.entries(AC_FOCI).map(([f, [t]]) => `<option value="${f}"${R.foc[c] === f ? " selected" : ""}>${t}</option>`).join("")}</select></label><label class="pill sel"><span class="k">Ordenar por</span><select data-acsel="sort">${[["pot", "potencial"], ["lv", "nível de hoje"], ["nota", "nota média"], ["gols", "gols"], ["idade", "mais novos"], ["moral", "quem está pior de ânimo"]].map(([k, t]) => `<option value="${k}"${so === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>`}</div>`;
  const sel = R.kids.find(k => k.id === S.acKid) || L[0];
  const row = k => { const m = acMor(k.mor), av = k.s.j ? r1(k.s.r / k.s.j) : "–"; return `<button class="ac-r${sel && sel.id === k.id ? " on" : ""}" data-ac="kid" data-a="${k.id}">${acFace(k, "sm")}<span class="mp-t"><b>${esc(k.n)}</b><small>${esc(PROFILES[k.g].short || k.g)} · ${Math.floor(acAge(k, day))} anos${k.inj ? ` · <span class="bad">fora ${k.inj} dias</span>` : ""}${k.up ? " · joga acima da idade" : ""}</small></span>${acPotBar(k, day)}<span class="ac-gr g${acGrade(acPot(k, day).mid)}">${acGrade(acPot(k, day).mid)}</span><span class="ac-n"><b>${av}</b><small>${k.s.j} j · ${k.s.g} g</small></span><span class="ac-m ${m[1]}">${m[0]}</span></button>`; };
  const list = `<div class="card-plain ac-l"><h2 class="card-title">${isFm ? "Esperando a peneira" : `Sub-${c}: ${L.length} garotos`}</h2>${L.length ? L.map(row).join("") : `<p class="muted">${isFm ? "Ninguém fechou o ciclo do Sub-16 ainda. A virada de categoria é em 1º de janeiro." : "Categoria vazia."}</p>`}<p class="note">Barra: nível de hoje e, listrada, a faixa em que o potencial deve cair. De A (titular de clube grande) a E.</p></div>`;
  const yt = (S.youth || []).slice().sort((a, b) => (((b._lv || {})[b.group]) || 0) - (((a._lv || {})[a.group]) || 0));
  const right = isFm ? `<div class="card-plain ac-l"><h2 class="card-title">Base de verdade, no FM</h2>${yt.length ? yt.slice(0, 14).map(p => `<button class="mini-p" data-open="${p.idx}">${face(p, "sm")}<span class="mp-t"><b>${esc(p.name)}</b><small>${p.age} anos · ${esc((PROFILES[p.group] || {}).short || "")} · ${esc(p.team || "base")}</small></span><b>${lvText((p._lv || {})[p.group])}</b></button>`).join("") : `<p class="muted">O FM ainda não mandou a lista da base. Ela chega com o save aberto.</p>`}<p class="note">Daqui para a frente quem desenvolve é o FM. O plano de cada um está em <a href="#base">Base</a>.</p></div>` : sel ? acDetail(R, sel) : "";
  return `${seg}<div class="ac-split stk">${list}<div>${right}</div></div>`;
}
function acGames(R) {
  const c = AC_CATS.includes(S.acCat) ? S.acCat : 16, C = R.T[c], nm = id => { const k = R.kids.find(x => x.id === id); return k ? k.n.split(" ")[0] : ""; };
  const seg = `<div class="ac-bar"><div class="seg" role="group" aria-label="Categoria">${AC_CATS.map(x => `<button data-ac="cat" data-a="${x}" class="${x === c ? "on" : ""}">Sub-${x}</button>`).join("")}</div></div>`;
  const cups = `<div class="card-plain"><h2 class="card-title">Troféus</h2>${R.cups.length ? `<div class="ac-cups">${R.cups.slice().reverse().map(t => `<span>${vtile("trophy", "ok")}<b>Sub-${t.c}</b><small>${t.half}º turno de ${t.y}</small></span>`).join("")}</div>` : `<p class="muted">A estante ainda está vazia.</p>`}</div>`;
  if (!C) return seg + `<div class="fin-grid b"><div class="card-plain"><h2 class="card-title">Sem campeonato agora</h2><p>O 1º turno começa em março e o 2º em agosto. Até lá os garotos só treinam.</p></div>${cups}</div>`;
  const T = C.T.slice().sort((a, b) => b.p - a.p || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp), nx = R.next.find(x => x.c === c);
  return seg + `<div class="fin-grid b"><div class="card-plain"><h2 class="card-title">${C.half}º turno de ${C.y}</h2><table class="ac-tb"><thead><tr><th></th><th>Clube</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>SG</th></tr></thead><tbody>${T.map((t, i) => `<tr class="${t.me ? "me" : ""}"><td>${i + 1}</td><td>${crest(t.uid, "xs")}${esc(t.name)}</td><td><b>${t.p}</b></td><td>${t.j}</td><td>${t.v}</td><td>${t.e}</td><td>${t.d}</td><td>${t.gp - t.gc > 0 ? "+" : ""}${t.gp - t.gc}</td></tr>`).join("")}</tbody></table></div>
    <div class="card-plain"><h2 class="card-title">Jogos do Sub-${c}</h2>${nx ? `<div class="ac-g nx"><small>${acBr(nx.d).slice(0, 5)}</small>${crest(nx.uid, "xs")}<span>${nx.home ? "recebe" : "visita"} <b>${esc(nx.opp)}</b></span><em>próximo</em></div>` : ""}${C.res.slice().reverse().map(g => `<div class="ac-g"><small>${acBr(g.d).slice(0, 5)}</small>${crest(g.uid, "xs")}<span><b>${esc(g.opp)}</b><small>${g.sc.length ? `gols: ${esc([...new Set(g.sc)].map(i => nm(i) + (g.sc.filter(x => x === i).length > 1 ? ` (${g.sc.filter(x => x === i).length})` : "")).join(", "))}` : "sem gols nossos"}</small></span><em class="${g.gf > g.gs ? "w" : g.gf < g.gs ? "l" : ""}">${g.gf} a ${g.gs}</em></div>`).join("")}</div></div><div class="ac-gap">${cups}</div>`;
}
// quanto o olheiro já sabe de um garoto: cresce com o tempo de observação, mais rápido na sua lista
const acKnow = (R, c) => Math.round(acClamp(32 + (R.today - c.n) * (R.watch.has(c.id) ? 1.6 : .7) + R.G.niv.rec * 5, 20, 100));
function acSeen(R, c) { const P = acPot(c.k, R.today), w = 1 + (100 - acKnow(R, c)) / 55, h = (P.hi - P.lo) / 2 * w; return { lo: acClamp(P.mid - h, c.k.lv, 20), hi: acClamp(P.mid + h, c.k.lv + .4, 20), mid: P.mid }; }
const acWant = (R, c) => { const p = ({ cidade: .92, estado: .72, pais: .52, ext: .34 }[c.reg] || .7) + (R.G.niv.est - 2) * .06; return p >= .8 ? ["quer muito", "good"] : p >= .6 ? ["interessado", "good"] : p >= .45 ? ["em dúvida", "warn"] : ["difícil", "bad"]; };
function acScout(R) {
  const day = R.today, C = [...R.cand.values()].filter(c => !c.used && day - c.n < 62), W = C.filter(c => R.watch.has(c.id)), f = S.acPos || "", rg = S.acReg || "", cg = +S.acAge || 0, nt = S.acNat || "", nats = [...new Set(C.map(c => c.k.nat))], L = C.filter(c => (!f || c.k.g === f) && (!rg || c.reg === rg) && (!nt || c.k.nat === nt) && (!cg || acCatOf(c.k, R.year) === cg)).sort((a, b) => acPot(b.k, day).mid - acPot(a.k, day).mid);
  const row = c => { const P = acSeen(R, c), w = R.watch.has(c.id), kn = acKnow(R, c), q = acWant(R, c), x = v => (100 * v / 20).toFixed(1); return `<div class="ac-c">${acFace(c.k)}<span class="mp-t"><b>${esc(c.k.n)}</b><small>${esc(PROFILES[c.k.g].name)}, ${Math.floor(acAge(c.k, day))} anos, ${c.reg === "ext" ? esc(c.k.nat) : lcFirst(AC_REG[c.reg][0])}</small><span class="ac-pb" role="img" aria-label="potencial estimado de ${nf(P.lo, 0)} a ${nf(P.hi, 0)}"><i style="width:${x(c.k.lv)}%;background:${lvColor(c.k.lv * 1.6)}"></i><u style="left:${x(P.lo)}%;width:${x(P.hi - P.lo)}%"></u></span><span class="ac-ms"><small>potencial ${nf(P.lo, 0)} a ${nf(P.hi, 0)}</small><small>conhecido ${kn}%</small><small class="${q[1]}">${q[0]}</small></span></span><span class="ac-gr g${acGrade(P.mid)}">${acGrade(P.mid)}</span><span class="ac-cb"><button class="btn sm primary" data-ac="conv" data-a="${c.id}">Chamar para teste</button><button class="linklike" data-ac="obs" data-a="${c.id}">${w ? "Tirar da lista" : "Observar mais"}</button></span></div>`; };
  const pick = (k, l, v, O) => `<label class="pill sel"><span class="k">${l}</span><select data-acsel="${k}"><option value="">Todos</option>${O.map(([a, b]) => `<option value="${esc(a)}"${String(v) === String(a) ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></label>`;
  return `<div class="ac-bar">${pick("pos", "Posição", f, GROUP_ORDER.map(g => [g, PROFILES[g].name]))}${pick("age", "Categoria", cg || "", AC_CATS.map(c => [c, `Sub-${c}`]))}${pick("reg", "De onde", rg, Object.entries(AC_REG).map(([k, [t]]) => [k, t]))}${nats.length > 1 ? pick("nat", "País", nt, nats.map(n => [n, n])) : ""}</div>
    <div class="fin-grid"><div class="card-plain" data-fit="5" data-fit-item=".ac-c"><div class="xi-top"><h2 class="card-title">Garotos à vista</h2><span class="muted">${L.length}</span></div>${L.length ? L.slice(0, 14).map(row).join("") : `<p class="muted">Nenhum garoto com esse filtro. Os olheiros mandam nomes novos no começo de cada mês.</p>`}<p class="note">Cada teste custa ${moneyAmt(R.unit * 1.5)}. Observar mais aperta a faixa do potencial. O nome some em dois meses.</p></div>
    <div><div class="card-plain"><h2 class="card-title">Olheiros</h2>${Object.entries(AC_REG).map(([k, [t, d]]) => `<div class="ac-niv">${vtile("eye", R.scouts.has(k) ? "ok" : "", "sm")}<span><b>${t}</b><small>${d}</small></span><button class="btn sm" data-ac="olh" data-a="${k}">${R.scouts.has(k) ? "Dispensar" : `Contratar <small>${moneyAmt(acScCost(R, k))}/mês</small>`}</button></div>`).join("")}<p class="note">A FIFA só deixa menor de 18 anos trocar de país em casos raros, como a mudança da família. Por isso o exterior rende poucos nomes.</p></div>
      ${W.length ? `<div class="card-plain ac-gap"><h2 class="card-title">Em observação</h2>${W.map(row).join("")}</div>` : ""}<div class="card-plain ac-gap"><h2 class="card-title">O que falta no elenco</h2>${AC_CATS.map(c => { const N = R.act.filter(k => k.cat === c), few = ["GOL", "ZAG", "LAT", "VOL", "MC", "MEI", "PON", "CA"].filter(g => N.filter(k => k.g === g).length < ({ ZAG: 2, LAT: 2 }[g] || 1)), n = C.filter(x => few.includes(x.k.g) && acCatOf(x.k, R.year) === c).length; return `<div class="ac-lack"><b>Sub-${c}</b><span>${few.length ? few.map(g => `<button class="chip" data-ac="falta" data-a="${g}" data-b="${c}">${esc(PROFILES[g].name)}</button>`).join("") : `<small class="muted">todas as posições cobertas</small>`}</span><small class="${n ? "good" : "muted"}">${few.length ? n ? `${n} à vista` : "ninguém à vista" : ""}</small></div>`; }).join("")}<p class="note">Clique numa posição para filtrar os garotos.</p></div></div></div>`;
}
function acContracts(R) {
  const day = R.today, br = /brasil/i.test(R.G.nat), A = R.act.map(k => ({ k, a: acAge(k, day), P: acPot(k, day).mid })), need = A.filter(x => x.a >= 14 && !x.k.ct || x.a >= 16 && x.k.ct === "form").sort((a, b) => b.P - a.P), has = A.filter(x => x.k.ct), out = R.kids.filter(k => k.st !== "ativo").sort((a, b) => b.out < a.out ? -1 : 1).slice(0, 10);
  const row = x => `<div class="ac-c">${acFace(x.k)}<span class="mp-t"><b>${acKidBtn(x.k)}</b><small>Sub-${x.k.cat} · ${Math.floor(x.a)} anos · ${x.k.ct ? `${x.k.ct === "prof" ? "profissional" : "formação"} desde ${acBr(x.k.ctd)}` : "sem contrato"}</small></span><span class="ac-gr g${acGrade(x.P)}">${acGrade(x.P)}</span></div>`;
  const sign = x => row(x).replace(/<\/div>$/, `<button class="btn sm primary" data-ac="ct" data-a="${x.k.id}" data-b="${x.a >= 16 ? "prof" : "form"}">${x.a >= 16 ? "Assinar profissional" : "Assinar formação"}</button></div>`);
  return `<div class="fin-grid b"><div class="card-plain" data-fit="5" data-fit-item=".ac-c"><h2 class="card-title">Podem assinar</h2>${need.length ? need.slice(0, 12).map(sign).join("") : `<p class="muted">Quem tem idade já assinou.</p>`}<p class="note">Sem contrato, um clube maior leva o garoto sem pagar nada.</p></div>
    <div><div class="card-plain"><h2 class="card-title">A regra</h2>${(br ? [["14 anos", "Contrato de formação, com bolsa de aprendizagem (até antes dos 20). Precisa estar por escrito e registrado."], ["16 anos", "Primeiro contrato profissional, de até 3 anos no futebol. A preferência é do clube que formou."], ["12 aos 23", "Anos que contam na parte do formador (mecanismo de solidariedade da FIFA) quando ele é vendido."]] : [["Antes dos 16", "O vínculo depende da federação do país. No Radar, o contrato de formação abre aos 14."], ["16 anos", "No Radar, abre o primeiro contrato profissional."], ["12 aos 23", "Anos que contam na parte do formador (mecanismo de solidariedade da FIFA) quando ele é vendido."]]).map(([a, t]) => `<div class="ac-rule"><b>${a}</b><p>${t}</p></div>`).join("")}${br ? `<p class="note">Resumo da Lei Geral do Esporte (Lei 14.597/2023, art. 99) para o jogo.</p>` : ""}</div>
    ${(() => { const E = R.ev.filter(e => !e.done && e.t === "club" && R.kids.some(k => k.id === e.kid && k.st === "ativo")), risk = A.filter(x => !x.k.ct && x.a >= 13 && x.P >= 11.5 && !E.some(e => e.kid === x.k.id)).sort((a, b) => b.P - a.P).slice(0, 4); return E.length || risk.length ? `<div class="card-plain ac-gap"><h2 class="card-title">De olho nos seus</h2>${E.map(e => { const k = R.kids.find(x => x.id === e.kid); return `<div class="ac-c">${acFace(k)}<span class="mp-t"><b>${acKidBtn(k)}</b><small>${esc(e.club)} fez contato</small></span><button class="btn sm primary" data-ac="msg" data-a="e${e.id}">Responder</button></div>`; }).join("")}${risk.map(x => `<div class="ac-c">${acFace(x.k)}<span class="mp-t"><b>${acKidBtn(x.k)}</b><small>${x.a < 14 ? "sem idade para assinar, chama atenção" : "sem contrato e com potencial alto"}</small></span><span class="fn-tag bad">risco</span></div>`).join("")}</div>` : ""; })()}
    <div class="card-plain ac-gap"><h2 class="card-title">Com contrato: ${has.length}</h2>${has.length ? has.slice(0, 8).map(row).join("") : `<p class="muted">Ninguém ainda.</p>`}</div>
</div></div>${out.length ? `<div class="card-plain ac-gap"><h2 class="card-title">Saídas</h2><div class="fn-two">${out.map(k => `<div class="ac-c">${acFace(k, "sm")}<span class="mp-t"><b>${acKidBtn(k)}</b><small>${acBr(k.out)}: ${esc(k.st === "fm" ? "subiu para o FM" : k.why)}</small></span></div>`).join("")}</div></div>` : ""}`;
}
// quem forma melhor, com dados reais da base do FM: jogadores de até 21 anos com minutos de verdade em cada clube
function acWorld() {
  const AW = new Map(divisionsList().map(d => [d.key, d])), by = new Map(); for (const p of S.players) if (p.club && p.age <= 21 && (p.minutes || 0) >= 600) { if (!by.has(p.club)) by.set(p.club, { n: p.club, uid: p.clubUid, mine: false, L: [], c: (AW.get(divKey(p)) || {}).country || "" }); const c = by.get(p.club); c.L.push(p); if (p.mine) c.mine = true; }
  const L = [...by.values()].map(c => { c.min = c.L.reduce((s, p) => s + p.minutes, 0); c.rat = c.L.reduce((s, p) => s + (p.rating || 6.5) * p.minutes, 0) / c.min; c.val = c.L.reduce((s, p) => s + (p.val || 0), 0); c.pts = Math.log10(1 + c.min) * 10 + (c.rat - 6.5) * 25 + Math.log10(1 + c.val) * 3; c.best = c.L.sort((a, b) => (b.val || 0) - (a.val || 0))[0]; return c; }).filter(c => c.L.length >= 2).sort((a, b) => b.pts - a.pts);
  if (!L.length) return stateCard("Sem dados da base", "O ranking usa os jogadores de até 21 anos da base lida do FM.");
  const q = fold(S.acQ || ""), pa = S.acPais || "", CC = [...new Set(L.map(c => c.c).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt")), V = L.filter(c => (!q || fold(c.n).includes(q)) && (!pa || c.c === pa)), mx = L[0].pts, me = L.findIndex(c => c.mine);
  return `<div class="card-plain"><div class="xi-top"><h2 class="card-title">${nint(L.length)} clubes que dão minutos a garotos</h2><label class="pill sel"><span class="k">País</span><select data-acsel="pais"><option value="">Todos</option>${CC.map(c => `<option${pa === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label><label class="pill search"><svg><use href="#i-search"/></svg><input type="search" data-acq value="${esc(S.acQ || "")}" placeholder="Buscar clube" aria-label="Buscar clube"></label></div>
    ${me >= 0 ? `<p>Seu clube é o <b>${me + 1}º</b> de ${nint(L.length)}${L[me].c ? ` e o <b>${L.filter(c => c.c === L[me].c).indexOf(L[me]) + 1}º</b> do país` : ""}.</p>` : ""}<div class="ac-w">${V.slice(0, 40).map(c => `<div class="${c.mine ? "me" : ""}"><em>${L.indexOf(c) + 1}º</em><span>${crest(c.uid, "sm")}</span><span class="mp-t"><b>${esc(c.n)}</b><small>${c.L.length} jogadores até 21 anos · ${nint(c.min)} minutos</small></span><span class="lvbar"><i style="width:${(100 * c.pts / mx).toFixed(0)}%"></i></span><button class="mini-p" data-open="${c.best.idx}">${face(c.best, "xs")}<span class="mp-t"><b>${esc(shortName(c.best.name))}</b><small>${c.best.age} anos</small></span></button></div>`).join("") || `<p class="muted">Nenhum clube com esse nome.</p>`}</div><p class="note">Dados reais do seu save: minutos, nota média e valor de quem tem até 21 anos.</p></div>`;
}
function acGate(R) {
  const day = R.today, Q = R.act.filter(k => k.cat === 18), near = R.act.filter(k => k.cat === 16 && R.year - k.by === 16).sort((a, b) => acPot(b, day).mid - acPot(a, day).mid).slice(0, 6), F = (S.fin || {}).v || {}, days = +F.DaysUntilYouthIntake;
  const step = (ic, t, d) => `<div class="ac-st">${vtile(ic, "", "lg")}<b>${t}</b><p>${d}</p></div>`;
  return `<div class="card-plain"><h2 class="card-title">Como um garoto da Academia entra no FM</h2><div class="ac-steps">${step("seed", "Vive no Radar", "Do Sub-10 ao Sub-16 o FM não sabe que ele existe. A ficha dele fica guardada aqui.")}${step("cal", "O FM sorteia a peneira", "Uma vez por ano o jogo cria a própria turma de candidatos, alguns dias antes de você ver.")}${step("swap", "Troca de identidade", "Um candidato sorteado recebe o nome, a idade, a posição, os atributos e o potencial do seu garoto.")}${step("shirt", "Joga de verdade", "Você promove, o FM o trata como qualquer jogador, e dali em diante ele cresce lá.")}</div>
      <p class="note warn">O terceiro passo grava no seu save e ainda não está ligado: precisa ser provado antes numa cópia do save. Até lá, a fila fica guardada e ninguém se perde.</p>${days > 0 ? `<p class="note">Faltam ${nint(days)} dias para a próxima peneira do FM.</p>` : ""}</div>
    <div class="fin-grid b"><div class="card-plain"><h2 class="card-title">Prontos para a peneira</h2>${Q.length ? Q.map(k => `<div class="ac-c">${acFace(k)}<span class="mp-t"><b>${acKidBtn(k)}</b><small>${esc(PROFILES[k.g].name)} · ${Math.floor(acAge(k, day))} anos · nível ${lvText(k.lv)}</small></span><span class="ac-gr g${acGrade(acPot(k, day).mid)}">${acGrade(acPot(k, day).mid)}</span><button class="btn sm${k.fila ? " primary" : ""}" data-ac="fila" data-a="${k.id}" aria-pressed="${!!k.fila}">${k.fila ? "Vai na próxima" : "Colocar na fila"}</button></div>`).join("") : `<p class="muted">Vazia. Quem termina o Sub-16 chega aqui em 1º de janeiro.</p>`}</div>
      <div class="card-plain"><h2 class="card-title">Chegam na próxima virada</h2>${near.length ? near.map(k => `<div class="ac-c">${acFace(k)}<span class="mp-t"><b>${acKidBtn(k)}</b><small>${esc(PROFILES[k.g].name)} · nível ${lvText(k.lv)}</small></span><span class="ac-gr g${acGrade(acPot(k, day).mid)}">${acGrade(acPot(k, day).mid)}</span></div>`).join("") : `<p class="muted">Ninguém no último ano do Sub-16.</p>`}</div></div>`;
}

function pageAcademy() {
  const head = (lead, kp = "") => `<section class="hero"><div>${hero("academia", lead)}</div>${kp}</section>${groupTabs()}`;
  if (!S.acMem) { acLoad(); return head("") + ((S.status || {}).club ? stateCard("Abrindo a Academia", "Buscando a história dos seus garotos.") : noDataState()); }
  const R = acData(), msg = S.acMsg ? `<div class="notice" role="status">${esc(S.acMsg)}</div>` : "";
  if (R && R.early) return head("") + stateCard("Este save é de antes da fundação", `A sua Academia abriu em ${acBr(S.acMem.inicio.d0)} e este save está em ${acBr(acToday())}. Avance o jogo, ou <button class="linklike" data-ac="zero">comece outra a partir de hoje</button>.`);
  if (!R) {
    if (!(S.squad || []).length || !(S.players || []).length) return head("") + noDataState();
    const b = acBudget();
    return head("Categorias que o FM não simula, no mesmo calendário do seu save.") + msg + `<div class="card-plain ac-found"><div class="ac-kids">${[1, 2, 3, 4, 5].map(i => acFace({ n: "f" + i, born: i * 7 }, "lg")).join("")}</div><h2>Abra a sua Academia</h2><p>Sub-10, Sub-12, Sub-14 e Sub-16 com 16 garotos cada: você treina, joga o campeonato, observa, assina e decide. O dia do jogo é o dia da Academia. Quem termina o Sub-16 vai para a fila da peneira do FM.</p>
      <div class="ac-two"><span><small>Verba por ano</small><b>${moneyAmt(b.v)}</b></span><span><small>De onde vem</small><b>${esc(b.src)}</b></span></div><button class="btn primary" data-ac="found">Fundar a Academia hoje, ${acBr(acToday())}</button><p class="note">Fica guardada no Radar. Nada é gravado no seu save.</p></div>`;
  }
  const tab = AC_TABS.some(t => t[0] === S.acTab) ? S.acTab : "geral", A = R.act.filter(k => k.cat < 18), top = A.filter(k => acPot(k, R.today).mid >= 11.5).length, ev = R.ev.filter(e => !e.done).length;
  const kp = `<div class="kpis">${kpi("Garotos", A.length, `${top} com potencial A ou B`)}${kpi("Prestígio", R.prest, `${R.cups.length} ${R.cups.length === 1 ? "título" : "títulos"} da base`, null, "De 1 a 100: estrutura, títulos da base, promessas no elenco e garotos que chegaram ao FM.")}${kpi("Caixa da base", moneyKpi(R.cash), `verba de ${moneyAmt(R.G.verba)} por ano`)}</div>`;
  const body = { geral: acOverview, msgs: acInbox, historia: acStory, elenco: acSquad, jogos: acGames, captacao: acScout, contratos: acContracts, ranking: acWorld, peneira: acGate }[tab](R);
  return head("Do Sub-10 ao Sub-16, no calendário do seu save.", kp) + msg + `<div class="ac-tabs" role="tablist">${AC_TABS.map(([k, l, ic]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? "on" : ""}" data-ac="tab" data-a="${k}">${vic(ic)}${l}${k === "msgs" && ev ? `<em>${ev}</em>` : ""}</button>`).join("")}</div>${body}
    <p class="note ac-foot">Aberta em ${acBr(R.G.d0)}. <button class="linklike" data-ac="zero">Recomeçar do zero</button></p>`;
}
async function acReset() {
  if (!confirm("Apagar esta Academia e todos os garotos dela? Não dá para desfazer. O seu save do FM não muda.")) return;
  for (const k of Object.keys(S.acMem || {})) await acSet(k, null); S.acMem = {}; S._ac = null; S.acKid = null; S._acN = (S._acN || 0) + 1; render();
}
function acClick(t) {
  const b = t.closest("[data-ac]"); if (!b) return false; const { ac, a } = b.dataset;
  if (ac === "tab") { S.acTab = a; render(); }
  else if (ac === "cat") { S.acCat = +a; S.acKid = null; render(); }
  else if (ac === "kid") { const k = ((S._ac || {}).R || { kids: [] }).kids.find(x => x.id === +a); S.acKid = +a; if (k && k.cat < 18 && k.st === "ativo") S.acCat = k.cat; S.acTab = "elenco"; if (k && (k.cat === 18 || k.st !== "ativo") && S.acCat === 18) S.acCat = 16; render(); }
  else if (ac === "msg") { S.acMsgI = a; if (S.acTab !== "msgs") S.acMf = "tudo"; S.acTab = "msgs"; render(); } else if (ac === "falta") { S.acPos = a; S.acAge = b.dataset.b; render(); } else if (ac === "mf") { S.acMf = a; S.acMsgI = null; render(); }
  else if (ac === "found") acFound();
  else if (ac === "zero") acReset();
  else if (ac === "disp") { const k = S._ac.R.kids.find(x => x.id === +a); if (k && confirm(`Dispensar ${k.n}? Ele não volta.`)) acDo("disp", +a); }
  else acDo(ac, ["ct", "fila"].includes(ac) ? +a : a, b.dataset.b);
  return true;
}
document.addEventListener("change", e => { const s = e.target.closest && e.target.closest("[data-acsel]"); if (!s) return; const loc = { pos: "acPos", age: "acAge", reg: "acReg", nat: "acNat", sort: "acSort", pais: "acPais" }[s.dataset.acsel]; if (loc) { S[loc] = s.value; render(); } else acDo(s.dataset.acsel, +s.dataset.a, s.value); });
document.addEventListener("change", e => { if (e.target.matches && e.target.matches("[data-acq]")) { S.acQ = e.target.value; render(); } });
