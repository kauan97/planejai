# Estratégia de Instagram: @roteiro_sc (dez/2026 a mar/2027)

Escrita pelo `social-strategist` em 15/12/2026. Mesmo dia: revista com a prioridade de formatos e o mapa do ecossistema pedidos pelo tech lead, e depois com a réplica às críticas de `ux-critic`, `marketing-strategist`, `seo-critic`, `product-critic` e `travel-critic`, em [debate-instagram.md](debate-instagram.md).

As metas e os números de crescimento são estimativas, não medições. Fatos de lugar só saem dos guias publicados em `content/`; fato novo passa pelo `travel-critic`.

## Decisões para o tech lead

**Revisto pelo tech lead em 19/12/2026, pela leitura dos 5 primeiros posts:**
- **Peso no reel animado de dica: 3 reels por semana (seg, qua, sex) e 1 carrossel (qui).** O drone entra no lugar de um reel quando houver clipe. Motivo: os reels de dica alcançaram ~1.000 contas cada, 97–98% de quem não segue. Carrosséis e demonstração do app ficaram em 21–46 contas, quase só seguidores.
- **Pauta pelo teste do envio:** "eu mandaria para quem vai viajar comigo?". A dica precisa ser local, com horário ou número, e não óbvia. O de Floripa (SC-401 e pontes) fez 2,2% de envios por alcance; o do Beto Carrero, 0,4%.
- **Reel com 30–35 s, no máximo.** Os dois reels (61 s e 44 s) perderam ~55% nos 2–3 primeiros segundos: a 1ª tela já precisa dizer a dica. Pedido de envio antes do fim e "dica nova seg, qua e sex: siga" na última fala.
- **Carrossel para conversar com a base** (pergunta, quiz, "qual você não troca?"), não para apresentar.
- **O vazamento é o perfil:** ~2.000 contas novas e 4 visitas ao perfil. A bio diz o que a pessoa ganha seguindo (ver "Perfil").
- **Até ~15/01/2027 (alta temporada): um reel de dica por dia,** mais 1 carrossel de conversa por semana. O tech lead revisa a folha de contato; o Claude produz o resto. A voz de cada reel é gravada na véspera (cota de 10 falas/dia por modelo). **Mantém** se o alcance médio por reel em quem não segue ficar acima de ~700 e os envios em pelo menos 1% do alcance. **Volta a 3 por semana** se o alcance cair ou se a pauta começar a ter dica fraca. Pauta semanal em `posts/2026-12-semana-N.md`.

**Revisto pelo tech lead em 15/12/2026 (tarde):**
- **5 posts por semana a partir da semana 1.** Entra um carrossel "SC esta semana", tirado de guia já publicado e sem foto. O Claude produz as peças; o tech lead revisa a folha de contato e posta (~30 min por post).
- **Carrossel em mapa quando falta foto licenciada do lugar.** O mapa é do OpenFreeMap/OSM, com as cores da marca, pinos e traçados reais, e com crédito "© colaboradores do OpenStreetMap · OpenFreeMap". Gerador: `.cache/video/carrossel-garopaba.mjs`. Gráfico com informação própria conta como original.
- Rotina de comunidade, manual e sem automação: veja "Comunidade e engajamento".

**Aprovadas pelo tech lead em 15/12/2026, todas como recomendadas:** 4 posts por semana, drone só com clipe autorizado, consulta ao ICMBio, os patamares do dia 60, o evento `guia` restrito ao `via=ig-*`, os dois links do site e os guias de janeiro e fevereiro.

1. **Cadência e horas.**
   - Recomendação: **4 posts por semana (1 animação, 2 carrosséis, 1 drone com informação), cerca de 8–8,5 h por semana**, contando o kit pequeno de pousadas.
   - Na semana 0 (16 a 22/12), o template da animação custa 6–8 h a mais, uma vez só. Nessa semana saem só 3 posts, todos carrosséis e drone.
   - Se a semana apertar, o piso é de 3 posts.
   - **Divergência que sobrou:** o `product-critic` quer começar com 3 posts e ~5 h até o dia 30. O `marketing-strategist` e eu ficamos com 4. Abaixo disso, a amostra por formato no dia 60 fica pequena demais para decidir.
2. **Drone.**
   - A colab com piloto é bônus, não premissa. O drone só entra com clipe do lugar certo e licença em mãos: Pixabay conferido ou autorização escrita do piloto.
   - Sem clipe em 30 dias, o drone sai da proporção e a animação passa a 2 por semana.
   - **Nenhum clipe de drone dentro do Parque Nacional de São Joaquim (inclusive o Morro da Igreja)** até resposta escrita do ICMBio. Do piloto, pedir o comprovante de registro na ANAC, DECEA e ANATEL.
   - Falta o seu ok para mandar a consulta escrita ao ICMBio.
3. **Como medir e quando decidir.**
   - Duas métricas com o mesmo peso:
     - **envios por alcance** (distribuição);
     - **roteiros com `via=ig-*`** (negócio), com os toques no link do Insights ao lado.
   - O `via` marca a série, não o post.
   - O dia 30 (14/01) só ajusta. **A decisão firme fica para o dia 60 (13/02)**, com pelo menos 8 posts por formato:
     - **manter ou subir:** envios ≥ 1% e ≥ 15 roteiros `ig-*` por semana;
     - **cair para 2 posts por semana:** abaixo de 300 de alcance médio em quem não segue depois de 20 posts e menos de 20 toques no link por semana.
   - Os patamares são estimativas minhas. Quem fixa o número que faz as horas valerem é você (pergunta do `product-critic`).
4. **Evento `guia` no funil.**
   - Recomendação: **fazer só a versão restrita.** O beacon sai de dentro do `VIA_SCRIPT` inline, com `navigator.sendBeacon`, e só quando o `via` da sessão começa com `ig-`. O `guia` entra em `TrackEvent`, com teste. Também um teste de que o `via` sobrevive guia → `/planejar` → roteiro.
   - Custo: algumas dezenas de bytes inline e uma invocação do Worker só para o tráfego do Instagram.
   - Sem isso, o corte do dia 60 subestima o canal, porque a maioria para no guia.
   - **Divergência que sobrou:**
     - `seo-critic`: aceita só nesse formato;
     - `marketing-strategist`: quer medição;
     - `product-critic`: prefere não fazer e medir só pelo Insights e pelos roteiros `ig-*`.
