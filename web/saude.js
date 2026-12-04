// ===== Saúde da leitura =====
// Um botão no topo mostra se cada fonte de dados chegou inteira do FM e desde quando: elenco, adversário,
// calendário, partidas, base de jogadores, histórico, tática, treino e Sub-20. Verde = tudo certo; âmbar = falta
// algo, mas a tela funciona; vermelho = a fonte não chegou. Cada linha diz o que fazer para resolver.

function hsMark(k) { S._at = S._at || {}; S._at[k] = { t: Date.now(), d: (S.status || {}).gameDate || "" }; }
function hsAgo(k) {
  const a = (S._at || {})[k]; if (!a) return "";
  const m = Math.round((Date.now() - a.t) / 60000);
  return `${m < 1 ? "agora" : m < 60 ? `há ${m} min` : `há ${Math.round(m / 60)} h`}${a.d ? ` · dia ${a.d.slice(0, 5)} do jogo` : ""}`;
}

function hsRows() {
  const st = S.status || {}, nx = st.next || {}, R = [];
  const add = (label, tone, txt, since, fix) => R.push({ label, tone, txt, since: since || "", fix: fix || "" });
  if (!S.online) { add("Ligação com o FM", "bad", "O Radar não está respondendo.", "", "Abra o FM27 com um save. Se já estiver aberto, feche e abra o app Radar FM27."); return R; }
  // elenco
  const sq = S.squad || [], full = sq.filter(p => p.cond != null && attr(p, "Finishing") != null).length;
  if (!sq.length) add("Seu elenco", "bad", "Ainda não chegou.", "", "Carregue o save no FM: o Radar lê o elenco em seguida.");
  else add("Seu elenco", full >= sq.length * .8 ? "ok" : "warn", `${sq.length} jogadores${full < sq.length * .8 ? `, só ${full} com atributos e condição` : ", com atributos e condição"}`, hsAgo("squad"), full < sq.length * .8 ? "O jogo estava ocupado na leitura: avance um dia no FM e o Radar relê." : "");
  // adversário
  if (nx.opponent) {
    const opp = S.opp || [], raw = S.oppRaw || [], kn = opp.filter(p => typeof known === "function" ? known(p) : true).length;
    if (!opp.length && raw.length) add("Próximo adversário", "warn", `O elenco lido ainda é do jogo anterior, não do ${nx.opponent}.`, hsAgo("squad"), "Avance um dia no FM: o Radar lê o novo adversário logo depois do seu elenco.");
    else if (!opp.length) add("Próximo adversário", "warn", `Elenco do ${nx.opponent} não lido.`, "", "Avance um dia no FM para o Radar ler.");
    else add("Próximo adversário", kn >= opp.length * .5 ? "ok" : "warn", `${nx.opponent}: ${opp.length} jogadores, ${kn} conhecidos pelo olheiro`, hsAgo("squad"), kn < opp.length * .5 ? "No FM: Tácticas → Adversário → Ver Relatório da equipa, para o olheiro observar." : "");
  } else add("Próximo adversário", "warn", "Nenhum jogo marcado no calendário.", "", "");
  // calendário e tabela
  const L = S.league || {}, fx = (L.fixtures || []).length;
  add("Calendário e tabela", fx ? "ok" : "warn", fx ? `${fx} jogos no calendário${(L.table || L.rows || []).length ? ", com a tabela" : ""}` : "Ainda não chegou.", hsAgo("league"), fx ? "" : "O Radar lê o calendário depois do elenco; avance um dia no FM se não aparecer.");
  // partidas: algum jogo que já passou (o Radar guardou a previsão dele) e ainda não foi lido?
  const ms = (S.matches || []).filter(m => m.mine);
  let miss = null;
  try {
    const today = gameDay(), iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    miss = Object.values(predLoad()).filter(p => p.day && p.day < iso && dayDiff(p.day, iso) <= 21 && !predMatchOf(p)).sort((a, b) => a.day < b.day ? 1 : -1)[0] || null;
  } catch { }
  const lastM = ms.slice().sort((a, b) => a.day < b.day ? 1 : -1)[0];
  if (miss) add("Partidas", "warn", `O jogo de ${fmtD(miss.day).slice(0, 5)} contra o ${miss.opp} não foi lido (ou não aconteceu).`, lastM ? `última lida: ${fmtD(lastM.day).slice(0, 5)}` : "", "O Radar lê cada partida sozinho depois do apito final, com o FM e o Radar abertos. Se o jogo foi adiado ou cancelado, o aviso some sozinho.");
  else add("Partidas", ms.length ? "ok" : "warn", ms.length ? `${ms.length} partidas lidas` : "Nenhuma partida lida ainda.", lastM ? `última: ${fmtD(lastM.day).slice(0, 5)}` : "", ms.length ? "" : "Jogue uma partida (pode ser amistoso).");
  // base de jogadores
  const np = (S.players || []).length;
  if (!np) add("Base de jogadores", S.loading ? "warn" : "bad", S.loading ? "Carregando…" : "Ainda não lida.", "", S.loading ? "" : "Clique em Reler base, no topo (uns 8 minutos, o jogo continua jogável).");
  else add("Base de jogadores", "ok", `${nint(np)} jogadores${st.source ? ` (${st.source})` : ""}`, st.lastScanEnd ? `lida ${baseWhen(st.lastScanEnd)}` : "", "");
  // histórico
  const H = S.hist;
  if (!H || !H.since) add("Histórico de evolução", "warn", "Ainda sem registro.", "", "O Radar começa a guardar no primeiro dia de jogo com ele aberto.");
  else add("Histórico de evolução", "ok", `Desde ${fmtD(H.since).slice(0, 5)}`, H.today ? `última foto: ${fmtD(H.today).slice(0, 5)}` : "", "");
  // tática
  const T = (S.tactic || {}).tactic;
  add("Sua tática", T ? "ok" : "warn", T ? `${(T.players || []).length} jogadores na tática do FM` : "Não lida.", T && T.readAt ? `lida ${readWhen(T.readAt)}` : "", T ? "" : "Em Time, use o botão de ler a tática com a tela Tácticas aberta no FM.");
  // Sub-20
  if (S.youth === undefined) add("Sub-20", "warn", "O plugin desta versão ainda não lê a base.", "", "Reinicie o FM depois de atualizar o Radar: a leitura do Sub-20 entra no plugin.");
  else if (!S.youth.length) add("Sub-20", "warn", "A lista veio vazia do FM.", hsAgo("youth"), "Abra uma vez, no FM, o plantel do Sub-20; o Radar relê no próximo dia.");
  else add("Sub-20", "ok", `${S.youth.length} jogadores`, hsAgo("youth"), "");
  return R;
}

