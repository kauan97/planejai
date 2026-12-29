# Desenho: o preço é da casa, não da viagem

28/12/2026. **Status:** opção A aprovada em 29/12/2026. **Etapa 1 pronta** (o que mudou em relação ao plano está na seção 10); etapas 2 e 3 não começaram.

## 1. O que está errado hoje

O mesmo restaurante muda de preço conforme a categoria da viagem. `mealCategory` (`engine.ts`) pega a faixa da categoria escolhida e só a limita ao que o rascunho da casa permite.

| Casa | Econômico | Conforto | Luxo |
| --- | --- | --- | --- |
| Tasca dos Açores (Garopaba) | R$ 40–70 | R$ 80–140 | R$ 175–300 |
| Concha das Ostras (Bombinhas) | R$ 40–70 | R$ 80–140 | R$ 175–300 |
| Choperia Alemão Batata (Blumenau) | R$ 35–60 | R$ 70–120 | R$ 70–120 |

Medição de 28/12: 648 viagens simuladas (108 por cidade), 5.268 refeições.

- **95% das refeições** caem em casas cujo preço muda com a categoria.
- O erro engana. O Refúgio do Pescador (Garopaba) publica pratos principais de R$ 128 a R$ 138, e na viagem econômica mostramos R$ 40–70 por pessoa.
- As faixas de `prices.ts` não têm fonte. A tela diz "estimativa", mas o número parece ser daquela casa.

## 2. Existe preço público?

Pouco. Isso define o desenho.

- **Site próprio:** dos 170 restaurantes aprovados na reputação com endereço na web, 18 deram sinal de preço na leitura automática. Dos que abri, dois eram alarme falso (recarga de cartão, PDF só com contato). Essas 18 casas somam no máximo **6% das refeições**, e nenhuma fica em Bombinhas ou Urubici.
- **Ainda possível com leitura caso a caso:** 43 têm link de cardápio sem preço no HTML (muitos carregam por JavaScript) e 32 apontam para rede social ou WhatsApp. Outros 56 não mostram cardápio e 21 não responderam.
- **Busca na web:** em 5 casas conhecidas, só 2 tinham algum valor, sempre em site de terceiros e sem data clara.

**Conclusão:** a fonte vai cobrir a minoria. O ganho maior vem de corrigir a regra; o preço com fonte melhora aos poucos.

## 3. Regra nova

1. **Um preço por casa.** Igual em qualquer viagem, na tela e no PDF. A página pública do lugar continua sem faixa: ela só mostra preço quando o lugar é grátis (`PlaceView.tsx`).
2. **A categoria só influencia a escolha da casa,** nunca o preço dela.
3. **Com fonte:** mostra a faixa, a origem e o mês.
4. **Sem fonte:** faixa fixa pelo nível da casa, marcada como estimativa.

Faixas sem fonte, por pessoa, ainda multiplicadas pelo fator da cozinha (`cuisineFactor`):

| Nível da casa (do rascunho revisado) | Faixa | Casas usadas na medição |
| --- | --- | --- |
| Só econômico, ou lanchonete | R$ 35–60 | 6 |
| Econômico e conforto, ou sem rascunho | R$ 50–90 | 341 |
| Os três níveis | R$ 50–120 | 9 |
| Só conforto | R$ 70–120 | 3 |
| Conforto e luxo | R$ 100–180 | 21 |
| Só luxo | R$ 150–280 | 0 |

- São faixas nossas, sem fonte, como as de hoje. Para calibrar, há pesquisas de 2024 com a média em Florianópolis: R$ 62,54 a refeição completa (ABBT) e R$ 163,28 à la carte (Ticket). Li esses valores só no resumo da busca; confiro as páginas originais antes de usar.
- 218 das 380 casas não têm rascunho e ficam todas na faixa do meio. É menos preciso, mas não finge saber.
- **Bar:** mesmo problema, mesma solução. Uma faixa só, R$ 40–80.

## 4. Dado novo: `data/<destino>/meal-prices.json`

```ts
MealPrice = {
  id: Slug,
  range: MoneyRange,              // por pessoa, em R$
  basis: "main_dish" | "fixed_price", // prato principal, ou rodízio/bufê/sequência
  sources: Source[],              // ao menos 1, com URL ou "informado pelo estabelecimento"
  measured_at: IsoDate,
}
```

- **Como se mede:** do prato principal mais barato ao mais caro, sem os extremos (10% de cada ponta). Prato para dois é dividido por dois. Bebida, entrada e sobremesa ficam fora, e a tela diz isso.
- **Fontes aceitas:** cardápio da própria casa (site, PDF, plataforma de pedidos dela) ou cadastro do negócio.
- **Fontes recusadas:** faixa ou cifrão de site de avaliação, blog, preço de festa (Oktoberfest) e cardápio de delivery com preço diferente do salão, quando a página avisar.
- **Validade:** 12 meses. Vencido, volta sozinho para a estimativa. O `data:validate` lista o que vence em 90 dias.

`prices.json` continua para preços por cidade (`PriceReference`); não serve aqui porque não aponta para uma casa.

## 5. Efeito no orçamento

