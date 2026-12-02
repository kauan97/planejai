# Desenho: ferramenta em /planejar, páginas de conteúdo e dia de parque (01/12/2026)

**Estado:** proposta para o ok do tech lead (regra do CLAUDE.md: módulo novo começa pelo desenho). Base: [conteudo-plano.md](conteudo-plano.md) e as decisões de 01/12 (revisão só do tech lead, dita na página; trocar a fonte de clima; ferramenta em `/planejar`; marca Roteiro SC em `roteirosc.com.br`).

## 1. A ferramenta sai de /prototipo

| Hoje | Depois | Indexação |
|---|---|---|
| `/prototipo` | `/` (home de verdade; a `page.tsx` atual vira a home do app) | indexável |
| `/prototipo/planejar` | `/planejar` | `noindex, follow` |
| `/prototipo/montando`, `/prototipo/sugestoes` | `/planejar/montando`, `/planejar/sugestoes` | `noindex, follow` |
| `/prototipo/roteiro?…` | `/roteiro?…` (roteiro pessoal, estado na URL) | `noindex, follow` |
| `/prototipo/viagens` | `/viagens` | `noindex, follow` |
| `/es/prototipo/...` | `/es/...`, com o mesmo mapa | idem |

- **Uma constante de rotas** (`src/app/routes.ts`) no lugar das 38 strings `"/prototipo/..."` espalhadas, com um teste que barra `"/prototipo"` no código.
- **301 de `/prototipo/:path*`** para a rota nova (em `next.config` `redirects`), para que links compartilhados continuem valendo.
- **robots.txt** deixa de bloquear a ferramenta. O `noindex` na própria página é o que vale (com o bloqueio no robots, o Google nunca chega a ver o `noindex`).
- O selo "Protótipo" fica até o lançamento.
- **Custo:** mudança mecânica, de 1 a 2 h, coberta pelos testes e pelo QA (que também troca as URLs).

## 2. Páginas de conteúdo

### Rotas
- `/destinos/[cidade]` (hub) e `/destinos/[cidade]/[pagina]`, onde a página é `onde-ficar`, `quando-ir`, `o-que-fazer`, `como-se-preparar`, `<N>-dias` ou o slug de um lugar forte.
- Tudo estático: `generateStaticParams` só com os arquivos publicados, e `dynamicParams = false` (qualquer outra URL dá 404).
- Slug renomeado (`slug-renames.json`) vira 301.

### Formato do conteúdo (recomendado: JSON estruturado, sem MDX)

| Opção | A favor | Contra |
|---|---|---|
| **JSON validado pelo Zod (recomendado)** | Gate forte no `data:validate`; números só por componentes (o texto não digita número); nenhuma dependência nova; zero JS no cliente | Escrever texto longo em JSON é menos confortável |
| MDX (`@next/mdx`) | Escrita confortável | Dependência e build mais pesados; o texto livre deixa número digitado passar; o gate é mais difícil |

- **Arquivos:** `content/<cidade>/<pagina>.json`, com metadados (os do plano: `title`, `description`, `queryAlvo`, `publicadoEm`, `revisadoEm`, `revisor`, `fontes[]`) e `blocos[]`.
- **Blocos:**
  - `texto` (markdown mínimo: parágrafo, lista, negrito, link, num renderizador próprio de cerca de 60 linhas);
  - `tabelaMeses` (de `climate.json`);
  - `comparaRegioes` (de `destinations.ts` e do runtime);
  - `lugares` (`ItemList` do runtime, com foto, motivo e restrições);
  - `roteiroExemplo` (o motor roda no build, e o resultado sai estático);
  - `cta` (abre `/planejar` com o destino e os dias já preenchidos).
- **Autoria:**
  - a IA escreve offline (Claude Code), o `travel-critic` revisa e o tech lead aprova pelo diff;
  - a página diz "Texto revisado por <nome>, autor do Roteiro SC" e a data de revisão;
  - cidade fora de Floripa diz também "com apoio de IA e fontes abertas".

