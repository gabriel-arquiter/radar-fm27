# Radar FM27

Auxiliar técnico para o Football Manager 27: analista de desempenho, olheiro e preparador num app ao lado do jogo.

O Radar roda como um plugin do BepInEx dentro do FM27, lê os dados que o próprio jogo mostra nas telas e abre uma página local (`http://127.0.0.1:8765`) com análises e recomendações. Ele só lê: não altera o save nem revela o que o jogo esconde. Atributos de quem o seu olheiro não conhece continuam escondidos.

## O que tem

- **Moneyball e Data Hub:** ranking de mais de 100 mil jogadores por posição a partir das estatísticas da temporada, com custo-benefício, fim de contrato, jovens e plano de mercado.
- **Elenco:**
  - time ideal por formação;
  - funções do FM com e sem a bola;
  - condição e carga;
  - minutagem e rodízio;
  - evolução de atributos.
- **Adversário:**
  - plano de jogo e escalação sugerida (campo ou lista), com trocas, marcações e bolas paradas;
  - calendário com a dificuldade de cada jogo;
  - raio-X da liga.
- **Partidas:**
  - xG, chutes por zona, rede de passes, posição média e notas;
  - pós-jogo comparando o plano com o que aconteceu;
  - imagem pronta para o WhatsApp.
- **Treino e finanças:**
  - semana de treino sugerida e comparada com a do FM;
  - folha, valor do elenco e simulador de folha.

## Instalar

Baixe `Instalar Radar FM27.exe` na [última versão](../../releases/latest) e siga o instalador. Ele coloca:

- o BepInEx no jogo, se ainda não houver;
- o plugin;
- o app com atalho.

Na primeira vez, o FM demora alguns minutos a mais para abrir. O app se atualiza sozinho quando sai uma versão nova.

## Estrutura

| Pasta | O que é |
|---|---|
| `RadarService/` | Serviço: leitura dos dados do jogo e servidor HTTP local |
| `RadarPlugin/` | Plugin do BepInEx que carrega o serviço |
| `web/` | A página (HTML, CSS e JavaScript, sem build) |
| `installer/` | Instalador, app de janela e atualizador (C# do .NET Framework) |

Para compilar é preciso o FM27 com o BepInEx 6 (IL2CPP) instalado: o projeto referencia as DLLs geradas na pasta do jogo (`GameDir`). Para gerar o instalador, rode `python installer/build_installer.py`.

BepInEx: LGPL-2.1, <https://github.com/BepInEx/BepInEx>. Football Manager é marca da Sports Interactive; este projeto não tem relação com ela.