- `itineraryCosts` não muda de fórmula: a base diária segue a categoria e cada refeição planejada entra com o preço da casa.
- **O total muda.** Na casa mais comum (econômico e conforto), o meio da faixa vai de R$ 47 para R$ 70 na viagem econômica e de R$ 95 para R$ 70 na de conforto. Para um casal em 5 dias, isso dá cerca de R$ 350 a mais no econômico e R$ 400 a menos no conforto.
- Algumas viagens econômicas vão passar de "cabe" para "apertado". É o correto, mas o motor precisa reagir: em mochileiro, econômico ou orçamento apertado, a casa mais barata ganha pontos na escolha. Hoje a categoria quase não pesa quando a casa não tem rascunho.
- `costsFor`, que decide a categoria e o piso, continua com a base diária. Se a diferença entre ele e o roteiro pronto crescer, ajusto a base diária, não o preço da casa.

## 6. Na tela e no PDF

- Com fonte: "R$ 128–138 por pessoa", e no toque: "Prato principal, sem bebida. Cardápio da casa, dez/2026."
- Sem fonte: "R$ 50–90 por pessoa (estimativa)", como hoje.
- Nenhum bloco novo. Textos em pt e es.
- **SEO:** nenhuma página pública muda; a do lugar não mostra faixa de restaurante.

## 7. Caminhos

| Opção | A favor | Contra |
| --- | --- | --- |
| **A. Regra nova já, fonte aos poucos (recomendo)** | Corrige os 95% de uma vez; a pesquisa não trava a entrega | A maioria continua como estimativa |
| B. Só a regra, sem arquivo de preços | Menor | Nunca sai da estimativa |
| C. Esconder o preço da casa sem fonte | Mais fiel à regra de não inventar | Some o preço de mais de 90% das refeições, e o orçamento perde o detalhe |

**Etapas da opção A:**

1. **Regra** (seções 3, 5 e 6), com o arquivo já aceito e as casas cujo cardápio já localizei.
2. **Pesquisa por uso:** 66 casas cobrem 50% das refeições e 159 cobrem 80%. Começo pelas 66, abrindo o cardápio de cada uma, sem ferramenta paga.
3. **Cadastro de negócios:** campo opcional "faixa de preço do prato principal". Fica para um pedido separado, porque mexe no formulário.

## 8. Arquivos da etapa 1

- `src/data/schemas.ts`: `MealPrice` e o arquivo na lista de validação.
- `data/<destino>/meal-prices.json` nas 6 cidades e a geração do `data:runtime`.
- `src/prototype/engine.ts`: `mealCategory` vira `mealRange(p, today)`, sem a categoria da viagem; `placePrice` e a pontuação da casa barata.
- `src/prototype/prices.ts`: faixas por nível.
- `ItineraryView.tsx` (tela e PDF) e os dois dicionários.

## 9. Testes e medida

- A mesma casa tem a mesma faixa nas quatro categorias, em todas as cidades.
- Preço com fonte vence a estimativa; vencido volta para ela.
- Schema recusa preço sem fonte, sem data ou com mínimo maior que o máximo.
- Viagem econômica escolhe, em média, casas mais baratas que a de conforto.
- `eval:trips` e `eval:personas` antes e depois, mais quantas viagens mudam entre `fits`, `tight` e `over`.
- `/revisao` com `travel-critic` e `ux-critic`.

**Metas:** 0% das refeições mudando de preço com a categoria (hoje, 95%) e, depois da etapa 2, 25% das refeições com fonte (hoje, 0%). Os 25% são um palpite: reviso depois das primeiras 20 casas.

## 10. Etapa 1: o que foi feito (29/12/2026)

- **8 casas com cardápio próprio lido:** Koi Sushi (BC); Green Life, Artesano, Caprese, Galeto da Mamma e Il Caravaggio (Florianópolis); Sushi Yuzu (Blumenau); Refúgio do Pescador (Garopaba). Bombinhas e Urubici seguem só com estimativa.
- **Leituras com critério próprio:** no Sushi Yuzu, combinados com número de pessoas declarado, divididos por ele; no Refúgio do Pescador, os grelhados de R$ 254 a R$ 378 ficaram fora.
- **Peso da casa barata maior que o previsto:** em viagem barata, até 8 pontos a favor da casa barata e até 10 contra a cara. Cozinha típica da cidade não puxa casa cara nesse caso.
- **Base diária recalibrada** (`mealsPerPersonDay`): 100, 120, 170 e 240 (antes 50, 90, 180 e 420), para o cartão da sugestão bater com o roteiro. Um teste mantém os dois entre 0,85 e 1,12 nas viagens baratas. No luxo, o cartão ainda fica em 0,78 do roteiro.
- **Medido em 108 viagens com orçamento:** cartão que cabe com roteiro que estoura caiu de 2 para 0.
- **`eval:trips` estrito:** p03 passou a caber; p11 (+4%), p25 (+9%), p29 (+9%) e p43 (+7%) passam do teto do perfil. Em p25, p29 e p43 a tela oferece a versão gastando menos. O critério não foi afrouxado.
- **Falta:** viagem de luxo ainda recebe muitas casas comuns (média de R$ 84 por refeição).
