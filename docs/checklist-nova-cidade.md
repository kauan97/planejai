# Checklist: nova cidade no Roteiro SC

Criado em 04/12/2026 a pedido do tech lead. Rodar inteiro a cada destino novo em `src/data/destinations.ts`. O Claude lembra este checklist sempre que uma cidade nova entrar.

**Junto com este checklist, percorra [licoes-por-cidade.md](licoes-por-cidade.md)** (bugs e aprendizados das outras cidades, desde 05/12/2026). Também: a cidade entra em `COMBO_PAIRS` (`src/prototype/combo-pairs.ts`) com todas as outras, seguido de `npm run data:combo-routes`, e na lista de destinos do formulário (`Planner.tsx`, com dicas em pt e es).

## 1. Desenho e configuração (desenho aprovado antes)
- [ ] Entrada em `destinations.ts`:
  - [ ] regiões com vizinhas e centro;
  - [ ] hubs (aeroporto com `iata` e chegada de ônibus);
  - [ ] perfil de locomoção, alta temporada, fator de estrada e `searchBox`;
  - [ ] `review` com o que é palpite.
- [ ] As 3 versões em `src/prototype/archetypes.ts`, com base, raio máximo e `lodgingFactor`.
- [ ] Se o aeroporto de chegada for novo, rota curada em `data/br/airport-routes.json`, com fonte e confiança.

## 2. Dados
- [ ] Importações:
  - [ ] `npm run data:import -- --dest=<id>`;
  - [ ] revisar avisos de bairro novo em `neighborhood-regions.json`.
- [ ] Segunda fonte:
  - [ ] `npm run data:overture -- --dest=<id>`;
  - [ ] `npm run data:foursquare`, que confirma, tira os fechados e lista as casas noturnas.
- [ ] Rascunhos e revisão:
  - [ ] `data:enrich:prepare`, depois lotes, depois `data:enrich:apply`;
  - [ ] revisão do `travel-critic`, com `data:review:apply`.
- [ ] Fotos: `npm run data:photos -- --dest=<id>`, conferindo à mão as dos pontos dos guias.
- [ ] Conhecimento local: `local-facts.ts` e avisos de época em `src/prototype/notices.ts` (taxas, Réveillon, Carnaval, estradas), com fonte e `validUntil`.
- [ ] Pela curadoria, só o que tiver fonte: casas noturnas, passeios de barco e praias com estrutura.
- [ ] **Comércio que dá sabor ao roteiro (padrão desde 05/12/2026):** cafés, padarias e confeitarias, cafés coloniais, cervejarias e choperias, sorveterias e a cozinha típica da cidade (alemã no Vale, frutos do mar no litoral, truta e fondue na serra). Conferir no OSM, no Overture e no Foursquare os mais conhecidos da cidade; o que existir entra em rascunho e revisão, e o que não existir em nenhuma fonte vira pendência (corrigir no OSM), nunca invenção. Conferir no teste de fumaça que almoço e jantar trazem a cozinha típica, não só pizzaria.
  - **Cafés coloniais e cervejarias (06/12/2026):** gravar `data/<dir>/experiences.json` (schema `ExperiencesFile`): cada item com `id` do candidato ou do Overture, `type` (`colonial_cafe` ou `brewery`), `visit` (`true` se há visita guiada ou degustação com fonte, `false` se é só bar, `null` se não confirmado; sempre `null` em café colonial) e a fonte. Sem nenhum na cidade, `{"none": "<motivo>"}`. O `experiences.test.ts` falha se o arquivo faltar. Depois, `npm run data:runtime`.
  - **Baladas e vinícolas (06/12/2026):** no mesmo arquivo, `type` `nightclub` (casa aberta no ano, com página lida; `months` quando só abre na temporada; `fsq_id` se ela só existe na lista `nightlife` do Foursquare) e `winery` (`visit: true` só com degustação ou visita com fonte; loja de vinho não entra). Nunca afirmar idade mínima sem fonte. Conferir se alguma casa citada nos guias fechou.
- [ ] `npm run data:runtime` e `npm run data:validate`.

## 3. Reservas e afiliados
- [ ] **Aluguel de carro:**
  - [ ] se o aeroporto de chegada for novo, gerar no gerador de links da Travelpayouts o link da página do aeroporto na QEEQ e pôr em `QEEQ_LINKS` (`src/prototype/affiliates.ts`);
  - [ ] pôr a página do aeroporto na Rentcars em `CAR_PAGES` (`src/prototype/booking.ts`);
  - [ ] o teste `booking.test.ts` falha enquanto faltar.
- [ ] Hospedagem: `hostelworldCity` no destino, se houver hostels.
- [ ] Ônibus: conferir se o slug da cidade abre na ClickBus e na Buser.
- [ ] Passeios: ver o que a Civitatis vende na cidade.

## 4. Conteúdo e SEO
- [ ] Guias da cidade com o `copywriter` e fatos conferidos pelo `travel-critic`:
  - [ ] no máximo 3 guias novos por semana, em fila por `publicadoEm`;
  - [ ] o hub entra sozinho a partir de 5 guias (`HUB_MIN_PAGES`).
- [ ] Página "N dias" com o bloco `roteiro`.
- [ ] Links internos: rodapé, `/destinos` e "Mais guias de {cidade}".
- [ ] Depois do deploy: `npm run seo:snapshot` e conferir o sitemap.

## 5. Espanhol
- [ ] Rótulos das regiões e textos novos em pt e es.
- [ ] `i18n.test.ts` passando.

## 6. Validação
- [ ] `npm test`, `npm run typecheck` e `npm run data:validate`.
- [ ] **10 perfis novos por cidade (padrão desde 05/12/2026):** totalmente diferentes entre si (família com bebê, idosos, casal, amigos, orçamento curto, sem carro, pet, mobilidade, estrangeiro, épocas diferentes), escritos por um agente que não vê as regras do motor, em `src/prototype/__fixtures__/trip-personas.json`; rodar `npm run eval:trips`.
- [ ] Com o resultado, chamar já os agentes responsáveis (`travel-critic` sempre; `product-critic` e `ux-critic` quando a falha for de jornada ou tela) para sugerir melhorias, e implementar as que forem claras sem esperar pedido; o que depender de decisão vira pergunta.
- [ ] `npm run qa:layout` e `npm run qa:journey`.
- [ ] Revisores: `travel-critic` (roteiros), `ux-critic` (prints) e `seo-critic` (guias).
- [ ] Atualizar `docs/CONTEXTO.md` e o escopo no `CLAUDE.md`.