5. **Site → Instagram.**
   - **Fazer:**
     - uma linha de texto no **fim do guia, depois de "Mais guias de…"**: "Dicas de {cidade} no Instagram: @roteiro_sc", sem prometer frequência;
     - "Instagram @roteiro_sc" **no rodapé do PDF**.
   - **Não fazer agora:**
     - a linha depois de "Baixar PDF" no roteiro (consenso de `ux-critic` e `product-critic`; o `seo-critic` não se opunha, mas o momento é de compartilhar, avaliar e reservar);
     - o link embaixo do vídeo da home (fica para depois de o fim do guia e o PDF mostrarem clique);
     - o vídeo "Dia pronto" no guia `3-dias` (só depois de existir a animação, com as condições do `seo-critic`).
6. **Fila de guias de janeiro e fevereiro.**
   - A fila acaba em 30/12. Pedir **agora** ao `copywriter` guias com `publicadoEm` a partir de 04/01:
     - temas vindos de busca real (Search Console e volume), não de gancho de post;
     - no máximo 3 por semana;
     - prioridade para o Carnaval fora de Floripa e mais `saindo-de-*`, se a busca confirmar.
   - Sem fila, os posts de janeiro reaproveitam guias que já estão no ar e o casamento semanal post–guia para.

## Parecer sobre a prioridade de formatos

**Ordem pedida:**
1. drone das paisagens (Reels);
2. carrossel de fotos de paisagem;
3. vídeo informativo em desenho.

**Veredito: concordo com ajuste.** A ordem está certa como **padrão de acabamento**: a conta tem que parecer rica e profissional, e paisagem de SC filmada de cima prende o primeiro segundo. Ela está errada se for lida como **ordem do que gera seguidor**.

