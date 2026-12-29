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
  - [ ] `npm run data:foursquare`, que confirma, tira os fechados e lista as casas noturnas. Se a cidade estiver fora da área em cache, ele consulta de novo sozinho (precisa do `HF_TOKEN`).
- [ ] Rascunhos e revisão:
  - [ ] `data:enrich:prepare` (depois do Foursquare), depois lotes, depois `data:enrich:apply`. Teto por cidade: 120 restaurantes e 40 bares, com pelo menos 15 e 4 em volta de cada base;
  - [ ] `npm run -s data:review:plan -- --dest=<id>` lista o que revisar: tudo em praias, trilhas e atrações; em restaurantes e bares, os sinalizados e uma amostra de 15%. Se a amostra passar de 10% de erro, o `data:review:check` exige todos;
  - [ ] revisão do `travel-critic`, com `data:review:apply`.
- [ ] Reputação (`docs/desenho-reputacao.md`): conferir os lugares mais recomendados em `data/<id>/reputation.json`, com fonte, e tirar fechados e repetidos por `closed-overrides.json`.
- [ ] Passeios pagos (`docs/desenho-passeios-pagos.md`): `data/<id>/tours.json`, com ponto de saída e fonte.
- [ ] Fotos: `npm run data:photos -- --dest=<id>`, conferindo à mão as dos pontos dos guias.
- [ ] Conhecimento local: `local-facts.ts` e avisos de época em `src/prototype/notices.ts` (taxas, Réveillon, Carnaval, estradas), com fonte e `validUntil`.
- [ ] Pela curadoria, só o que tiver fonte: casas noturnas, passeios de barco e praias com estrutura.
- [ ] **Comércio que dá sabor ao roteiro (padrão desde 05/12/2026):** cafés, padarias e confeitarias, cafés coloniais, cervejarias e choperias, sorveterias e a cozinha típica da cidade (alemã no Vale, frutos do mar no litoral, truta e fondue na serra). Conferir no OSM, no Overture e no Foursquare os mais conhecidos da cidade; o que existir entra em rascunho e revisão, e o que não existir em nenhuma fonte vira pendência (corrigir no OSM), nunca invenção. Conferir no teste de fumaça que almoço e jantar trazem a cozinha típica, não só pizzaria.
  - **Como cada tipo entra (conferido no código em 07/12/2026):**
    - **Cafés:**
      - vêm do OSM (`amenity=cafe`, junto com os restaurantes em `overpass.ts`, pelo `data:import`) e do Overture (`cafe` e `coffee_shop`);
      - o Overture só vale com confiança de 0,8 ou mais e se o `data:foursquare` confirmar;
      - o motor usa café como lanche (`isCafe`) e nunca como almoço ou jantar.
    - **Padarias, confeitarias e docerias:**
      - o OSM não importa `shop=bakery`;
      - no Overture e no Foursquare, o filtro `SWEETS` (`overture.ts`) as deixa só na busca ("＋ Adicionar", marca "· Foursquare"), para nunca virarem refeição (lição do "Mio Sorvete" no jantar);
      - **para o motor recomendar uma padaria, ela precisa de curadoria**. Hoje não existe um `type` para isso em `experiences.json`: criar o tipo, o schema e a regra no motor antes.
    - **Sorveterias e açaí:**
      - Overture confirmado pelo Foursquare (`SWEET_SHOP` em `runtime.ts`);
      - viram a dica "sorvete por perto" nos dias de praia de novembro a março, a até 1,2 km.
    - **Cervejarias, cafés coloniais, vinícolas e baladas:** só por `experiences.json`, como descrito abaixo.
      - **"Incluir" (07/12/2026):** o chip de cada tipo só aparece no Personalizar se a cidade tiver pelo menos 1 item curado do tipo (`includeOptions`). Cervejaria precisa de `visit: true`.
      - Cidade sem curadoria fica sem o chip, e o motor nunca inventa.
    - **Conferir no fim:**
      - `grep -o '"roteirosc:experience":"[a-z_]*"' src/prototype/runtime/<id>.json | sort | uniq -c`;
      - contar os cafés no runtime;
      - abrir um roteiro de 4 dias para ver se a tarde de café ou degustação aparece.
  - **Cafés coloniais e cervejarias (06/12/2026):** gravar `data/<dir>/experiences.json` (schema `ExperiencesFile`): cada item com `id` do candidato ou do Overture, `type` (`colonial_cafe` ou `brewery`), `visit` (`true` se há visita guiada ou degustação com fonte, `false` se é só bar, `null` se não confirmado; sempre `null` em café colonial) e a fonte. Sem nenhum na cidade, `{"none": "<motivo>"}`. O `experiences.test.ts` falha se o arquivo faltar. Depois, `npm run data:runtime`.
  - **Baladas e vinícolas (06/12/2026):** no mesmo arquivo, `type` `nightclub` (casa aberta no ano, com página lida; `months` quando só abre na temporada; `fsq_id` se ela só existe na lista `nightlife` do Foursquare) e `winery` (`visit: true` só com degustação ou visita com fonte; loja de vinho não entra). Nunca afirmar idade mínima sem fonte. Conferir se alguma casa citada nos guias fechou.
