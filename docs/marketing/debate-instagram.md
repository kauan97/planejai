# Debate da estratégia de Instagram: críticas da rodada 1 (15/12/2026)

Críticas dos revisores a `docs/marketing/estrategia-instagram.md`, na íntegra.


## ux-critic

Veredito: o site aprova 2 dos 4 pontos (fim do guia e rodapé do PDF). Os outros dois (depois do PDF no roteiro e embaixo do vídeo da home) são fracos. Os formatos estão bons como direção, mas faltam especificações de legibilidade antes da 1ª peça. Li o doc e o GuideActions; não abri a tela nem capturei prints.

**1. Concordo**
- Nada de embed, widget, selo "Siga" no hero ou faixa fixa no app (itens 7, 8, 9), nem a lateral do guia (item 4).
- Fim do guia (item 1): uma linha de texto, abaixo da dobra, sem cartão.
- Rodapé do PDF (item 6): chega a quem viaja junto e não pesa na tela.
- O drone vira abertura e nunca o assunto. Informação em todo clipe. Marca no canto, nunca no gancho.
- Carrossel 3:4 em vez de 4:5, com exportação a 1080 de largura.

**2. Objeções**

- **Importante. Item 2, linha depois de "Baixar PDF" no roteiro.**
  - `Actions.tsx` já usa o `beforeprint`, que só dispara quando o diálogo de impressão abre. Quem cancela ou ainda está no diálogo vê a linha aparecer.
  - Ela surge depois, o que causa mudança de layout (CLS) e empurra a faixa do "Compartilhar" e a caixa de avaliação (`FeedbackBox`, que também depende do mesmo evento). Seriam três pedidos seguidos no mesmo momento, e o Instagram é o menos útil para quem acabou de baixar.
  - Alternativa: tirar da tela. O rodapé do PDF cobre o caso. Se quiser testar, ponha uma linha fixa em "Antes de ir", sem aparecer nem sumir, com altura reservada e abaixo das reservas e do "Compartilhar". Não mexa nas faixas de afiliado nem na linha de identificação do CDC.

- **Importante. Item 3, link embaixo do vídeo da home.**
  - O `HowVideo` tem a capa e o toque para assistir, e termina voltando à capa. A home tem um único pedido, que é montar o roteiro. Um link "Mais vídeos no Instagram" logo abaixo desvia essa pessoa para fora do funil.
  - Alternativa: não fazer. O Instagram já está no rodapé (`SocialLinks`) e no `/sobre`. Se for fazer mesmo assim, que seja só depois de o CTA principal estar fora da tela.

- **Importante. Item 1, o texto.**
  - A linha "Uma dica de {cidade} por semana" fica no fim do guia, entre o `GuideActions` ("Este guia ajudou?": gostei, não gostei, salvar, compartilhar) e "Mais guias de…" (slider). É a terceira chamada em sequência.
  - Alternativa: um link de texto simples, com a mesma altura do rodapé, e sem repetir nada do que está acima.
  - Acessibilidade: a área de toque tem de ter 44 px de altura, o contraste do azul `#0b6fa4` sobre branco tem de ser verificado nos dois temas, o link precisa de nome acessível ("Instagram do Roteiro SC, abre em nova aba") e `rel="me noopener"` não substitui `noreferrer` nos links externos, como já fazemos.

- **Importante. Carrossel de fotos 3:4 com texto em cada slide.**
  - O doc não define tamanho mínimo de fonte, zona segura nem contraste do texto sobre foto. No Instagram, o rodapé e a lateral são cobertos pela interface. Esta é a causa mais comum de peça ilegível no celular.
  - Alternativa: definir a regra antes de produzir. Texto no mínimo ~44 px em 1080 de largura (equivale a ~16 px num celular de 390), no máximo 20 palavras por slide, um fato por slide, margem de 120 px em cima e embaixo e 80 px nas laterais, e uma camada escura de pelo menos 55% sob o texto (contraste 4.5:1). Slide 1 só com a pergunta e o resto da série já nomeado.

- **Importante. Animação "Dia pronto" (mapa, pins, horários, cartão com motivo).**
  - Muita informação para 35–60 s. O doc pede pin, horário, linha com minutos e cartão de 1 linha, tudo em cada parada. Não há tempo de leitura por quadro nem teto de paradas.
  - Alternativa: teto de 5 paradas, cada uma com pelo menos 2,5 s, no máximo 3 elementos novos por parada. O mesmo layout vai também para o carrossel, onde a leitura tem controle de quem passa. O horário é "sugerido", como no app.

