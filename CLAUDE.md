# Aero Vôlei

"Rocket League" de aviões que jogam vôlei, para PC, no navegador: contra bots, tela dividida ou online.
Site: https://rmcplays.github.io/AeroVolei/ (GitHub Pages, publica sozinho a cada push na `main`).

## Regras do dono (RmC)

- Responder em português do Brasil, direto e sem jargão. Ele joga e testa, não lê código.
- **Versão:** aparece no canto inferior direito do menu (`#versao` em `src/page.html`). Cada publicação que muda o jogo sobe um número no fim (0.1.10 → 0.1.11), até segunda ordem. Mudança só de testes ou documentação não sobe versão.
- **Publicar direto na `main`**, sem pedir aprovação. Quando não for para publicar, ele avisa.
- **Sempre que acabar, mandar o link para ele testar** (pedido em 30/12/2026): https://rmcplays.github.io/AeroVolei/, só depois de confirmar que o site já mostra a versão nova.
- Pediu imagens para aprovar quando os modelos e pinturas foram refeitos; depois liberou publicar direto. Numa reforma visual grande, vale mostrar imagens.
- "By RmC" discreto abaixo da última opção do menu.
- Objetivo: jogo todo funcional e competitivo.

### Visual
- Modelos polidos, nunca formas geométricas coladas. Cores pouco saturadas.
- Adesivos são pinturas do avião inteiro, como os decals do Rocket League; nada de adesivo redondo no meio da asa. O nariz segue a pintura do avião.
- Cabine: cúpula pequena (tamanho do aquário), sem faixa ou armação, só a cabeça do piloto aparece.
- Pilotos com animação sutil (piscar, balançar pouco, bolhas), sem pesar nem poluir a tela.
- Tutorial com mais imagem do que texto.
- Meta gráfica: nível do ROB RUN, da Kefir (pedido em 29/12/2026), sempre **sem comprometer o desempenho**.

### Controles e câmera
- O mouse **nunca** gira a câmera. Ela fica na bola ou para a frente, atrás do avião, como no Rocket League.
- Cursor escondido e preso durante a partida, para não fechar o jogo sem querer.
- No modo mouse, ele aponta uma direção e o avião vira até ela (ideia do War Thunder).
- Nomes pequenos sobre os aviões, sem atrapalhar.

### Menu
- Inspirado no Rocket League: avião do jogador, personalizado, no centro; opções à esquerda.
- Acabamento de estúdio grande (pedido em 29/12/2026), sem comprometer o desempenho. Letras Barlow, fundo grafite, destaque amarelo; azul e laranja só para os times. Placas inclinadas, sem caixas arredondadas.

## Jeito de programar

Regras do Ponytail (github.com/DietrichGebert/ponytail, licença MIT), adotadas a pedido do RmC em 31/12/2026 para gastar menos do plano. Valem para o código, nunca para o acabamento do jogo: visual, desempenho e o que ele pediu são feitos por inteiro.

- Antes de escrever, ler o trecho que muda e listar tudo o que a mudança alcança: quem chama, testes, as duas versões do jogo.
- Usar a primeira opção que resolve de verdade: não fazer o que ninguém pediu; aproveitar o que já existe no projeto; recurso do navegador ou do Roblox; biblioteca já instalada; só então código novo, o mínimo.
- Sem camada, opção ou configuração "para depois". Apagar é melhor que somar. Biblioteca nova não entra por poucas linhas.
- Defeito: achar todos os que chamam a função e corrigir a causa uma vez, no lugar comum.
- Lógica nova que não seja trivial deixa um teste pequeno. Atalho com limite conhecido leva um comentário dizendo o limite.
- Nunca cortar: validação do que vem de fora, proteção contra perda de dados, segurança e acessibilidade.

## Comandos

```
npm install
npm run build                 # gera index.html a partir de src/
npm test                      # gera e roda os testes (uns 12 min)
npm test -- fila              # só os testes com "fila" no nome
npm run shots -- menus        # imagens em tests/out/ (menus | mapas | pinturas)
npm run shots -- mapas floresta,neve baixo   # só esses mapas, nesse nível de vídeo
```

O `index.html` é gerado e **vai no commit**: é ele que o site serve. Nunca editar à mão.

Para publicar: subir a versão, `npm test`, commit com `index.html`, `git push origin HEAD:main` e conferir o deploy com
`gh api repos/RmCplays/AeroVolei/actions/runs --jq '.workflow_runs[0]|[.status,.conclusion,.head_sha[0:7]]'`.
Se ele vir a versão antiga, é cache: Ctrl+F5.
Se a sessão só puder enviar para outro branch, abrir um pull request e avisar o RmC que o site só muda depois do merge na `main`.

