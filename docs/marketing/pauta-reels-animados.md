# Reels animados: pauta e padrão (16/12/2026)

Série de reels informativos em motion graphics (vetor plano, mapa real do OSM com zoom, a coruja interagindo com objetos animados). Pedido do tech lead em 15–16/12/2026: pautas "extremamente relevantes para o público e informativas, que prendam a atenção". Referência de estilo: reel do @floripa de 09/12/2026 (Matadeiro).

## Padrão

- **Antes de escolher a pauta, leia os aprendizados em [desempenho-reels.md](desempenho-reels.md)** (números de cada reel e o que mudou por causa deles).
- **25 a 35 s**, com 5 ou 6 cenas. Gancho com movimento já nos primeiros 2 s, a cena 2 é o zoom do mapa e cada cena traz um fato.
- **Meta de retenção e de repost (tech lead, 26/12):** tempo médio de **pelo menos 15 s** e vontade de repostar ou mandar para alguém. Modelos: reel 06 (TPA de Bombinhas) e reel 21 (pôr do sol em Floripa). O tema só entra na lista, e o roteiro só vai para a voz, se passar nos dois testes:
  - **Gancho:** escreva a 1ª fala e descreva o 1º quadro **antes** do resto. A fala traz o que a pessoa perde ou ganha ("Cuidado pra não pagar a taxa duas vezes"), e o quadro já mostra isso em imagem, sem abertura de título, logo ou saudação. Escreva 3 ganchos e fique com o melhor.
  - **Repost:** complete "vou mandar isso para ___ porque ___". Sem uma pessoa e um motivo concretos ("quem vai dirigir até Bombinhas, para não pagar duas vezes"), o tema cai ou muda de ângulo.
  - **Até os 15 s:** a 1ª informação útil chega até os 5 s, e algo fica em aberto até depois dos 15 s (a 2ª regra, o melhor lugar da lista, a virada).
- **Objetos animados** ligados ao tema (guarda-sol, onda, mochila, placa de trilha; depois neve, ônibus, relógio, nuvem e seta de vento). A coruja interage com eles quando fizer sentido.
- **O vídeo é o chamariz do guia (tech lead, 16/12):** traz as informações principais, e o CTA mostra o que tem a mais no artigo ("no guia: X, Y e Z, em roteirosc.com.br/ig"; a bio só tem a raiz do domínio desde 24/12). O gancho para a ferramenta só entra quando fizer sentido.
- **Slogan no fim de todo vídeo (tech lead, 16/12; frase fixada em 23/12):** a última fala da voz de todo reel é exatamente "Siga o Roteiro SC para mais dicas!", depois do "Marque aquele seu amigo nos comentários" (modelo: reel 16). A frase também aparece escrita no cartão final.
- **Gancho do próximo vídeo no fim de todo reel (tech lead, 20/12):** o CTA termina anunciando o tema do reel do dia seguinte, como o reel 05 ("Amanhã: dica 06 · Taxa em Bombinhas" + "Siga pra não perder!"), no lugar do genérico "Dica nova todo dia". Por isso o tema do próximo reel é decidido antes do render final do atual, e a legenda repete o "Amanhã: ...". **Desde 26/12, o "Amanhã" sai da voz** e fica só no cartão final e na legenda, para dar lugar ao recorte do site.
- **Recorte do site no meio de todo reel (tech lead, 26/12):** os reels trazem seguidores, mas poucos acessos; quem vê precisa saber que a ferramenta existe.
  - **Onde:** ~4 s, entre 12 e 18 s, antes da última dica. Depois o vídeo volta para a última dica. No fim, muita gente já saiu.
  - **Fala:** continua a dica, sem cara de anúncio. Modelo: "No Roteiro SC, você monta a viagem inteira de graça, dia a dia." Diga "Roteiro SC" ou "site", nunca "app". `roteirosc.com.br` aparece escrito.
  - **Imagem:** tela real acelerada, em 3 cortes: um toque no quiz, o roteiro com o lugar do reel e o PDF. As telas saem de `node .cache/video/app-shots.mjs --out=<pasta> --texto="<pedido>" --quer="<lugar>"`, que não grava métricas. Só use se o `info.json` disser `temLugar: true`: nunca mostre um lugar que o roteiro não traz.
  - **Teste:** 4 reels, a partir do 19. Compare tempo médio, compartilhamentos e roteiros vindos do Instagram (`npm run metrics`) com os anteriores. Se o tempo médio cair mais de 2 s, encurte ou mude de lugar. No 19, o recorte caiu em ~21 s, fora do alvo: leve isso em conta ao comparar.