- **Menor. Coerência com o vídeo 02.** O doc cita o cartão de legenda de 12/12, as cores e a Inter, mas não diz qual quadro do vídeo 02 é a referência, nem se o mapa da animação usa o contorno do `TripMap` (MapLibre com OpenFreeMap) ou um SVG novo. Se forem diferentes, a pessoa que vir o app depois não reconhece o mapa.

- **Menor. Rótulo de IA e acessibilidade.** Falta definir legenda queimada em todo vídeo (muita gente assiste sem som), texto alternativo por slide e a posição do rótulo de IA.

**O que falta definir antes da 1ª peça**
1. Referência visual única: um quadro do vídeo 02 e um print do roteiro como "o padrão".
2. Medidas do texto (tamanho, zona segura, contraste) para vídeo e carrossel.
3. Tempo de leitura por quadro e limite de paradas na animação.
4. Qual mapa a animação usa e como o H (hospedagem) e as cores por dia se encaixam.
5. Texto alternativo e legenda queimada como regra.

**3. Esboço dos itens que aprovo**

Fim do guia, abaixo do "Este guia ajudou?" e acima de "Mais guias de {cidade}":
```
Este guia ajudou?  [curtir][não][salvar][enviar]
Dicas de Floripa no Instagram: @roteiro_sc  ->    (link de texto, 44 px de altura, discreto)
Mais guias de Floripa  [slider]
```
Rodapé do PDF, na linha do endereço:
```
roteirosc.com.br  ·  Instagram @roteiro_sc
```
Sem QR code, sem bloco novo, sem afiliado nesse espaço.

**Perguntas**
1. Você aceita tirar a linha do roteiro depois do PDF (item 2) e ficar só com o PDF?
2. O mapa da animação segue o contorno do `TripMap` ou pode ser um SVG próprio?
3. Quem faz a revisão dos quadros das 2 primeiras peças: um novo critic ou eu, com as medidas acima?


## marketing-strategist

CRÍTICA DO marketing-strategist à estratégia de Instagram (estimativas minhas; nada medido)

1. CONCORDO
- Tirar o app do centro como assunto dos posts. Meus 10 formatos eram demos e isso limita seguidor. Dica útil sem abrir o app é o que se manda por DM.
- Ken Burns em foto de banco com voz de IA sai. A regra de originalidade de 30/04/2026 e o rótulo de IA obrigatório são fatos novos que eu não tinha.
- Dica aponta para o guia, não para a home. Isso soma com o SEO, e `?via=` não duplica página.
- Animação "Dia pronto" como formato mais original e reaproveitável, com a ferramenta como destino dela. Concordo com a regra de troca na 4ª semana.
- A ordem do tech lead vale como padrão de acabamento, com drone só como abertura.
- Bio com 3 links, DM por palavra à mão, sem automação, sem guardar @ (LGPD).
- Guardrail de links: só guia com 200. Linhas no site 1, 2, 3 e 6, e nada de embed.
- Não fazer: seguidor comprado, pousada paga.

2. OBJEÇÕES

a) A north star vira seguidor, e isso desconecta o esforço da temporada. Gravidade: BLOQUEIA.
- Hoje é 15/12. A janela de Natal, Réveillon, janeiro e Carnaval é de 8 a 10 semanas.
- Seguidor novo em 14/01 não decide viagem de janeiro. A meta de 200 seguidores só libera o Teste de Reels no fim da janela.
- Alternativa: duas métricas com peso igual.
  - Primária de alcance: envios por alcance, e seguidores por 1 mil de alcance.
  - Primária de negócio: roteiros iniciados ou concluídos com `via=ig-*`, mais cliques em link por alcance.
- O corte do dia 30 olha as duas. Seguidor sozinho não decide.
- Isso não é competição. O post útil que gera envio já leva ao guia e ao roteiro. O que compete é o horário: a produção de drone consome horas que antes iam para a conversão.

b) O funil termina no guia, que não tem medição. Gravidade: BLOQUEIA a atribuição.
- Visita a guia não entra no D1. O resultado do canal só se mede quando a pessoa clica adiante, o que é minoria. A decisão de 30 dias ficaria cega.
- Alternativa: aprovar o evento `guia` já, com um beacon mínimo (sem cookie, só `via` e o slug), ou ao menos exigir que o CTA de cada guia carregue o `via` herdado da sessão. O `VIA_SCRIPT` já grava na sessão, então confirmar por teste que o `via` sobrevive guia → `/planejar` → roteiro.
- Sem isso, "roteiros via=ig-*" vai subestimar e o canal será cortado por engano.
- Melhor ainda: medir o guia pelos toques no link e na figurinha do Insights (já previsto) mais o evento.

