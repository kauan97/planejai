# Pauta de guias: janeiro e fevereiro de 2027

Pedido do tech lead em 15/12/2026: guias com `publicadoEm` a partir de 04/01/2027, casados com os posts do Instagram (ver `estrategia-instagram.md`, Decisão 6). No máximo 3 por semana ISO (desde 18/12/2026: 5 por semana e um de cada tema por semana; datas de Carnaval e Curitiba remanejadas, ver `src/content/pages.ts`), tema com busca real e conteúdo próprio por cidade.

**Evidência de busca:** sugestões do Google Autocomplete (pt-BR, Brasil), consultadas em 15/12/2026. Mostram que a busca existe, não o volume. Conferir no Search Console depois de 4 semanas no ar.

| # | `publicadoEm` | Semana ISO | Cidade | Slug | Título | Evidência de busca |
|---|---|---|---|---|---|---|
| 1 | 04/01 (seg) | 2027-W01 | bombinhas | `carnaval` | Carnaval 2027 em Bombinhas: onde é a festa, praias e trânsito | Autocomplete: "carnaval bombinhas 2027", "programação carnaval bombinhas", "aluguel carnaval bombinhas" |
| 2 | 05/01 (ter) | 2027-W01 | balneario-camboriu | `carnaval` | Carnaval 2027 em Balneário Camboriú e Itapema: blocos e praias | Autocomplete: "carnaval balneário camboriú 2027", "carnaval itapema 2027", "programação carnaval balneário camboriú" |
| 3 | 06/01 (qua) | 2027-W01 | garopaba | `carnaval` | Carnaval 2027 em Garopaba e na Praia do Rosa: festa e sossego | Autocomplete: "carnaval garopaba 2027", "carnaval praia do rosa 2027", "carnaval infantil garopaba", "carnaval na praia do rosa é bom" |
| 4 | 12/01 (ter) | 2027-W02 | balneario-camboriu | `saindo-de-curitiba` | Beto Carrero e Balneário Camboriú saindo de Curitiba | Autocomplete: "beto carrero saindo de curitiba" com 10 variações ("bate e volta", "como chegar", "excursão", "transfer") |
| 5 | 14/01 (qui) | 2027-W02 | bombinhas | `saindo-de-curitiba` | Bombinhas saindo de Curitiba: rota, TPA, ônibus e quando sair | Autocomplete: "como chegar em bombinhas saindo de curitiba", "excursão para bombinhas saindo de curitiba"; "taxa bombinhas 2027", "tpa bombinhas como pagar" |
| 6 | 06/01 (qua) | 2027-W01 | florianopolis | `fevereiro` | Florianópolis em fevereiro: clima, mar, Carnaval e fim da temporada | Autocomplete: "florianópolis em fevereiro é bom", "... chove", "... clima" |
| 7 | 07/01 (qui) | 2027-W01 | urubici | `saindo-de-florianopolis` | Urubici saindo de Florianópolis: rota pela serra e bate-volta | Autocomplete: "como chegar em urubici saindo de florianópolis", "passeio urubici saindo de florianópolis", "excursão para urubici saindo de florianópolis" |
| 8 | 08/01 (sex) | 2027-W01 | garopaba | `o-que-fazer` | O que fazer em Garopaba e na Praia do Rosa, com chuva e à noite | Autocomplete: "o que fazer em garopaba com chuva", "... a noite", "... com criança", "praia do rosa o que fazer" (Garopaba ainda não tem esse guia) |
| 9 | 23/02 (ter) | 2027-W08 | florianopolis | `marco` | Florianópolis em março: clima, mar e praias mais vazias | Autocomplete: "florianópolis em março é bom", "... chove", "... é frio" |

**Por que essa ordem:** os 3 de Carnaval saem primeiro para ter cinco semanas de indexação antes do feriado (06–10/02/2027). Os `saindo-de-*` entram em janeiro, no pico das viagens de carro do Paraná. `fevereiro` sai em janeiro para pegar quem planeja o mês seguinte, e `marco` em fevereiro pelo mesmo motivo. As semanas de 01/02 a 19/02 ficam sem guia de propósito: os posts do Carnaval usam os guias 1 a 3.

**Sem canibalização:**
- O 4 mira "beto carrero saindo de curitiba", e o `beto-carrero` que já existe mira "saindo de balneário camboriú".
- O 5 traz a TPA dentro da chegada. Sem guia só da taxa: a página teria vida curta e depende de valor que muda por temporada.
- O 6 e o 9 não repetem o `janeiro` nem o `carnaval` de Floripa: o foco é o mês, e o Carnaval vira só um link.