## Arquivos

- `src/sim.js`: física, regras e bots, sem gráficos. Usado pelo jogo, pelo anfitrião online e pelos testes.
- `src/main.js`: cena, som, controles, câmera, nomes, replay, rede, fila, menus.
- `src/page.html`: HTML e CSS; o build coloca o JS em `/*JS*/`.
- `src/fontes/`: letras do jogo (licença OFL), embutidas no `index.html` pelo build.
- `src/skins.js`: aviões, cabines, cores. `src/liveries.js`: 44 pinturas. `src/sculpt.js`: formas orgânicas.
- `src/video.js`: opções de vídeo, níveis prontos e o ajuste automático. `src/grafica.js`: aplica as opções (sol, sombra, brilho, céu, cor final).
- `src/controles.js`: leitura de controles de qualquer marca. `src/botoes.js`: desenho dos botões de cada marca. `src/controles-db.js`: modelos conhecidos, gerado por `ferramentas/controles-db.mjs`; nunca editar à mão.
- `src/maps.js`: 10 mapas, cada um com sua `luz`. `src/cenario.js`: peças dos mapas (terreno, água, plantas, nuvens). `src/efeitos.js`: faíscas e rastros das asas.
- `src/court.js`: bola, rede, quadra e arquibancada. `src/studio.js`: render dos modelos para imagens, fora do jogo.
- `src/musica.js`: tocador da trilha (fila aleatória, nome e barra no menu). `src/musicas.js`: lista das faixas. `musicas/`: os MP3 e `CREDITOS.md` com a origem de cada um.
- `docs/imagens/`: imagens do jogo guardadas a pedido do RmC, não apagar. O `README.md` de lá separa o visual atual do histórico recusado.
- `tests/`: `lib.mjs` (apoio), `run.mjs` (testes), `shots.mjs` (imagens).

`window.__avolei` expõe para os testes `game`, `mode`, `video`, `info` (triângulos e chamadas) e `foto` (câmera parada: `[posição, alvo]`). `gfx.invalidos()` lista os pontos de cor inválida da última imagem (só com brilho ou acabamento ligado).

## Como funciona

- **Online:** PeerJS, ponto a ponto. O anfitrião roda a simulação e manda o estado 30 vezes por segundo; os outros mandam comandos. `?server=host:porta` usa outro servidor PeerJS.
- Mudou o formato das mensagens? Troque `PREFIX` em `main.js`, para versões incompatíveis não se encontrarem.
- **Fila:** sem servidor próprio. Quem chega primeiro ocupa um endereço fixo (`fila-1`, `fila-2`, `fila-3`), abre uma sala e passa o código a quem chega. Com 2 pessoas começa; no 2v2 e 3v3 espera 15 s e completa com bots.
- **Reconexão (só na fila, nunca na sala privada; pedido em 30/12/2026):** 15 s no 1v1, 3 min no 2v2 e 3v3. Quem não volta, ou volta depois de a partida acabar, leva derrota. No 1v1 a partida espera parada; nos outros um bot joga no lugar. Sair pelo menu não é queda: no 1v1 dá a vitória na hora ao outro.
  - Quem só perde a internet volta sozinho; quem fecha a página volta pelo painel do menu (`#volta`, dados em `localStorage` `partida`).
  - O anfitrião também cai: todos conhecem o endereço e o segredo da partida, e o primeiro da vez assume (`assumir`). No 2v2 e 3v3, quem passou uns 10 s sem contato nunca assume, porque a partida pode já ter acabado.
  - Prova de internet boa é abrir um endereço novo no servidor PeerJS (`sonda`). Reabrir o antigo não serve: enquanto o servidor não percebe a queda, ele aceita mas não responde.