c) Atribuição em duas camadas dispersa o dado. Gravidade: importante.
- Um código por post (`ig-dia-03`) vira dezenas de valores de `via` com amostra minúscula (poucos cliques cada). Dá ruído, não decisão.
- Alternativa: o `via` leva só série e formato (`ig-dia`, `ig-vento`, `ig-ficar`). O número do post fica na planilha, com data de publicação.
- Manter `ig-bio`, `ig-bio-guia` e `ig-es` como estão. Comparar formatos é a pergunta real da regra da 4ª semana.

d) Metas sem referência de conversão e com prazo longo. Gravidade: importante.
- Com a conta perto de zero, "5 mil de alcance em 30 dias" é incerto. O corte de 30 dias tem pouca amostra: 4 semanas, ~24 posts, em 3 formatos.
- Alternativa: o corte de 30 dias vira só "mantém ou ajusta". A decisão firme (dobrar, pausar) fica para o dia 60, com pelo menos 8 posts por formato.
- Critério mínimo de pausa: menos de 300 de alcance médio em quem não segue depois de 20 posts, e menos de 20 visitas/semana com `via=ig-*`. Isso mantém a regra de pausa do meu plano original.
- Ajustar a taxa de cliques em link (>1% do alcance semanal) para algo realista por post de Reel: 0,3 a 1%. Essa meta é otimista; marcar como hipótese.

e) Horas: 10,9 h por semana contra um orçamento de 8 h. Gravidade: BLOQUEIA o plano como escrito.
- O doc propõe cortar para ~9 h e diz que não recomenda cortar mais. O tech lead tem emprego e 8 h ou mais. Não há folga, e o template da animação (6 a 8 h) fica fora da conta semanal. Na prática a semana 0 já custa 15 h ou mais.
- A conta também omite: kit para pousadas, contato com pousadas (3 abordagens por semana no meu plano), correção de bugs e o tempo do motor.
- Alternativa: plano de 8 h.
  - Cadência de 4 posts por semana: 1 animação, 1 drone narrado, 2 carrosséis. Sem drone curto e sem demo quinzenal.
  - Stories só com figurinha de link, sem enquete.
  - Comunidade 0,8 h.
  - Colab com pilotos 0,4 h (2 contatos).
  - Lote de produção em um dia fixo.
- Aceitar menos posts em vez de abandonar a animação.
- A "versão de 9 h" do doc é a mínima, não a recomendada.

f) O kit para pousadas some quase por completo. Gravidade: importante.
- O doc só cita "pousadas do piloto" como colab e rótulo "Parceria paga". O kit de cartaz com QR (`via=pousada&utm_source=<slug>`) é o canal de menor custo por roteiro que o plano tinha. Ele é físico e não depende de algoritmo, e funciona exatamente na semana em que o hóspede decide o que fazer.
- Alternativa:
  - manter o kit, em escala menor: 5 pousadas em vez de 10 (3 em Bombinhas, 2 em Urubici);
  - acrescentar uma linha no cartaz e no QR para o Instagram ("Dica por semana: @roteiro_sc"), com `via=pousada-ig` ou herança do `utm_source`;
  - gasto de ~1 h por semana, e o contato é só por canal público.
- Pousada também funciona como fonte de conteúdo: o dono manda foto e clipe. Ela vale como colab de imagem original, não só como distribuição.
- Isso une seguidor e roteiro no mesmo gesto, sem pedir ao tech lead mais horas.

g) Urubici, Garopaba e Blumenau ficam sem drone e o plano admite isso. Gravidade: importante.
- São justamente as cidades onde a fila de guias entra agora. O doc as manda para carrossel e animação, o que está certo. Mas depender de colab com piloto como "fonte principal" é frágil: uma conta de 0 seguidores tem pouco a oferecer em troca, e a taxa de resposta tende a ser baixa.
- Alternativa: tratar a colab como bônus, não como premissa. A produção base é animação e carrossel (100% nossos). Drone entra só quando houver clipe com autorização escrita. Se não houver em 30 dias, o drone sai da proporção e a animação sobe para 2 por semana.

h) Espanhol em janeiro: custo e risco. Gravidade: menor.
- Um post leve por semana é aceitável. Antes de investir, confirmar que o guia ou a ferramenta de destino em espanhol existe e que a PTAX/US$ ainda é pendência (E3). O destino é `/es`, que não tem guias, só ferramenta. A conversão do argentino é mais frágil.
- Alternativa: testar 2 posts em espanhol e medir `ig-es` antes de manter a cadência.

