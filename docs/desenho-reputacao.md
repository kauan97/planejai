# Desenho: só recomendar lugar conferido

**Aprovado pelo tech lead e aplicado em 13/12/2026**, com uma mudança: lugar sem evidência continua no roteiro, com pontuação menor. Não há filtro por cidade.

## Como ficou

| Estado | O que é | Motor |
|---|---|---|
| `ok` | aberto e bem recebido numa fonte pública lida | +3 pontos (`REPUTATION_POINTS`); no sorteio, nunca é trocado por um sem conferência |
| `weak` / `none` | existe, mas sem prova de boa recepção / sem fonte | sem bônus |
| `avoid` | reputação irregular na fonte | só à mão |

- **Paisagem não ganha pontos:** praia, trilha, mirante, pico e cachoeira ficam fora da regra. Na primeira versão os mirantes conferidos tomavam os outros passeios (Mirante de Mariscal foi de 59% para 84% das viagens).
- **Por que 3 e não 4:** com 4, a cobertura sobe no máximo 4 pontos por cidade e menos casas aparecem. A distância até as refeições quase não muda com o bônus.
- **Dados:** `data/<destino>/reputation.json` guarda decisão, motivo nosso, fonte e data, nunca a nota. Fechado, repetido ou no lugar errado vai em `closed-overrides.json`.
- **Nota do Google:** quando aparece na busca, pesa mais para quem confere. Não é guardada nem exibida.
- **Sites mortos:** `data/<destino>/dead-sites.json`, 284 links fora da tela (o domínio não existe em dois serviços de DNS).

## Antes e depois

672 viagens simuladas por cidade, duas versões de cada. O estado dos lugares é o de hoje nas duas colunas.

| Paradas em lugar conferido e bem recebido | Antes | Depois |
|---|---|---|
| Restaurantes e bares | 57% | 86% |
| Atrações | 61% | 65% |
| Hospedagens citadas | 43% | 68% |

| Refeições por cidade | Antes | Depois |
|---|---|---|
| Florianópolis | 21% | 64% |
| Urubici | 79% | 86% |
| Bombinhas | 59% | 94% |
| Balneário Camboriú | 61% | 94% |
| Blumenau | 62% | 90% |
| Garopaba | 61% | 89% |

- **Lugares conferidos:** 1.125. São 612 `ok`, 385 `none`, 127 `weak` e 1 `avoid`.
- **Saíram do app:** 4 fechados de vez, 1 fechado por um tempo e 51 repetidos ou no lugar errado, além de 4 repetidos já marcados que um erro mantinha na tela.
- **Limite:** os fechamentos vêm de listas do Wanderlog, uma fonte só. Foursquare e OSM foram cruzados com os 4.920 lugares e não provaram nenhum outro. Um lugar que fechou sem avisar nenhuma fonte continua no app.

## Segunda rodada (14/12/2026): casas que faltavam

Medido do mesmo jeito, com as mesmas viagens:

| Refeições em lugar conferido | 13/12 | 14/12 |
|---|---|---|
| Florianópolis | 64% | 85% |
| Urubici | 86% | 86% |
| Bombinhas | 94% | 94% |
| Balneário Camboriú | 94% | 95% |
| Blumenau | 90% | 90% |
| Garopaba | 89% | 92% |
| **Média** | 86% | 90% |

- **Por que faltavam:** das 248 casas bem avaliadas que não apareciam, a maioria já estava no Overture ou no Foursquare, mas só em um dos dois. O motor exige duas fontes, então elas ficavam só na busca.
- **Solução:** `data/<destino>/picks.json`. A nossa conferência vale como segunda fonte. Lugar e posição vêm sempre do dado aberto; o arquivo só aponta a casa, limpa o nome e diz o tipo. O `data:validate` exige `ok` em `reputation.json`, e Overture com 0,8 ou mais ou par no Foursquare.
- **Ficaram de fora:** homônimo, bairro que não bate, rede grande, interior de Camboriú e o que deixou dúvida.
- **O que mais pesou em Florianópolis:** dez casas somavam metade do que faltava, quase todas no Sul da ilha. Conferir essas rendeu mais do que incluir novas.

## O que falta