- **Relevância do conteúdo, item crucial (tech lead, 20/12):** a v2 do reel de Natal foi recusada porque só avisava que o mercado fecha mais cedo e que os brinquedos são pagos. Cada dica tem que dar algo que a pessoa use: o que ver, quando ir, em que ordem, o que só quem conhece sabe. Aviso de horário ou de cobrança entra como detalhe, nunca como dica inteira. O `travel-critic` e o `social-strategist` **sempre** revisam isso, no roteiro (antes da voz) e nos quadros (antes do render final).
- **Dinamismo (tech lead, 20/12):** efeito de fundo (neve, luz piscando) não conta como movimento. A imagem muda de verdade a cada 1,5–2 s: câmera que anda no mapa, objeto novo em cena, algo que se transforma.
- **Capa própria por vídeo:** composição diferente a cada vez (não um molde com o texto trocado), legível no recorte 3:4 da grade, para não parecer conteúdo em série feito por IA.
- **@roteiro_sc e "marque aquele amigo" em todo reel (tech lead, 22/12):** a pílula do topo mostra só `@roteiro_sc`, sem ícone de rede (tech lead, 27/12: o usuário é o mesmo nas quatro redes e o vídeo é um só); 42 px, some só no CTA. A voz do fim pede "Marque aquele seu amigo nos comentários!", e a 1ª linha da legenda repete o pedido.

- **Kit do post a cada versão final (tech lead, 16/12):** a legenda pensada para a busca do Instagram (as palavras-chave na primeira linha), os fatos do guia, o CTA e o slogan, até 5 hashtags relevantes (lugar, assunto e região), o link da bio com `?via=ig-reel-...` e o rótulo de IA ligado. Fica em `docs/marketing/posts/reels/`.
- **1º comentário com o link da /ig (tech lead, 21/12; bio só com a raiz do domínio desde 24/12):** todo post novo sai com um `firstComment` que traz `roteirosc.com.br/ig` escrito por extenso, porque link em comentário não é clicável no Instagram. O link vai na 1ª linha, que é o que aparece no comentário fixado, e a pergunta de engajamento vem depois. Exemplo: "📍 Guia completo e roteiro grátis: roteirosc.com.br/ig" + pergunta. Desde 24/12 (tech lead), o comentário também traz o `@roteiro_sc`, que vira um toque para o perfil: "👉 Mais dicas todo dia: @roteiro_sc". O `social stage` barra o post sem o link, sem o @ ou sem `link`. Fixar o comentário continua à mão no app.
- **CTA sem automação de DM:** "Salve e mande pra quem vai com você. Guia completo em roteirosc.com.br/ig" (a bio leva à home, não à /ig, desde 24/12). O último quadro volta ao gancho, para o vídeo rodar em loop.
- **Voz:** o rascunho sai no edge-tts (grátis) para validar o texto. A final é do Google AI Studio: a voz **Leda**, num tom levemente sorrindo, curioso e informativo (escolhida em 16/12/2026 entre 8 amostras; a Autonoe foi recusada). O rótulo de IA fica ligado.
- **Fatos** só dos guias (`content/<cidade>/*.json`). Distância e trilha levam "cerca de". Nunca preço, horário ou fila sem fonte.
- **Gerador:** `.cache/video/anim/video-01-praia-vermelha.mjs` (fora do git). Cada quadro é calculado a partir do tempo, os tempos das cenas saem da voz e o mesmo arquivo gera os efeitos e a música.
- **Produção:** 2 ou 3 reels por semana. O template leva cerca de 1h30–2h por vídeo enquanto a biblioteca de objetos cresce e cerca de 45 min–1 h depois. O render leva de 10 a 15 min.