3. ONDE EU MUDARIA MEU PRÓPRIO PLANO
- A north star "roteiros por semana de `via=`" sozinha era estreita. Eu a trocaria por duas métricas: envio por alcance (distribuição) e roteiros com `via=ig-*` (conversão), em vez de olhar só o funil de visitas.
- A cadência de 5 vídeos narrados por semana estava acima do que a cota do Gemini e as 8 h sustentam. Eu passaria para 4 posts.
- O plano de vídeos tratava TikTok e Reels como cópia um do outro. Concordo que o Instagram precisa de formato próprio (carrossel, animação), e o resto vai como reaproveitamento.
- A decisão de 02/01 olhava só visualização. Concordo em trocar por envios, salvamentos e seguidores por 1 mil de alcance, mantendo roteiros por `via` ao lado.
- O link único `/v/vNN` para a home apontava para o lugar errado para a maioria dos vídeos de dica. Vale mandar para o guia, preservando o `via`.
- Dica 1: o kit de pousadas continua no meu plano, mas passa a ser uma peça pequena de distribuição física, não o centro.

Arquivos lidos: /home/kauan/Projects/planejai/docs/marketing/estrategia-instagram.md e /home/kauan/Projects/planejai/docs/plano-videos.md.


## seo-critic

**Veredito:** o plano é seguro para SEO no essencial (links `?via=` e linhas de texto). O beacon `guia` e o vídeo no `3-dias` precisam de condições. A reposição da fila precisa começar agora.

**1. Concordo**
- `?via=ig-*` em guias e hubs não cria duplicata. O canonical é fixo (`contentPath(page)` em `destinos/[cidade]/[pagina]/page.tsx:55`, `canonical: "/"` na home) e o `robots.ts` não bloqueia query.
- O `VIA_SCRIPT` inline em `RootDocument.tsx:27` já lê `via` e grava na sessão. Ele não custa JS no bundle. Guia sem `via` já cai como `guia-<referrer>`.
- Itens 1, 3 e 6 (texto de servidor, sem script de terceiro) e a rejeição dos itens 7, 8 e 9. Os itens 4 e 5 ficam para depois, como no plano.
- O item 2 está bem pensado: a tela é `noindex` e a linha aparece uma vez por sessão, só depois do PDF.
- Só linkar guia com `publicadoEm` vencido e que abre com 200. O plano já respeita isso.

**2. Objeções**
- **Beacon `guia` em toda visita (importante, quase bloqueia).**
  - Hoje o guia sai como asset estático, sem invocar o Worker, que é o que sustenta a meta de não estourar o limite gratuito de 100 mil requisições por dia. Um beacon por visita vira uma invocação do Worker e uma escrita no D1 por pageview. O tráfego orgânico cresceria nesse custo, não só o do Instagram.
  - Alternativa: disparar só quando `sessionStorage` tiver `via` começando com `ig-` (poucas visitas), com `navigator.sendBeacon` dentro do `VIA_SCRIPT` inline, sem novo bundle. Ou nem fazer: o Cloudflare Web Analytics já atribui por query/utm, e o Insights do Instagram mostra os toques.
  - Se entrar, o evento `guia` tem que entrar na lista de `TrackEvent` de `event.ts`, com teste.
- **Vídeo "Dia pronto" no `3-dias` (importante, só com condições).**
  - Mexe numa página publicada, então passa pelo guardrail. Title, H1 e URL não mudam, então o `seo.test.ts` não barra.
  - Condições:
    - fora da dobra;
    - poster com `width` e `height` (ou `aspect-ratio`), para não gerar CLS;
    - `<video preload="none">` sem autoplay, como o da home;
    - arquivo local pequeno, de até 2 a 3 MB;
    - legenda ou transcrição em texto;
    - sem `VideoObject`, a menos que seja indexável de verdade;
    - um teste de peso.
  - Alternativa mais barata: um GIF não, porque pesa e o vídeo é melhor. Se o vídeo for atrasar o guia, adiar.
- **Guias de janeiro e fevereiro (importante, prazo).**
  - Guia sazonal publicado tarde perde a janela: o Carnaval de 2027 é em fevereiro, e `janeiro` precisa estar no ar na primeira semana. A fila acaba em 30/12. Pedir agora, já datando `publicadoEm` de 04/01 em diante.
  - Respeitar o limite de 3 por semana e não escrever guia para alimentar post. O tema vem do Search Console ou de busca real, e cada guia precisa de conteúdo próprio, não de um template trocando o nome da cidade (o `content.test.ts` barra isso).
  - Sem ordem de prioridade clara, priorizar Carnaval e `saindo-de-*`.
