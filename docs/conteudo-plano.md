# Páginas de conteúdo: plano (01/12/2026)

Síntese dos pareceres do `seo-critic`, do `marketing-strategist` e do `travel-critic` para os artigos públicos. Os artigos tratam de como se preparar para a viagem e dos pontos turísticos.

**Estado:** na fila, depois do preparo para várias cidades. O desenho final vai ao tech lead antes do código, como manda o CLAUDE.md.

## Tese

São poucos artigos fortes, todos gerados a partir dos nossos dados (clima por mês, vento, regiões, regras locais, roteiro do motor). Cada um termina num link que abre o planejador com o destino e os dias já preenchidos. O vídeo curto sem rosto é o artigo recortado em 30 s.

Volumes de busca e datas sazonais são estimativas: validar no Search Console e no Google Trends.

## Tipos de página

Todas estáticas, em `/destinos/<cidade>/...`.

| Tipo | URL | Dados próprios | Gate de qualidade |
|---|---|---|---|
| Hub | `/destinos/<c>` | regiões, links para todos os filhos | só com ≥ 5 filhos publicados |
| Quando ir | `/quando-ir` | clima por mês, vento, mar, picos (`dates.ts`) | tabela de 12 meses e ≥ 1 regra local por estação |
| Onde ficar | `/onde-ficar` | regiões, vizinhas, caminhável, distâncias | ≥ 3 regiões com prós e contras diferentes |
| O que fazer | `/o-que-fazer` | `ItemList` do runtime (motivo, `rain_ok`, restrições) | ≥ 8 lugares com foto e motivo |
| Lugar forte | `/<slug>` | OSM, acesso, pôr do sol, `local-facts` | só praia, trilha, cachoeira ou atração forte, com ≥ 2 fatos locais |
| Como se preparar | `/como-se-preparar` | checklist do motor (criança, carro, chuva) e regras locais | ≥ 5 itens específicos do destino |
| Roteiro N dias | `/<N>-dias` | roteiro real do motor | diferente do vizinho |
| Saindo de X | `/saindo-de/<origem>` | distância, ônibus e voo da tabela curada | só origem com demanda; nunca preço |

**Gate no build:** mínimo de texto próprio, similaridade entre cidades abaixo de 60%, fontes obrigatórias e `queryAlvo` única. Página que não passa vira 404, nunca uma página rala.

## Autoria

- **Arquivos:** `content/<destino>/<tipo>[-<slug>].mdx`, com frontmatter validado pelo Zod no `data:validate`.
- **Frontmatter obrigatório:** `title`, `description` (até 155 caracteres), `destino`, `tipo`, `queryAlvo`, `publicadoEm`, `revisadoEm`, `autor`, `revisor`, `fontes[]` (url e data), `dados[]`, `local[]`.
- **Números vêm de componentes, não do texto:** `<MonthTable>`, `<RegionCompare>` e `<ItemListFromData>`. O texto interpreta, nunca digita número.
- **Regras contra o texto genérico de IA:**
  - cada seção traz um fato verificável;
  - proibido: "paraíso", "imperdível", "vale a pena conhecer";
  - teste de troca de nome: se o texto continuar servindo com outra cidade, reprova;
  - nunca preço, horário, telefone ou endereço ("confira no site oficial").
- **Autoria declarada:** a revisão é do tech lead, sem dizer "equipe local". Cidades fora de Floripa levam "revisão por IA + fontes" até haver morador.

## Dados estruturados e links

- **Dados estruturados:**
  - `BreadcrumbList` em todas as páginas;
  - `TouristDestination` no hub;
  - `ItemList` de `TouristAttraction` em "o que fazer";
  - `Article` com `dateModified` real;
  - sem `Offer` e sem preço.
- **Links internos:** em estrela (hub e filhos, filhos entre si). O CTA leva ao planejador pré-preenchido; a rota pública da ferramenta está para decidir.
- **Leveza:** MDX compilado no build, sem MapLibre, fotos como assets próprios e créditos de OSM e Commons no rodapé.

## As 25 primeiras páginas

Floripa, Bombinhas, Urubici e Balneário Camboriú.

| Grupo | Páginas |
|---|---|
| Hubs (4) | uma por destino |
| Onde ficar (4) | uma por destino; Floripa é a de maior demanda |
| Roteiro (5) | 3 e 5 dias em Floripa; 3 dias em Bombinhas; 2 dias em Urubici; 3 dias em BC |
| Quando ir (4) | Urubici: neve, melhor época |
| O que fazer e lugares (5) | praias de Floripa; praias de Bombinhas; cachoeiras de Urubici; Floripa com chuva; Floripa com crianças |
| Como se preparar (3) | Urubici no inverno; Floripa com bebê; de carro para Floripa ou Bombinhas (SC-401, cadeirinha) |