## Linguagem visual: o que aproveitar das referências (16/12/2026)

Duas referências do tech lead: os reels do @floripa sobre o Matadeiro e sobre as Dunas da Joaquina. Aproveitamos as técnicas, não a identidade: nada de rosa com verde-limão nem de fonte condensada. Nossa marca segue o azul-mar, o laranja, a Inter e a coruja.

- **Número que conta subindo, com uma comparação visual:** "até 20 m de areia, mais alto que um prédio de 6 andares", com uma régua crescendo ao lado. O dado vira imagem. Só usar número com fonte.
- **Mapa dentro de um cartão com borda arredondada,** aproximando em etapas (ilha → região → contorno pontilhado da área → pino), como alternativa ao mapa em tela cheia.
- **Cor de fundo própria em cada cena** (sólida e forte), que dá o ritmo da troca de assunto. Dentro da nossa paleta: azul-mar, areia, laranja, verde-mar, noite e céu.
- **Itens entrando em fila no ritmo da fala** ("leve: água, óculos, protetor, tênis"): o ícone cai e a etiqueta aparece.
- **Corte transversal explicativo:** raízes da vegetação segurando a duna, por exemplo, para explicar o porquê de uma regra.
- **Objeto em ação ilustrando o fato:** a prancha descendo a duna com um rastro pontilhado; uma etiqueta de preço balançando (só com preço de fonte, com a data).
- **Transições:** chicote (deslize com desfoque), máscara e corte casado (a forma de uma cena continua na outra, como a duna que vira a cena seguinte), e zoom no objeto que leva à próxima cena.
- **Texto:** blocos curtos que entram em sequência e saem com desfoque e deslize. Etiquetas pequenas em caixa preta ou colorida para os detalhes.

### Terceira referência: o "Floripa Explica", ep. 11 (Rio Vermelho)

Não é de turismo, mas é a melhor no uso do mapa:
- **Moldura de série em todo quadro:** o nome da série no canto superior esquerdo e "EP. 11" no direito. Para nós: "ROTEIRO SC · DICA 03", ou uma série por tema.
- **Fonte no rodapé de cada cena,** em letra pequena (livro, censo, foto aérea com ano). Combina com o nosso princípio de mostrar fonte e data: "Fonte: NASA POWER, 2016–2025", "ViaCosteira, jan/2026".
- **Legenda palavra por palavra,** com a palavra-chave dentro de um quadro amarelo, no lugar da frase inteira num cartão. Fica mais dinâmica.
- **Contorno brilhante da área** (bairro, praia, parque) sobre o mapa escuro, saindo do mapa da ilha e aproximando até a área. Para nós: estilo escuro do OpenFreeMap, com o contorno do OSM.
- **Rotas desenhadas com um ícone andando por cima** (navio, estrada que ganha asfalto). Para nós: ônibus, balsa, carro na SC-401.
- **Números que contam e barras que comparam** (população com o ranking do bairro).
- **Cartões ilustrados sobre o mapa,** com a ilustração em moldura arredondada sobre o mapa (corte do rio, terra × água).
- **Pergunta antes da resposta:** "é a terra ou é a água?", em tela dividida com "?". Segura a pessoa até a revelação.
- **CTA de comentário natural:** "Qual é o teu bairro? Comenta aqui". Comentário espontâneo pode, DM automatizada não. Para nós: "Qual praia é a sua? Comenta aí".
- **O que fica de fora:** fotos aéreas históricas e de satélite, por causa da licença (Esri e o mosaico EOX de 2018 em diante têm restrição comercial). Usamos o mapa vetorial do OSM. *Revisto em 25/12/2026:* a imagem bruta do Copernicus Sentinel-2 permite uso comercial com crédito, e o EOX 2016 é CC BY 4.0; ver a skill `reel-mapa`.