**Reservas, se algum tema cair:**
- `blumenau/saindo-de-balneario-camboriu` (autocomplete: "passeio para blumenau saindo de balneário camboriú", "passeio pomerode saindo de balneário camboriú");
- `urubici/verao` (autocomplete: "urubici em janeiro vale a pena", "urubici no verão").

**Precisa de código antes de publicar** (fora do escopo do copywriter):
- `guideKind` em `src/content/pages.ts`: `fevereiro` e `marco` em `SEASONS`, e `florianopolis` em `FROM_CITY`. Sem isso, os guias 6, 7 e 9 caem no selo genérico "Guia" e o teste de capas falha.

## Lote 2: 8 guias propostos (18/12/2026, aguardam o ok do tech lead)

Com a cadência de 5 por semana (18/12/2026), os guias 6 a 8 foram adiantados para a W01 e as datas de Carnaval e Curitiba mudaram (um tema por semana). Para preencher a W02 e a W03:

| # | `publicadoEm` | Semana ISO | Cidade | Slug | Título provisório | Evidência de busca (autocomplete, 18/12/2026) |
|---|---|---|---|---|---|---|
| 10 | 13/01 (qua) | 2027-W02 | florianopolis | `praias` | Praias de Florianópolis: norte, leste e sul da ilha | "praias de florianópolis lista", "... mapa", "... todas", "... norte da ilha" |
| 11 | 14/01 (qui) | 2027-W02 | balneario-camboriu | `chuva` | O que fazer em Balneário Camboriú com chuva | "balneario camboriu com chuva o que fazer", "passeio em balneário camboriú com chuva", "roda gigante ... com chuva" |
| 12 | 15/01 (sex) | 2027-W02 | blumenau | `saindo-de-balneario-camboriu` | Blumenau e Pomerode saindo de Balneário Camboriú | "passeio blumenau e pomerode saindo de balneário camboriú", "... saindo de penha" |
| 13 | 18/01 (seg) | 2027-W03 | bombinhas | `barco-e-mergulho` | Passeio de barco e mergulho em Bombinhas | "passeio de barco bombinhas", "... barco pirata", "mergulho em bombinhas", "... praia da sepultura", "... ilha do arvoredo" |
| 14 | 19/01 (ter) | 2027-W03 | florianopolis | `lagoa-da-conceicao` | Lagoa da Conceição: o que fazer, mirante e à noite | "lagoa da conceição o que fazer", "... a noite", "... com chuva", "... com crianças", "... mirante" |
| 15 | 20/01 (qua) | 2027-W03 | bombinhas | `chuva` | O que fazer em Bombinhas com chuva | "bombinhas com chuva o que fazer", "passeio em bombinhas com chuva", "onde ir em bombinhas com chuva" |
| 16 | 21/01 (qui) | 2027-W03 | balneario-camboriu | `itapema` | O que fazer em Itapema: Meia Praia, à noite e com chuva | "itapema o que fazer", "... a noite", "... com chuva", "itapema meia praia o que fazer" |
| 17 | 22/01 (sex) | 2027-W03 | florianopolis | `ilha-do-campeche` | Ilha do Campeche: como chegar, barco e regras de visita | "ilha do campeche passeio", "... como chegar", "... ingresso" |

- **Um tema por semana:** os dois `chuva` (BC e Bombinhas) ficam em semanas diferentes.
- **Sem canibalização:** `praias` de Floripa é a lista da ilha inteira, e `lado-da-ilha-vento` continua sendo a escolha pelo vento; `lagoa-da-conceicao` e `ilha-do-campeche` são passeios, não "o que fazer" da cidade; `itapema` entra em balneario-camboriu, como a cidade vizinha (o modelo do `pomerode`).
- **Precisa de código:** selos em `guideKind` para `barco-e-mergulho`, `lagoa-da-conceicao`, `itapema` e `ilha-do-campeche`.
- **Cuidado de fatos:** passeios de barco, mergulho e Campeche têm preço e limite de visitantes que mudam: só "confira com a operadora" ou fonte oficial com data; sem afiliado no guia.
- **Reservas:** `urubici/verao` (autocomplete fraco), `blumenau/saindo-de-florianopolis`, `bombinhas/fevereiro`.