function hsRender() {
  const b = $("live"); if (!b) return;
  let R = []; try { R = hsRows(); } catch (e) { console.warn("saúde", e); }
  const bad = R.filter(r => r.tone === "bad").length, warn = R.filter(r => r.tone === "warn").length;
  // o selo "FM conectado" leva a saúde: um ponto no canto quando falta algo, e o clique abre a lista
  b.classList.remove("hs-ok", "hs-warn", "hs-bad"); b.classList.add(bad ? "hs-bad" : warn ? "hs-warn" : "hs-ok");
  const sum = bad ? `${bad} fonte${bad > 1 ? "s" : ""} sem dados` : warn ? `${warn} aviso${warn > 1 ? "s" : ""}` : "tudo lido";
  if (!(S.status || {}).live) { b.setAttribute("role", "button"); b.tabIndex = 0; b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-controls", "healthPop"); b.setAttribute("aria-label", `${b.textContent.trim()}. Saúde da leitura: ${sum}`); b.title = `Saúde da leitura: ${sum}. Clique para ver o que o Radar recebeu do FM.`; }
  else { b.removeAttribute("aria-haspopup"); b.tabIndex = 0; }
  const pop = $("healthPop"); if (!pop || pop.hidden) return;
  pop.innerHTML = `<div class="hp-h"><b>Saúde da leitura</b><small>O que o Radar recebeu do FM, e quando</small></div>
    ${R.map(r => `<div class="hp-r ${r.tone}"><i></i><span class="hp-t"><b>${esc(r.label)}</b><span>${esc(r.txt)}</span>${r.fix ? `<em>${esc(r.fix)}</em>` : ""}</span><small>${esc(r.since)}</small></div>`).join("")}`;
}

function hsToggle(open) {
  const pop = $("healthPop"), b = $("live"); if (!pop) return;
  pop.hidden = open == null ? !pop.hidden : !open;
  b.setAttribute("aria-expanded", String(!pop.hidden));
  if (!pop.hidden) hsRender();
}
document.addEventListener("click", e => {
  if (e.target.closest("#live") && !(S.status || {}).live) { hsToggle(); return; }
  const pop = $("healthPop"); if (pop && !pop.hidden && !e.target.closest("#healthPop")) hsToggle(false);
});
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.id === "live" && !(S.status || {}).live) { e.preventDefault(); hsToggle(); return; }
  if (e.key === "Escape") { const pop = $("healthPop"); if (pop && !pop.hidden) { hsToggle(false); $("live").focus(); } }
});