- **Posição do item 1 (menor).** Pôr a linha do Instagram depois de "Mais guias de…", não antes. O slider de guias é o link interno que segura a sessão e distribui autoridade para os outros guias; a linha do Instagram não deve ficar entre o leitor e ele.
- **Item 2 (menor).** O `beforeprint` também dispara no Ctrl+P. Reservar a altura da linha ou inseri-la abaixo da dobra, para o CLS do app não piorar (o CWV de campo vale para o domínio todo).
- **Rastreio e promessa (menor).**
  - "Uma dica por semana" é uma promessa pública. Só escrever se o calendário aguentar.
  - No navegador interno do Instagram, o `sessionStorage` vive só ali. Quem abre no Safari ou Chrome depois perde o `via`. Aceitar o viés ou medir também pelo `guia-direto`.

**3. Itens do site, em ordem (SEO e Core Web Vitals)**
1. Item 1, fim do guia (depois de "Mais guias"): sem risco, LCP e CLS neutros. **Fazer.**
2. Item 6, rodapé do PDF: sem impacto no web. **Fazer.**
3. Item 3, embaixo do vídeo da home: neutro, desde que o link não entre acima do vídeo e o espaço dele já esteja reservado. **Fazer.**
4. Item 2, depois do PDF: neutro no SEO (`noindex`), cuidado com o CLS. **Fazer e medir.**
5. Links `?via=ig-*` (bio e Stories): neutros. **Fazer.**
6. Item 10, `/es`: depois de janeiro.
7. Vídeo no guia `3-dias`: risco médio de peso e CLS. **Só depois de existir a animação e com as condições acima.**
8. Evento `guia`: custo de Worker e D1. **Só no formato restrito (só `via=ig-*`), ou não fazer.**
9. Itens 4, 5, 7, 8 e 9: não fazer agora, como o plano já diz.

**Perguntas**
1. O evento `guia` é necessário para decidir algo, ou o Insights do Instagram e o Cloudflare Web Analytics bastam?
2. Os guias de janeiro e fevereiro saem de busca real (Search Console) ou de ganchos de post?
3. Há data para a primeira animação "Dia pronto", para decidir se o vídeo no `3-dias` vale a pena?


## product-critic

Veredito: segue com ajustes. O plano é sólido em originalidade e em fidelidade ao SEO, mas custa mais horas do que o resultado mensurável justifica, e um dos itens do site (o 2) mexe justamente no momento mágico.

**1. Concordo**
- "Drone vira abertura, não assunto". Todo post sai de um guia revisado, sem fato novo.
- Nada de embed, widget ou selo no hero do app (itens 7 e 8). Também concordo que os 4 itens de menor risco são só texto do servidor.
- `via=ig-*` no lugar de código novo de atribuição. A regra "guia só linka se abre com 200" também está certa.
- A "Dia pronto" sai do bloco `roteiro` do motor e mostra "horários sugeridos". Isso é fiel ao que o motor faz.

**2. Objeções**

1. **Importante: a marca de "dicas" concorre com o produto, e o plano mede só metade.**
   - Pelo mapa do ecossistema, 4 das 5 séries mandam para guia (`estrategia-instagram.md:204-211`), e o produto fica com 10%.
   - Visita a guia não entra no D1 (linha 234). Se o funil `via=ig-*` só mostra roteiros, a conta parece fracassada ou ninguém sabe se funciona.
   - Alternativa: a série "Qual praia hoje?" e as outras que vão para guia sempre apontam para o bloco `cta` do guia. Medir o Instagram por roteiros `ig-*` e por toques no link do Insights. Não criar o evento `guia`, porque é script novo em página pública.

2. **Importante: a promessa da animação diverge do que o app entrega.**
   - O vídeo mostra um dia fixo. O diferencial do produto é orçamento, origem e quem vai, e o app gera outro roteiro quando esses dados mudam. Quem chega por `/planejar?destino=…&dias=N` e não vê aquele mesmo dia sente quebra de promessa.
   - Alternativa: gerar o vídeo com os mesmos parâmetros da URL do CTA e testar que essa URL reproduz as paradas. Fechar o vídeo com "o seu muda conforme quem vai e o orçamento", sem dizer "o roteiro".
   - "Qual praia hoje?" e "vento sul amanhã" sugerem previsão em tempo real. O motor usa a regra do mês. Renomear para "Qual praia com vento sul?" ou deixar o gancho condicional.
   - O gancho "sem tirar o carro da garagem" em Bombinhas só vale na base Centro. A tela precisa dizer isso (a linha 326 já cita, mas só como nota).