### Gate de qualidade (teste no CI; página que não passa não é gerada)
- Mínimo de 350 palavras de texto próprio, sem contar os componentes.
- Frases proibidas ("paraíso", "imperdível", "vale a pena conhecer"…).
- Nenhum preço, horário ou telefone digitado no texto (regex).
- Fatos locais: menção a pelo menos 3 lugares ou regiões do próprio destino.
- Teste de troca de nome: com a cidade trocada pelo nome de outra, menos de 60% de semelhança de trigramas com a página equivalente da outra cidade.
- `queryAlvo` única no site e pelo menos 1 fonte com data.
- Hub publicado só com pelo menos 5 filhos.

### SEO e performance
- **Somente Server Components:** zero JS de cliente nas páginas de conteúdo (sem MapLibre e sem `ViewTransition`); a meta de menos de 100 KB fica folgada.
- **Fotos:** um script (`data:photos:assets`) baixa só as miniaturas usadas nas páginas publicadas para `public/fotos/` (640, 960 e 1280 px, `srcset`, dimensões fixas, a primeira com `fetchpriority="high"`). O crédito do Commons vai no rodapé.
- **Dados estruturados:** `BreadcrumbList`, `Article` (com `dateModified`), `TouristDestination` no hub e `ItemList` de `TouristAttraction`. Nunca `Offer`.
- **Links:** em estrela (hub, filhos e filhos entre si); `sitemap.ts` gerado a partir dos arquivos de conteúdo.
- **Créditos:** OSM (ODbL) e Commons no rodapé.

### Piloto (3 páginas)
1. `/destinos/florianopolis/o-que-fazer`: pontos turísticos por região, com foto, motivo, plano B de chuva e o lado da ilha conforme o vento.
2. `/destinos/florianopolis/como-se-preparar`: SC-401 cedo no verão, cadeirinha, vento, balneabilidade (link do IMA), praias só por trilha e o que levar.
3. `/destinos/urubici/quando-ir`: inverno, geada e neblina, mirante a partir das 10h, a Serra do Corvo Branco e a tabela de 12 meses.

O hub de Floripa entra quando houver 5 filhos.

### Clima nas páginas (decisão: sair do Open-Meteo gratuito)
Proposta, sujeita à leitura dos termos antes de trocar:
- **Histórico (tabela de meses, chance de chuva por dia):** NASA POWER (dados abertos, uso comercial permitido, diário desde 1981, resolução grossa de cerca de 0,5°) ou as normais do INMET 1991–2020 (dado público, só médias mensais).
- **Temperatura do mar:** NOAA OISST (domínio público).
- **Previsão na ferramenta:** MET Norway Locationforecast (CC BY 4.0, uso comercial com crédito, exige identificação no user-agent).

A troca é um módulo à parte, com desenho próprio. Até lá, as páginas não usam o clima do Open-Meteo.

## 3. Dia de parque (Beto Carrero, BC)

- **Configuração** (conhecimento local, em `destinations.ts`): `fullDay: [{ place: "beto-carrero-world", region: "penha" }]`.
- **Quando entra sozinho:** viagem com criança e com pelo menos 3 dias; na versão Família, sempre; nas outras, se a pessoa tiver escolhido "Praia agitada" ou ocasião "amigos".
- **Quando a pessoa pede:** pelo "Não quero perder", em qualquer viagem; a âncora ocupa manhã e tarde.
- **Qual dia:** nunca o de chegada ou o de volta; de preferência dia útil (filas menores, regra geral de parques; o calendário oficial do parque não é inventado: "confira os dias de funcionamento no site oficial"); entre os dias que sobram, o mais seco.
- **Como aparece:**
  - uma parada só, de 9h30 a 17h, "Dia inteiro no Beto Carrero World" (cerca de 40 min de carro desde BC, pela estrada);
  - almoço "dentro do parque" (sem restaurante sugerido) e jantar perto da base;
  - sem pôr do sol nesse dia.