Prioridade: onde ficar e roteiro (intenção de compra), depois o resto.

## Pautas e calendário (growth)

**20 pautas** (V = vira vídeo):

| # | Pauta | Vídeo |
|---|---|---|
| 1 | 3 dias em Floripa sem carro | V |
| 2 | Floripa com crianças, por idade | V |
| 3 | Quanto custa Floripa em 2027, em faixas com fonte | V |
| 4 | Qual lado da ilha conforme o vento | V |
| 5 | Feriados de 2027 em SC (Carnaval 8–9/02, Sexta Santa 26/03, Corpus Christi 27/05; a confirmar) | |
| 6 | Carnaval sem perrengue | V |
| 7 | Floripa com chuva: plano B | V |
| 8 | Bombinhas: praias para criança | V |
| 9 | Bombinhas de ônibus | |
| 10 | Urubici no inverno | V |
| 11 | Urubici sem 4x4 | |
| 12 | Baleias em Garopaba e no Rosa | V |
| 13 | Praia do Rosa em 3 dias | V |
| 14 | BC, Itapema e Beto Carrero em 5 dias com crianças | V |
| 15 | Beto Carrero: quando ir (link oficial, sem preço) | V |
| 16 | Oktoberfest com litoral | |
| 17 | Checklist de carro com bebê | V |
| 18 | Guia em espanhol para argentinos | |
| 19 | Trilhas de Floripa por nível | V |
| 20 | Pedido de casamento em Floripa | V |

**Calendário (dez/26 a mai/27):** o artigo sai de 6 a 8 semanas antes do pico, e o vídeo, no pico.

| Mês | O que publicar |
|---|---|
| Dez | verão, Réveillon, crianças, custos |
| Jan | Carnaval, chuva, vento |
| Fev | Páscoa, Beto Carrero |
| Mar | Corpus Christi, férias de julho |
| Abr | Urubici no inverno, baleias |
| Mai | férias de julho |

**Distribuição:**
- grupos de viagem com crianças e de turismo em SC, ajudando primeiro;
- Pinterest com os PDFs;
- Reddit e fóruns, só respondendo;
- perfis locais com o PDF que leva o nome deles.

O ciclo: artigo → vídeo de 30 s → 3 stories.

**Métricas (90 dias):**
- roteiros gerados por visita vinda do conteúdo;
- impressões e páginas indexadas no Search Console;
- clique para o planejador acima de 3%;
- PDFs baixados;
- salvamentos e compartilhamentos dos vídeos.

## Conhecimento local que diferencia (viagem)

- **Floripa:**
  - vento sul protege o Norte, vento norte protege o Sul (`windSides`);
  - SC-401: sair até as 8h no verão;
  - praias lotadas mesmo sem fama (`CROWDED_BEACHES`);
  - praias só por trilha (Lagoinha do Leste, Gravatá, Saquinho);
  - naturismo na Galheta.
- **Urubici:**
  - neblina e geada de manhã: mirante a partir das 10h no inverno;
  - o Sudoeste é cerca de 3 °C mais frio que o Centro (`climate.json`);
  - pousada rural sem jantar por perto: reservar.
- **Bombinhas:**
  - a pé só no Centro (`walkableRegions`);
  - o trajeto do aeroporto de Navegantes pesa na temporada.
- **Garopaba e Rosa:** baleia-franca (temporada a confirmar: ICMBio e Projeto Baleia Franca); surfe fora do roteiro com criança pequena.

**Checar antes de publicar:**
- tabela bairro → região;
- regiões de Urubici (`review`);
- balneabilidade (link para o boletim do IMA, nunca "própria" fixo);
- horários de ônibus;
- estradas da serra;
- acesso às trilhas `review: true`;
- datas de feriados, do Oktoberfest e das baleias.

## Decisões pendentes do tech lead

1. **Revisão das cidades fora de Floripa:** publicar com o tech lead como único revisor, dizendo isso na página, ou segurar essas cidades?
2. **Clima da página "quando ir":** Open-Meteo comercial ou outra fonte? A versão gratuita proíbe uso comercial.
3. **Rota pública da ferramenta:** sair de `/prototipo` para, por exemplo, `/planejar`. Os CTAs dependem disso.
4. **Horas por semana para conteúdo:** growth estima cerca de 6 h.