3. **Importante: o custo de ~10,9 h por semana é otimista e cai na pior hora.**
   - O plano diz que há quase zero clipe de drone livre (linhas 18-19). Mesmo assim reserva 45% dos posts para drone, e isso depende de colab que leva semanas.
   - Resultado provável: na prática são só carrossel e animação, mais as ~3 h do mutirão e as 6-8 h do template, fora da conta.
   - A fila de guias acaba em 30/12. Janeiro ainda pede guias novos e avisos de época (Réveillon, Carnaval, TPA), e o app vai receber reportes de erro em plena temporada.
   - Alternativa: começar com 3 posts por semana (1 animação, 1 carrossel, 1 drone só com clipe de colab já fechado), ~5 h. Subir só se o dia 30 mostrar sinal. Hoje a conta tem retorno indireto: não paga custo nem gera receita.

4. **Importante: o item 2 do site (linha depois do PDF) não deve entrar agora.**
   - Esse é o momento mágico. A próxima ação que importa é compartilhar, avaliar e reservar (a receita vem daí). Um convite para sair do app compete com isso e viola "função nova entra escondida" (CLAUDE.md, Simplicidade).
   - O PDF sai pela impressão do navegador, e o `beforeprint` dispara ao abrir o diálogo, não ao concluir o download. A linha apareceria para quem cancelou.
   - Alternativa: adiar. Se quiser testar, um link discreto no ⋯ ou no rodapé do PDF (item 6, que concordo: barato, chega a quem viaja junto).

5. **Menor: o item 3 (home, embaixo do vídeo) tira o visitante da tela do planejador, o que também compete com o momento mágico.** Faça só depois do 1 e do 6 mostrarem clique.

6. **Menor: ordem de publicação dos guias e post casado.** Postar a partir das 12h no dia da estreia está certo, mas confira com `npm run seo:snapshot` e o deploy das 10h23 antes. Se o guia atrasar, o post vira link quebrado.

**3. Pergunta que só o tech lead responde**

Quantos roteiros com `via=ig-*` no dia 30 (14/01) e no dia 60 fazem as ~10 h por semana valerem mais do que a mesma carga em curadoria e avisos de época, e você corta o Instagram se não chegar lá?


## travel-critic

Veredito: viável com ajustes. Quase tudo bate com os guias de content/. Há 3 ganchos ou afirmações que simplificam demais e geram risco real: gancho 3 (BC), gancho 5 (Bombinhas sem carro) e a leitura da BR-101. Drone em área protegida está sem regra confirmada.

**1. Confirmadas (guia em content/)**
- Vento sul leva ao Norte da ilha (Jurerê, Canasvieiras, Daniela, Praia do Forte). Vento norte ou nordeste leva ao Sul (Campeche etc.): `florianopolis/lado-da-ilha-vento.json`. O gancho 1 e o 11 (ES) estão certos.
- A Praia do Rosa fica em Imbituba, a 15–17 km do centro de Garopaba pela SC-434: `garopaba/praias.json`. Gancho 8 correto.
- Carnaval 2027 de 06 a 10/02, com terça em 09/02: bate com `florianopolis/carnaval.json` e `santa-catarina/feriados-2027.json`.
- Daniela e Praia do Forte para família no Carnaval: o guia diz "sem arena oficial por perto em 2026" e manda conferir as arenas de 2027 na prefeitura. O gancho 10 e a nota de cuidado do doc já seguem isso.
- Janeiro é o mês de mais chuva em Floripa (`florianopolis/janeiro.json`), então o gancho 4 está coberto.
- Beto Carrero nunca no dia de chegada nem de volta (`balneario-camboriu/beto-carrero.json`). Gancho 2 correto.
- Serra leste de Urubici: o guia `urubici/fim-de-semana.json` usa "sábado na serra leste" quase literalmente. Gancho 6 correto.
- Morro dos Cavalos como gargalo de quem vem do sul (`saindo-de-porto-alegre`). A orientação "olhe na PRF" está de acordo com o guia.
- Blumenau a pé (Rua XV, Ponte de Ferro, museus) aparece em `blumenau/o-que-fazer.json`.

**2. Erradas ou arriscadas**
- **Gancho 3, "praias de BC não são pra nadar com criança".** Está generalizado demais.
  - O guia `balneario-camboriu/praias.json` diz o contrário para Laranjeiras e para a Praia Central de Itapema, que são indicadas com criança. Taquaras é calma, mas funda.
  - A onda forte está só em Buraco, Amores, Estaleiro, Estaleirinho e Praia Grossa.
  - Correção: "Estas 5 praias perto de BC têm onda forte; com criança, Laranjeiras". Não pode ser só "BC".
  - O Pinho (Interpraias) é naturista. Não filmar nem mostrar com drone sem aviso.
