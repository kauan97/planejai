# Cadastre seu negócio (21/12/2026)

Pedido do tech lead depois do contato com um dono de pousadas em Bombinhas. O desenho foi aprovado no chat em 21/12/2026,
com três decisões: guardar o contato do responsável **com consentimento**, aceitar **todo tipo** de negócio e dar um
**selo** ao lugar cadastrado.

## Princípios

- Ninguém paga para aparecer, e o cadastro não muda a escolha do motor: ele só traz dados melhores.
- Nada entra no roteiro sozinho. O tech lead aprova em `/admin/negocios`, e o Claude passa os dados para `data/<destino>/`
  depois de conferir que o lugar existe.
- Os fatos entram com a fonte "informado pelo estabelecimento" e a data. A regra de nunca inventar preço, horário ou
  telefone continua: o dado vem do dono, não da IA.

## Peças

| Peça | Onde |
| --- | --- |
| Página pública (`noindex, follow`, fora do sitemap) | `src/app/(pt)/(conteudo)/cadastre-seu-negocio/` |
| Rota e validação (Zod no servidor, armadilha anti-robô, teto de 40 por dia) | `src/app/api/negocio/` |
| Tabela | `migrations/0012_business_submissions.sql` |
| Sino aceita o tipo `negocio` | `migrations/0013_admin_feed_negocio.sql` |
| Painel: listar, aprovar, recusar, voltar para novos | `src/admin/business.ts`, `src/app/admin/negocios/`, `src/app/admin/acoes/negocio/` |
| Selo | `data/<destino>/business-info.json` (`BusinessInfoFile` em `schemas.ts`) → tag `roteirosc:owner` no runtime → "Informações do estabelecimento" no cartão da parada |
| Link | rodapé (pt e es; em espanhol com "(en portugués)") e a seção "Cadastro de negócios" em `/privacidade` |

## Campos

- **Negócio:** tipo (hospedagem, restaurante, bar, passeio, atração, transfer, outro), nome, CEP, cidade (as listadas), rua e bairro, número (ou s/n) e complemento opcional. O CEP busca rua, bairro e cidade no ViaCEP (gratuito, sem chave; só o CEP sai do aparelho). Cidades pequenas como Bombinhas têm um CEP para a cidade inteira, então a rua costuma ser digitada;
  opcionais: site ou Instagram, WhatsApp do negócio, horários (texto livre), faixa (econômico, conforto, luxo), o que
  oferece (pet, crianças, acessível, estacionamento, café da manhã, reserva online) e descrição (600 caracteres).
- **Só hospedagem:** link do anúncio no Booking e no Airbnb (opcionais). O servidor só aceita o próprio site, tira a query string (datas, hóspedes e rastreio de terceiros) e grava só o endereço, nunca nota ou avaliação. Servem para achar e conferir a pousada; se o "Reservar" passa a abrir o anúncio em vez da busca, é decisão separada (muda a regra dos mesmos botões), a tomar no primeiro cadastro real.
- **Transfer** (21/12/2026; também passeio que marca "também faz transfer"): rotas e áreas atendidas (texto livre, 300
  caracteres) e o que oferece de transfer: cadeirinha, busca no aeroporto ou rodoviária, atende à noite (22h–6h), van
  para grupos, leva prancha/bike/carrinho, privativo, compartilhado, espera voo atrasado e cartão estrangeiro.
  Campos do `travel-critic`; a lista vem de `src/app/api/negocio/offers.ts`, e o servidor descarta o que não cabe no
  tipo. Preço fica de fora até o desenho do botão de transfer no roteiro.
- **Responsável:** nome e e-mail ou WhatsApp. É o único dado pessoal no D1. O campo reconhece o tipo pelo que se digita: números ganham a máscara de telefone, e letra ou @ vira e-mail.

## LGPD

- Só com a caixa de autorização marcada (`consentimento: true`, a rota recusa sem ela).
- O nome e o contato são apagados **na hora** em que o cadastro é recusado e, em qualquer caso, **12 meses** depois de
  chegar (`BUSINESS_PRUNE`, roda em ~5% dos envios). Cadastro recusado some depois de 90 dias.
- O sino mostra só o nome do negócio e a cidade, nunca a pessoa. Nada vai para log nem workflow.

## "Cadastra os negócios aprovados" (rotina do Claude)

1. Ler os aprovados: `npx wrangler d1 execute roteirosc --remote --command "SELECT * FROM business_submissions WHERE status='aprovado'"`.
2. Achar o lugar nos dados (OSM, Overture, Foursquare, `picks.json`). Se não existir, criar pelo fluxo de casa curada
   (`picks.json`) com a fonte do próprio cadastro. Na dúvida sobre se o lugar existe ou está aberto, não entra.
3. Gravar os fatos informados no arquivo de sempre (horário em `opening_hours`, pet, estrutura), com a fonte
   "informado pelo estabelecimento" e a data do envio.
4. Uma linha em `data/<destino>/business-info.json` (`id`, `submission`, `informed_at`, `checked_at`), depois
   `npm run data:validate` e `npm run data:runtime`.
5. Falar com o responsável, se preciso, pelo contato do painel.
