# Desenho: restaurantes menos repetidos

> **13/12/2026:** a marca `var` foi removida. O app não foi lançado, então todos os roteiros usam estas regras.

13/12/2026. **Status: aprovado e feito em 13/12, ainda fora do ar.** Item 9 do [plano](plano-melhorias-2026-12.md).

## Problema

O motor sempre pega o restaurante de maior nota perto do programa. Como a nota depende mais de dados preenchidos e distância do que do gosto, viagens parecidas recebem os mesmos lugares: em Bombinhas, 2 restaurantes aparecem nos 11 perfis de teste. Quem compara com um amigo vê o mesmo roteiro, e poucos negócios ficam com todas as indicações.

## Proposta

1. **Sorteio estável entre quase iguais.** O motor monta a lista como hoje. Entre os que ficam a até uma margem do primeiro, escolhe um por um número calculado da própria viagem. A mesma viagem dá sempre o mesmo roteiro.
2. **O número sai do que não muda no Personalizar:** cidade, origem, dias, mês e quem vai. Assim, mudar o ritmo ou o orçamento não embaralha todos os jantares.
3. **O que continua valendo mais:** comida pedida ou evitada, restrições, distância, horário e o prato típico da cidade. O sorteio nunca traz um lugar que perderia por esses motivos.
4. **"Trocar" não muda:** as opções são as mesmas de hoje, com o escolhido na frente.

## Links antigos

Os roteiros novos levam `var=1` no endereço. Sem essa marca, o motor decide como hoje, e links e viagens salvas abrem o mesmo roteiro de antes. Os roteiros dos guias usam as regras novas desde 13/12/2026, sem o sorteio nem o limite do prato típico (`noDraw`).

## Como validar

- Primeiro calibrar a margem nos 80 perfis: a menor que deixe todo restaurante em até 60% dos perfis da cidade.
- `eval:trips` sem piora e distância média até o restaurante no máximo 10% maior.
- Teste: mesmo link, mesmo roteiro; link sem `var` igual ao de antes.
- `travel-critic` lê 2 roteiros por cidade.

## Riscos

- **Cidade pequena:** Urubici tem 57 restaurantes e pode não chegar a 60% sem ir longe. Nesse caso, vale a distância, e o limite da cidade fica registrado.
- **Lugar com menos dados aparece mais.** A margem só inclui quem já passa no filtro de hoje (duas fontes ou curadoria).

## Arquivos

`engine.ts` (escolha das refeições), `params.ts`, `trip.ts` e `query.ts` (a marca `var`) e os testes. Sem dado novo e sem mudança de tela.

## Resultado (13/12/2026)

Margem de 3 pontos, com no máximo 1,5 km a mais em linha reta (`DRAW_MARGIN` e `DRAW_EXTRA_KM` em `engine.ts`).

| Cidade | Mesma viagem saindo de 20 cidades: roteiros diferentes | Restaurantes usados nos 80 perfis | O mais repetido |
|---|---|---|---|
| Florianópolis | 3 → 20 | 73 → 101 | 50% → 44% |
| Balneário Camboriú | 3 → 20 | 32 → 50 | 73% → 64% |
| Bombinhas | 2 → 20 | 29 → 47 | 100% → 82% |
| Urubici | 2 → 20 | 22 → 28 | 75% → 75% |
| Blumenau | 3 → 20 | 24 → 25 | 80% → 80% |
| Garopaba | 2 → 20 | 31 → 33 | 80% → 90% |

- **A meta de 60% só foi atingida em Florianópolis.** Nas outras, o que se repete é quase sempre a casa do prato típico, que o sorteio respeita por regra. Margem maior (4 e 5) não resolveu. Para baixar mais, é preciso curar mais casas de prato típico, sobretudo em Garopaba e Blumenau.
- **Garopaba, 13/12 (item 14):** com 6 casas curadas, o mais repetido caiu de 71% para 60% (270 roteiros, medição própria, não comparável com a tabela acima).
- Distância média até a refeição: 3,72 → 3,81 km (+2%).
- `eval:trips`: só o p52 falha, como antes, mas o custo dele subiu de R$ 9.430 para R$ 9.570 (teto de R$ 9.000).

**Da revisão do `travel-critic`, feito junto e só nos roteiros com `var=1`** (`misfit` em `engine.ts`): perdem pontos no jantar a lanchonete, a padaria, o cachorro-quente e o lugar que o rascunho só indica de dia; e a segunda casa da mesma marca na viagem. Nos 80 perfis, jantar em lugar desse tipo foi de 6 para 0.

**Feito em seguida (13/12):** a faixa de preço segue a casa (`mealCategory`), em todos os roteiros, e no dia mais leve o almoço fica perto da praia da manhã (só com `var=1`). Os jantares longe do último passeio são a volta para perto da hospedagem.