- **Gancho 5, "um dia em Bombinhas sem tirar o carro da garagem".** Só vale para um dia inteiro dentro do Centro e Quatro Ilhas.
  - O guia `bombinhas/3-dias.json` diz que o Centro é a única região a pé e que o roteiro vai a "um bairro da península por dia". Para os outros bairros, "conte com carro ou corrida curta".
  - Em dez–fev o acesso congestiona. Há também a TPA por veículo de 15/11 a 15/04, que o guia cita (valor a conferir lá).
  - Correção: o roteiro da animação usa só paradas do Centro e Quatro Ilhas, e o título diz "base no Centro". Conferir no motor com `walkableRegions`.
  - Atenção: o gancho 9 manda Quatro Ilhas "só da areia" para criança. A animação com criança precisa respeitar isso e o título não pode sugerir banho lá.
- **BR-101 "antes das 8h ou depois das 19h".** O guia limita a recomendação ao trecho sul, de Paulo Lopes a Passo de Torres, e a fonte é a ViaCosteira, com contagens de janeiro de 2026.
  - O doc generaliza ("SC esta semana: BR-101", "dado da Motiva em `janeiro`") e troca a concessionária.
  - Correção: dizer "trecho sul da BR-101 (Paulo Lopes–Passo de Torres)", citar a ViaCosteira com data, e não usar o conselho para a Grande Floripa nem para o norte. Revisar a menção a Motiva em `janeiro.json`.
