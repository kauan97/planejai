# Desenho: São Joaquim e Bom Jardim da Serra dentro de `urubici`

Escrito em 12/12/2026. **Status: aprovado pelo tech lead e implementado no branch `serra-catarinense` (12/12/2026), sem deploy.** O que saiu diferente do desenho está na seção 0. Plano geral em [plano-expansao-2027.md](plano-expansao-2027.md).

## 0. O que foi construído diferente do desenho

- **`zones` no lugar de `maxBaseMinutes`:** grupos de regiões por onde um dia comum pode passar. O que o motor escolhe sozinho não sai do grupo da hospedagem.
- **Regiões:** `sao-joaquim`, `perico` e `bom-jardim`; `rio-do-rastro` continuou separada, para não mudar os roteiros antigos. Pericó fica a 54 min das duas cidades, então só entra por pedido.
- **`town` por região:** título, busca de hospedagem e busca de avaliações usam o município certo (sem isso, o Booking procurava "São Joaquim, Urubici").
- **"Vinhos e frio" só aparece quando se sustenta** (`offered` em `archetypes.ts`): adultos, de carro, de 3 a 5 dias, fora do Luxo e com sinal (vinícola, gastronomia, lua de mel ou pedido). Na primeira montagem ela aparecia para todo mundo, com dias só de almoço, e tirava uma versão boa de Urubici.
- **`wineBases`:** uma vinícola por dia livre do meio, inclusive no dia leve.
- **Rio do Rastro sozinho no roteiro (`autoFrom`) a partir de 4 dias, só para quem dorme em São Joaquim.** Para quem dorme em Urubici, continua só como oferta.
- **Sem bate-volta São Joaquim ↔ Urubici:** os limites de dias da versão tornaram isso desnecessário. A vinícola de quem dorme em Urubici continua sendo a Thera.
- **Nome no formulário:** direto em `Planner.tsx`, sem o campo `pickerName`.

## 1. O que os dados mostram

Consulta ao OSM e ao OSRM em 12/12/2026, antes de qualquer importação:

| | São Joaquim | Bom Jardim da Serra |
|---|---|---|
| Relação OSM / IBGE | 296551 / 4216503 | 296777 / 4202503 |
| Restaurantes com nome | cerca de 8 | cerca de 12 |
| Vinícolas | 7, nos arredores e no caminho de Urubici | nenhuma |
| Hospedagens | poucas | a maioria das pousadas |

| Carro, sem trânsito | São Joaquim | Bom Jardim | Mirante do Rio do Rastro |
|---|---|---|---|
| **Urubici** | 60 min | 71 min | 82 min |
| **São Joaquim** | – | 44 min | 55 min |
| **Bom Jardim** | 44 min | – | 13 min |

- **São Joaquim sustenta uma base, mas com folga pequena.** O Overture deve trazer mais restaurantes, como trouxe nas outras cidades. Urubici inteira tem só 16 no OSM, então a meta de 15 por base do plano era irreal: passa a **8 revisados por base**.
- **Vinícola é o que falta em Urubici** (uma com degustação confirmada) e o que São Joaquim tem. O OSM prova que elas existem, não que recebem visita: cada uma precisa de fonte.

## 2. Configuração (`destinations.ts`)

- `id`, `dataDir`, URL e `name` continuam `urubici`/"Urubici". Campo novo e opcional `pickerName: { pt, es }`, "Serra Catarinense", usado só no formulário e no "Me recomende", com a dica "Urubici, São Joaquim e Bom Jardim".
- `osmRelation`: lista com Urubici (primeiro, para manter os slugs), São Joaquim e Bom Jardim.
- `ibge`, `searchTowns`, `searchBox` e `bounds` crescem para os três municípios.
- Regiões novas: `sao-joaquim`, `vinicolas` (entre Urubici e São Joaquim) e `bom-jardim`, que absorve `rio-do-rastro`.
- Apelidos: "são joaquim", "bom jardim da serra", "serra do rio do rastro".

## 3. Versões (`archetypes.ts`)

**Uma quarta versão, "Vinhos e frio", com base em São Joaquim.** O motor já ordena as versões pelo perfil e mostra três, então nada sai. Pontua para casal, lua de mel, vinícola em "Incluir" e inverno; com criança ou gestante, as outras passam na frente.

Bom Jardim **não** vira base agora: fica a 13 min do mirante, mas longe de todo o resto.

## 4. Motor: duas mudanças

1. **Dia de preenchimento não pode cruzar a serra.** Hoje, quando faltam regiões vizinhas, o motor tenta todas as outras (`engine.ts:1241`), e um dia comum em Urubici poderia cair em São Joaquim, a 1 h. Campo novo no destino, `maxBaseMinutes`, com os tempos entre regiões vindos do OSRM; região além do limite só entra por pedido ou como bate-volta.
2. **Bate-volta por base.** `dayTrips[].driveMinutes` é fixo em 95 min, certo só para quem dorme em Urubici. Passa a aceitar tempo por base: o Rio do Rastro a partir das duas, São Joaquim com vinícola a partir de Urubici e as cachoeiras de Urubici a partir de São Joaquim.

Regras que valem para os dois: volta com luz, nada de pôr do sol em mirante distante, aviso de gelo e neblina. Destino que não usa os campos novos se comporta como hoje.

## 5. Testes

- Nenhum slug atual de Urubici muda depois da importação.
- Nenhum dia comum a mais de 40 min da base, nas 4 versões, de 3 a 7 dias, em janeiro e julho.
- Rio do Rastro com o tempo certo a partir de cada base.
- Nenhum jantar vazio em "Vinhos e frio".
- Nenhuma degustação com criança ou gestante.
- Links antigos de Urubici abrem o mesmo roteiro, salvo onde o dado novo for pedido.
- As outras 5 cidades: roteiros idênticos antes e depois.

## 6. Ordem de execução

1. Configuração e importação com a versão nova desligada. **Ponto de parada:** com menos de 8 restaurantes aproveitáveis em São Joaquim, ela vira bate-volta, sem base.
2. Rascunhos, revisão do `travel-critic` e vinícolas com fonte.
3. Motor e testes.
4. Versão nova ligada, 10 perfis, `/revisao`.
5. Guias, conforme a indexação.

**Dependência:** a etapa 1 precisa do `HF_TOKEN` (Foursquare) no `.env.local`, que não existe neste PC.

**Atenção:** o deploy diário publica a `main` inteira. Todo este trabalho fica em branch até a etapa 4 passar.

## 7. Decisões

1. Quarta versão em vez de trocar uma das três? Recomendado: sim.
2. Bom Jardim só como bate-volta, sem base? Recomendado: sim.
