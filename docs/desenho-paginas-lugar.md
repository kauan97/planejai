# Desenho: páginas de lugar e fatos com validade (proposta de 02/12/2026)

Status: **aguardando o ok do tech lead.** Nada disto está no código ainda.

## 1. Páginas de lugar: `/destinos/<cidade>/<lugar>`

O desenho das páginas públicas (09/11/2026) já previa página própria para praia, trilha, atração forte, mirante e cachoeira. Restaurante, bar e hospedagem ficam dentro dos guias até a Fase 3.

### Quem ganha página (filtro de qualidade no build)

Um lugar só ganha página quando passa nos quatro critérios:

- tem foto revisada (não vale foto ruim);
- tem rascunho revisado com descrição (`ai_review` sem `reject`);
- aparece em pelo menos um guia;
- tem texto próprio escrito pelo `copywriter` (o filtro de qualidade é o mesmo dos guias: mínimo de palavras e trigramas distintos dos outros lugares).

**Primeiro lote:** cerca de 18 lugares.

| Cidade | Quantos | Lugares |
| --- | --- | --- |
| Floripa | 8 | Lagoa da Conceição, Joaquina, Campeche, Santo Antônio de Lisboa, Fortaleza de Ponta Grossa, Praia Mole, Lagoinha do Leste, Ribeirão da Ilha |
| BC | 5 | Unipraias, Laranjeiras, Cristo Luz, Molhe da Barra Sul, Taquarinhas |
| Bombinhas | 3 | Bombinhas, Mariscal, Zimbros (os que têm foto) |
| Urubici | 2 | Morro da Igreja e Cachoeira do Avencal, se houver foto boa |

### Dados

Texto editorial em `content/lugares/<cidade>/<id>.json`, com schema Zod `PlacePage`:

- `id` (igual ao slug do lugar);
- `title`, `description` e `intro`, com 250 a 450 palavras;
- seções curtas: como chegar, mar ou trilha, melhor época, com crianças, o que tem perto;
- `fontes` e `revisadoEm`.

O resto vem do banco: nome, região, coordenadas, foto e crédito, regras locais (vento, acesso, naturismo, mar agitado) e clima do mês.

### Página (Server Component, SSG, sem JS novo)

- **Topo:** breadcrumb (Início › Guias › cidade › lugar), h1 com o nome, foto grande com crédito, região e tipo.
- **Texto editorial**, seguido de "Bom saber", com as regras locais que o motor já conhece. Exemplos: "acesso só por trilha", "mar agitado: com criança, fique na areia", "melhor com vento sul".
- **Perto daqui:** 3 a 5 lugares a até 3 km, que viram link quando também têm página.
- **Aparece nestes guias:** link para cada guia que cita o lugar.
- **Convite:** "Montar um roteiro com {lugar}" (`/planejar?destino=…&quero=<id>`). O lugar entra no roteiro como pedido do viajante (o "Não quero perder" que já existe).
- **Mapa:** link "Ver no mapa" para o OpenStreetMap. Não entra o MapLibre (267 KB) numa página de SEO.
- **Dados estruturados:** `TouristAttraction` (ou `Beach`), com `geo`, `image`, `containedInPlace` e `BreadcrumbList`. Nunca `Offer`.
- **Links:** nos guias, o nome do lugar vira link para a página dele (só quando a página existe). O hub da cidade ganha a seção "Lugares".
- **Rota e slug:** a URL é o id estável do lugar. Renomear passa pelo `data:rename`, que já gera o 301.

**Conflito de rota:** `/destinos/<cidade>/<x>` já atende os guias. A rota decide entre guia e lugar pelo registro, e um teste barra id de lugar igual ao slug de guia (`praias`, `trilhas` etc.).

## 2. Fatos com validade

Alguns fatos vencem, como Bandeira Azul por temporada, lugar fechado para obra ou situação jurídica de naturismo.

- **Nas fontes dos guias e dos lugares:** campo opcional `validoAte` (data). Depois dessa data, o teste de conteúdo falha com "revisar: <fato> venceu em <data>". O build avisa e ninguém precisa lembrar.
- **Nos rascunhos (`skip`):** campo opcional `revisarEm`. O Morro do Careca, por exemplo, é revisto em julho de 2027. O teste falha na data para que alguém confira se reabriu.
- **Marcados de saída:**
  - Bandeira Azul 2026/27, até 31/03/2027;
  - Morro do Careca (Skyglass), até 01/07/2027;
  - Mirante do Encanto, até 01/03/2027;
  - liminar do Pinho, até 01/06/2027.

## Custo

- Código: 1 rota, 1 schema e testes.
- Texto: 18 textos do `copywriter` mais a conferência do `travel-critic`, em 2 ou 3 lotes, por causa da cota.
- Nenhuma ferramenta paga.