- **Custo:** a linha "Ingresso do parque" mostra "confira no site oficial", sem valor (não há fonte de preço). O total diz que não inclui o ingresso.
- **Trocar:** troca o dia de parque por um dia comum (manhã e tarde voltam a ser escolhidas pelo motor).
- **Testes:**
  - família de 4 dias tem 1 dia de parque, que não é o da chegada nem o da volta;
  - casal sem pedido não tem;
  - com pedido, tem;
  - em Floripa nada muda.

## Lote 2: páginas "N dias" e páginas de estado (proposta de 02/12/2026, aguardando ok)

### Páginas "N dias" (`/destinos/<cidade>/<N>-dias`)

- **Formato:** o mesmo JSON de conteúdo (`tipo: "dias"`), com um bloco novo `{ "tipo": "roteiro", "dias": 3, "mes": 3, "perfil": "casal" | "familia" | "amigos" }`.
  - O roteiro sai do motor no build (`buildVersions` + `buildItinerary`, a versão 1), com parâmetros fixos: adultos e crianças pelo perfil, mês fora do pico e ritmo neutro.
  - O texto do copywriter só explica a lógica; nunca repete paradas nem horários.
- **O que aparece:** cada dia com região, título e as paradas por período (manhã, almoço, tarde, pôr do sol, jantar), cada uma com o primeiro motivo do rascunho e a foto boa, se houver. Também entram o plano B de chuva do dia e um link "Abrir este roteiro e ajustar ao seu grupo", que leva a `/roteiro?...` com os mesmos parâmetros.
- **Fica de fora:** chegada, transporte, hospedagem com preço e orçamento, porque dependem da origem e do grupo. A página diz isso e manda para o planejador.
- **Dados estruturados:** `TouristTrip`, com `itinerary` como `ItemList` de `TouristAttraction`, mais `BreadcrumbList` e `Article`. Sem `Offer`.
- **Gate no build:**
  - o roteiro tem os N dias, com pelo menos 2 paradas por dia;
  - nenhum lugar sem rascunho revisado;
  - o texto próprio passa nas regras de hoje.
  - O "5 dias" não pode ser o "3 dias" com mais 2: pelo menos 40% das paradas diferentes, ou outro perfil.
- **Determinismo:** o motor escolhe datas reais do mês, então o roteiro pode mudar de um build para outro conforme o ano. Aceitável: a página mostra "Roteiro de exemplo para março", sem dias da semana.

### Páginas de estado (`/destinos/santa-catarina/<pagina>`)

- **Formato:** `content/santa-catarina/*.json`, com `destino: "santa-catarina"`, um id especial fora de `DESTINATION_IDS`.
  - O bloco `lugares` ganha um campo `destino` opcional, para listar lugares de várias cidades.
  - O `cta` sem destino abre o planejador em "Me recomende" (`destino=auto`).
- **Bloco de dados novo `feriados`:** `{ "tipo": "feriados", "ano": 2027 }` mostra a tabela de feriados nacionais e dos feriadões do ano, saída de `nationalHolidays` e `longWeekends` (`dates.ts`). O texto não digita datas.
- **Hub:** o próprio `/destinos` abre com a seção "Santa Catarina" antes das cidades. Breadcrumb: Início › Guias › Santa Catarina › guia.
- **Gate:** no teste de troca de nome, a página cita pelo menos 3 destinos cobertos, e o mesmo vale para as demais regras.
- **Primeiras páginas:** "Feriados 2027 em Santa Catarina" (lote 2). Depois, "Melhor época para viajar a SC" e "Roteiro de 7 dias por SC" (lote 3).

### Arquivos

- `src/content/schema.ts`: blocos `roteiro` e `feriados`, `destino` com "santa-catarina" e `lugares.destino`.
- `src/app/(pt)/(conteudo)/destinos/[cidade]/[pagina]/page.tsx`: render dos blocos novos.
- `src/app/(pt)/(conteudo)/destinos/page.tsx`: seção de estado.
- `src/content/pages.ts`: hub e links.
- `src/content/content.test.ts`: gates.
