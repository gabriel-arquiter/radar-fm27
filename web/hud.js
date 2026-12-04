// ===== Painel: a partida em letra grande para o segundo monitor =====
// Sem menu e sem rolagem: placar, quem está por cima, as 3 decisões do momento e o gás de quem está em campo.
// Atualiza junto com o Ao vivo (a cada 2 s) e usa os mesmos avisos (som e Windows).
function pageHud() {
  const L = S.live || {};
  if (!S.live && !S._liveTried) { S._liveTried = 1; getJson("/api/live").then(d => { S.live = d; if (S.page === "painel") render(); }).catch(() => {}); }
  const exit = `<a class="hud-x" href="#aovivo" aria-label="Sair do painel">Sair do painel</a>`;
  if (!L.live && !L.ended && L.matchStatePeriod !== "FullTime")
    return `<div class="hud hud-idle">${exit}<div class="hud-wait"><span class="lc-eye"><i></i>Painel do Radar</span><h1>Esperando a partida</h1>
      <p>Deixe esta tela aberta no segundo monitor. Quando a partida começar no FM, ela vira o seu painel: placar, quem está por cima, as decisões do momento e quem vai cansar.</p>${lvAlertBtns()}</div></div>`;
  const M = liveModel(L), hUid = L["homeTeam.UniqueId"], aUid = L["awayTeam.UniqueId"], homeMine = L.isHomeTeamHuman !== false;
  const dec = (M.ft ? liveSummary(M) : liveDecisions(M)).slice(0, 3);
  const team = (uid, name, mine) => `<span class="hud-tm${mine ? " me" : ""}">${uid ? crest(uid) : ""}<b>${esc(name || "")}</b></span>`;
  const clock = M.ft ? "Fim de jogo" : `<i class="lv-dot on"></i>${esc(L.matchTime || "")} · ${esc(LV_PERIOD[M.period] || M.period || "")}`;
  // quem está por cima: xG dos últimos 10 minutos (o seu lado à esquerda, sempre)
  const a = M.w10.myXg, b = M.w10.opXg, tot = a + b, share = tot > 0.02 ? a / tot : .5;
  // pouco volume (menos de 0,15 de xG somado nos 10 minutos) ainda não diz quem manda
  const lean = tot >= .15 ? share : .5, mood = M.hist.length < 3 ? "Lendo o jogo…" : lean >= .62 ? "Você por cima" : lean <= .38 ? "Eles por cima" : tot < .15 ? "Jogo travado" : "Equilibrado";
  const fit = M.me.filter(p => p.onPitch && p.cond != null).sort((x, y) => x.cond - y.cond).slice(0, 5);
  const bar = v => v >= 80 ? "#4ade80" : v >= 65 ? "#fbbf24" : "#f87171";
  return `<div class="hud">${exit}
    <header class="hud-sb">${team(hUid, L.matchHomeTeamName, homeMine)}
      <div class="hud-sc"><b>${L.matchHomeScore ?? 0}<span>×</span>${L.matchAwayScore ?? 0}</b><small>${clock}</small></div>
      ${team(aUid, L.matchAwayTeamName, !homeMine)}</header>
    <div class="hud-mo"><div class="hud-mo-h"><span>Últimos 10 minutos</span><b class="${lean >= .62 ? "pro" : lean <= .38 ? "bad" : ""}">${mood}</b></div>
      <div class="hud-mo-b"><i style="width:${(100 * share).toFixed(0)}%"></i></div>
      <div class="hud-mo-n"><span>você · xG ${x2(a)}</span><span>eles · xG ${x2(b)}</span></div></div>
    <div class="hud-g">
      <section class="hud-dec"><h2>${M.ft ? "Resumo" : "Agora"}</h2>
        ${dec.length ? dec.map(x => `<div class="hud-d ${x.tone || ""}"><b>${x.title}</b>${x.how ? `<span>${x.how}</span>` : x.why ? `<span>${x.why}</span>` : ""}</div>`).join("") : `<div class="hud-d ok"><b>Nada a mudar agora</b><span>O jogo está dentro do plano.</span></div>`}</section>
      <section class="hud-fit"><h2>Gás em campo</h2>
        ${fit.map(p => `<div class="hud-f"><b>${esc(lvPlain(lvName(p)))}</b><span class="hud-fb"><i style="width:${Math.max(4, Math.min(100, p.cond)).toFixed(0)}%;background:${bar(p.cond)}"></i></span><em>${Math.round(p.cond)}%</em><small>${p.at60 != null && !M.ft ? `60% aos ${p.at60}'` : ""}</small></div>`).join("")}</section>
    </div>
    <footer class="hud-ft"><span><b>${x2(M.myXg)}</b> × ${x2(M.opXg)} xG</span><span><b>${lvSum(M.me, "shots")}</b> × ${lvSum(M.them, "shots")} finalizações</span><span><b>${lvSum(M.me, "sot")}</b> × ${lvSum(M.them, "sot")} no alvo</span><span><b>${M.used}</b> trocas</span>${lvAlertBtns()}</footer>
  </div>`;
}
