# Checklist: nova cidade no Roteiro SC

Criado em 04/12/2026 a pedido do tech lead. Rodar inteiro a cada destino novo em `src/data/destinations.ts`. O Claude lembra este checklist sempre que uma cidade nova entrar.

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
- [ ] `npm run eval:trips` com perfis da cidade nova.
- [ ] `npm run qa:layout` e `npm run qa:journey`.
- [ ] Revisores: `travel-critic` (roteiros), `ux-critic` (prints) e `seo-critic` (guias).
- [ ] Atualizar `docs/CONTEXTO.md` e o escopo no `CLAUDE.md`.
