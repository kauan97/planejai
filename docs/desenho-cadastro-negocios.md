# Cadastre seu negócio (21/12/2026)

Pedido do tech lead depois do contato com um dono de pousadas em Bombinhas. O desenho foi aprovado no chat em 21/12/2026,
com três decisões: guardar o contato do responsável **com consentimento**, aceitar **todo tipo** de negócio e dar um
**selo** ao lugar cadastrado.

## Princípios

- Ninguém paga para aparecer. ~~O cadastro não muda a escolha do motor~~ (revisto em 23/12/2026, pedido do tech lead:
  quem se cadastra precisa ver vantagem): **hospedagem cadastrada vem primeiro** nos exemplos de onde ficar e entra na
  lista do bairro-base quando está na mesma região. A prioridade nunca passa por cima de evitar, capacidade, categoria
  ou lugar só de barco, e é dita na tela (etiqueta "cadastrada no Roteiro SC" e a nota da lista, por transparência ao
  consumidor) e no formulário. Restaurantes, bares e passeios continuam sem prioridade.
- Nada entra no roteiro sozinho. O tech lead aprova em `/admin/negocios`, e o Claude passa os dados para `data/<destino>/`
  depois de conferir que o lugar existe.
- Os fatos entram com a fonte "informado pelo estabelecimento" e a data. A regra de nunca inventar preço, horário ou
  telefone continua: o dado vem do dono, não da IA.

## Peças

| Peça | Onde |
| --- | --- |
| Página pública (`noindex, follow`, fora do sitemap) | `src/app/(pt)/(conteudo)/cadastre-seu-negocio/` |
| Rota e validação (Zod no servidor, armadilha anti-robô, teto de 40 por dia) | `src/app/api/negocio/` |
| Tabela | `migrations/0012_business_submissions.sql` (casa de temporada e fotos: `0016_business_rental.sql`) |
| Fotos | `src/app/api/negocio/photos.ts`, R2 `roteirosc-negocios`, `src/app/admin/negocios/foto/` |
| Sino aceita o tipo `negocio` | `migrations/0013_admin_feed_negocio.sql` |
| Painel: listar, aprovar, recusar, voltar para novos | `src/admin/business.ts`, `src/app/admin/negocios/`, `src/app/admin/acoes/negocio/` |
| Selo | `data/<destino>/business-info.json` (`BusinessInfoFile` em `schemas.ts`) → tag `roteirosc:owner` no runtime → "Informações do estabelecimento" no cartão da parada |
| Link | rodapé (pt e es; em espanhol com "(en portugués)") e a seção "Cadastro de negócios" em `/privacidade` |

## Campos

Formulário inteiro numa tela só (21/12/2026, tech lead: "o mais rico possível"), sem acordeão. Cada campo opcional diz
"(opcional)". As caixas de marcar ficam em colunas, e a partir de 640 px os campos vão dois por linha. Obrigatórios por
tipo: rotas para transfer e ao menos um passeio (marcado ou em "outros") para passeio, no formulário e no servidor.
O formulário é coerente com o tipo (`OFFERS_BY_TYPE` em `offers.ts`, aplicado também no servidor): café da manhã só em
hospedagem; bar sem "boa para crianças"; transfer sem estacionamento e com cadeirinha no lugar de "crianças". Rótulos e
exemplos mudam com o tipo: "Ingresso online" em atração, "Reserva de mesa online" em restaurante e bar, "Saídas e
temporada" em passeio, "Horário de atendimento" em transfer.

- **Negócio:** tipo (hospedagem, restaurante, bar, passeio, atração, transfer, outro), nome, CEP, cidade (as listadas), rua e bairro, número (ou s/n) e complemento opcional. O CEP busca rua, bairro e cidade no ViaCEP (gratuito, sem chave; só o CEP sai do aparelho). Cidades pequenas como Bombinhas têm um CEP para a cidade inteira, então a rua costuma ser digitada;
  WhatsApp do negócio (obrigatório desde 22/12/2026, pedido do tech lead; "WhatsApp para reservas" na casa de temporada); opcionais: site ou Instagram, horários (texto livre), faixa (econômico, conforto, luxo), o que
  oferece (pet, crianças, acessível, estacionamento, café da manhã, reserva online) e descrição (600 caracteres).