- Concentração: menos casas diferentes aparecem (Florianópolis, de 349 para 207; Al Baleeira, de 24% para 43% das viagens). Só melhora com mais casas conferidas.
- Cerca de 70 casas bem avaliadas sem registro nos dados abertos (Boni's Bar, por exemplo): só entram quando aparecerem no OSM, no Overture ou no Foursquare.
- Validade: reconferir em 12 meses.

## Proposta original

## Situação medida

672 viagens simuladas por cidade, duas versões de cada. "Com ficha" = refeições recomendadas em lugar com ficha editorial nossa.

| Cidade | Restaurantes | Que somam 90% das refeições | Com ficha | Hospedagens |
|---|---|---|---|---|
| Florianópolis | 1.319 | 179 | 42% | 623 |
| Balneário Camboriú | 433 | 88 | 27% | 359 |
| Blumenau | 455 | 67 | 91% | 145 |
| Bombinhas | 134 | 61 | 65% | 197 |
| Garopaba | 121 | 59 | 45% | 286 |
| Urubici | 54 | 15 | 63% | 165 |

- **Nota:** nenhum lugar tem. Google, Tripadvisor e Yelp não deixam guardar a nota; publicar um "sim/não" calculado dela é ambíguo, então não fazemos.
- **Amostra do `travel-critic` (66 dos mais recomendados):** 32 com nota em algum agregador, todas de 3,9 ou mais; 18 só com descrição; 16 sem evidência nenhuma. São indícios de resumos de busca, não notas oficiais.
- **Conclusão:** o risco maior não é recomendar lugar ruim, é recomendar lugar do qual não sabemos nada.

## Regra

Três estados por lugar, só nos dados:

| Estado | O que é | Motor (roteiro e "Trocar") | Busca manual |
|---|---|---|---|
| `ok` | conferido: aberto e com boa reputação em fonte pública | recomenda | aparece |
| `unchecked` | ninguém conferiu | não recomenda | aparece |
| `avoid` | reputação ruim recorrente | não recomenda | aparece, sem rótulo negativo |

- **Vale para** restaurante, bar, balada, degustação, passeio pago e hospedagem citada pelo nome. Praia, mirante, trilha e praça gratuitos não pedem.
- **"Mínimo 3 de 5" vira critério de quem confere,** não número guardado. O registro tem só a decisão, o motivo nosso, a fonte e a data.
- **Evidência mínima:** uma página pública que confirme nome e cidade e mostre recepção boa. Só descrição vale se for guia ou imprensa; diretório com endereço não vale.
- **Validade:** 12 meses; depois volta a `unchecked`.
- **Na tela:** nenhuma nota nossa. Nunca dizer que um negócio é ruim.
- **Fechado, repetido ou lugar errado:** sai de tudo (`closed-overrides.json`, já funciona).

## Arquivos

- `data/<destino>/reputation.json`: `{ id, status, reason, sources[], checked_at }`, com schema Zod em `schemas.ts` e conferência no `validate.ts`.
- `runtime.ts`: leva só o estado (`ok`) para o navegador.
- `engine.ts`: filtro duro nos tipos acima, ligado por cidade (`reputationGate` em `destinations.ts`).
- Teste: com a regra ligada, 100% das paradas dos tipos acima são `ok`.

## Ordem

1. Schema, validação e medição (`npm run eval:reputacao`), com a regra desligada.
2. Conferência por cidade, começando pela menor: Urubici, Garopaba, Bombinhas, Blumenau, BC, Floripa (~470 restaurantes, em lotes).
3. Ligar a regra cidade a cidade, quando os conferidos cobrirem 95% das refeições simuladas. Até lá, o conferido só ganha pontos.
4. Passeios de barco e mergulho, hoje a maior lacuna: Floripa, Bombinhas e Garopaba.
5. Hospedagem: continua por bairro, com a busca do Booking já em nota 7 ou mais; a lista de nomes mapeados só volta quando conferida.

## Lacunas de cobertura apontadas (a confirmar na conferência)

- **Passeios:** escuna em Bombinhas, mergulho no Arvoredo, barco à Ilha do Campeche com operadora, atrações pagas do Parque Mundo Novo e Altos do Corvo Branco em Urubici.
- **Restaurantes ausentes:** Illa e Atrio (Urubici), Restaurante da Ana (Bombinhas), Webers e Rasselbock (Blumenau/Pomerode), Rosa dos Ventos (Garopaba).
- **Só na busca:** Bonomi (Floripa), A Taberna (Urubici), Bistrô do Morro (Bombinhas), Number Seven e Telhadão (BC), Café Benkendorff (Blumenau), Brotô Bistrô (Garopaba).
- **Presentes e quase nunca recomendados:** Artusi, Box 32, Boka's (Floripa), Abendbrothaus e Biergarten (Blumenau), Oceanic Aquarium (BC).
- **Muito recomendados sem evidência:** Restaurante Cascata do Avencal e Zeca's Bar (Urubici), Porto Taquaras e Quarta Estação (BC), Maass (Blumenau), Garomaki (Garopaba), Leka e Fogo & Mar (Floripa).