- **Música:** 30 eletrônicas CC0, sem repetir até tocar todas; o navegador só deixa começar após o primeiro clique ou tecla. Só entram faixas cuja licença permita redistribuir num jogo público: muita "no copyright" do YouTube só vale para vídeos. Para somar uma: MP3 160 kbps em cerca de -13 LUFS, linha em `musicas.js` e em `CREDITOS.md`. O teste confere se lista e pasta batem.
- **Controles:** o que o navegador já entrega no formato padrão é usado direto; o resto é traduzido pela lista aberta SDL_GameControllerDB (licença zlib, aviso mantido no arquivo), depois pelo formato mais comum da marca e, por fim, por um palpite. A configuração feita pelo jogador vale por cima de tudo. O resto do jogo só vê a ordem padrão: `p.b[0..15]` e `p.x`. Na lista, os do estilo Nintendo são guardados por posição, não por letra.
- No Nintendo o A (direita) confirma e o B volta, como no console. Sozinho vale o último controle usado; na tela dividida, o primeiro a apertar algo é do jogador 1 (dá para inverter nas opções).
- **Placar dos jogadores:** aparece enquanto o Tab (trocável nas opções) ou o Select do controle está apertado, sem pausar. É um só na tela dividida. O ponto conta para o último que tocou na bola, se for do time que pontuou; erro do adversário não conta para ninguém.
- **Pontos:** salvos só no navegador (`localStorage`), portanto adulteráveis.
- **Pinturas:** desenhadas em vista de cima e de lado e projetadas no avião. As duas vistas se encontram na fuselagem, então faixas precisam bater em z nas duas. Padrões contínuos usam `both()`.
- **Vídeo:** começa em Baixo sem placa de vídeo, Médio em placa integrada e Alto no resto; no automático, desce sozinho se os quadros demorarem. Todo efeito novo precisa de um nível em que desliga.
- **Replay:** 20 quadros por segundo em JSON (`.aeroreplay`). O arquivo pode vir de estranhos: `parseReplay` valida tudo. Mudou o formato? Suba `v` e mantenha a leitura do antigo.

## Cuidados já aprendidos

- Interface: medidas em `rem` (tudo cresce com a tela), animação só com `transform` e `opacity`, sem `backdrop-filter`. O que é atualizado a cada quadro passa por `txt()` ou só escreve se mudou: reescrever valor igual, até `hidden`, faz o navegador recalcular a tela.
- A classe de `#choices` é o nome da aba (`paint`, `turbo`...): não usar esses nomes para outra coisa no CSS.
- Todo menu precisa funcionar com mouse, teclado e controle (`moveFocus` em `main.js`).
- O laço roda no `requestAnimationFrame`; Worker e timer são reserva, porque alguns navegadores os bloqueiam sem avisar.
- `getGamepads`, `localStorage` e `requestPointerLock` podem lançar erro: manter em try/catch.
- Controle apertado ao trocar de tela não pode escolher nada na tela nova: usar `soltarPad`.
- Com o mouse preso, o Esc só solta o mouse; quem abre a pausa é o `pointerlockchange`.
- Faces da fuselagem viradas do avesso deixam o avião "transparente" no meio.
- Nível Baixo (`ajuste.leve`): formas mais simples, sem sombra nem brilho, custo igual ao do jogo antigo. O teste "gráficos" limita triângulos e chamadas por mapa: não subir o limite para caber algo novo.
- O marcador de time precisa ser o último filho do avião. Nomes ficam na camada 1, desenhados por cima da imagem final.
- **Quadrado preto piscando** = um ponto NaN ou infinito que o brilho espalha. Só aparece em placa de vídeo de verdade, nunca nos testes. Nos shaders: limitar antes de `pow` (`1.0 - dot` passa um tiquinho de 0) e de `exp` (na borda da peça a posição vem absurda), e quadrado se faz com `x * x`, não `pow(x, 2.0)`. O brilho e a imagem final ignoram pontos inválidos (`ruim` em `grafica.js`), como segunda barreira.
- "Partida parada" é `parada()`: pausa ou opções abertas pela pausa. Não olhar só o `#pause`.
- Quem marcou o ponto é `g.ponto`, não `serveTo` (no treino e no convidado online ele não serve).
- O servidor PeerJS só apresenta os jogadores: queda dele não pode encerrar sala nem partida.
- Cenário repetido vai por `muitos` e peça parada por `Obra` (`cenario.js`), que juntam tudo em poucas chamadas.
- Os testes rodam sem placa de vídeo: lentidão ali não mede o jogo (dois testes ao mesmo tempo, no máximo, senão as páginas travam e parecem quedas), e uma página atrás de outra acumula memória. Fechar páginas e evitar mais de 3 abertas.

## Versão Roblox (`roblox/`)

Pedido em 31/12/2026: o jogo inteiro também no Roblox, publicado sozinho. As duas versões têm código separado: **novidade no jogo vai nas duas**, salvo se o RmC disser o contrário. **Itens pagos e aviões novos ficam só no Roblox** (decisão dele em 31/12/2026); o navegador continua com o que tem, grátis.
Jogo: https://www.roblox.com/games/88038019697280 (privado por enquanto; números em `lugar.json`). A chave fica só no GitHub Secrets, `ROBLOX_API_KEY`: nunca pedir no chat nem imprimir.