- **Só hospedagem:** link do anúncio no Booking e no Airbnb (opcionais). O servidor só aceita o próprio site, tira a query string (datas, hóspedes e rastreio de terceiros) e grava só o endereço, nunca nota ou avaliação. Servem para achar e conferir a pousada; se o "Reservar" passa a abrir o anúncio em vez da busca, é decisão separada (muda a regra dos mesmos botões), a tomar no primeiro cadastro real.
- **Transfer** (21/12/2026; também passeio que marca "também faz transfer"): rotas e áreas atendidas (texto livre, 300
  caracteres) e o que oferece de transfer: cadeirinha, busca no aeroporto ou rodoviária, atende à noite (22h–6h), van
  para grupos, leva prancha/bike/carrinho, privativo, compartilhado, espera voo atrasado e cartão estrangeiro.
  Campos do `travel-critic`; a lista vem de `src/app/api/negocio/offers.ts`, e o servidor descarta o que não cabe no
  tipo. Preço fica de fora até o desenho do botão de transfer no roteiro.
- **Passeio** (21/12/2026; também transfer que marca "também faz passeios"): "Quais passeios vocês fazem", com as
  caixas dos passeios curados da cidade (`tours.json`, via `src/app/api/negocio/tours.ts`) e o campo livre "outros
  passeios" (300 caracteres). O servidor só guarda ids da cidade escolhida (migração `0015`). O texto livre é a fila de
  curadoria: um passeio citado que ainda não temos entra no `tours.json` com fonte e revisão do `travel-critic`, e
  aparece nas caixas para as próximas agências. Agência ↔ passeio é muitos para muitos: o desenho dos operadores no
  roteiro (`operators.json`, até 2 botões pela regra pública) vem com os primeiros cadastros aprovados.
- **Casa ou apartamento de temporada** (22/12/2026, tipo `temporada`; pedido do tech lead para uma anfitriã que aluga
  as próprias casas): um cadastro por imóvel, e "Cadastrar outro imóvel" mantém tipo, cidade e responsável. Obrigatórios:
  pessoas (1–40), quartos (0–20, 0 = estúdio) e banheiros (1–20). Opcionais: vagas de garagem, mínimo de noites,
  distância a pé até a praia em faixas (100, 300, 800 m, mais longe), acesso (asfalto, ladeira ou rua de terra,
  escadaria; `travel-critic`), links do Booking e do Airbnb e as comodidades de `RENTAL_OFFERS` (cozinha, roupa de cama,
  ar nos quartos, wi-fi, lavadora, churrasqueira, piscina privativa ou do condomínio, berço). Sem preço. **De uma casa
  de particular o site mostra só o bairro, nunca o endereço completo**, e o que o dono informa (praia, acesso) aparece
  sempre como "informado pelo anfitrião". Como a casa aparece no app é desenho separado, a fazer com o primeiro cadastro
  aprovado.
- **Desenho da tela** (22/12/2026, pedido do tech lead: "boa usabilidade, com ícones"; revisado pelo `ux-critic`):
  seções com ícone; na casa, "Como é a casa" com contadores −/+ (vazios até a pessoa escolher); praia e acesso como
  blocos de escolha; "O que oferece" em blocos com ícone para todos os tipos (Lucide, `FormIcon.tsx`, só os ícones
  usados); aviso no topo de que os campos sem "(opcional)" são obrigatórios.