- [ ] **Clima mensal (07/12/2026):** o `data:runtime` grava em `RUNTIME_CLIMATE` (manifesto) a chuva, o mar e a máxima de cada mês. Isso alimenta as sugestões da caixa de datas ("Prefiro menos chuva", "mar a X °C") e o "Me recomende".
  - Conferir que a cidade tem `climate.json` completo.
  - Mar `null` só fora do litoral.
- [ ] **Gestante e "Me recomende":** pôr a cidade nova em `choose-destination.ts` (pontos por interesse, carro, mar calmo) e o motivo em `recommend.city` (pt e es). `recommend.ts` está congelado. Hoje, gestante, criança pequena ou mar calmo levam a Bombinhas. Se a cidade tiver enseadas calmas melhores, discutir com o `travel-critic`.
- [ ] `npm run data:runtime` e `npm run data:validate`.

## 3. Reservas e afiliados
- [ ] **Aluguel de carro:**
  - [ ] se o aeroporto de chegada for novo, gerar no gerador de links da Travelpayouts o link da página do aeroporto na QEEQ e pôr em `PAGE_LINKS` (`src/prototype/affiliates.ts`);
  - [ ] pôr a página do aeroporto na Rentcars em `CAR_PAGES` (`src/prototype/booking.ts`);
  - [ ] o teste `booking.test.ts` falha enquanto faltar.
- [ ] Hospedagem: `hostelworldCity` no destino, se houver hostels.
- [ ] Ônibus: conferir se o slug da cidade abre na ClickBus e na Buser.
  - [ ] DeÔnibus: `npm run data:deonibus` e depois `npm run data:deonibus:check`. O botão só aparece em trecho que existe no site; sem linha direta, a viagem vira duas passagens.
- [ ] Passeios: ver o que a Civitatis vende na cidade.

## 4. Conteúdo e SEO
- [ ] Guias da cidade com o `copywriter` e fatos conferidos pelo `travel-critic`:
  - [ ] no máximo 5 guias novos por semana e um de cada tema, em fila por `publicadoEm` (regra em `seo.test.ts`);
  - [ ] o hub entra sozinho a partir de 5 guias (`HUB_MIN_PAGES`).
- [ ] Página "N dias" com o bloco `roteiro`.
- [ ] Links internos: rodapé, `/destinos` e "Mais guias de {cidade}".
- [ ] Depois do deploy: `npm run seo:snapshot` e conferir o sitemap.

## 5. Espanhol
- [ ] Rótulos das regiões e textos novos em pt e es.
- [ ] Motivos, descrições, cozinhas curadas e nomes de passeio em espanhol (16/12/2026): `npm run data:es -- plan --dest=<id>`, traduzir `.cache/es/<id>.todo.json` para `.cache/es/<id>.done.json` (rioplatense, mesmos fatos, nomes próprios como estão), `npm run data:es -- apply --dest=<id>` e `npm run data:runtime`. Rodar de novo sempre que um rascunho mudar.
- [ ] `i18n.test.ts` passando.

## 6. Validação
- [ ] `npm test`, `npm run typecheck` e `npm run data:validate`.
- [ ] **10 perfis novos por cidade (padrão desde 05/12/2026):** totalmente diferentes entre si (família com bebê, idosos, casal, amigos, orçamento curto, sem carro, pet, mobilidade, estrangeiro, épocas diferentes), escritos por um agente que não vê as regras do motor, em `src/prototype/__fixtures__/trip-personas.json`; rodar `npm run eval:trips`.
- [ ] Com o resultado, chamar já os agentes responsáveis (`travel-critic` sempre; `product-critic` e `ux-critic` quando a falha for de jornada ou tela) para sugerir melhorias, e implementar as que forem claras sem esperar pedido; o que depender de decisão vira pergunta.
- [ ] `npm run qa:layout` e `npm run qa:journey`.
- [ ] Revisores: `travel-critic` (roteiros), `ux-critic` (prints) e `seo-critic` (guias).
- [ ] Atualizar `docs/CONTEXTO.md` e o escopo no `CLAUDE.md`.
