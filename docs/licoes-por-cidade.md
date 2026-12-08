# Lições por cidade: bugs e aprendizados para revisar em todas

Pedido do tech lead (05/12/2026): todo bug ou aprendizado achado numa cidade entra aqui, para revisar o mesmo problema nas outras cidades e em toda cidade nova. **Ao achar algo numa cidade:** acrescente uma linha (data, cidade onde apareceu, o problema, como checar, onde corrigir) e marque em quais cidades já foi conferido. **Ao expandir:** percorra a lista inteira junto com o [checklist-nova-cidade.md](checklist-nova-cidade.md).

Legenda das cidades conferidas: FLN Florianópolis, URU Urubici, BOM Bombinhas, BC Balneário Camboriú (+ Itapema, Penha), BLU Blumenau (+ Pomerode), GAR Garopaba (+ Imbituba).

## Motor e configuração

| Achado em | Problema | Como checar | Onde corrigir | Conferido |
|---|---|---|---|---|
| BLU, 05/12/2026 | Base "Centro" de um município vizinho aparecia como "Centro de <cidade principal>" (Pomerode como "Centro de Blumenau"). | Destino com `osmRelation` de vários municípios: ver o nome das bases no `eval:trips` ou nas sugestões. | `townOfCentro` em `engine.ts` (lê `osmRelation`); o bairro precisa do id `centro-<municipio>`. | todas (BC, BLU, GAR corrigidas) |
| BLU, 05/12/2026 | Três pizzarias seguidas: roteiro genérico. | Refeições do `eval:trips` por cidade. | `signatureCuisine` em `local-facts.ts` (cozinha típica) + penalidade de variedade (`cuisineFamily`). | todas |
| GAR, 05/12/2026 | Jantar de luxo caía em restaurante sem rascunho (podia ser lanchonete). | Perfis Luxo no `eval:trips`: jantar vazio ou fraco. | Regra em `draftFit` (Luxo só com rascunho). Garantir restaurantes revisados perto de cada base. | todas (regra global) |
| URU, 30/11/2026 | Base rural sem restaurante a até 8 km: jantares vazios. | Dias com jantar vazio por versão no `eval:trips`. | Curadoria (restaurantes perto da base) ou outra base em `archetypes.ts`. Em 06/12/2026 o dia leve dessa versão ficou só com a manhã. | URU (aberto) |
| combos, 05/12/2026 | Trecho longo (~3 h+, Urubici) saía 14h30 e chegava à noite em estrada de serra. | Imprimir os 15 pares (`buildCombo`) e conferir saída e chegada. | `longDrive` em `combo.ts` (sai depois da manhã). | todos os pares |
| FLN, 06/12/2026 | Regra de dia (dia leve) ignorada por clássicos fixados: a Ilha do Campeche (barco, cota) caía no "dia mais leve". | Print do dia leve de cada cidade: só lugar calmo perto da base? | `notCalm` em `engine.ts` vale também no `isOpen` das âncoras. Toda regra nova de dia: conferir âncoras (`highlights`, pedidos). | todas (06/12/2026: 71 dias leves em 6 cidades × 3 perfis × 3 versões, nenhum com barco, ilha ou trilha) |
| combos, 05/12/2026 | Temporada de inverno da serra ligava o trânsito de verão da BR-101 (Floripa–Urubici em junho: 6h30). | Imprimir os pares em junho e em janeiro. | `high` em `combo.ts` ignora destinos `mountain`. Toda regra de temporada: perguntar "de qual estrada/lugar?". | todos os pares |
| combos, 05/12/2026 | Cidade de serra precisa de 3 noites e chegada de dia (neblina, geada). | Pares com Urubici: noites e horário de chegada. | `minNightsOf` e teto de chegada (16h abr–set) em `combo.ts`. | URU; aplicar a São Joaquim quando entrar |
| combos, 05/12/2026 | "Tem ônibus" não basta: poucas saídas ou só até a rodoviária, longe das praias (Garopaba). | Para cada par sem carro: frequência real e distância rodoviária → base. | `needsCar` em `combo-pairs.ts`; +30 min no trecho de ônibus. | todos os pares (frequência a confirmar) |
| combos, 05/12/2026 | Cidade nova fica fora das combinações. | `COMBO_PAIRS` tem o par com todas as outras? | `combo-pairs.ts` (minDays, needsCar) + `npm run data:combo-routes`. | todas |
| BLU/GAR, 05/12/2026 | Formulário com lista de destinos fixa no código; textos e arte citam só as cidades antigas. | Grep pelo nome de uma cidade antiga em `planejar/`. | `Planner.tsx` (lista + dicas pt/es), `Understood.tsx` ("só Florianópolis, Bombinhas e Urubici"), `TripArt.tsx`, `page.tsx` (description). | BLU, GAR na lista; textos pendentes até `listed` |
| BOM, 06/12/2026 | "Feira de Verão" escolhida num roteiro de julho (lugar de temporada fora dela). | Lugares com nome ou rascunho de temporada (feira, quiosque, balada de verão) num roteiro de inverno. | `season: {from, to}` (MM-DD) na regra de `PLACE_RULES` (`notices.ts`), com fonte: fora da janela o motor não escolhe sozinho e o aviso aparece; o pedido ou a fixação continua valendo. Feira de Bombas: 15/12–31/03 (regulamento da prefeitura). | BOM; revisar GAR (bares de praia), Rosa, Jurerê |
| BOM/BC, 06/12/2026 | Dia leve com programa fora da hora (feira noturna de manhã) ou fora do perfil (parque de dinossauros para dois idosos). | Rodar o dump dos dias leves (6 cidades × 3 perfis × 3 versões) e ler slot × lugar. | `specFor` (dia leve) em `engine.ts`: respeita `best_slots` do rascunho e tira atração infantil (`kids` ≥ 0,7, `culture` < 0,5) sem criança. | todas (regra global) |
| URU, 06/12/2026 | Cachoeiras com acesso por terra/trilha curta sem marcação no rascunho (Neve, Xaxim, Mundo Novo): o filtro do dia leve não enxerga. | Rascunhos de cachoeira com `effort` baixo e sem `dirt_road`/trilha. | Curadoria com fonte (marcar `dirt_road` e acesso) + aviso de geada no inverno. | URU (06/12/2026: Neve e Mundo Novo marcadas com fonte; Xaxim sem fonte, só o aviso de geada) |
| eval, 05/12/2026 | "Me recomende" escolhe destino cuja versão não cabe no orçamento (p48). | `eval:trips` estrito. | `recommend.ts` (montar versões dos candidatos). | aberto |