- **Fotos** (22/12/2026, pousada e casa de temporada): até 8 por imóvel, reduzidas no navegador para até 1280 px, em
  WebP onde o navegador gera (JPEG no Safari), qualidade 0,72, ~100–200 KB cada e no máximo 700 KB (a redução tira
  EXIF e GPS), enviadas em multipart junto com o JSON (`dados`) e guardadas no R2 privado
  `roteirosc-negocios` (binding `FOTOS`, plano gratuito) em `negocios/<uuid>/<n>.webp` (ou `.jpg`); a coluna `fotos` guarda as
  chaves. Com foto, a caixa "as fotos são minhas ou tenho direito de usá-las, e autorizo o Roteiro SC a publicá-las" é
  obrigatória (`fotos_direitos_at`). O servidor confere tipo, quantidade, tamanho e os bytes de JPEG ou WebP, com teto de 160
  fotos por dia. Só o admin vê (`/admin/negocios/foto`, 403 sem sessão). Recusar apaga as fotos do R2 na hora.
- **Responsável:** nome e e-mail, os dois obrigatórios (24/12/2026, tech lead: com telefone a pessoa não recebia os
  avisos de recebido e aprovado). É o único dado pessoal no D1. O WhatsApp obrigatório é o do negócio. Cadastros
  anteriores com telefone aparecem como "sem e-mail" no painel.

## LGPD

- Só com a caixa de autorização marcada (`consentimento: true`, a rota recusa sem ela).
- O nome e o contato são apagados **na hora** em que o cadastro é recusado e, em qualquer caso, **12 meses** depois de
  chegar (`BUSINESS_PRUNE`, roda em ~5% dos envios). Cadastro recusado some depois de 90 dias.
- O sino mostra só o nome do negócio e a cidade, nunca a pessoa. Nada vai para log nem workflow.

## Turnstile contra robôs (26/12/2026)

- **Por quê:** o formulário aceita qualquer e-mail e manda o aviso "recebemos o seu cadastro" pelo Resend. Sem barreira, um script usaria o nosso domínio para mandar e-mail a estranhos.
- **Servidor** (`src/app/api/negocio/turnstile.ts`): o token vem no cabeçalho `x-turnstile` e é conferido no `siteverify` da Cloudflare depois do limite por conexão e antes de gravar ou mandar e-mail. Em `roteirosc.com.br` exige também o hostname nosso e a action `negocio`. Recusado → 403; Cloudflare fora ou segredo ausente em produção → 503 (nunca passa calado). Sem o segredo, fora do nosso domínio (dev, testes), passa.
- **Navegador** (`cadastre-seu-negocio/turnstile-client.ts`): o script só carrega no primeiro foco do formulário, nunca na carga da página; o token só é pedido no "Enviar", porque vale 5 minutos. Modo Managed, `interaction-only`: invisível, salvo quando a Cloudflare quer um clique. Fora de `roteirosc.com.br` usa a chave de teste que sempre passa.
- **Chaves:** a site key é pública, no código (`TURNSTILE_SITE_KEY`); o segredo só no Worker (`TURNSTILE_SECRET`, gravado pelo tech lead). Widget "Cadastro de negócios" no painel da Cloudflare, com os hostnames `roteirosc.com.br` e `www`.
- **Privacidade:** citado na página `/privacidade` (seção Cadastro de negócios); nada da verificação é guardado.

## "Cadastra os negócios aprovados" (rotina do Claude)

