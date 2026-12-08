<div align="center">

<img src="assets/logo.png" alt="Radar FM27" width="96">

# Radar FM27

### Seu analista de desempenho, olheiro e auxiliar técnico ao lado do Football Manager 27.

Lê o seu save ao vivo e transforma os dados do jogo em decisões: quem escalar, quem contratar, quem poupar e como parar o adversário.

[![Baixar para Windows](https://img.shields.io/badge/Baixar_para_Windows-Instalador_%C2%B7_35_MB-2563EB?style=for-the-badge&logo=windows&logoColor=white&labelColor=11141C)](https://github.com/gabriel-arquiter/radar-fm27/releases/latest/download/Instalar.Radar.FM27.exe)
[![Versão](https://img.shields.io/github/v/release/gabriel-arquiter/radar-fm27?style=for-the-badge&label=vers%C3%A3o&labelColor=11141C&color=4E8CFF)](https://github.com/gabriel-arquiter/radar-fm27/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/gabriel-arquiter/radar-fm27/total?style=for-the-badge&label=downloads&labelColor=11141C&color=FFD84A)](https://github.com/gabriel-arquiter/radar-fm27/releases)

![FM27](https://img.shields.io/badge/Football_Manager-27-0B7A3D)
![BepInEx](https://img.shields.io/badge/BepInEx-6_IL2CPP-6E6AE0)
![C#](https://img.shields.io/badge/C%23-.NET_6-512BD4?logo=dotnet&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-sem_build-F7DF1E?logo=javascript&logoColor=black)
![Local](https://img.shields.io/badge/dados-100%25_no_seu_PC-2563EB)
![Atualização](https://img.shields.io/badge/atualiza-sozinho-12A150)

[Instalar](#-instalar-em-2-minutos) · [O que ele faz](#-o-que-ele-faz) · [Telas](#-telas) · [É trapaça?](#%EF%B8%8F-%C3%A9-trapa%C3%A7a) · [Como funciona](#%EF%B8%8F-como-funciona) · [Novidades](#-novidades)

<br>

<img src="assets/inicio.png" alt="Início do Radar FM27" width="900">

<sub>O Radar abre numa janela própria, ao lado do jogo. Tudo nesta tela vem do save.</sub>

</div>

---

## 📰 Novidades

- **08/12/2026** · **v2.39.0** 🚦 **Quantos classificam e quantos caem.** A tabela marca o corte de cada zona (classificação, vagas continentais e queda) e continua na tela durante o mata-mata. O analista responde "quantos caem?" e "quantos pontos faltam pra vaga?" com a distância do seu time para cada zona.
- **08/12/2026** · **v2.38.1** 🏆 **A tabela do campeonato, lida do FM.** A página Hoje mostra a classificação completa, com os pontos em barras e os times que já subiram ou caíram. O analista responde com ela: posição, distância para o líder e para quem vem logo acima e logo abaixo.
- **07/12/2026** · **v2.38.0** 🗣️ **O Analista entende o jeito que você fala.** "É, como é que tá o time?", "quem tá machucado?", "por que eu tô tomando gol?": mais de 100 jeitos de perguntar testados. Na dúvida, ele pergunta se era aquilo, em vez de responder outra coisa. Novas respostas: como o adversário joga, como estão a defesa, o meio e o ataque, sua posição e seus pontos no campeonato, e as notas do jogo em andamento.
- **07/12/2026** · **v2.37.1** 🎙️ **Alt+A dentro do FM.** A página do Radar não ficava esperando o atalho, então ele não respondia. Corrigido, e o painel do Analista agora mostra se o atalho está pronto ou se falta reiniciar o FM.
- **07/12/2026** · **v2.37.0** 🎙️ **O Analista faz muito mais.** Agora ele dá o resumo do dia, responde "e se eu vender o Fulano?", compara um jogador do mercado com o seu, explica o porquê da última resposta, sugere a preleção, monta o time reserva ou jovem e guarda lembretes ("me lembra de renovar com o Fulano amanhã", "me avisa aos 60"). Se você ligar, fala os avisos durante o jogo, e Alt+A abre o microfone dele sem sair do FM. Correção: as dicas ao vivo param de sugerir trocas quando as 5 substituições ou as 3 paradas já foram usadas.
- **07/12/2026** · **v2.36.0** 🎙️ **Analista que conversa por voz.** Clique em Analista, no canto da janela, ou aperte Alt+A e fale: "qual o maior problema do elenco", "quero um ponta direita rápido que faça gols", "mais barato", "como ganhar o próximo jogo". Ele responde falando e por escrito, sempre com os números do seu save, e durante o jogo fala da partida. Também dá para digitar. Grátis, sem IA paga; a voz usa o serviço online do Edge. O Olheiro também passou a evitar quem ganha muito acima do seu elenco.
- **07/12/2026** · **v2.35.0** 🧭 **O campo do Ao vivo igual ao do FM.** "Seu time em campo" mostra a formação da tela do jogo, sempre com os 11, e ganhou as visões "Com a bola" e "Sem a bola", com as posições médias medidas pelo FM. Quem acabou de entrar fica no lugar de quem saiu, com contorno tracejado, até ter minutos suficientes. O campo ficou maior e os jogadores não se sobrepõem mais. O aviso de "nota caindo" não sugere mais trocar o goleiro nem quem veio do banco.
- **07/12/2026** · **v2.34.1** 🎯 **Avisos do jogo corrigidos depois de uma partida inteira acompanhada.** Sem gol repetido na volta do intervalo nem "empataram" com você na frente. Gol deles agora traz quem marcou e quem deve marcar o jogador. Os cartões mostram o número por trás do conselho, não mandam mais jogar por um lado e depois pelo outro, e com o jogo ganho só falam de poupar, lesão e cartão. Leituras novas: defensor deles que erra passe, quem está sem ritmo e como foi a volta do intervalo.
- **07/12/2026** · **v2.34.0** 🎧 **Auxiliar e analista no jogo, e nenhuma partida perdida.** Durante o jogo, o Radar traz leituras do auxiliar técnico e do analista de desempenho, uma de cada vez e sem repetir, com resumo no intervalo e no apito final (dá para desligar em Ao vivo). Cada aviso sai uma vez só, mesmo com o Radar aberto em mais de uma janela. As partidas que tinham ficado de fora são buscadas sozinhas no FM. Na Temporada, o xG de cada jogo aparece em lista, com escudo e placar.
- **07/12/2026** · **v2.33.1** 🪟 **O FM vem para a frente.** Ao clicar em Abrir no FM, a janela do jogo passa na frente das outras. Antes o perfil abria, mas o jogo continuava atrás.
- **07/12/2026** · **v2.33.0** 🔗 **Abrir no FM.** Um clique no Radar abre o perfil do jogador dentro do Football Manager (cartões do "Radar vê", ficha e cartões de jogador). Só mostra a tela, não muda nada no save; a seta de voltar do FM devolve você à tela anterior. Durante uma partida ele não abre.
- **07/12/2026** · **v2.32.3** ⚽ **Véspera de jogo com preparação de jogo.** Quando as sessões de bola parada da semana já estavam usadas, o plano do mês punha trabalho com posse na véspera. Agora entra outra sessão de preparação.
- **07/12/2026** · **v2.32.2** 📆 **Virada do dia mais segura no treino automático.** Logo depois de avançar um dia, com a tabela ainda sendo relida, o Radar podia imaginar um jogo no dia errado e montar a semana em volta dele. Agora ele segue os jogos do calendário do FM e espera a tabela chegar.
- **07/12/2026** · **v2.32.1** 🔁 **O automático percebe quando você troca de save.** Se você carrega outro save, ou volta a um que não foi salvo, o Radar nota e refaz o treino do mês e o individual. Antes ele achava que já estava feito, e no individual tratava os ajustes perdidos como escolha sua.
- **07/12/2026** · **v2.32.0** 📅 **Treino do mês no automático, direto no save.** Ligue o Automático uma vez, em Treino, e o Radar cuida das próximas cinco semanas do time: lê o calendário do FM e troca as sessões por trás, sem abrir tela e sem botão para apertar a cada vez. Ele confere a cada dia do save e ajusta uma semana quando a tabela muda ou quando ela vira a do próximo jogo. O que você mudar à mão no FM fica como você deixou, dia de jogo não muda e dá para desfazer tudo. O mês inteiro leva uns 20 segundos (antes, uns 2 minutos com o FM na tela de Treino). O plano também passou a respeitar uma regra do FM: cada sessão de preparação só entra uma vez entre um jogo e outro.
- **07/12/2026** · **v2.31.0** 🎨 **Radar mais visual.** Cada sessão de treino tem o seu desenho, cada dia mostra a carga em barras e cada jogo, o escudo. No treino individual, o foco mostra os atributos que ele treina, as funções aparecem num campo pequeno e a intensidade num medidor. Os jeitos de jogar viraram mini campos, a comparação com o adversário ganhou barras, a força do time por fase virou uma teia e a Forma recente mostra o xG de cada jogo. Rostos, anéis e ícones entraram em Hoje, Decisões, Sucessão, Rodízio e Folha. Também: em Análise voltaram as abas Liga e Data Hub, e o substituto de um titular lesionado é o mesmo em Hoje, no Resumo e na Escalação para o jogo.
- **07/12/2026** · **v2.30.0** 🎯 **Treino individual no automático, direto no save.** O Radar cuida do foco, da Função CPB, da Função SPB e da intensidade de cada jogador, sem abrir tela no FM e sem botão para apertar a cada vez. Você liga o Automático uma vez, em Treino, e ele confere a cada dia do save e quando o elenco muda. As funções seguem a sua tática, o foco treina o que mais pesa na posição e está mais baixo, e a intensidade só sai do Automático do FM para poupar ou acelerar alguém. O que você mudar à mão no FM ele respeita, nada é enviado durante uma partida e dá para desfazer. A base do mercado agora se atualiza sozinha a cada 14 dias do save, e quem você já contratou some das sugestões na hora. O Hoje não sugere mais amistosos com a temporada em andamento, e os blocos do mercado ganharam espaço entre eles. Vale depois de reabrir o FM.
- **07/12/2026** · **v2.29.0** 🔔 **Aviso dentro do FM refeito, com som e ×, e treino que ataca a área fraca de verdade.** O aviso da partida por cima do jogo não aparecia no FM27; agora aparece como um cartão pequeno no canto, com o escudo ou a foto do jogador, o placar em letra grande, um toque curto (diferente para gol seu, gol deles e intervalo) e uma barra que mostra quando ele some. Só o × recebe clique: no resto o mouse passa para o jogo. No Ao vivo dá para escolher o canto e desligar o som. O treino passa a usar o entendimento tático que o próprio FM mede nas 8 áreas, reconhece o jogo que você acabou de disputar (a Recuperação do dia seguinte fica), nunca mexe no horário da partida e não trata uma folga na tabela como pré-temporada.
- **07/12/2026** · **v2.28.0** 📅 **Treino do mês, olheiro por frase e você contra a liga.** O Treino mostra o mês todo, dia a dia, montado em volta de cada jogo: recuperação depois, véspera leve, trabalho tático nas áreas fracas e semanas com dois jogos respeitadas. O Radar lê o calendário do FM, mostra o que está diferente e aplica uma semana ou o mês de uma vez, com botão de parar e de desfazer. No modo automático (você liga), basta abrir a tela de treino no FM: cada semana é aplicada uma vez só, e o que você mudar depois fica como você deixou. Dia de jogo e viagem não são mexidos, e nada é aplicado durante uma partida. No Mercado, a aba Olheiro aceita pedido em português ("zagueiro rápido e forte", "lateral que cruza, fim de contrato") e acha quem joga como um jogador seu em três prazos: pronto hoje, para desenvolver e aposta. Em Análise, a aba Liga compara cada posição sua com a média e o melhor time da divisão. Vale depois de reabrir o FM.
- **05/12/2026** · **v2.27.0** 📣 **Aviso da partida por cima do jogo.** Gol (seu e deles), intervalo, decisão urgente e o adversário por cima aparecem numa faixa colorida no topo da própria tela do FM, por alguns segundos, sem precisar olhar para a segunda tela nem clicar em nada. O botão "Aviso no FM", no Ao vivo, liga e desliga (ao ligar, aparece um aviso de teste no jogo). Se o FM fechar ao mostrar o aviso, o Radar desliga o recurso sozinho na próxima abertura. Ao atualizar, a janela do Radar agora reabre de verdade, com as opções que impedem o Edge de pô-la para dormir. Vale depois de reabrir o FM.
- **05/12/2026** · **v2.26.2** 🔔 **Aviso da partida na tela do Radar.** O balão do Windows sai sempre na tela principal, e o FM em tela cheia fica por cima dele: ele só aparecia quando você clicava na segunda tela. Agora gol (seu e deles), intervalo, decisão urgente e o adversário por cima aparecem como um aviso grande na própria janela do Radar, em vermelho, verde ou azul, com a borda da janela piscando para chamar o olho de canto; um toque abre o Ao vivo. O aviso do Windows continua, se ligado, na central de notificações. A janela do Radar também não é mais posta para dormir pelo Edge enquanto você está no FM.
- **04/12/2026** · **v2.26.1** 🗂️ **Todas as partidas ficam guardadas, não só a primeira.** O Radar gravava só uma partida por vez que o FM era aberto: ao terminar de ler um jogo, ele parava de vigiar a data da última partida e não percebia os jogos seguintes até reabrir o FM. Agora cada jogo entra em Partidas, no pós-jogo, na conferência das previsões e na memória do adversário logo depois do apito final. Uma partida que aparecia duas vezes na lista some (fica a versão com o resultado). Vale depois de reabrir o FM; os jogos entre 17/04 e 12/06 do save atual não podem ser recuperados pelo Radar.
- **04/12/2026** · **v2.26.0** 🌱 **Base, memória e um Radar que se confere sozinho.** Nova aba Base (em Time): o Sub-20 do clube e quem tem até 23 anos no principal, com o nível de hoje e o projetado para 6 e 12 meses (pelo ritmo real de cada um quando já há histórico), o que fazer com cada um (subir, dar minutos, emprestar, liberar), o treino individual, o tutor veterano e o alerta de quem parou de evoluir. O pós-jogo fecha o ciclo: o que o Radar previu contra o que deu, quem jogou acima ou abaixo do próprio normal e o treino que o jogo pede, que entra sozinho no plano da semana. O Adversário lembra o último encontro: placar, xG, quem marcou contra você, de onde eles finalizaram, quem rendeu do seu lado e a lição para o próximo jogo. No Mercado, "Compre barato" (jovens que rendem como titulares caros e ganham como reservas, comparados na própria liga) e "Venda caro" (quem vai perder valor e já tem substituto). Clicar no selo "FM conectado", no topo, abre a Saúde da leitura: se cada dado chegou inteiro do FM e desde quando, com um ponto no selo quando falta algo e aviso de jogo não lido. No Ao vivo, o campo mostra onde cada jogador está jogando de fato: a posição média dele na partida, lida do FM a cada poucos segundos (a mesma do painel de análise do jogo), sem nomes uns por cima dos outros (vale depois de reabrir o FM); antes disso, quem entra no lugar de outro aparece na vaga dele, não na posição de origem, e o cartão do campo termina na mesma linha do gráfico ao lado. Cada versão agora passa por um teste automático de todas as telas, com dados reais e faltando, antes de sair. A leitura do Sub-20 vale depois de reabrir o FM.
- **04/12/2026** · **v2.25.0** 📺 **Painel, avisos no Windows e um Radar que aprende.** Novo modo Painel (Ao vivo → Abrir painel): a partida em letra grande para o segundo monitor, com placar, quem está por cima nos últimos 10 minutos, as 3 decisões do momento e o gás de cada jogador. O Ao vivo agora avisa sozinho no gol (seu e deles), no intervalo, na decisão urgente e quando o adversário passa a mandar no jogo, com som e notificação do Windows mesmo com você dentro do FM. O Hoje ganhou as oportunidades do mercado para as suas vagas fracas: quem está sem clube, quem já aceita pré-contrato e quem apareceu ou subiu desde o dia anterior. A previsão de cada jogo fica guardada no PC (não só no navegador), congela durante a partida, reconhece jogo remarcado e, com jogos conferidos, o modelo corrige o próprio viés de gols. O escudo do clube volta a vir do serviço mesmo quando o FM demora a entregar o código do clube (vale depois de reabrir o FM).
- **03/12/2026** · **v2.24.0** 🎯 **O Radar confere as próprias previsões.** Cada previsão de jogo fica gravada e, quando o resultado sai, entra no placar de acertos em Partidas: quantos resultados e placares exatos o Radar acertou, e o que ele disse no último jogo contra o que deu. O escudo do seu clube voltou ao topo (agora vem também das partidas e do calendário quando a leitura do elenco chega sem ele), e uma tela que encontrar um dado inesperado mostra um aviso com "Tentar de novo" em vez de ficar em branco.
- **03/12/2026** · **v2.23.0** 🟢 **Radar vê em todas as telas.** Cada página abre com uma faixa escura de lances: o que o FM não mostra direto, o porquê em números e o caminho exato no FM. Hoje traz a chance de vitória no próximo jogo, o achado mais forte do raio-x e o melhor reforço no orçamento. Treino mostra a fase mais fraca, o foco individual que mais rende e quantas sessões estão diferentes do plano. Condição aponta quem está fora, sem ritmo ou com risco de lesão. Rodízio, Evolução, Folha, Decisões, Mercado, Rankings, Adversário e Partidas também ganharam os seus lances, e tocar num jogador abre a ficha dele. No Ao vivo, o placar ficou simétrico em volta do resultado, e xG, finalizações e chutes no alvo seguem a ordem casa × fora do placar, com o seu lado em negrito.
- **03/12/2026** · **v2.22.0** 🗓️ **Próximos 5 jogos repaginado.** O plano virou uma linha do tempo escura com os 5 jogos lado a lado: chance de vitória de cada um, dificuldade na cor, dias de descanso entre eles (em vermelho quando dá 3 ou menos) e a abordagem sugerida. Em cima, o resumo do período: pontos esperados no campeonato, vitórias esperadas, chance de passar em cada mata-mata e o menor descanso. Toque num jogo e abre o painel dele: placar provável, vitória/empate/derrota, chance de passar de fase somando ida e volta, os 5 jeitos de jogar com veredito, o treino da semana, quem rodar (com os nomes de quem cansa primeiro) e o que mudar no FM.
- **03/12/2026** · **v2.21.0** 🔍 **Raio-X do próximo jogo.** O Próximo jogo abre com a previsão do Radar: chance de vitória, empate e derrota, o placar mais provável e a força, a condição e o ritmo dos dois 11 no dia do jogo. Ao lado, o que só o Radar mostra: quem do adversário está lesionado e quem entra, quantos titulares deles chegam sem ritmo ou cansados, o duelo que você ganha e o que você perde, e o escanteio que funciona. Novos cartões: escalação provável deles no campo (com desfalques, sem ritmo e cansados), duelos que decidem (ponta × lateral, centroavante × zagueiro, meio × meio, pelos atributos), bola parada (cobradores com os nomes do FM, quem mirar e quem marcar na área e a ordem dos pênaltis no mata-mata) e o roteiro do jogo minuto a minuto. O jeito de jogar sugerido usa o nível dos dois 11 quando o olheiro conhece os titulares deles, e o plano dos 5 jogos diz o porquê de cada sugestão.
- **03/12/2026** · **v2.20.0** ♟️ **Escolha como jogar contra cada adversário.** O Próximo jogo mostra cinco jeitos de jogar (dominar, pressão alta, equilibrado, contra-ataque, fechar e segurar) e diz se cada um faz sentido contra esse time: pela força dos dois elencos, o mando, a idade e o estilo deles, a velocidade dos setores, o cansaço e o placar da ida. Você escolhe, e o treino da semana, o plano de jogo do Adversário e o pós-jogo seguem a escolha, com as instruções do FM e o que mudar se sair atrás ou na frente. No mata-mata, o Radar reconhece ida e volta, mostra o que cada placar faz com a vaga e põe Penáltis no treino da semana da volta (a ida não tem mais pênaltis). Novo planejamento dos próximos 5 jogos: jeito de jogar de cada um, rodízio e treino da semana.
- **03/12/2026** · **v2.19.1** 🚌 **Dia de jogo não entra nas trocas de treino.** O comparativo "No FM × o que o Radar sugere" não propõe mais trocar as sessões de Viagem nem nada no dia de uma partida: o FM monta esse dia sozinho, e a linha agora diz isso. A contagem de trocas do Hoje segue a mesma regra.
- **02/12/2026** · **v2.19.0** 🎯 **Derrota com 16 chutes no alvo não é "faltou finalizar".** A Análise separa falta de pontaria de goleiro adversário pegando: diz quantas finalizações foram no alvo, o nome e a nota do goleiro deles e se os chutes eram defensáveis. Com a estreia oficial a mais de 6 semanas, o Treino monta semana de intertemporada (técnico, tático, desenvolvimento e físico moderado, sem carga pesada) e diz quando começa a pré-temporada; o Hoje mostra a agenda até a estreia e conta as mesmas trocas de treino que o Treino. O seletor de partidas virou uma lista com escudo, placar, xG, busca e filtro por competição. A busca do topo aceita palavras em qualquer ordem (nome, clube, país, posição), mostra os abertos recentemente e o atalho Ctrl K. O selo do topo mostra "FM conectado" e o dia do save.
- **02/12/2026** · **v2.18.1** 📐 **Cartões lado a lado terminam na mesma linha.** Hoje, Time, Finanças, Treino, Adversário, Partidas e Ao vivo não deixam mais espaço vazio embaixo do cartão mais curto. A Forma recente ganhou os próximos jogos. A lista mais longa mostra o que cabe e um botão "Ver todos" abre o resto. O painel ao lado da tabela do Rodízio acompanha a rolagem. Com jogo rolando, o Ao vivo põe o campo ao lado do gráfico e do adversário, e o banco aparece embaixo, na largura toda.
- **02/12/2026** · **v2.18.0** 🏃 **Amistoso de pré-temporada não é semana de jogo.** Com a estreia oficial a mais de 3 semanas, o Treino monta semana de pré-temporada mesmo com amistoso marcado: base física e entrosamento, véspera leve e recuperação depois, sem bloco defensivo nem bola parada para um jogo que não vale ponto. A Análise diz o que fazer no FM: com muitos chutes de fora da área, aponta quem chuta muito sem Remates de Longe para "Rematar Menos" nas Instruções de Jogador; elogio e cobrança indicam as opções Elogiar e Criticar da ficha do jogador.
- **02/12/2026** · **v2.17.0** 🇧🇷 **Reforço que dá para contratar.** O Mercado e o achado do Início mostram por padrão só jogadores do seu país (botão "Só do Brasil"), sem vaga de estrangeiro nem adaptação; desligue para ver o mundo todo. Na ficha, estrangeiro aparece com o aviso de inscrição e adaptação. A pré-temporada conta os dias até a estreia oficial, mesmo com amistoso antes, e o Hoje pede amistosos quando a estreia está a até 8 semanas e há menos de quatro marcados. As dicas contra o adversário usam as instruções do FM27 conferidas no jogo: Tácticas → Adversário, com Marcação Apertada, Fazer Pressão ("Pressionar sempre") e Desarme ("Ir com calma no desarme").
- **02/12/2026** · **v2.16.0** 🔔 **Ao vivo que diz quem trocar e quando.** Novo Plano de trocas: quem sai, quem entra e em que parada, pela regra do jogo oficial (5 trocas em 3 paradas; o intervalo não gasta parada), com o físico e a nota de cada um. Decisão urgente nova pisca o título da aba em qualquer página do Radar e, com o som ligado, toca um aviso. A nota de cada jogador aparece ao lado da média dele nos últimos jogos, e quem está bem abaixo do normal vira sugestão de troca. O banco mostra a vaga em que cada reserva rende mais. Todos os caminhos "No FM" foram conferidos no FM27 e usam os nomes do jogo: Tácticas → Adversário → Ver Relatório da equipa, Contrato → Iniciar negociações contratuais, Situação de Transferência, Treino → Treino Individual, Portal → Calendário e as instruções como "Fintar Mais" e "Evitar Grandes Desarmes".
- **02/12/2026** · **v2.15.0** ✅ **O que fazer no FM, antes de continuar.** O Hoje abre com uma lista do que fazer no jogo antes de avançar o dia: quem tirar ou poupar na escalação, quem está com risco de lesão ou sem ritmo, reserva melhor que o titular, relatório do adversário, contratos e treino. Cada item diz o motivo em números e o caminho no FM; some sozinho quando o dado muda, e "Já fiz" esconde até o dia seguinte. Ao lado, a forma recente: últimos 5 resultados com xG, o que os números pedem e quem está em alta e em baixa. Nova aba Time → Decisões: um veredito por jogador (renovar, merece jogar, desenvolver, emprestar, vender, deixar o contrato acabar) com o motivo, também na ficha do jogador. Sem relatório do adversário, o Próximo jogo mostra o que já se sabe do elenco deles (tamanho e idade). O "Desfazer" do Treino só aparece quando o FM de fato trocou alguma sessão.
- **02/12/2026** · **v2.14.0** 📏 **O mesmo número em toda tela.** O nível de cada jogador na Folha é o da vaga em que ele joga, com o desconto de improviso, igual ao Time ideal. No próximo jogo, a dificuldade segue o que o FM diz dos elencos ("Equilibrado"), e a reputação aparece como segunda leitura. O Treino usa os 11 da sua tática no FM, cita os jovens pelo nome, diz que a grade é o plano do Radar e não sobrepõe texto no celular. A sucessão só indica herdeiro que chega perto do titular e diz a distância. "Para mudar no FM" pede o relatório do adversário quando o Radar não conhece o ataque deles. O Hoje não alerta lesão de quem volta a tempo, e o selo "liga fraca" acompanha o jogador fora do Ranking. No Ao vivo, o gráfico "Quem está por cima" tem números legíveis e sem corte, o jogo encerrado não mostra mais peças do jogo rolando, e as notas sempre têm uma casa (7,0). As telas passam a usar a tática do FM assim que ela é lida.
- **02/12/2026** · **v2.13.0** 🔗 **Uma fonte para cada decisão.** Sucessão e renovação vêm da mesma lista no Mercado e em Folha e contratos, com o herdeiro do elenco e a opção de fora lado a lado. O amistoso tem um plano só (quem herda a vaga dos veteranos e quem está sem ritmo), e Próximo jogo, Adversário e Rodízio citam esse plano. Cada contagem de jogos diz de onde vem (lidos pelo Radar, com nota, oficiais, últimos 14 dias). "Para mudar no FM" trata quem volta a tempo como disponível e diz a condição da sugestão. O Ao vivo avisa quando o resumo é de um jogo antigo, usa as notas finais da Análise, cabe no celular e tem selos de nota com mais contraste. Na Análise, troca cujo reserva já começou o jogo "não se aplica". Rostos que o FM não tem não são pedidos de novo.
- **02/12/2026** · **v2.12.0** 🧭 **A mesma situação em todas as telas.** Quem volta da lesão antes do jogo aparece como "Volta a tempo" também no Rodízio, e a Condição conta só quem fica fora do jogo. No Mercado, a sucessão olha só a idade; titulares no auge com contrato no último ano aparecem como "Renovar, não substituir". Finanças virou "Folha e contratos" e mudou para Time. Evolução diz "jogos com nota"; os textos da tática falam do comportamento (quem segura a posição, quem não volta para marcar). Um só caminho no FM para o relatório do adversário; o Ao vivo abre direto no estado certo, sem trocar de mensagem. Iniciais que não se confundem com sigla de posição.
- **02/12/2026** · **v2.11.0** 🧩 **Uma regra de disponibilidade para tudo.** Quem volta de lesão antes do jogo entra no time ideal, então uma lesão de 1 dia não cria mais uma "vaga fraca" de mentira (nem reforço, nem treino para ela). "Faça agora no FM" só sugere tirar uma instrução de quem a tem, alas primeiro. Depois do apito, o Ao vivo mostra as notas finais, as mesmas da Análise, e some o "De olho". Em amistoso, o banco e as trocas planejadas põem quem está sem ritmo. A ficha dos seus jogadores mostra a situação de hoje (a mesma da Condição), condição, ritmo e a vaga na sua tática. Hoje diz o critério de cada lista. Partidas e Ao vivo escrevem "Amistoso". Campinho com mais contraste, linhas de texto mais curtas e CSS antigo removido.
- **02/12/2026** · **v2.10.0** 🧭 **Mesma posição em todas as telas.** Quem joga fora da posição de origem aparece igual em Condição, Próximo jogo, Finanças e Partidas: "ZAG → VOL". A ficha diz que minutos e jogos são oficiais, mostra quantos jogos (com amistosos) o Radar leu e sempre lista o nível na vaga da sua tática. Os cartões mostram o estado com um ponto colorido antes do título, no lugar da faixa na lateral. Letras de 10,5 e 11,5 px subiram, linhas longas ficaram mais curtas e não sobra palavra sozinha no fim do parágrafo. A ficha é um diálogo de verdade, e ao fechar o foco volta para quem a abriu; #rodizio leva ao Rodízio.
- **02/12/2026** · **v2.9.0** 🤝 **O Radar não se contradiz mais.** A escalação do jogo tem sempre 11: quem volta a tempo fica, quem está fora dá a vaga ao melhor livre, com o aviso no cartão. "Fora" no Plano de jogo só lista quem não volta a tempo. A Análise usa uma regra só para a qualidade dos chutes e só cobra troca de quem começou o jogo ("não se aplica" para os outros). A legenda da Condição mostra as faixas que valem para a distância do jogo. Hoje, Time e Mercado indicam o mesmo reforço, com o filtro escrito ("até 30 anos, salário até…"). A tática diz se a função é com ou sem bola, e "Faça agora" não manda mexer em lesionado. Amistoso aparece como "Amistoso" e o Treino não o chama de jogo oficial. Trocas planejadas dizem de quem é a idade, e os caminhos apontam para Mercado → Ranking e Próximo jogo → Condição.
- **02/12/2026** · **v2.8.1** 🪟 **Uma janela só e o menu inteiro no topo.** Abrir o Radar com ele já aberto traz a janela que estava aberta para a frente (e fecha as repetidas), em vez de abrir outra; quando há atualização, fecha a janela antiga e abre uma só, já na versão nova. O menu do topo aparece inteiro, até Mercado e Análise, também com o Windows em escala de 125% a 150%: conforme a janela estreita, "Reler base" vira só o ícone, o selo mostra só "base de ontem, 20:48" (ou só a bolinha), e abaixo de 1100 px a busca vira uma lupa que abre ao clicar.
- **02/12/2026** · **v2.8.0** 🧷 **Cada número diz de onde vem.** "Nível do time" diz de qual formação é a média e mostra também o nível dos seus 11 no FM, nas vagas da sua tática. A legenda do Treino mostra só os tipos de sessão que estão na grade, e a dica cita as sessões pelo nome do FM ("Treino físico pesado" → "Condição física"). Na Evolução, "+7" virou "e mais 7" (são atributos, não pontos) e as colunas dizem o que contam. "Tática lida" usa a hora do computador ("hoje, 01:31"), para não confundir com a data do jogo. No celular, o topo mostra só o ícone da marca, sem a busca por cima do nome.
- **02/12/2026** · **v2.7.0** 📏 **Uma escala, um nome.** A pontuação de 0 a 100 do Radar agora se chama **Índice** em todo lugar (Ranking, Data Hub, Time, Hoje); "nota" fica só para a nota do FM em cada jogo (1 a 10), e o rodapé explica as duas. No Próximo jogo, "Seus 11" mostra a vaga de cada um na sua tática e avisa quem está improvisado, igual à escalação do Adversário. O elenco do adversário fica recolhido e o setor contra setor diz quantos jogadores o olheiro conhece e o que significa o "?". Os títulos das páginas usam o mesmo nome do menu (Ranking da posição, Seu time, Análise das partidas), e no celular o menu mostra que dá para rolar para o lado.
- **02/12/2026** · **v2.6.0** ⏱️ **O Radar sabe quando o jogo é.** O dia do jogo vem da data do calendário (o "Amanhã" do FM ficava velho durante a partida), então o Treino não propõe mais troca a partir de um dia de jogo errado; com partida rolando, o "Aplicar no FM" fica bloqueado e o botão traz o aviso "Altera o seu save". Jogo rolando aparece em Hoje e no Próximo jogo (placar, minuto e o primeiro sinal do Ao vivo), e o selo do topo fica vermelho e leva ao Ao vivo. O campo do Ao vivo mostra os 11 (quem não está na tática lida entra na posição de origem, com contorno tracejado). Números com a origem: a ficha separa jogos oficiais da base dos jogos lidos pelo Radar (com amistosos). Contrastes e plurais corrigidos.
- **02/12/2026** · **v2.5.0** 🔎 **Busca de jogador em qualquer tela.** O campo no topo (Ctrl+K) acha qualquer jogador pelo nome, primeiro do seu elenco e depois da base, e abre a ficha com Enter. O "Desfazer" do treino continua lá depois de recarregar a página e diz quando foi aplicado e quais dias muda. A escalação do Adversário voltou para a largura cheia, sem nomes sobrepostos no campo. Ranking e Data Hub explicam no rodapé a diferença entre nota (0 a 100) e nível (1 a 20) e o que são xG, npxG e xA.
- **02/12/2026** · **v2.4.0** 🧩 **Um conselho só, do Hoje ao Rodízio.** Em amistoso ninguém é poupado por idade: o Próximo jogo diz a quem dar minutos (quem está abaixo de 70% de ritmo) e o motivo de cada "Poupe" é o real ("titular nos 2 últimos, 33 anos"), não mais "jogou todas". Hoje abre pelo jogo, com o veredito do Radar pela reputação (o texto do FM aparece como citação). A tática no Time começa por "Faça agora no FM", com até 3 mudanças e o caminho no jogo; as leituras secundárias e "Jogador por jogador" ficam recolhidas. O selo do topo diz "conectado · base de hoje, 20:48" e só vira "jogo ao vivo" com partida rolando; o botão de reler a base tem nome. Condição conta os jogos dos últimos 14 dias certo, V/E/D de Partidas com contraste legível, campinho sem letra de 9,5 px no celular e plurais corrigidos ("1 dia").
- **02/12/2026** · **v2.3.0** ✂️ **Páginas mais curtas e modo pré-temporada.** Com mais de três semanas até a estreia, o Próximo jogo troca o "Poupe" por quantos amistosos marcar e quem está sem ritmo; quem volta de lesão ou férias antes do jogo aparece como "Volta a tempo". A lista de próximos jogos fica só no Próximo jogo (saiu de Hoje, Adversário e Rodízio), e o Adversário não repete o cartão do jogo. Time abre com três respostas (onde reforçar, nível do time, posições sem reserva), e profundidade, funções e a lista completa ficam recolhidas. Em Partidas os mapas ficam recolhidos e a Posição média escreve o nome de cada jogador. Ao vivo sem jogo mostra o último resultado com o link para a análise. Data Hub de times abre numa liga de nível parecido com o seu quando a sua não tem dados.
- **02/12/2026** · **v2.2.0** 🎯 **Uma resposta só em todas as abas.** A escalação do Adversário agora é a sua tática no FM. Longe do jogo, quem está acima de 65% conta como pronto, ninguém é mandado poupar e só o risco de lesão alto vira aviso. O teto do "Cabe no orçamento" é o mesmo em todo lugar e aparece no botão. "Renove" diz até quando. Partidas usa uma contagem só de chutes. Os nomes em inglês das sessões (Build Up, Team Bonding) viraram português e o nome do FM. Observados sem a parede de filtros. Jovens mostra até 21 anos.
- **02/12/2026** · **v2.1.0** 🛡️ **Ações seguras e leitura mais limpa.** No Treino, cada troca tem uma caixa para desmarcar, o "Aplicar" pede confirmação com a contagem e há "Desfazer a última aplicação". Reler a base pede confirmação. Condição agrupa o risco de lesão e quem precisa de minutos numa linha só, com o resumo no topo. Adversário junta os jogadores sem dados numa linha e só compara setores com amostra mínima. Data Hub escreve o nome dos 10 melhores de cada gráfico. Letras pequenas aumentaram e cores de baixo contraste ficaram mais escuras.
- **02/12/2026** · **v2.0.0** 🧭 **Nova organização, por momento do jogo.** O menu agora é Hoje · Próximo jogo · Ao vivo · Time · Treino · Mercado · Análise. **Próximo jogo** junta numa tela quem joga (os seus 11 no FM), quem está fora e quem entra, quem poupar e o que o adversário pede, com abas para Adversário, Condição e Rodízio. **Hoje** abre com os avisos do dia em cartões grandes e clicáveis. Títulos de uma linha, para a resposta aparecer sem rolar. **Mercado** abre no Plano de mercado, e os rankings vêm filtrados por "Cabe no orçamento" (a lista mundial virou o botão "Referência mundial"). Observados mostra todos os marcados, de qualquer posição.
- **02/12/2026** · **v1.9.1** 🧹 **Dados confiáveis:** partida que aparecia duas vezes agora entra uma vez só; a Evolução conta só mudança exata de atributo (faixa de olheiro não vira evolução) e ignora atributo de goleiro em jogador de linha; "titular" é o mesmo em todas as páginas (os 11 da sua tática no FM); cada titular ganha um substituto diferente; a comparação com o adversário só aparece com amostra mínima conhecida; o treino nunca troca sessão de jogo.
- **02/12/2026** · **v1.9.0** 🎯 **Ao vivo refeito** como banco de reservas: o Radar guarda o jogo minuto a minuto e mostra quem está por cima nos últimos 10 minutos (gráfico de xG acumulado com os gols), a tendência da nota de cada jogador, **quando cada um chega a 60% de condição** pelo ritmo de queda, e no máximo três decisões, cada uma com o que fazer no FM e o motivo em números. Campo com o seu time na tática, tabela ordenável com os números de cada jogador e a leitura do adversário. **Tática:** sugestões de instruções individuais pelos atributos (só nas que a função deixa mudar) e as instruções separadas entre as suas e as que a função fixa.
- **02/12/2026** · **v1.8.3** 🏁 Ao vivo no apito final: as dicas de jogo dão lugar ao resumo (resultado contra o xG, se faltou pontaria ou se parou no goleiro, quem fez os gols, melhor e piores, quem terminou abaixo de 70% e os cartões).
- **02/12/2026** · **v1.8.2** 🔁 Ao vivo com substituições: quem entrou aparece em campo com "▲ entrou 45'" e quem saiu vai para baixo, apagado, com "▼ saiu 45'" (pela vaga do time em campo que o FM guarda). O reserva sugerido nas trocas só considera quem ainda não jogou.
- **02/12/2026** · **v1.8.1** ⏸️ Ao vivo no intervalo: resumo do 1º tempo (placar, xG, finalizações, tom da preleção, melhor e piores em campo, quem chega mais gasto ao 2º tempo), aviso de amarelo também para meias e atacantes, e o cansaço dos defensores adversários volta a aparecer (a posição deles vem do texto da posição).
- **02/12/2026** · **v1.8.0** 🔴 **Ao vivo:** durante a partida, a nova aba Ao vivo atualiza a cada 2 segundos com placar, tempo, xG, finalizações e, para cada jogador dos dois times, condição, nota, cartões, lesão e o comentário de desempenho do FM. "O que fazer agora" avisa lesão, cansaço (com o reserva certo do banco pelo nível na posição), defensor amarelado, jogador mal no jogo, o que mudar pelo placar e pelo tempo, quem é o perigo do adversário e qual defensor deles está cansado ou amarelado para você atacar.
- **02/12/2026** · **v1.7.0** 📋 **Instruções de Jogador completas:** o Radar abre o painel de Instruções de Jogador de cada titular e lê as duas abas (com e sem a bola): largura, finta, desmarcações, segurar a bola, remates, passe, risco, cruzamentos, ataque à área, pressão, marcação e desarme, marcando as que a função trava (cadeado). Cada cartão mostra só o que foge do padrão, e a leitura da tática junta num alerta as instruções que pedem atributo que o jogador não tem, dizendo se é instrução sua ou da função. O Radar também libera memória depois de cada leitura no FM.
- **02/12/2026** · **v1.6.0** 🧠 **Leitura da tática:** além da função exata, o Radar lê as **instruções individuais** de cada jogador, os traços da função e os atributos-chave com o valor dele, e escreve a leitura da tática: quantos ficam atrás quando o time ataca, largura x infiltração, quem ataca a área, quem fica na frente sem a bola, jogador fraco na função (com a alternativa da própria vaga) e instrução que o jogador não tem atributo para cumprir. Novo layout: campo ao lado da leitura e um cartão por jogador.
- **02/12/2026** · **v1.5.0** 🧩 **Sua tática no FM:** no Elenco, o botão Ler tática do FM abre Tácticas → Esquema Táctico no jogo e lê, nos dois campos do próprio FM (com e sem a bola), onde cada jogador fica, o nome exato da função e a "Capacidade para o Papel" que o FM dá a ele. Mostra quem está numa função em que o FM o acha fraco e qual função da lista da vaga ele faria melhor. Só lê: a tática não é alterada.
- **02/12/2026** · **v1.4.0** 🏋️ **Aplicar no FM:** na página Treino, um botão troca no FM as sessões da semana pelas que o Radar sugere. Deixe o FM em Treino → Visão Geral: o Radar abre cada sessão, escolhe a categoria e a sessão e confirma, pelos botões do próprio jogo, e no fim confere no calendário o que ficou. Dia de jogo não é mexido.
- **01/12/2026** · **v1.3.4** 🧯 Removida uma ferramenta de diagnóstico que podia derrubar o FM (o "espião" de telas). O Radar volta a só ler dados, sem nenhum gancho além do relógio do motor.
- **01/12/2026** · **v1.3.3** 🔄 Quando um jogo termina ou o próximo adversário muda, o Radar relê elenco, adversário e calendário na hora, e nunca mostra escudo ou dados do adversário anterior.
- **01/12/2026** · **v1.3.2** 🧭 Campo com/sem bola corrigido: goleiro sempre no centro, ninguém sobreposto (nas 4 formações), só funções que existem para a vaga numa linha de quatro (Central Aberto só com três zagueiros) e "Médio de Cobertura Lateral" reconhecido como função do meio.
- **01/12/2026** · **v1.3.1** 📐 No campo, cada função fica na sua linha do FM27 (ex.: Médio Área-a-Área na linha do meio defensivo), em vez de deslocar a partir da vaga.
- **01/12/2026** · **v1.3.0** ⚽ **Com bola × sem bola no campo:** o Time ideal e a escalação do jogo mostram a função de cada titular em cada fase (a que o próprio FM calcula) e o desenho que resulta (ex.: 2-3-5 com bola, 4-3-3 sem bola). Quem está fora da posição aparece com a função da vaga, marcado como improvisado.
- **01/12/2026** · **v1.2.7** 🟢 O topo mostra só "ao vivo" enquanto o FM está conectado (a data da base fica no texto ao passar o mouse).
- **01/12/2026** · **v1.2.5** 🛡️ Leitura do elenco e do adversário volta a esperar os campos que chegam por último (escudo, liga, nacionalidade, contrato).
- **01/12/2026** · **v1.2.4** 🔁 O elenco é relido uma vez por dia de jogo (antes, a cada hora de jogo), o que alivia o FM. O topo mostra "base de hoje, 20:48" em vez de só o horário. A releitura completa da base caiu para ~5 minutos.
- **01/12/2026** · **v1.2.3** 🏋️ **Treino:** Recuperação só no dia seguinte a um jogo (regra do FM). O plano usa os jogos e amistosos marcados de verdade, e a pré-temporada segue a semana (sábado leve, domingo de folga).
- **01/12/2026** · **v1.2.2** 🏷️ O log do BepInEx mostra a versão certa do plugin (vem do arquivo `VERSION`).
- **01/12/2026** · **v1.2.1** 🔒 **Segurança:** só a página do Radar lê os dados do seu save (outros sites abertos no navegador não conseguem), proteção contra DNS rebinding, rotas de diagnóstico desligadas na instalação normal e atualizações assinadas: o app só aplica pacotes com a assinatura de quem publica o Radar.
- **01/12/2026** · **v1.2.0** ⚡ **Bem mais rápido:** a base aparece em menos de 1 segundo e todas as telas abrem em até 0,15 s (o Data Hub caiu de 9 s para 0,04 s). A leitura da base do FM ficou cerca de 3 vezes mais rápida, e a releitura só relê quem jogou, mudou de clube ou de salário. O elenco do dia novo chega em ~1 s.
- **01/12/2026** · **v1.1.1** 🗂️ **Seletor de partidas** que aguenta a temporada inteira: setas, lista por competição e a forma dos últimos 10 jogos. 🎯 Logo novo no app. 📱 Ajustes de layout no celular.
- **01/12/2026** · **v1.1.0** ⚽ **Pós-jogo × plano:** o Radar guarda a escalação e o plano sugeridos antes de cada partida e, no fim, mostra o que funcionou. 📲 **Imagem para o WhatsApp** com escudos, placar, números e destaques. 🔁 **Minutagem e rodízio:** quem poupar, quem precisa de minutos e quem está sem espaço. 📅 **Calendário** com a dificuldade de cada jogo. 🧩 **Funções do FM27** com e sem a bola para cada titular. 🏟️ **Escalação do jogo em campo** ou em lista. 🔄 **Atualização automática** pelo GitHub.
- **01/12/2026** · **v1.0.0** 🚀 Primeira versão: Moneyball, Data Hub, elenco, adversário, partidas, treino e finanças.

---

## 🧠 O que ele faz

Um time de comissão técnica em quatro camadas, cada uma numa aba:

- **Analista de desempenho:** xG, chutes por zona, rede de passes, posição média com e sem a bola, notas e o que a partida diz. Depois do jogo, compara o que foi planejado com o que aconteceu e diz o que ajustar.
- **Olheiro:** ranking de mais de 100 mil jogadores da base por posição, pelo que fizeram na temporada. Inclui custo-benefício, fim de contrato, jovens, plano de mercado para a vaga mais fraca do seu time e o Data Hub para comparar quem você quiser.
- **Auxiliar técnico:**
  - plano de jogo contra o próximo adversário;
  - escalação com banco, trocas, marcações e bolas paradas;
  - quem parar e onde atacar;
  - funções do FM27 para cada vaga;
  - raio-X da liga.
- **Preparador e gestor:**
  - condição e carga;
  - minutagem e rodízio;
  - evolução de atributos;
  - semana de treino sugerida;
  - folha, valor do elenco e simulador de contratações e saídas.

Tudo é escrito como recomendação, não como tabela solta: "poupe o Zé Paulo contra o Nova Cidade", "o Abner rende mais como Médio Entrelinhas", "dois jogos em 3 dias: rode o time".

---

## 📸 Telas

<table>
<tr>
<td width="50%"><img src="assets/adversario.png" alt="Adversário"><br><sub><b>Adversário</b> · plano de jogo e escalação em campo, com trocas e bolas paradas</sub></td>
<td width="50%"><img src="assets/partidas.png" alt="Partidas"><br><sub><b>Partidas</b> · plano × jogo: o que deu certo e o que mudar</sub></td>
</tr>
<tr>
<td><img src="assets/elenco.png" alt="Elenco"><br><sub><b>Elenco</b> · time ideal pelos atributos, por formação</sub></td>
<td><img src="assets/minutagem.png" alt="Minutagem"><br><sub><b>Minutagem</b> · quem poupar e quem precisa de minutos, com o calendário</sub></td>
</tr>
<tr>
<td><img src="assets/moneyball.png" alt="Moneyball"><br><sub><b>Moneyball</b> · o melhor custo-benefício da base para cada posição</sub></td>
<td><img src="assets/datahub.png" alt="Data Hub"><br><sub><b>Data Hub</b> · duas métricas ao mesmo tempo, com rostos e escudos</sub></td>
</tr>
</table>

<div align="center">
<img src="assets/pos-jogo.png" alt="Imagem de pós-jogo para o WhatsApp" width="360">
<br><sub>A imagem de pós-jogo, pronta para colar no WhatsApp com um clique.</sub>
</div>

---

## 🚀 Instalar em 2 minutos

1. **Baixe** o [`Instalar Radar FM27.exe`](https://github.com/gabriel-arquiter/radar-fm27/releases/latest/download/Instalar.Radar.FM27.exe).
2. **Feche o FM27** e abra o instalador. Ele acha o jogo no Steam sozinho.
   > O Windows pode avisar "O Windows protegeu o computador", porque o instalador não é assinado. Clique em **Mais informações → Executar assim mesmo**.
3. **Abra o FM27** e carregue o seu save. Na primeira vez, o jogo demora alguns minutos a mais para abrir: o BepInEx prepara os arquivos dele.
4. **Abra o Radar FM27** pelo atalho. Na primeira vez de cada save, ele lê a base de jogadores (15 a 20 minutos, dá para jogar enquanto isso).

**O que é instalado:**

| Onde | O quê |
|---|---|
| Pasta do jogo | BepInEx (se ainda não houver) e o plugin em `BepInEx\plugins\RadarFM27` |
| `%LocalAppData%\Programs\Radar FM27` | O app, que abre o Radar numa janela própria |
| `BepInEx\radar-data` | O que o Radar guarda: base lida, histórico do elenco e partidas |

Para remover: **Configurações do Windows → Aplicativos → Radar FM27 → Desinstalar**.

### 🔄 Atualização automática

Toda vez que abre, o app confere se há uma versão nova aqui no GitHub. Se houver, baixa e aplica sozinho. Se o FM estiver aberto, a parte do jogo passa a valer na próxima vez que ele abrir.

---

## 🛡️ É trapaça?

Não. O Radar **lê** o que o FM já mostra nas telas dele e organiza isso em análise. A única coisa que ele muda no jogo é o treino, e só depois que você pede ou liga o Automático.

| | O Radar |
|---|---|
| Atributos de jogadores que o seu olheiro não conhece | ❌ Continuam escondidos, igual no jogo. A tela do adversário mostra quantos o olheiro conhece e pede para mandar observar. |
| Estatísticas da temporada (gols, npxG, passes, pressões...) | ✅ O FM deixa abertas para qualquer jogador. O Radar compara todos de uma vez. |
| Condição, ritmo, treino, partidas do seu time | ✅ É o que o FM já te mostra, transformado em recomendação. |
| Alterar a tática, os jogadores ou o resto do save | ❌ Nunca. Para ler a tática, o Radar só abre a tela de Tácticas e a ficha de cada função, como você faria para olhar. |
| Treino da equipe | ✅ Só quando você clica em **Aplicar no FM** ou liga o **Automático** (vem desligado). O Radar manda ao FM os mesmos comandos da tela Plano de treinos, sem abri-la. O que você mudar à mão fica como você deixou, e dá para desfazer. |
| Treino individual | ✅ Só com o **Automático** ligado (vem desligado). O Radar manda ao FM o mesmo comando que os menus de foco, Função CPB, Função SPB e intensidade mandam, sem abrir a tela. O que você mudar à mão fica como você deixou, e dá para desfazer. |
| Mandar dados para fora do PC | ❌ Nada sai do seu computador. A página roda em `127.0.0.1` e só ela lê os dados: outros sites abertos no navegador são bloqueados. |
| Atualização | ✅ O app só confere a versão nova aqui no GitHub e só aplica pacotes assinados por quem publica o Radar. |

---

## ⚙️ Como funciona

```mermaid
flowchart LR
  FM["Football Manager 27<br/>(o seu save)"] -->|BepInEx carrega| P["Plugin RadarFM27<br/>lê os dados das telas do FM"]
  P -->|HTTP só no seu PC| S["127.0.0.1:8765"]
  S --> A["App Radar FM27<br/>(janela própria)"]
  P -->|guarda| D[("radar-data<br/>base, histórico, partidas")]
  G["GitHub Releases"] -.->|atualização automática| A
```

- **Leitura em pedaços:** o plugin lê um pouco a cada poucos milissegundos para o jogo não travar. Por isso a primeira leitura da base inteira leva alguns minutos.
- **Elenco a cada dia:** a cada dia que passa no jogo, ele relê condição, ritmo, lesões, calendário e próximo adversário.
- **Partidas:** quando uma partida termina, ele lê a análise do FM (xG, chutes por zona, rede de passes, posições médias e notas) e guarda.

### 🗂️ Estrutura

| Pasta | O que é |
|---|---|
| [`RadarService/`](RadarService) | Serviço: leitura dos dados do jogo, histórico, partidas, calendário e servidor HTTP local |
| [`RadarPlugin/`](RadarPlugin) | Plugin do BepInEx que carrega o serviço dentro do FM |
| [`web/`](web) | A página: HTML, CSS e JavaScript puro, sem build |
| [`installer/`](installer) | Instalador, app de janela e atualizador (C# do .NET Framework, sem dependências) |
| [`assets/`](assets) | Logo e capturas deste README |

### 🛠️ Compilar

Precisa do FM27 com o BepInEx 6 (IL2CPP) já instalado, porque o projeto referencia as DLLs que o BepInEx gera na pasta do jogo (`GameDir` no `.csproj`), e do .NET SDK.

```powershell
python installer/build_installer.py
```

Gera `dist\Instalar Radar FM27.exe` e `dist\radar-update.zip` (o pacote que o app baixa para se atualizar). A versão vem do arquivo [`VERSION`](VERSION).

---

<div align="center">

**Football Manager** é marca da Sports Interactive e da SEGA. Este projeto é feito por fãs e não tem relação com elas.

[BepInEx](https://github.com/BepInEx/BepInEx) (LGPL-2.1) · fonte [Geist](https://vercel.com/font) (OFL)

<sub>Feito para jogar FM com mais cabeça e menos planilha.</sub>

</div>