- **Drone em área protegida.** A regra do doc ("perguntar ao piloto") é prudente, mas está incompleta.
  - Não achei regra específica sobre drone no Parque Nacional de São Joaquim. O plano de manejo de 2018 existe, mas não consegui ler as normas. Fica "a confirmar" com o parque (ICMBio, Urubici).
  - O ICMBio tem o serviço "Autorização Especial para Captação de Imagem em UC" ([carta de serviços ICMBio](https://www.gov.br/icmbio/pt-br/acesso-a-informacao/acoes-e-programas/carta-de-servicos/arquivos/carta_de_servicos_ICMBio_30mar2020.pdf)). Se a página dele cobre filmagem aérea, a conta é comercial e a autorização do piloto não basta.
  - O acesso ao Morro da Igreja é controlado, com agendamento pelo parque (`lugares/urubici/morro-da-igreja.json`).
  - Correção: vetar clipe de drone dentro do Parna (inclusive Morro da Igreja) até haver resposta escrita do ICMBio. Pedir também ao piloto a prova de registro ANAC, DECEA e ANATEL. Hoje o doc não menciona nada disso.
- **Encaixe semanal, semana 28/12–03/01.** O doc posta "Saindo de Porto Alegre: olhe o Morro dos Cavalos" nesse período, sem conferir o guia.
  - Conferir antes se o `saindo-de-porto-alegre` está no ar na data (`publicadoEm`).
  - Confirmar também que o horário do pico não sugere uma janela diferente da que o guia dá.
- **Gancho 7, "3 dias em BC com criança: bondinho, Beto Carrero e praia".** Só confirmei a regra do Beto Carrero. Conferir no guia `balneario-camboriu/3-dias` se o bondinho e a praia da ordem do gancho são os do roteiro.

**3. O que falta no calendário de temporada (dez–mar)**
Todas as datas abaixo vêm de matérias e blogs, não de fonte oficial. Estão "a confirmar" na prefeitura ou no site do evento antes de virar post.
- **Natal em Blumenau (Parque Vila Germânica) até 10/01/2027, e Natal de Pomerode de 19/11/2026 a 03/01/2027** ([NSC Total](https://www.nsctotal.com.br/entretenimento/natal-em-blumenau-2026-tem-15-mil-m²-de-espaco-arvore-gigante-e-show-de-luzes-saiba-tudo-sobre); [Melhores Destinos](https://www.melhoresdestinos.com.br/natal-pomerode-2026.html)). Casa com a semana de 21–27/12, e o Mercado de Natal de Pomerode fecha em 24 e 31/12.
- **Festa Pomerana em Pomerode**, 14 a 25/01 numa fonte, mas outra chama a mesma edição de "2026" ([NSC Total](https://www.nsctotal.com.br/?p=7775772)). Confirmar o ano antes de postar.
- **Osterfest de Pomerode**: a edição de 2026 foi de 12/02 a 05/04/2026 ([Gazeta do Povo](https://www.gazetadopovo.com.br/santa-catarina/como-visitar-a-osterfest-2026-em-pomerode/)). A de 2027 está a confirmar; Páscoa 2027 cai em 28/03. Se confirmada, cabe no fim de fevereiro e março.
- **Réveillon**: o doc diz "nada sem fonte", o que é prudente. Mas Blumenau (festa gratuita com fogos) e a virada em Floripa são pauta de forte busca, e o guia já trata o pico de 2–5/01 de volta. Falta o dado oficial de cada cidade, a pedir às prefeituras.
- **Natal em Treze Tílias** (12–19/12) já está fora do escopo de cidades do doc.
- **Chegada e volta do pico**: o doc cobre 2–5/01 só no texto do guia do trecho sul. Falta um post de "quando voltar" entre 04 e 11/01 e depois do Carnaval (10–11/02).
- **Outono na serra**: o doc cita "série da serra" a partir de 11/02. Faltam a data de abertura da temporada de frio em Urubici (geada de maio, `inverno`) e o Morro da Igreja agendado. Nenhuma data de evento pesquisada.
- **Água fria no Sul da ilha com vento sul (ressurgência):** sem fonte, a confirmar. Pode virar nota do gancho 1.
- **Fora do período, para não confundir:** baleia-franca (jul–nov), tainha (maio) e Fenarreco (outubro, Brusque) não entram no calendário.

**Perguntas ao tech lead**
1. O gancho 5 passa a se chamar "base no Centro" e usa só Centro e Quatro Ilhas, ou prefere trocar de cidade para evitar a limitação?
2. Quer que eu (ou o `copywriter`) corrija a menção a "Motiva" em `janeiro.json`? Hoje o trecho sul é ViaCosteira.
3. Vale uma consulta escrita ao ICMBio sobre drone no Parna São Joaquim antes de qualquer clipe de Urubici entrar no banco?

Arquivos lidos: /home/kauan/Projects/planejai/docs/marketing/estrategia-instagram.md; guias em /home/kauan/Projects/planejai/content/ (florianopolis, balneario-camboriu, bombinhas, garopaba, urubici, blumenau, santa-catarina, lugares/urubici/morro-da-igreja.json).

---

# Debate de 22/12/2026: diversificar os reels (815 seguidores)

`social-strategist` e `marketing-strategist`, uma rodada de proposta e uma de réplica. **Proposta, aguarda o ok do tech lead.**

- **Núcleo mantido:** "Pega o turista" (o modelo atual, mecânica do reel 06: regra ou taxa com fonte que ajuda a decidir), 3 por semana, incluindo o de temporada.
- **Modelos novos, em ordem:** "Quanto custa de verdade" (faixa por item, com fonte e data, rotulada como estimativa, sem total fechado; `travel-critic` antes da voz); "Isso ou aquilo" (veredito por perfil, como criança de 3 anos, e critério citado); "Saindo de [cidade]: 3 praias a até 3 h" (só trechos do motor); "Dia pronto em X" (com um problema que o roteiro resolve, não lista de horários; único medido também pelo funil `/ig` → roteiro, no máximo 2 testes).
- **Cortados como série:** "Só quem mora aqui sabe" (já é o núcleo e tende a view vazia). "Responder com reel" e "Oportunidade da semana" viram regras de pauta e calendário.
- **Grade (7 reels por semana):** 3 do núcleo, 2 de modelos novos (no máximo 2 novos por semana), 1 de radar ou resposta com reel, 1 livre. Semana 1: "Quanto custa" + "Isso ou aquilo". Semana 2: "Saindo de" + "Dia pronto". Semanas 3 e 4: segunda versão dos que passaram.
- **Métrica única:** envios por visualização, lidos no print do app. Depois de 3 posts: abaixo de 0,3%, ou de metade da média do núcleo, sai; entre esse piso e 0,7% ganha uma segunda versão com outra abertura e outra capa; acima de 0,7%, ou de 2× a média do núcleo, ganha 2 vagas por semana. Referência: o reel 06 teve 1,1%. Seguidores no dia servem só para desempate. Testar 2 capas por modelo.
- **Carrossel:** fora da grade. No máximo 1 de consulta por mês, depois da semana 4, se o tech lead quiser.
- **Não fazer:** impulsionar de novo antes de testar o próximo formato; afiliado ou CTA de venda no reel; banco de imagens ou vídeo de terceiros só para variar (originalidade); dado sem fonte.
- **Trial Reels:** conferir no app se a conta já tem a opção (o limiar relatado varia de 200 a 1.000 seguidores). Se tiver, testar ali as aberturas de "Saindo de" e "Dia pronto".
- **Leitura antecipada:** 22/01/2027, sem mudar a decisão firme de 13/02.
- **Divergência que sobrou:** "Quanto custa" na semana 1 (marketing) ou na 2 (social). Fica na semana 1 por ser a mecânica com prova (reel 06), desde que passe pelo `travel-critic`.