- **Publicar:** subir `R.VERSAO` em `src/comum/Regras.luau` (numeração própria) e enviar para a `main`. `.github/workflows/roblox.yml` testa, envia sons que faltam, publica e roda `ferramentas/prova.luau` dentro do Roblox. Conferir a execução do Actions e o registro dela.
- **Testar:** dentro de `roblox/`: `lune run testes/rodar` (`comum`, `sim`, `partida`, `cliente`, `loja`, `party`, `avioes` sozinhos também). `cliente` roda servidor e jogadores de verdade no `testes/emulador`, com rede ruim. Imagens: `lune run testes/cenas [nome]` e `node testes/fotos.mjs [nome]` (letras do Roblox em `FONTES`, dos pacotes npm `@fontsource/roboto` e `roboto-condensed` 6.0.1). O emulador imita o Roblox, não substitui jogar nele.
- **Modelos:** `dados/` é gerado do navegador (aviões, pinturas, mapas, desenhos dos menus) por `npm run roblox:modelos`. Mudou `skins`, `liveries`, `maps`, `cenario` ou `court`? Rodar de novo. O jogo monta as malhas no aparelho de quem joga (EditableMesh), porque a publicação automática não aceita malhas prontas; depende de "Permitir malha / Imagem de APIs" ligado no jogo. Sem isso aparece uma versão de peças simples.
- **Loja (pedido em 31/12/2026):** 206 itens pagos, de 50 a 300 Robux conforme o quanto o item é maneiro, 15 aviões a 300 e o jato militar a 500. O que já existia continua grátis. Tudo serve em todo avião. São só aparência: a hitbox acompanha o formato de cada avião, mas o tamanho total é igual para todos (`eixos`, conferido no teste), para ninguém ganhar vantagem pagando.
  - Itens novos: `modelos/` (aviões, pilotos, pinturas, cores, turbos e partículas, em código do navegador; `node modelos/ver.mjs` mostra). Colocar **sempre no fim** das listas, porque o número do item é a chave da compra de quem já pagou. Depois `npm run roblox:modelos`, que gera `Catalogo.luau`.
  - `ferramentas/loja.mjs` cria os itens à venda no Actions. `produtos.json` e `particulas.json` guardam os números: não apagar. O filtro do Roblox troca nomes por `####` na janela de compra (foi assim com "negro", "Macaco" e "Penas"): o registro avisa "censurou", e aí se troca o nome.
  - Compra: `servidor/Vendas.luau` só confirma ao Roblox depois de gravar na conta (`itens_v1`), senão a pessoa pagaria sem receber. O servidor troca pelo padrão o que a pessoa não comprou (`Itens.soMeus`), o aparelho não decide nada. O dono do jogo vê preço e compra como qualquer jogador (pedido em 31/12/2026); para testar sem gastar, só ele tem na garagem o botão "Usar tudo grátis" (`livre`), que vem desligado.
  - Experimentar na garagem (`Telas.prova`) nunca é guardado nem vai para a partida.