## Dados e curadoria local

| Achado em | Problema | Como checar | Onde corrigir | Conferido |
|---|---|---|---|---|
| URU, 03/12/2026 | Pôr do sol em lugar com horário controlado e volta por serra no escuro (Morro da Igreja). | Paradas de pôr do sol no `eval:trips`. | `noSunset` em `local-facts.ts`. | URU, BLU |
| GAR, 05/12/2026 | Pôr do sol em mirante voltado para o leste (Barra da Ferrugem). | Mirantes de pôr do sol: o lado do mar/serra para o oeste? | `noSunset`. | GAR; revisar FLN (costa leste), BOM, BC |
| BLU, 05/12/2026 | Trilha longa com horário só de manhã no fim de semana (Spitzkopf) como pôr do sol ou em dia útil. | Trilhas com ingresso/horário no rascunho. | `noSunset` + `PLACE_RULES` em `notices.ts`; bloquear dia útil no motor quando o horário for confirmado. | BLU |
| FLN/BOM/BC/GAR | Praia de surfe ou mar agitado com criança pequena ou idoso. | Praias com `min_kid_age` ≥ 8 no rascunho batem com `rough`? | `rough` em `local-facts.ts`. | todas |
| GAR, 05/12/2026 | Praia só por trilha (Praia Vermelha). | Rascunho com `access: trail`. | `beachAccess` + texto em `text/pt.ts` e `text/es.ts` (o teste exige os dois). | todas |
| GAR, 05/12/2026 | Restaurantes, bares e baladas que fecham na baixa temporada. | Lugares de praia com funcionamento sazonal. | Aviso em `notices.ts` (meses). | GAR; revisar BOM, Rosa, norte da ilha |
| BLU/GAR, 05/12/2026 | Evento grande ou temporada de fauna muda a viagem (Oktoberfest, baleias). | Eventos e temporadas da cidade. | `TRIP_RULES` em `notices.ts` (janela, pt e es, fonte). | BLU, GAR; revisar Natal em BLU, Carnaval, Réveillon |
| BLU, 05/12/2026 | Faltavam cafés, padarias e cervejarias: roteiro pobre. | Contar por tipo no runtime. | Importação (padrão do checklist). | todas |
| BLU, 05/12/2026 | Lugar conhecido sem nenhuma fonte (Café Bauernhof, Alte Backstube). | Lista de "imperdíveis" do travel-critic × runtime. | Cadastrar no OSM (nunca inventar). | BLU |
| BLU, 05/12/2026 | Pet em museus e zoológico com `null` no rascunho. | Lugares com `pet: null` em roteiros com pet. | Pesquisar na web e gravar com fonte; sem fonte, "confirme". | BLU (aberto) |
| GAR, 05/12/2026 | Temperatura do mar vazia (NOAA fora do ar na importação). | `sea_temp_c` null no `climate.json`. | `npm run data:climate -- --dest=<id>`. | GAR (resolvido em 06/12/2026: 60 de 60 meses); BLU e URU não têm mar |
| URU, 04/12/2026 | Mesmo ponto famoso em quase todo roteiro (Corvo Branco). | Frequência por lugar no `eval:trips`. | Variedade no motor ou aviso (estrada de terra, gelo). | URU (aberto) |
| BLU, 05/12/2026 | Nome genérico repetindo ("Restaurante Chinês"). | Nomes sem marca no runtime. | `quality.ts` ou `skip` no rascunho. | BLU (aberto) |
| URU/BLU | Destino que depende de carro escolhido sem carro (Urubici de ônibus, Pomerode). | Perfis sem carro no `eval:trips`. | Aviso ou filtro; `needsCar` nos combos. | aberto |
| todas, 07/12/2026 | O "Incluir" (café colonial, cervejaria, vinícola) quase não aparece: as degustações são poucas (Urubici sem café colonial, Bombinhas e BC sem cervejaria com visita). | Contar `roteirosc:experience` por tipo no runtime. | Curar `experiences.json` (`visit: true` só com fonte). | todas (aberto) |
| todas, 07/12/2026 | Padaria e confeitaria nunca entram no roteiro (o filtro `SWEETS` as deixa só na busca). | Padarias famosas da cidade × runtime. | Precisa de um `type` novo em `experiences.json` antes de virar chip. | todas (aberto) |
| todas, 07/12/2026 (PDF) | Cozinha só de entrega no jantar ("Top Burguer Urubici Delivery"). | Nomes com "Delivery" ou `delivery=only` no runtime. | `quality.ts` (já barra); conferir Overture/Foursquare a cada importação. | todas |
| FLN, 07/12/2026 (PDF) | Praia só de barco ou trilha (Saquinho, Costa da Lagoa) com "~15 min" de carro. | Paradas em `beachAccess` sem a nota de travessia. | O motor põe a nota sozinho; falta o tempo do barco com fonte (curadoria). | todas |
| todas, 07/12/2026 (PDF) | Plano B "coberto" que é ao ar livre (Museu Arqueológico ao Ar Livre do Costão) e longe da base (Catedral para dia em Jurerê). | `rainPlan` × distância da base do dia e nome. | Curadoria do `rain_ok` e raio no motor (próxima etapa). | aberto |
| URU, 07/12/2026 (PDF) | Viagem de ônibus para cidade só de carro, sem resposta de locomoção, recebia carro sem dizer. | `chegada=bus` em destino `car: "required"`. | Aviso `busNeedsCar` no motor. | URU; conferir BLU/Pomerode e Garopaba |
