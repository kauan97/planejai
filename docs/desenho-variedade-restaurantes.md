# Desenho: restaurantes menos repetidos

13/12/2026. **Status: proposta, espera o ok do tech lead.** Item 9 do [plano](plano-melhorias-2026-12.md).

## Problema

O motor sempre pega o restaurante de maior nota perto do programa. Como a nota depende mais de dados preenchidos e distância do que do gosto, viagens parecidas recebem os mesmos lugares: em Bombinhas, 2 restaurantes aparecem nos 11 perfis de teste. Quem compara com um amigo vê o mesmo roteiro, e poucos negócios ficam com todas as indicações.

## Proposta

1. **Sorteio estável entre quase iguais.** O motor monta a lista como hoje. Entre os que ficam a até uma margem do primeiro, escolhe um por um número calculado da própria viagem. A mesma viagem dá sempre o mesmo roteiro.
2. **O número sai do que não muda no Personalizar:** cidade, origem, dias, mês e quem vai. Assim, mudar o ritmo ou o orçamento não embaralha todos os jantares.
3. **O que continua valendo mais:** comida pedida ou evitada, restrições, distância, horário e o prato típico da cidade. O sorteio nunca traz um lugar que perderia por esses motivos.
4. **"Trocar" não muda:** as opções são as mesmas de hoje, com o escolhido na frente.

## Links antigos

Os roteiros novos levam `var=1` no endereço. Sem essa marca, o motor decide como hoje, e links e viagens salvas abrem o mesmo roteiro de antes. Os roteiros dos guias também ficam sem a marca, para não mudar página já indexada.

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
