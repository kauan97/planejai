# Desenho: ingressos de atrações com cupom e link de afiliado

**Situação em 28/12/2026:** fases 1 e 2 **no ar** desde 28/12/2026 (commit `dd03541`, migração 0034 aplicada). O bloco da home, o link com `/roteirosc` e o Cristo Luz entraram no mesmo dia.

**Objetivo:** ter a primeira receita com o público que já existe e usá-la para impulsionar os reels. A referência é o roteirobc.com.br.

## O que depende do tech lead

1. A base de cálculo da comissão. A tabela chegou em 29/12/2026: 10% nas nossas atrações, 7% nos opcionais do Beto Carrero ([plano](plano-monetizacao.md)).
2. **Se o cupom sozinho, sem o clique no link, conta como venda nossa.** Essa resposta decide quanto dos stories pode ser automático (ver Stories).
3. A validade do cupom, e se os descontos por atração variam.
4. Se as contrapartidas de creator (@ na bio, exclusividade) valem para nós. Não aceitar até saber.
5. Se a venda pelo nosso link com o cupom público `PARKSNETEXTRA` mantém a comissão.
6. Confirmar a regra de reembolso com o Willian. A página (<https://parksnet.com.br/cancelamento>, versão de 26/11/2026, lida em 29/12/2026) diz: valor inteiro em até 7 dias da compra; depois, a regra de cada atração (em geral, até 24 h antes da data marcada, ou enquanto não usado se a data é aberta); devolução em até 10 dias úteis; nada por não comparecimento. Não cita a retenção de 10%.

**Recebido em 28/12/2026:** cadastro feito; link geral `link.parksnet.com.br/roteirosc`, que redireciona com `bookingAgency=8017` (conferido); a Parksnet avisou pelo WhatsApp que o cupom está ativo, e o código pedido foi `ROTEIROSC`. **Testado no carrinho em 28/12/2026** pelo tech lead: `ROTEIROSC` no Combo Pomerode, de R$ 199,90 para R$ 189,91 (5%). O link ainda não foi confirmado por uma venda nem pelo painel.

**Formato do link (tech lead, 28/12/2026):** `link.parksnet.com.br/roteirosc/santa-catarina/<atração>?bookingAgency=8017`, montado em `affiliates.ts`. Redireciona para a página da atração; no teste, terminou com o mesmo `bookingAgency=8017` do link direto. O `/roteirosc` fica como segunda garantia.

**Cristo Luz:** o combo oficial com a Roda FG (R$ 114,99 na bilheteria do Cristo Luz) sai mais barato que os dois ingressos separados com cupom (R$ 130,82). Por isso, nunca dizer "mais barato".

### Teste do cupom em BC (carrinho da Parksnet, sem comprar, 28/12/2026)

| Atração | Preço | Com `ROTEIROSC` | Desconto | Preço oficial antecipado |
| --- | --- | --- | --- | --- |
| Roda FG | 69,90 | 59,42 | 15% | 80,00 |
| Oceanic Aquarium | 89,90 | 76,42 | 15% | 89,90 |
| Bondinho Unipraias | 88,00 | 83,60 | 5% | 88,00 |
| Zoo Balneário Camboriú | 60,00 | 57,00 | 5% | 60,00 |
| Cristo Luz | 84,00 | 71,40 | 15% | 84,00 (90,00 na hora) |
| Multiparque (31/12, 1 adulto) | 160,00 | 152,00 | 5% | não lido (site fora do ar) |
| Space Adventure | 99,90 | 73,06 | ~27% | 79,90 |
| Classic Car Show | 49,90 | 39,92 | 20% | 49,90 (69,90 no dia) |
| Aventura Jurássica | 69,90 | 59,42 | 15% | 69,90 |
| Barco Pirata | 96,00 | 91,20 | 5% | 96,00 |
| Aventura Pirata | 49,90 | 47,41 | 5% | não achado |
| Beto Carrero World (30/12, 1 dia, inteira) | 159,90 | 143,91 | 10% | 159,90 (29/12: 169,90; 31/12: 99,90; iguais nos dois sites) |

- **Aparecem** no site, na `/ig` e nos stories as nove com o oficial conferido e igual ou maior: as cinco primeiras, Beto Carrero, Barco Pirata, Classic Car Show e Aventura Jurássica.
- **Space Adventure fica de fora:** sem o cupom, a Parksnet cobra R$ 20 a mais que a bilheteria oficial. Aventura Pirata e Multiparque ficam de fora até o oficial ser conferido (`checkedAt`).
- O cupom só vale digitado no carrinho; as promoções oficiais lidas em 28/12 valem até 31/01/2027.
- O cupom público `PARKSNETEXTRA` dá o mesmo desconto em quase tudo e mais na Aventura Pirata (20%). Por isso, nunca prometer "melhor desconto" nem "desconto exclusivo".

A Parksnet vende BC, Penha, Pomerode, Gaspar e Itapema. Não achamos nada dela em Florianópolis, Urubici, Bombinhas nem Garopaba. Há queixa no Reclame Aqui sobre retenção de 10% em cancelamento: o tech lead precisa ler a regra de reembolso antes de divulgarmos.

### Pomerode, Itapema, Penha e Itajaí (um adulto, sem comprar, 29/12/2026)

| Atração | Parksnet | Com o cupom | Oficial |
| --- | --- | --- | --- |
| Zoo Pomerode | 66,00 | 62,70 | 66,00 (loja.zoopomerode.com.br) |
| Vila Encantada | 59,00 | 53,10 | 69,00 (loja.vilaencantada.com.br) |
| Fábrica de chocolate Nugali | 50,00 | 47,50 | 50,00 (nugali.com.br/pages/ingressos) |
| Tour na Cervejaria Pomerânia (18+) | 40,00 | 38,00 | 45,00 com degustação, 20,00 sem (cervejariapomerania.com.br/ingressos) |
| Alles Park (Super Promo, 31/12) | 94,50 | 5% testado no combo de 124,50 | 104,90 (allespark.com.br/comprar) |
| Roda-gigante de Itapema | 80,00 | 72,00 | 80,00 na bilheteria, 72,00 online (ingressos.itwheel.com.br) |
| Parque Terra Atlântica (Penha) | 37,99 | 36,10 | 44,90 (ingressos.terraatlantica.com.br) |
| Parque Aquático Zacarias (Itajaí) | 99,90 | 94,91 | 99,90 (parqueaquaticozacarias.com.br/ingressos) |

**Ficam de fora:** Museu do Automóvel, Museu do Brinquedo e Summit BC (sem preço oficial atual), Mini Cidade do Alles Park (preço só em notícia de terceiro), Spitz Pomer (o cupom desconta R$ 0,00), Garagem BC (indisponível) e Cine 7D (não testado).

## Regras

- O botão só existe com link de afiliado nosso. Cupom só é anunciado depois de testado no carrinho, com a data da conferência.
- Se o ingresso com cupom sair mais caro que na bilheteria oficial, não há botão nem divulgação.
- Com dois vendedores, vence o mais barato para o viajante. A comissão nunca entra na conta, e o motor nunca sabe dela.
- Não escrevemos preço nem percentual em guia, vídeo ou voz, porque mudam. A arte do story também sai sem preço, para não precisar ser refeita quando ele mudar (tech lead, 29/12/2026).
- Toda peça se identifica como publicidade (CONAR e CDC). O PDF continua sem afiliado.

## Dado: uma fonte só

`data/<destino>/tours.json`: cada atração passa a ter uma lista de vendedores, cada um com `seller`, `url`, `coupon` (código, validade) e `checkedAt` (dia em que o preço foi comparado com o oficial). A regra única está em `src/prototype/tickets.ts`: roteiro, guias, `/ig`, link curto e trava do reel leem dali. Cupom vencido, ou sem conferência há mais de 30 dias, some de tudo sozinho.

**Atração que o motor não usa** (`listed: true` em `tours.json`): aparece na lista de ingressos, mas não entra no roteiro nem em "Incluir". Todo link é `link.parksnet.com.br/roteirosc/...?bookingAgency=8017`, montado em `affiliates.ts` e travado por teste.

**Imagens** (`node scripts/ticket-images.mjs` → `public/fotos/ingressos/`): foto livre com crédito em 6 atrações; desenho nosso nas outras 11 (`scripts/ticket-drawings.mjs`, os mesmos dos stories). Foto da Parksnet só com autorização. Na home, o crédito é um "i" sem fundo, e o texto abre dentro da foto; a lista completa está em `/creditos`.

## Onde aparece no site

| Lugar | O quê |
| --- | --- |
| Roteiro | O botão de ingresso que já existe na parada, agora com a Parksnet |
| Guias | Um botão no cartão da atração, gerado pelo id do lugar, sem mexer no texto do guia |
| PDF (02/01/2027) | Bloco "Ingressos da sua viagem", com um QR por atração do roteiro, o dia e o cupom escrito; some sem atração com oferta válida. Origem `pdf` |
| Página do lugar | Um botão abaixo do texto, nunca na faixa de fatos |
| Home (só em português) | Bloco "Ingressos em Santa Catarina" depois do hero, com uma aba por cidade (BC já aberta), imagem em cada atração e o cupom fixo no topo enquanto a pessoa rola, e uma linha no hero que leva a ele. Serve a quem clica no link do site na bio querendo o cupom. Medido com a origem `home`. Desde 02/01/2027, o Beto Carrero World abre o bloco num cartão maior, acima das abas: escolha editorial, não por comissão |
| `/ig` | Sem ingressos desde 30/12/2026 (tech lead); `/ig#ingressos` de stories antigos leva ao bloco da home |

Entra todo guia que lista uma atração com oferta válida e a página de lugar dela. Fica de fora o `onde-ficar` (quem lê quer hospedagem). Desde 29/12/2026, o `3-dias` de BC entra, a pedido do tech lead: o seo-critic tinha recomendado deixar os exemplos de roteiro sem botão (28/12/2026). Seção de texto que fala de uma atração usa o campo `ingressos` do bloco `texto` (até 4 ids, um cartão com um cupom e um botão por atração); só entra a atração que combina com o assunto da seção (bondinho e roda-gigante nunca no plano B de chuva). O aviso completo aparece uma vez por guia, acima da primeira lista com ingresso; cada cartão mantém "link de parceiro".

**Visual (tech lead, 28/12/2026):** cartão laranja com borda tracejada, só para ingressos, em todos os lugares do site; o cupom é um botão que copia. A palavra "Publicidade" saiu do site; a identificação é a ★ com "link de parceiro" e o `rel="sponsored"`. Em reel, legenda, comentário e story, "publicidade" continua.

Oferta vencida some da tela pelo aparelho, mas fica no HTML estático até o próximo deploy: a conferência mensal de preço precisa terminar em deploy (a primeira, até 27/01/2027).

**SEO:** o risco é o Google ver um site novo virar vitrine de afiliado. Para reduzir:
- URL, title, H1 e texto não mudam;
- links com `rel="sponsored nofollow"`, sem `Offer`, sem script de terceiro;
- nos guias e páginas de lugar, BC e Penha primeiro; Pomerode por volta de 05/01/2027, se o Search Console não mostrar queda (`GUIDE_CITIES` em `tickets.ts`). Home, `/ig` e roteiro já mostram todas as cidades desde 29/12/2026;
- páginas novas (Roda FG, Oceanic Aquarium, combos) só depois de 12/01, dentro da cadência de guias.

## Stories: o canal principal

**Arte:** feita por nós para cada story. O modelo está em [marketing/posts/stories/ingressos-modelo](marketing/posts/stories/ingressos-modelo): foto real, uma dica útil, o cupom, a etiqueta de publicidade e o espaço livre para a figurinha.

**Arte geral (29/12/2026):** "Vai pra BC nas férias?" mostra quatro atrações e leva a `/?via=story-ingressos-bc#ingressos`. Serve para fechar o dia depois de um ou dois stories de atração, sem repetir panfleto. Some do admin se uma das quatro perder o cupom.

**Limite:** a API do Instagram publica story, mas não aceita figurinha de link. Há dois caminhos:

| | Quem publica | Quando usar |
| --- | --- | --- |
| A. Com figurinha | O tech lead: baixa a arte e copia o link no `/admin`, uns 30 segundos | Sempre que a venda depender do clique |
| B. Automático | A API, com o cupom e `roteirosc.com.br/ig` escritos na arte | Só se o cupom sozinho contar como venda nossa |

**Recomendação:** A nos dias fortes, porque o toque direto deve vender mais. B como complemento, se a Parksnet confirmar.

**Ritmo:** 2 a 3 por semana, sempre com dica. Todo dia seria panfleto e derrubaria a audiência dos stories. Melhores ganchos: véspera de chuva (aquário, museus), sexta de manhã (fim de semana em BC) e o dia de um reel que cite a atração.

**Link:** `roteirosc.com.br/i/<atração>`, um redirecionamento 302 com `noindex`. Conta o clique no servidor e permite trocar de vendedor sem refazer a arte. Isso revê a regra de 03/12 contra rota própria, só para o Instagram.

## Reels com cupom

**Regra pedida em 28/12/2026:** todo reel que fala de uma atração com cupom ou link nosso diz isso em três lugares.

| Onde | Texto |
| --- | --- |
| Vídeo | Uma frase curta na cena da atração: "O ingresso tem desconto com o nosso cupom, tá no comentário fixado." Etiqueta "publicidade" na tela |
| Comentário fixado | Atração, cupom e `roteirosc.com.br/ig`. O texto sai sozinho; fixar continua à mão |
| Legenda | A mesma linha, com "Publicidade: link de afiliado" |

- A voz nunca diz o código nem o percentual: o código aparece no ingresso animado, no comentário e na legenda. O percentual pode mudar com o reel no ar.
- No máximo duas menções por reel: a chamada no gancho (opcional) e a entrega na dica da atração. Nunca no lugar da dica mais importante.
- **Ordem (tech lead, 28/12/2026):** gancho → dica da atração → cupom, breve, logo depois da dica → recorte do site, já perto do final → dica mais importante. A audiência cai quando o vídeo fala da ferramenta, por isso o cupom vem antes dela.
- **Conteúdo primeiro, nunca cara de publicidade (tech lead, 28/12/2026):** a dica existe por si e o cupom só a completa, numa frase curta que continua o assunto. Exemplo: "Na Roda FG, vá no fim da tarde: você pega a cidade clara e as luzes acendendo. E tem cupom nosso pro ingresso, tá no comentário fixado."
  - Teste antes da voz: tire a frase do cupom. Se o reel deixar de valer a pena, a pauta é propaganda e não segue.
  - Sem "aproveite", "corre", "imperdível" ou tom de vendedor.
  - No máximo 2 reels com cupom por semana, nunca dois seguidos (limite proposto pelo Claude, a ajustar pelos números).
- **Cena do cupom sempre animada (tech lead, 28/12/2026):** mostra a atração e um cupom em movimento, em ~2–3 s, no tempo da fala.
  - Fundo: vídeo real da atração. Sem vídeo bom, a foto com zoom out leve e um elemento animado da própria atração (a roda girando, o bondinho cruzando).
  - Cupom: um ingresso picotado, nas cores da marca, sobe por cima da imagem, balança de leve e destaca o canhoto no "tem cupom". Sai antes da próxima cena.
  - No ingresso: **ROTEIROSC** em destaque (tech lead, 28/12/2026) e o nome da atração, menor. Nunca o percentual, porque o reel fica meses no ar. É o código a pedir na Parksnet: a cena só vai ao ar com ele ativo. Se vier outro código, vale o código real.
  - Etiqueta "publicidade" visível, sem cobrir a legenda nem o `@roteiro_sc`. Nada de confete, explosão ou selo de oferta.
  - Um componente só, reaproveitado nos reels, com a atração e a imagem trocadas.
- **O cupom pode ser anunciado já no gancho** (tech lead, 28/12/2026), como motivo para continuar no vídeo. O gancho chama e a dica da atração entrega, antes do recorte. Modelos para adaptar:
  - "Vai pra Balneário Camboriú? Então vê essas dicas antes, que no meio tem até cupom pro ingresso."
  - "Antes de comprar ingresso em Balneário Camboriú, vê qual vale a pena no seu dia."
  - "Vai levar a família pra Balneário? Dá pra pagar menos no ingresso, e eu te mostro como."
  - A etiqueta "publicidade" aparece desde essa fala. Não usar em todo reel com cupom, para os ganchos não ficarem iguais; o tema com dor forte continua abrindo pela dor.
- Reels no ar que citam atrações (como o 03, Beto Carrero): comentário novo pela automação e legenda editada à mão.

**Vale fazer um reel só de descontos? Agora, não.** Um reel de promoção não passa no teste do repost, e o que cresceu no perfil foi dor local concreta (TPA, fila na SC-401).

**Em janeiro, vale um teste** com a utilidade na frente: "Quanto custa um dia em BC para 4 pessoas, e onde dá para economizar". O desconto é uma das dicas. Gancho: a conta total na tela no 1º segundo, com preços oficiais, fonte e data. Manda para: quem está organizando a ida, porque dá para dividir a conta.
- Continua se passar de 15 s de tempo médio e 1% de compartilhamentos.
- Se vender e segurar a audiência, é o candidato natural ao impulsionamento.

O reel 28 (um dia em BC, 29/12) cita Unipraias e Roda FG sem o cupom, e a trava o barra. Antes de subir: pôr o cupom na legenda e no 1º comentário, ou explicar em `couponSkip`.

**Como usar:** `npm run social -- cupom <id>` mostra as linhas prontas para a legenda e o comentário. A cena animada vem de `cfg.ticket = { line, photo, name, coupon }`, nos modelos de fotos e de mapa (`.cache/video/anim/`). Reel que cita a atração sem falar do cupom precisa de `couponSkip` com o motivo no `post.json`.

## Automação

1. **Rotina das 9h:** se a pauta cita uma atração com cupom válido, o rascunho já nasce com a frase na voz, a linha na legenda e o 1º comentário.
2. **Trava no `social stage`:** barra reel de atração com cupom sem as três menções, e barra cupom vencido ou não conferido. Barra também se a fala do cupom vier depois do recorte do site.
3. **Stories:** a mesma rotina escolhe a atração, gera a arte e deixa no `/admin` com "Baixar arte" e "Copiar link". No caminho B, você aprova e a API publica.
4. **Conferência semanal dos cupons:** o Claude testa link e desconto; o que falhar sai do ar e vira aviso.

Reel e story continuam passando pela sua aprovação no `/admin`. O custo é zero.

## Medição

Tabela nova `ticket_clicks`: dia, atração, vendedor, origem (roteiro, guia, story, reel, `/ig`) e contagem, sem dado pessoal. A venda real vem do painel da Parksnet. **Desde 02/01/2027, toques repetidos na mesma atração em 30 min contam um só** (o botão mostra "Abrindo…"); os números anteriores incluem repetições.

**Quanto esperar:** ainda não dá para estimar receita, porque não sabemos a comissão. O roteirobc.com.br declara 4.023 visitas e 937 cliques em ingresso em novembro de 2026; nós tivemos 33 roteiros em 7 dias. No começo, o dinheiro deve vir dos stories e dos ingressos de valor alto (Beto Carrero, combos, passaportes).

**Revisão em 4 semanas:** abaixo de 2% de cliques por visualização de story, muda a oferta ou o formato. Com cliques e sem venda, o problema é o preço ou o vendedor.

## Fases

| Fase | Entrega | Depende de |
| --- | --- | --- |
| 0 | Cadastro, cupom, comissões e termos | tech lead |
| 1 | Dado, botão no roteiro, `/ig`, link curto, medição e os 3 primeiros stories | fase 0 |
| 2 | Botões nos guias de BC; cena animada do cupom, trava e textos automáticos nos reels; stories no `/admin` | fase 1 |
| 3 | Blumenau e Pomerode; teste do reel de janeiro | uma semana de Search Console sem queda |
| 4 | Páginas novas de atração | depois de 12/01 |

As fases 1 e 2 podem ser programadas antes do ID, com tudo oculto até ele chegar.