1. Ler os aprovados: `npx wrangler d1 execute roteirosc --remote --command "SELECT * FROM business_submissions WHERE status='aprovado'"`.
2. Achar o lugar nos dados (OSM, Overture, Foursquare, `picks.json`). Se não existir (23/12/2026), entra no `picks.json`
   com `owner`: `submission`, `sources` (as páginas do próprio negócio que mostram que existe: Instagram, anúncio),
   `capacity` quando a página diz quantos hóspedes cabem (o motor não mostra a casa para grupo maior) e a posição no
   meio da rua do OSM (`street` = way, `street_m`, `geo`), só com rua de até 300 m. Rua mais longa ou sem rua no OSM:
   pedir ao dono a localização pelo WhatsApp. Em `reputation.json`, `weak` com `evidence: "official"` quando só as
   páginas dele confirmam o lugar. No ranking, hospedagem cadastrada vem primeiro (ver Princípios).
   O site do cadastro e o link do anúncio podem vir errados (o primeiro cadastro trouxe o Airbnb de outro anúncio e
   o Instagram sem o "_"): confira na bio do Instagram. Na dúvida sobre se o lugar existe ou está aberto, não entra.
   Hospedagem ganha também o cartão de "Onde ficar" ([desenho-hospedagem-cadastrada.md](desenho-hospedagem-cadastrada.md),
   24/12/2026): `kind` (`inn` para `hospedagem`, `rental` para `temporada`), `offers` (só o que o dono marcou: pet,
   crianças, acessível, estacionamento, café), `whatsapp` só com `whatsapp_publico = 1` e nunca em `rental`, `listing`
   (anúncio conferido), `photo` (a melhor foto do cadastro com direitos marcados, 320×240 em `public/negocios/<id>.webp`)
   e `cadastur` só depois de achar o número na base aberta do MTur (selo, nunca condição).
3. Gravar os fatos informados no arquivo de sempre (horário em `opening_hours`, pet, estrutura), com a fonte
   "informado pelo estabelecimento" e a data do envio.
4. Uma linha em `data/<destino>/business-info.json` (`id`, `submission`, `informed_at`, `checked_at`), depois
   `npm run data:validate` e `npm run data:runtime`.
5. Depois do deploy, gravar no D1 remoto o `roteiro_link` do cadastro: um roteiro em `https://roteirosc.com.br/roteiro`
   em que o lugar aparece como um viajante comum o veria. Na hospedagem, **sem `hosp`**: um grupo que cabe nela e
   `#stay-<id>` no fim, que abre o Resumo no cartão; nos outros tipos, `inclui`/`fixo`. Conferido aberto na tela.
   Depois, o print do e-mail: `node scripts/business-print.mjs --id=<envio> --stay=<id> --url="/roteiro?..." --upload`
   (com `npm run dev` rodando; `--stop=<id>` nos outros tipos), conferido antes de subir. O botão "Enviar e-mail de
   aprovação" aparece no painel e o tech lead decide quando enviar (`docs/desenho-emails-negocios.md`).
6. Falar com o responsável, se preciso, pelo contato do painel.

## Cadastro automático (24/12/2026, opção A aprovada pelo tech lead)

Depois da aprovação em `/admin/negocios`, a sessão de automações cadastra sozinha. O e-mail de aprovação continua com o tech lead.

1. O `automation-watch.mjs` lê `npm run -s negocios -- fila` a cada 10 min (aprovados sem `roteiro_link`) e acorda o Claude uma vez por aprovação.
2. Nome que começa com "Teste": só `npm run -s negocios -- teste <id>` (aviso no sininho), nunca entra no app.
3. O Claude roda a rotina acima, num worktree limpo a partir do `origin/main`, só com os arquivos daquele negócio: dados, foto, `data:runtime`, testes, typecheck, `data:validate`, deploy, `seo:snapshot`, commit e push. Teste que falha: nada sai.
4. Confere no ar com `?interno=1` que o cartão (ou a parada) aparece; tira o print (`scripts/business-print.mjs --upload`) e fecha com `npm run -s negocios -- pronto <id> "<link>"`, que grava o link e toca "X já está no app" no sininho.
5. Para e pergunta com `npm run -s negocios -- preciso <id> "<motivo>"`, sem publicar, quando: o endereço não bate com uma rua (ou a rua passa de 300 m sem ponto); o negócio não aparece em nenhuma fonte ou parece outro; nenhuma foto presta (entra sem foto e avisa); pousada sem WhatsApp autorizado nem anúncio; o cartão não aparece em nenhum roteiro plausível (manda o link de um em que aparece).
6. Um aprovado por vez. Em `/admin/negocios`, "ver no roteiro" abre o link com `interno=1`.