### Quarta referência: o @soucarlosfranca, "10 praias de SC em 20 s" (25/12/2026)

Voo contínuo sobre o satélite da costa, parando em cada praia com uma miniatura de foto (cartão tipo polaroid), uma pílula numerada com o nome e a cidade e o contador "N/10". Virou o formato **"tour pelo mapa"**, com as regras e a adaptação na skill [`.claude/skills/reel-mapa/SKILL.md`](../../.claude/skills/reel-mapa/SKILL.md): 5–6 lugares com uma dica cada, 30–35 s, a foto na tela em ≥ 70% do tempo e o mapa sempre em movimento.

## Ordem de produção (social-strategist, 16/12/2026)

As notas são estimativas, porque a busca não trouxe dado de demanda. Para medir de verdade, use a caixa de perguntas dos Stories e o Search Console dos guias.

1. Praia Vermelha: "A praia que não tem rua" (rascunho feito em 16/12)
2. Floripa em janeiro: o que ninguém avisa (com a versão em espanhol no mesmo pacote)
3. Floripa sem carro
4. Carnaval 2027: qual cidade de SC? (no ar até meados de janeiro)
5. Vento sul? Vá para o outro lado da ilha
6. Saindo de Curitiba: a hora de sair (**conferir a fonte do dado de trânsito**)
7. Errar a base em Floripa custa horas (onde ficar)
8. Mole ou Joaquina?
9. BC ou Bombinhas com criança?
10. Bombinhas: onde nadar × onde só olhar
11. Beto Carrero: erros que estragam o dia (**conferir a fonte**; sem preço nem horário)
12. Floripa com chuva: o Centro a pé

**Revisão de 17/12/2026 (tech lead, social-strategist e travel-critic):** o próximo reel é **"3 erros que estragam seu dia no Beto Carrero"** (o 11º sobe para 1º, porque é o tema que a família manda para o grupo da viagem), com link para `/destinos/balneario-camboriu/beto-carrero?via=ig-reel-beto-carrero`. A Praia Vermelha está pronta, mas fica guardada.
- Fatos: 37 km de BC, "cerca de 40 min sem trânsito, bem mais no verão", dia inteiro e nunca no dia da chegada ou da volta, chegar perto da abertura, e conferir a altura mínima das atrações no site do parque.
- Ficam de fora: "abre todos os dias" (fica só "confira o calendário"), novidades sem inauguração confirmada, fila, horário, preço e obra na BR-101.
- Sem "comente BETO que eu mando": é a automação de DM que já recusamos.
- **Produzido em 18/12/2026:** `docs/marketing/posts/reels/video-03-beto-carrero/` (final, 44 s). Evolui o template do 02: 1º quadro = capa já em movimento, "errado × certo" em cada erro e fim que emenda no começo.

**Minissérie "Bombinhas sem erro" (20/12/2026, depois do viral do reel 06):** o ep. 1 é o reel 09 (TPA 24 h, postado à mão em 20/12). O ep. 2 é o reel 10, "ver peixe sem barco" (21/12, 19h). O ep. 3 é "onde ficar em Bombinhas". Cada episódio fecha com "Amanhã: <próximo ep.>". O "Floripa sem carro" (3) fica para terça, 22/12. O tema 10 da lista acima foi absorvido pela série.

**Assunto em alta (17/12/2026):** quando outras páginas repercutirem uma notícia, entramos com o conteúdo que não envelhece e em formato rápido (carrossel), sem trocar a fila dos reels. O primeiro foi a balneabilidade do IMA (`docs/marketing/posts/carrosseis/balneabilidade/`).

**Reservas:** a trilha curta de Bombinhas; chegar cedo à praia lotada (precisa de fonte); cerveja em Blumenau sem dirigir. Serra com neve e baleia-franca ficam para a janela de inverno.

**Regra:** depois dos 3 primeiros, comparar envios/alcance e salvamentos/alcance. O tema que passar de 3× a média ganha uma parte 2 ou a versão em outra cidade. O que ficar abaixo da média sai da fila.