- **Party (pedido em 31/12/2026):** como no Rocket League, até 6. Só o líder procura, qualquer um cancela, todos no mesmo time; a fila só aceita modos em que a party cabe (2: 2v2 e 3v3; 3: 3v3; 4 a 6: partida privada). `servidor/Party.luau`; `Fila.montar` divide os times sem separar party. Quem cai tem 3 minutos de vaga guardada. Ao mudar de servidor, a party viaja junta e se refaz com o que ficou na nuvem.
- **Fila entre servidores (pedido em 31/12/2026: achar partida quase na hora com milhares online):** completou, começa na hora; com gente dos dois lados mas incompleta (2v2, 3v3), espera 15 s e completa com bots. Quem está sozinho no servidor espera de 1 a 6 s por alguém dali e depois procura em outro. `comum/Busca.luau`: cada servidor põe um anúncio num mapa ordenado do Roblox e quem viaja reserva a vaga antes; não há fila única. Limite do Roblox: uns 30 mil pedidos por minuto por mapa. O teste `busca` simula milhares de jogadores e mostra a espera.
- **Servidor de 200 jogadores** (`servidor` em `lugar.json`, aplicado ao publicar): servidor grande é o que mais encurta a espera, porque evita trocar de servidor. A prova mede o peso de um servidor cheio.
- O desenho do avião chega para dentro perto de parede, chão e rede (`caber` em `init.client.luau`), para nenhuma asa atravessar; a física não muda.
- `src/comum`: física, regras, bots, partida, fila, formato dos pacotes de rede. `sim` compara a física com a do navegador (`sim-ref`). `src/servidor`: partidas, fila, salas, pontos (DataStore), servidores (MemoryStore). `src/cliente`: tela, câmera, controles, som; `init.client.luau` junta tudo.
- O servidor decide a partida; o aparelho só adianta o próprio avião e a bola (`Sim.prever`). Mudou o formato em `Estado.luau`? Trocar `R.PROTOCOLO`.
- **Sons:** o Roblox aceita 10 áudios por mês (100 com conta verificada). `ferramentas/sons.mjs` junta as músicas em blocos de 7 minutos e envia o que couber; o resto vai nas publicações seguintes. `sons.json` guarda o que já foi: não apagar.
- Diferenças para o navegador: sem tela dividida (dois no mesmo aparelho usam uma câmera aberta), replay por código em vez de arquivo, nome de exibição da conta, sem escolher nome (pedido em 31/12/2026), 1 minuto para voltar no 1v1 (entrar no Roblox demora), resolução e tela cheia no menu do Roblox, letras Roboto Condensed, e também roda no celular com botões na tela.
- O Roblox corta letra acima de `TextSize` 100 e conta a altura da linha: por isso um rem vale 10 por dentro (`U.R`), as letras usam `U.LETRA` e um `UIScale` amplia tudo.
- **Cores:** material Neon multiplica a cor por uns 4 (laranja vira amarelo): toda cor que brilha passa por `Malhas.neon`. A força da luz em `Mapa.luz` foi acertada por imagens do jogo de verdade; o emulador sai mais escuro que o Roblox.
- **Céu:** `ferramentas/ceu.mjs` desenha o céu de cada mapa com as contas do navegador e o Actions envia as imagens (números em `ceus.json`, não apagar). Mudou `luz` em `maps.js` ou o céu em `grafica.js`? Acertar lá também. Mapas de noite usam o sol escondido, porque a lua do Roblox não ilumina.
- **ESC e Start** sempre abrem o menu do Roblox, não dá para bloquear. Eles só congelam a partida; o menu do jogo é na tecla P ou no clique da alavanca direita (pedido em 31/12/2026).
- **Malhas esticadas:** o Roblox joga fora ponto que nenhum triângulo usa e mede a caixa de novo, então um ponto solto estica a peça toda (foi o defeito do Magnata, Albatroz e Flecha). `Pacote.usados` (`ferramentas/pagina.js`) limpa isso; o teste `avioes` e a prova conferem o tamanho de cada peça.
- **Conferir avião com adesivo:** dentro de `roblox/`, `node testes/avioes.mjs saida.png 1-16 40-52 frente,costas` desenha direto dos arquivos do jogo; `node testes/avioes.mjs conferir` conta buracos (pontos em que se vê o avesso; o normal é menos de 60). Peça nova de avião precisa ter as pontas fechadas (`fechar` em `modelos/avioes.js`).
- **Replay por código** só abre para quem gravou (decisão do RmC em 31/12/2026). Replay aberto por outras pessoas conta como "compartilhar conteúdo" no Roblox e limitaria o jogo a maiores de 16 anos, além de bloquear países. O mesmo vale para qualquer novidade em que um jogador publica algo para outros verem. Mudou isso? Rever o questionário de classificação.
- MeshPart com imagem transparente mostra a cor da peça por trás: para transparência usar `SurfaceGui`.

## Ainda não verificado

- Roblox: desempenho, sons, celular, controle, fila entre servidores e volta à partida dependem do retorno do RmC. Compra com Robux de verdade, convite entre amigos e party mudando de servidor só foram testados no simulador.

- Online, fila e reconexão só foram testados em servidor local, nunca pela internet; a queda de internet foi simulada na página (`REDE` em `tests/lib.mjs`). Em redes que bloqueiam conexão direta pode falhar (não há servidor TURN próprio).
- Controles foram testados só com simulação, nunca com um aparelho de verdade: vibração, Bluetooth e modelos fora do padrão dependem do retorno do RmC. O código da sala ainda pede teclado.
- A sensação do mouse foi testada só com movimentos simulados; depende do retorno do RmC.
- O desempenho dos gráficos novos só foi medido sem placa de vídeo; falta retorno de um computador comum.
- O visual do ROB RUN foi seguido por descrições: as imagens dele não abriram no ambiente. Os modelos são feitos em código: o Meshy recusa criar modelos por aqui no plano grátis (erro 402 em 29/12/2026, mesmo com créditos). Modelos do plano grátis têm licença CC BY 4.0 e exigem crédito ao Meshy.
- O som nunca foi ouvido: as músicas foram escolhidas por medição de ritmo, energia e estilo, e dependem do gosto do RmC. O vídeo de replay sai sem som.