1. **Drone só de paisagem prejudica o crescimento.**
   - O Instagram distribui para quem não segue pelos **envios por DM**, pelo tempo assistido e pelos salvamentos. Mosseri diz que envios por alcance é "provavelmente uma das métricas mais importantes" para criador novo ([Uppbeat, 03/11/2026](https://uppbeat.io/blog/creator-news/whats-working-on-instagram-right-now-carousels-and-sends-says-adam-mosseri); [Buffer, 23/10/2026](https://buffer.com/resources/instagram-algorithms/)).
   - Paisagem ganha curtida; o envio vem quando há uma **decisão** ("com esse vento, vai para cá"). Essa ligação é uma inferência minha a partir dos sinais, não uma medição.
2. **Há pouco material de drone livre, e o pouco que existe é de todo mundo.**
   - Na API do Pixabay (15/12/2026): "urubici", "garopaba" e "blumenau" deram 0 vídeos; "florianopolis" 2; "bombinhas" 7; "balneario camboriu" 18.
   - Desde 30/04/2026, conteúdo de terceiros sem contribuição significativa é "não original". Se a maior parte dos posts de 30 dias for assim, **a conta inteira sai das recomendações** ([Instagram Creators, 30/04/2026](https://creators.instagram.com/blog/rewarding-original-creators-on-instagram)).
3. **No visual, perdemos para contas grandes de paisagem.** Elas têm material próprio e anos de histórico. A nossa vantagem está nos guias: vento, criança, trânsito, horário.
4. **Carrossel de fotos está no lugar certo, se for informativo.**
   - Carrossel tem ~109% mais engajamento por pessoa alcançada que o Reel; o Reel alcança 36% mais ([Buffer, 10/2026](https://buffer.com/resources/instagram-algorithms/)).
   - Com música, entra na aba Reels e reaparece a partir do 2º slide ([Uppbeat, 03/11/2026](https://uppbeat.io/blog/creator-news/whats-working-on-instagram-right-now-carousels-and-sends-says-adam-mosseri)).
5. **O vídeo em desenho é o formato mais forte de crescimento, não o 3º.** É 100% nosso, o material não acaba (cada guia e cada roteiro do motor viram um), não depende de imagem licenciada e é o post típico de salvar e mandar.
6. **Custo:**
   - o drone depende de clipes que não temos;
   - o carrossel é barato;
   - a animação custa 6–8 h uma vez e ~2 h por peça.

**O que eu mudaria (já com a réplica):**
- **O drone abre o post, não é o assunto.** Drone só com o nome do lugar não sai.
- **Proporção inicial (4 posts por semana):** carrossel com informação 50%, animação 25%, drone com informação 25%.
- **Demo do app:** fora da cadência como post. Desde 26/12/2026, todo reel de dica traz um recorte de ~4 s do site no meio ([pauta](pauta-reels-animados.md)). Fica o vídeo 02 fixado e Stories de vez em quando.
  - A narração do vídeo 02 é a Autonoe, então ele também leva o rótulo de IA (ligado em 16/12/2026).
- **Regra de troca na 4ª semana:**
  - se a animação fizer pelo menos **1,5×** os envios e salvamentos por alcance da média dos outros formatos, ela vai a 2 por semana, no lugar de um carrossel;
  - sem clipe de drone em 30 dias, a animação ocupa a vaga do drone.

## Tese

A conta cresce sendo **o perfil que decide por você em SC**: qual praia com esse vento, onde ficar com criança, como é um dia inteiro numa cidade.
- A embalagem é profissional: drone e fotos de paisagem chamam o olho.
- A informação é o motivo de mandar, salvar e seguir. O material vem dos guias publicados, com fatos revisados.
- A pessoa segue porque espera **séries** com nome e visual fixos.
- Cada post termina num destino do site, com o `via` da série: o guia de onde a dica saiu ou a ferramenta.
- O fim do guia e o rodapé do PDF devolvem seguidores ao Instagram.
- Com quase zero seguidores, Stories e Teste de Reels quase não rendem no começo. A janela da temporada é curta (8–10 semanas). Por isso, seguidor sozinho não decide nada: as métricas são envios e roteiros `ig-*`.

## O que o algoritmo premia hoje (com fonte e data)

| Sinal ou regra | O que dizem | Fonte |
|---|---|---|
| Envios por alcance | Tempo de exibição, curtidas por alcance e envios por alcance são os três sinais principais; envios pesam mais para quem não segue. O app Edits já mostra essa métrica. | [Uppbeat, 03/11/2026](https://uppbeat.io/blog/creator-news/whats-working-on-instagram-right-now-carousels-and-sends-says-adam-mosseri); [Buffer, 23/10/2026](https://buffer.com/resources/instagram-algorithms/); [Search Engine Journal](https://www.searchenginejournal.com/instagram-algorithm-shift-why-sends-matter-more-than-ever/521389/) |
| Carrosséis | Ganhando alcance; com música, entram na aba Reels; reaparecem a partir do 2º slide. | [Uppbeat, 03/11/2026](https://uppbeat.io/blog/creator-news/whats-working-on-instagram-right-now-carousels-and-sends-says-adam-mosseri) |
| Reels × carrossel | Reels alcançam 36% mais; carrosséis engajam ~109% mais por pessoa alcançada (4 milhões de posts). | [Buffer, 10/2026](https://buffer.com/resources/instagram-algorithms/) |
| Teste de Reels | Vai só para quem não segue; compartilhamento automático se for bem em 72 h. **Pede conta pública profissional com 200+ seguidores.** | [Meta, 10/12/2024](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers/); [Buffer, 26/11/2026](https://buffer.com/resources/instagram-trial-reels/) |
| Originalidade | Desde 30/04/2026 vale também para foto e carrossel. Borda, marca-d'água, legenda e crédito não tornam nada original; texto único com contexto e gráficos com informação nova tornam. A elegibilidade volta em 30 dias de posts majoritariamente originais. Conferir em Configurações › Status da conta. | [Instagram Creators, 30/04/2026](https://creators.instagram.com/blog/rewarding-original-creators-on-instagram); [Engadget](https://engadget.com/2160560/instagrams-recommendation-algorithm-will-penalize-unoriginal-photo-and-carousel-posts) |
| Marca-d'água | Logo de outro app tira o post das recomendações; o nosso logo pode ficar. | [Social Media Today](https://www.socialmediatoday.com/news/instagram-clarifies-that-including-your-own-logo-on-a-reel-is-ok/730852/) |
| Rótulo de IA | Áudio realista feito com IA pede o rótulo; um dos exemplos da Meta é um reel narrado com voz de IA. **Sem o rótulo, o post não é recomendado; se repetir, o perfil inteiro sai** (02/12/2026). A voz Autonoe precisa do rótulo. | [Digital Trends, 02/12/2026](https://www.digitaltrends.com/social-media/instagram-unlabeled-ai-posts-recommendations/); [Meta Help Center](https://www.meta.com/help/artificial-intelligence/1783222608822690/) |
| Hashtags | No máximo 5 por post desde 19/12/2025; não ajudam no alcance. | [Social Media Today, 12/2025](https://www.socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309/) |
| Duração e grade | Reels de até 3 min; grade retangular desde jan/2025. | [Engadget, 01/2025](https://www.engadget.com/social-media/instagram-swoops-in-with-3-minute-reels-and-rectangular-profile-grids-as-the-tiktok-ban-gets-real-201316339.html) |
| Voz × áudio em alta | No teste da Buffer, a versão com áudio em alta teve 24% mais visualizações que a narrada (um caso só). | [Buffer, 26/11/2026](https://buffer.com/resources/instagram-trial-reels/) |
| Frequência | Posts seguidos podem esconder uns aos outros: espaçar algumas horas. Constância rende ~5× mais engajamento por post (correlação). | [Buffer, 10/2026](https://buffer.com/resources/instagram-algorithms/) |

## Pilares, séries e formato de cada uma

| Pilar | % dos posts | Série (layout e nome fixos) | Formato | Fonte |
|---|---|---|---|---|
| **Decide por você** | 50% | **"Qual praia com esse vento?"** (regra do vento × lado; não é previsão do dia) | Drone ou carrossel + mapa com seta de vento | `lado-da-ilha-vento`, `bombinhas/praias` |
| | | **"Calma ou onda?"** (praias de cada cidade) | Carrossel de fotos | `praias` (Floripa, BC, Bombinhas, Garopaba) |
| | | **"Onde ficar com…"** | Carrossel de fotos (um bairro por slide) | `onde-ficar`, `com-criancas` |
| | | **"Não faça isso em…"** | Drone ou carrossel + aviso | `beto-carrero`, `sem-carro`, `urubici/o-que-fazer` |
| **Roteiro pronto** | 30% | **"Dia pronto em X"** (um dia completo: mapa, pins, horários sugeridos, deslocamentos) | **Animação** | bloco `roteiro` dos guias `3-dias`, `5-dias`, `fim-de-semana`, gerado com os parâmetros do CTA |
| | | **"Roteiro pronto: N dias em X"** | Carrossel (quadros parados da animação) | idem |
| **Agora na temporada** | 20% | **"SC esta semana"** (chegada e volta do pico, chuva, Natal do Vale, Carnaval, serra no calor) | Drone, carrossel ou mapa animado | `janeiro`, `carnaval`, `chuva`, `feriados-2027`, `saindo-de-*`, `verao-com-criancas`, `blumenau/*` |
| **Produto** | fora da cadência | Vídeo 02 fixado; demo curta em Stories de vez em quando | Tela | app |

**Regras de todo post:**
- útil sem abrir o app;
- termina no destino da série (ver "Mapa do ecossistema");
- um pedido só na legenda: enviar, salvar ou a palavra no comentário.

**Espanhol:** os argentinos caíram em 2026 (−5,2% no 1º bimestre), mas são 81% dos estrangeiros em SC ([NSC Total](https://www.nsctotal.com.br/economia/por-que-o-litoral-de-sc-atraiu-menos-argentinos-nesta-temporada); [NSC Total](https://www.nsctotal.com.br/turismo/em-meio-a-queda-de-argentinos-turismo-cresce-em-santa-catarina)).
- **Teste de 2 posts em janeiro** (versão em espanhol de um carrossel e de uma animação de Floripa ou Bombinhas), apontando para `/es`.
- Só continua se `ig-es` gerar roteiros. `/es` não tem guias e o câmbio (E3) está pendente.

## Padrão de qualidade e legibilidade (antes da 1ª peça)

**Referência visual:**
- um quadro do vídeo 02 (cartão de legenda, cores, Inter) e um print do roteiro no app são "o padrão";
- o `ux-critic` revisa os quadros das 2 primeiras peças de cada série com as medidas abaixo; depois, por amostragem.

**Identidade:**
- azul `#0b6fa4`, laranja `#ffc061`/`#f08a1c`, Inter;
- símbolo da marca no canto, nunca no gancho;
- número da série ("Calma ou onda? #3").

**Texto (vídeo e carrossel):**
- no mínimo ~44 px em 1080 de largura;
- no máximo 20 palavras por slide ou quadro, um fato por slide;
- camada escura de pelo menos 55% sob o texto (contraste 4,5:1).

**Zona segura:**
- carrossel 1080×1440: margem de 120 px em cima e embaixo e 80 px nas laterais;
- Reels 1080×1920: texto fora da faixa de baixo (legenda e botões) e da coluna da direita (ícones). Conferir cada série na prévia do próprio Instagram antes de fixar o template; a medida exata da interface muda com o aparelho.

**Gancho:** a imagem mais forte e a pergunta já no quadro 0.

**Ritmo:**
- no drone, um corte a cada 1,5–3 s;
- na animação, **no máximo 5 paradas, pelo menos 2,5 s cada, no máximo 3 elementos novos por parada** (pin, horário, uma linha de motivo; os minutos do trajeto entram na linha).

**Som e acessibilidade:**
- legenda queimada em todo vídeo, porque muita gente assiste sem som;
- texto alternativo em cada slide;
- rótulo de IA ligado em toda peça com a Autonoe, inclusive no vídeo 02 de demo (a plataforma posiciona o rótulo). Esqueceu? Dá para ligar depois em ⋯ → Editar, como foi feito no vídeo 02 em 16/12/2026. "Áudio original" no cabeçalho é só o crédito do som e não tem relação com o rótulo;
- música só da biblioteca;
- efeitos de `.cache/video/sfx.mjs`.

**Exportação:** 1080×1920 a 30 fps (Reels); 1080×1440 (carrossel 3:4). O `.cache/video/carrossel.mjs` atual sai em 4:5 e precisa passar para 3:4.

**Barra:** se a peça não passa num olhar de 3 s de "parece profissional", não sai.

## Drone: fontes sem custo, regras e camada original

**Fontes, em ordem de uso (a colab é bônus):**
1. **Pixabay** (API em `.cache/video/pixabay-search.mjs`, licença com uso comercial): pouco material, sobretudo BC e Bombinhas. O `travel-critic` confere se o clipe é mesmo o lugar.
2. **Pexels** (à mão) e **Coverr**: conferir a licença de cada clipe.
3. **Wikimedia Commons:** só domínio público ou CC BY, nunca CC BY-SA.
4. **Colab com pilotos de drone de SC:**
   - post em colaboração, com autorização escrita para Instagram, TikTok e YouTube, crédito e aprovação do vídeo pelo piloto;
   - guardar o print da autorização em `.cache/video/licencas/`;
   - pedir ao piloto o comprovante de **registro na ANAC, DECEA e ANATEL**;
   - 2 contatos por semana, só pelo canal público.
5. **Pousadas do kit:** foto ou clipe do dono, com autorização escrita, só da paisagem e da região.
6. **Embratur** (vídeo com termo assinado, [gov.br](https://www.gov.br/pt-br/servicos/obter-autorizacao-de-uso-de-imagens-e-videos-da-embratur)) e **MTur Destinos** (fotos, citando a fonte, [Agência Gov, 05/2025](https://agenciagov.ebc.com.br/noticias/202505/ministerio-do-turismo-disponibiliza-banco-de-imagens-publico-de-eventos-e-destinos-brasileiros)). Ler os termos antes e nunca usar a identidade visual deles.

**Regras:**
- **Parque Nacional de São Joaquim (inclusive o Morro da Igreja): nenhum clipe de drone** até resposta escrita do ICMBio. Lá existe o serviço de autorização especial para captação de imagem em unidade de conservação, e a conta é comercial.
- **Praia do Pinho** (Interpraias, naturista): não usar.
- O mesmo clipe sai no máximo 1 vez por mês. Uma planilha em `.cache/video/broll/` registra arquivo, lugar conferido, fonte, licença, crédito, data e uso.

**Camada original em cada clipe** (vinda do guia):
- mapa inserido com o pin e, se couber, a seta de vento ou a rota;
- a regra ou a dica como texto principal, não a descrição do lugar;
- dados do guia (lado, distância, "com criança: só da areia");
- 3–5 clipes em ordem de raciocínio;
- voz ou texto nosso e o selo da série.

## Animação "Dia pronto": como produzir

**Promessa fiel ao app:**
- a animação sai **dos mesmos parâmetros da URL do CTA** que o post usa (`/planejar?destino=…&dias=N…`, a mesma função `plannerHref` do guia);
- um teste confere que essa URL reproduz as paradas mostradas;
- na tela, "horários sugeridos";
- o último quadro diz: **"O seu muda conforme quem vai e o orçamento. Monte o seu: link na bio."** Nunca "o roteiro".

**Estrutura (35–60 s):**
1. Gancho com a pergunta.
2. Mapa da cidade com a hospedagem (H).
3. Até 5 paradas: o pin cai, aparece o horário, a linha se desenha com os minutos e entra uma linha com o motivo.
4. Resumo do dia.
5. Fecho.

**Mapa:**
- o mesmo visual do `TripMap` do app (MapLibre com OpenFreeMap, o H da hospedagem e as cores por dia de `DAY_COLORS`), com rótulos reduzidos, para quem chega ao app reconhecer o mapa;
- crédito "© OpenStreetMap, OpenFreeMap" no quadro final;
- se o WebGL no Chrome headless não renderizar bem, plano B: contorno em SVG a partir do OSM, no mesmo estilo.

**Técnica (sem ferramenta paga):**
- página HTML com o mapa e as camadas em SVG/CSS;
- o Playwright captura **quadro a quadro** (animações pausadas, `currentTime` ajustado, 30 fps);
- o ffmpeg-static junta os quadros com as falas da Autonoe (`gemini-tts.mjs`, com cache) e os efeitos;
- legendas do `__caption` copiado do `rec-02.mjs`, sem editar o arquivo;
- script novo, por exemplo `.cache/video/anim-dia.mjs <destino> <parâmetros>`.

**Horas (estimativa):**
- template, uma vez: 6–8 h, mais ~1 h por cidade nova;
- cada peça: ~2 h (dados e teste da URL 0,5; falas e TTS 0,5; render 0,5; revisão dos quadros e do fato 0,5);
- cota do Gemini: 8–12 falas por peça, então gravar em 2 dias.

**Reaproveitamento:**
- os quadros parados viram o carrossel "Roteiro pronto";
- o mapa serve aos posts de "SC esta semana";
- a versão em espanhol só troca o texto e a voz.

## Mapa do ecossistema

### Instagram → site

| Série | Destino | Como a pessoa chega | `via` (por série) |
|---|---|---|---|
| Qual praia com esse vento? | `/destinos/florianopolis/lado-da-ilha-vento` (Bombinhas: `/destinos/bombinhas/praias`) | Link 2 da bio ("Guia da semana"), figurinha no Story, palavra "VENTO" → DM | `ig-vento` |
| Calma ou onda? | `/destinos/<cidade>/praias` | Figurinha, link 2 da bio | `ig-praias` |
| Onde ficar com… | `/destinos/<cidade>/onde-ficar` ou `/com-criancas` | Figurinha, palavra "GUIA" → DM, destaque da cidade | `ig-ficar` |
| Não faça isso em… | Guia do fato (`beto-carrero`, `sem-carro`…) | Figurinha, link 2 da bio | `ig-erro` |
| Dia pronto / Roteiro pronto | **Ferramenta**, pela mesma URL do CTA do guia (`plannerHref`), com o guia `3-dias` como segundo link | Link 1 da bio, palavra "ROTEIRO" → DM com os dois links | `ig-dia` |
| SC esta semana | Guia de época (`janeiro`, `carnaval`, `chuva`, `feriados-2027`, `saindo-de-*`, `blumenau/*`) | Figurinha, link 2 da bio | `ig-temporada` |
| Espanhol | `/es` | Figurinha, palavra "VIAJE" → DM | `ig-es` |
| Destaque da cidade | Hub `/destinos/<cidade>` (Floripa, Urubici, Bombinhas e BC; Garopaba a partir de 16/12; Blumenau a partir de 25/12) | Figurinha fixa no 1º Story | `ig-hl` |
| Bio | Link 1: `/?via=ig-bio`. Link 2: guia da semana com `?via=ig-bio-guia`. Link 3: `/destinos?via=ig-bio-guias` | Toque | — |

**Por que o `via` é por série:** um código por post daria dezenas de valores com 2 ou 3 cliques cada, sem decisão possível. O número do post fica na planilha, com a data. A comparação que importa é entre séries e formatos (pedido do `marketing-strategist`).

**Mecanismo:**
- **Bio com 3 links;** o link 2 é trocado toda segunda.
- **Figurinha de link** num Story para cada post.
- **Destaques por cidade** apontando para o hub.
- **Palavra no comentário → DM, à mão:**
  - em 1 post por semana;
  - resposta em até 12 h, pela resposta privada;
  - sem automação;
  - sem guardar nome ou @ (LGPD);
  - a palavra só aparece quando a DM entrega o guia.
- **Stories:** só repost com figurinha de link no começo; sem enquete até 300 seguidores.
- **Data do link:**
  - só guia com `publicadoEm` vencido;
  - no dia da estreia, postar depois das 12h, conferindo que a URL abre com 200 e que o deploy das 10h23 e o `seo:snapshot` passaram;
  - se o guia atrasar, o post espera.
- **Guia → ferramenta:** os guias já têm o convite "Monte o roteiro de {cidade} em 2 minutos" perto do topo (bloco `cta`); o `via` da sessão vai junto.

**Atribuição (como o código funciona hoje):**
- O `VIA_SCRIPT` (`src/app/_root/RootDocument.tsx`) grava na sessão o `via` ou o `utm_source`. Os eventos do funil (`/api/evento`) levam esse `via` ao D1 (`npm run metrics`). O `via` aceita `[a-z0-9._-]`, até 40 caracteres.
- `utm_content` não é lido hoje; não precisa, porque a série vai no `via`.
- **Visita a guia não entra no D1.** Ver a Decisão 4 (evento `guia` restrito ao `via=ig-*`, de dentro do `VIA_SCRIPT`).
- **Viés aceito:** o `sessionStorage` vive no navegador interno do Instagram. Quem reabre no Safari ou no Chrome perde o `via` e conta como `direto` ou `guia-direto`.
- **SEO:** `?via=` não cria duplicata (canonical fixo; `robots.ts` não bloqueia query).
- **TikTok e Shorts:** seguem com `/v/vNN` (só para a home).

### Encaixe semanal com a fila de guias (`publicadoEm`)

| Semana | Guias que entram | Posts casados |
|---|---|---|
| 16–22/12 (semana 0, template da animação) | Garopaba trilhas (16, **abre o hub de Garopaba**), BC verão com criança (17), Bombinhas 3 dias (18) | Carrossel "Calma ou onda? Garopaba" (a Praia do Rosa fica em Imbituba) → `garopaba/praias`. Carrossel "Trilhas do Rosa" (16) → `garopaba/trilhas` + destaque → hub. Drone de BC (clipe do Pixabay conferido; o tech lead prefere o `clip-bc-b`, 15/12) "BC no verão com criança: praia cedo, volta no fim da tarde" (17) → `verao-com-criancas`. |
| 23–27/12 | Blumenau: Pomerode (23), cervejarias (24), com crianças (25, **abre o hub**); o que fazer (21) e onde ficar (22) já no ar | **Animação "Dia pronto em Bombinhas (base no Centro)"** → ferramenta + `bombinhas/3-dias`. Carrossel "Choveu no litoral? Blumenau a pé: Rua XV, Ponte de Ferro e museus" → `blumenau/o-que-fazer`. Carrossel "Natal no Vale: Blumenau e Pomerode" (datas a confirmar no site oficial; Natal de Blumenau na Vila Germânica até 10/01/2027 e de Pomerode até 03/01/2027, segundo a imprensa) → hub de Blumenau. Sem post em 25/12. |
| 28/12–03/01 | Urubici fim de semana (28), saindo de Porto Alegre (29), saindo de São Paulo (30) | **Animação "Sábado na serra leste de Urubici"** (28) → ferramenta + `fim-de-semana` (sem drone do Parna). Carrossel "Saindo de Porto Alegre: olhe o Morro dos Cavalos na PRF antes" (29) → guia. Carrossel "Saindo de SP: avião, carro ou ônibus noturno" (30) → guia. Sem post em 31/12. |
| 04–11/01 | Fila vazia (ver Decisão 6) | **"Quando voltar"** do pico (trecho sul da BR-101, dado da Motiva ViaCosteira em `janeiro`) → `janeiro`. "Janeiro é o mês que mais chove" → `janeiro`/`chuva`. Animação "Dia pronto em Floripa com criança" (Norte, praia de baía) → ferramenta + `5-dias`. |
| 12/01 em diante | Guias novos, se a Decisão 6 sair | Pelo menos 1 post + 1 Story por guia novo. Festa Pomerana (ano e datas a confirmar) → `pomerode`. |

**Regra:** na segunda, ler a fila da semana em `src/content/pages.ts` e encaixar os posts.

### Site → Instagram

Só link de texto, sem embed e sem script de terceiro. Nada se constrói antes do ok do tech lead.

| # | Onde | O que | Decisão |
|---|---|---|---|
| 1 | **Fim do guia, depois de "Mais guias de…"** (o slider é link interno e vem primeiro) | Link de texto com a altura do rodapé: "Dicas de {cidade} no Instagram: @roteiro_sc" | **Fazer** |
| 6 | **Rodapé do PDF**, na linha do endereço | `roteirosc.com.br · Instagram @roteiro_sc`, sem QR nem afiliado | **Fazer** |
| 2 | Roteiro, depois de "Baixar PDF" | — | **Não fazer** (ver Decisão 5) |
| 3 | Home, embaixo do vídeo "Veja como funciona" | — | **Depois**, se os itens 1 e 6 mostrarem clique |
| — | Vídeo "Dia pronto" no guia `3-dias` | Capa com dimensão fixa, fora da dobra, `<video preload="none">` sem autoplay, arquivo local de até 2–3 MB, legenda ou transcrição, sem `VideoObject`, teste de peso | **Depois** de existir a animação, pelo guardrail de SEO |
| 4, 5, 10 | Lateral do guia, hub, `/es` | — | Depois |
| 7, 8, 9 | Hero ou faixa fixa no app, embed ou widget, print de post | — | **Não** |

**Item 1 em detalhe:**
- sem prometer frequência ("por semana");
- área de toque de 44 px;
- nome acessível "Instagram do Roteiro SC (abre em nova aba)";
- `rel="me noopener noreferrer"`;
- contraste conferido nos dois temas.

## Calendário semanal (a partir da semana 1)

| Dia | Post (BRT; calibrar pelo Insights depois de 100 seguidores) | Formato | Pilar |
|---|---|---|---|
| Seg | 12h + Story com figurinha | **Reel animado de dica** (drone com informação, se houver clipe) | Decide por você ou Temporada |
| Qua | 12h + Story com figurinha | **Reel animado de dica** | Temporada |
| Qui | 19h + Story com figurinha | **Carrossel de conversa** (pergunta ou quiz, de guia publicado, mapa ou dado) | Temporada |
| Sex | 18h + Story com figurinha | **Reel animado de dica** | Roteiro pronto ou Temporada |

Desde 19/12/2026 (ver "Decisões"). A tabela de horas abaixo é a de antes: 3 reels custam ~2 h a mais por semana e ~30 falas de Gemini, contra ~15.

O dia de cada post se ajusta à estreia do guia casado.

| Tarefa | h/semana |
|---|---|
| 1 animação "Dia pronto" | 2,0 |
| 2 carrosséis (template 3:4, texto do guia, render) | 1,5 |
| 1 drone com informação (ou 3º carrossel) | 1,2 |
| Banco de imagens: busca, licença, planilha | 0,4 |
| `travel-critic` (imagens e fatos, em lote) | 0,4 |
| Publicar, legenda, texto alternativo, rótulo de IA, figurinhas, link 2 da bio | 0,5 |
| Comunidade e DMs da palavra (1 post) | 1,0 |
| Colab com pilotos (2 contatos) | 0,4 |
| Kit para pousadas (5 pousadas: contato, arquivo, conversa de 4 semanas) | 0,5 |
| Montar a semana pela fila e ler Insights + `npm run metrics` | 0,4 |
| **Total** | **~8,3 h** |

- **5º post (desde 15/12):** +0,8 h de revisão e publicação do tech lead; a produção fica com o Claude.
- **Semana 0 (16–22/12):** template da animação (6–8 h) + 3 posts (2 carrosséis e 1 drone de BC), ~11–13 h uma vez só.
- **Piso, se a semana apertar:** 3 posts (sem o drone), ~7 h.
- **Cota do Gemini:** 1 animação (~10 falas) + 1 drone (~5) = ~15 falas por semana. Carrosséis não usam voz.

## Comunidade e engajamento (15/12/2026)

Manual, de 20 a 30 min por dia, sem automação, sem grupo de engajamento e sem seguir para deixar de seguir.
- **Nos 30 min depois de postar:** responder todo comentário, com uma pergunta de volta.
- **De 10 a 15 comentários por dia com informação** (nunca "que lindo!") em perfis de turismo das prefeituras, pousadas e restaurantes pequenos e criadores locais de SC. Sem link.
- **Caçar perguntas** em hashtags e locais (#garopaba, local "Praia do Rosa") e responder de verdade.
- **Seguir de 5 a 10 perfis de SC por dia,** com critério (turismo, pousadas do kit, fotógrafos e pilotos de drone, criadores locais). Sem rajadas.
- **Fotógrafos locais:** comentar e repostar o trabalho deles é o caminho para pedir autorização das fotos que faltam.
- **Palavra no comentário → DM manual** com o link `?via=ig-...`; não guardar nome nem @.

## Kit para pousadas (escala menor)

Volta do `docs/plano-videos.md`, com 5 pousadas em vez de 10 (3 em Bombinhas e 2 em Urubici), contato só por canal público.
- Cartaz A5 com QR para `roteirosc.com.br/?via=pousada-<slug>` e a linha "Dicas de [cidade] no Instagram: @roteiro_sc".
- A pousada pode mandar foto ou clipe da região, com autorização escrita.
- Nada de pagamento, destaque ou efeito no motor e na reputação; o rodapé "O Roteiro SC é independente e não é um site oficial" continua.

## Calendário da temporada

Todas as datas de evento abaixo estão "a confirmar" no site oficial ou na prefeitura antes de virar post, e passam pelo `travel-critic`.

| Janela | O que postar |
|---|---|
| **16–24/12** | Garopaba (carrosséis), BC verão com criança (drone), Natal no Vale (Blumenau e Pomerode; datas oficiais antes), "Qual praia com esse vento?". |
| **25/12–03/01** | Deixar produzido antes. Dia pronto em Bombinhas e em Urubici, saindo de Porto Alegre e de São Paulo. Réveillon só com dado oficial de cada prefeitura (Blumenau e Floripa são temas de muita busca; pedir a fonte). Sem post em 25/12 e 31/12. |
| **04–11/01** | **"Quando voltar"**: o pico de volta no trecho sul da BR-101 (Paulo Lopes–Passo de Torres), com a recomendação da Motiva ViaCosteira (dados de janeiro de 2026) de viajar antes das 8h ou depois das 19h. Só para esse trecho, não para a Grande Floripa nem para o norte. Mais `janeiro`, chuva e "Dia pronto em Floripa com criança". |
| **12–31/01** | "Com criança em…" nas cidades (carrossel); Festa Pomerana (a confirmar); teste em espanhol (2 posts); "Fuja do calor: Urubici" a partir de 20/01, sem drone do Parna. |
| **19/01–05/02** (Carnaval: 06 a 10/02/2027, terça dia 9) | `carnaval`: Daniela e Praia do Forte para família ("sem arena oficial por perto **em 2026**; confira as de 2027 na prefeitura"), chegar antes de sexta à tarde, `feriados-2027`. Link 2 da bio = `carnaval`. |
| **06–11/02** | Só Stories; **"Quando voltar do Carnaval"** em 10–11/02 ("volte depois da Quarta de Cinzas", `carnaval`). |
| **12/02–março** | "Março é o melhor mês de Floripa" (`quando-ir`). Osterfest de Pomerode 2027, se confirmada (Páscoa em 28/03/2027). Série da serra para o outono (`inverno`, Morro da Igreja agendado, sem drone). |

Ficam fora do período: baleia-franca (jul–nov), tainha (maio), Fenarreco (outubro).

## 12 ganchos prontos (formato → destino)

| # | Gancho | Formato | Destino |
|---|---|---|---|
| 1 | "Deu vento sul em Floripa? Esquece o Campeche: vai pro Norte." | Drone ou carrossel + mapa com seta | `lado-da-ilha-vento` |
| 2 | "Nunca marque o Beto Carrero no dia da chegada." | Drone da orla de BC + aviso | `beto-carrero` |
| 3 | "Estas 5 praias perto de BC têm onda forte. Com criança, vá de Laranjeiras." (Buraco, Amores, Estaleiro, Estaleirinho, Praia Grossa) | Carrossel ou drone | `balneario-camboriu/praias` |
| 4 | "Janeiro é o mês que mais chove em Floripa. Monte o roteiro assim." | Carrossel + plano B | `janeiro` |
| 5 | "Um dia em Bombinhas sem tirar o carro da garagem (base no Centro)." Só paradas do Centro e de Quatro Ilhas; em Quatro Ilhas, criança só na areia. | **Animação** | ferramenta + `bombinhas/3-dias` |
| 6 | "Sábado na serra leste de Urubici, hora por hora." | **Animação** | ferramenta + `urubici/fim-de-semana` |
| 7 | "3 dias em BC com criança: bondinho, Beto Carrero e praia antes de voltar." | **Animação** ou carrossel | ferramenta + `balneario-camboriu/3-dias` |
| 8 | "A Praia do Rosa não fica em Garopaba." | Carrossel de fotos | `garopaba/praias` |
| 9 | "Bombinhas com criança: fique em Bombas. Mariscal e Quatro Ilhas, só da areia." | Carrossel de fotos | `bombinhas/com-criancas` |
| 10 | "Carnaval em Floripa com criança, longe dos blocos de 2026: 2 praias." | Carrossel + mapa | `carnaval` (a partir de 19/01) |
| 11 | ES: "¿Sopla viento sur en Floripa? Andá al norte de la isla." | Carrossel + mapa | `/es` |
| 12 | ES: "Un día en Bombinhas sin usar el auto (base en el Centro)." | Animação | `/es` |

- O gancho 5 tem que bater com o motor: conferir com `walkableRegions` e com a URL do CTA.
- O gancho 7 bate com o resumo de `balneario-camboriu/3-dias`: bondinho no 1º dia, Beto Carrero no 2º, praia perto da base no 3º.
- Clipe de drone só do lugar dito; sem clipe certo, o gancho vira carrossel.

## Perfil

- **Conta:** profissional (Criador), pública.
- **Nome:** `Roteiro SC | Viagem em Santa Catarina`
- **Bio (19/12/2026, ~120 de 150 caracteres):**
  > Dicas de quem mora em SC para sua viagem não virar perrengue 🦉
  > Dica nova todo dia (até 15/01; depois, "toda seg, qua e sex")
  > Monte seu roteiro grátis ↓
- **Links:**
  1. "Monte seu roteiro grátis": `/?via=ig-bio`
  2. "Guia da semana": o guia do reel que estiver 3× acima da média, com `?via=ig-bio-guia`. Em 19/12: `/destinos/florianopolis/janeiro`.
  3. "Beto Carrero: como ir e quando": `/destinos/balneario-camboriu/beto-carrero?via=ig-bio-beto`, enquanto o reel 03 for fixado.
  4. "Todos os guias": `/destinos?via=ig-bio-guias`
- **Fixados:** os dois reels acima da média e a demonstração do app em 3º. Metade das visualizações dela vem do perfil: é ela que explica o app a quem chega lá. Em 19/12: reel 02 (Floripa em janeiro), reel 03 (Beto Carrero) e a demonstração.
- **Destaques:**
  - "Comece aqui" → `/`;
  - "Floripa", "Bombinhas", "BC", "Garopaba", "Serra", "Blumenau" → hub de cada um, quando estiver no ar;
  - "Español" só se o teste de janeiro passar.
- **Mascote:** no máximo no último quadro da animação.

## Colabs (editoriais, nenhum dinheiro envolvido)

- **Pilotos de drone e fotógrafos de SC:** bônus, não premissa; com autorização escrita e os registros do piloto.
- **Criadores locais de dicas (2 mil a 20 mil seguidores):** colab do tipo "a regra do vento".
- **Pousadas do kit:** só conteúdo da região; pagamento = rótulo "Parceria paga".

## Metas e métricas (estimativas)

| Prazo | O que olhar | Decisão |
|---|---|---|
| Dia 30 (14/01) | Envios por alcance, roteiros `ig-*` por semana, toques no link, seguidores (200 libera o Teste de Reels) | **Só ajustar:** séries, ganchos, troca de formato (regra da 4ª semana) |
| Dia 60 (13/02) | As mesmas, com ≥ 8 posts por formato | **Decidir:** manter ou subir com envios ≥ 1% e ≥ 15 roteiros `ig-*` por semana; cair para 2 posts por semana abaixo de 300 de alcance médio em quem não segue depois de 20 posts e de 20 toques no link por semana |
| Dia 90 (15/03) | Série com média 2× acima do resto; Teste de Reels em uso | Planejar a baixa temporada e a serra |

**Por post, na planilha (com colunas de formato e série):**
- envios por alcance: ≥ 1%;
- salvamentos por alcance: ≥ 2% em carrossel e animação;
- seguidores por 1 mil de alcance: ≥ 3;
- pulo abaixo de 40%;
- tempo médio assistido;
- % de quem não segue;
- toques no link por post: **0,3–1% do alcance, como hipótese**.

**Quando um post faz 3× a média:**
- refazer a série em outra cidade em até 7 dias;
- trocar o formato;
- fixar no perfil;
- pôr o guia dele no link 2 da bio.

## O que fazer com o `docs/plano-videos.md`

**Muda:**
- o assunto deixa de ser o app (a demo sai da cadência);
- sai o Ken Burns em foto de banco com voz de IA;
- a north star vira duas métricas (envios e roteiros `ig-*`);
- o corte vai para o dia 60;
- dica aponta para o guia;
- cadência de 4 posts;
- rótulo de IA obrigatório;
- v04 só com faixa marcada como estimativa.

**Continua:**
- gancho em 2 s, legenda queimada, preço só em faixa;
- nunca "sem anúncios", "100% sem IA" nem "as melhores praias";
- no máximo 5 hashtags;
- o mesmo master nas três redes, sem marca-d'água;
- voz e legendas de 12/12;
- licenças sem CC BY-SA;
- `/v/vNN` para TikTok e Shorts;
- o kit para pousadas, agora com 5;
- v02/v09 viram "Qual praia com esse vento?";
- v06 vira a animação de Urubici;
- v07 vira o mapa do feriadão;
- v08 vira o teste em espanhol.

## Não fazer

- Comprar seguidor ou visualização, grupo de engajamento, seguir para deixar de seguir, DM em massa ou automação paga, sorteio que pede marcar amigos.
- Guardar nome ou @ de quem pediu link.
- Drone de banco só com o nome do lugar; o mesmo clipe mais de 1 vez por mês.
- Drone no Parque Nacional de São Joaquim sem resposta escrita do ICMBio; clipe de piloto sem autorização escrita e sem os registros ANAC, DECEA e ANATEL; imagens da Praia do Pinho.
- Chamar a regra do mês de "previsão de hoje".
- Animação com paradas que a URL do CTA não reproduz.
- Reel com a Autonoe sem o rótulo de IA.
- Peça fora do padrão de legibilidade.
- Linkar guia que ainda não abre; postar data de evento sem fonte oficial.
- Generalizar dado de trânsito para fora do trecho da fonte.
- Mais de 5 hashtags; dois posts com menos de 3 h de intervalo.
- Pousada pagando; "recomendada" por causa de colab ou do kit.
- Embed, widget ou script do Instagram no site; convite ao Instagram logo depois do PDF; selo "Siga" no hero.
- Escrever "roteirosc" no texto, usar bandeira ou brasão, imitar a identidade do MTur, da Embratur ou da Santur.
