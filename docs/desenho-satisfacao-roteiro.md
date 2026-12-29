# Desenho: roteiro que agrada mais (5 pontos)

28/12/2026. **Status:** implementado, revisado e no ar desde 28/12/2026. O tech lead pediu o desenho e autorizou seguir direto para o código.

## 1. O que está errado hoje

De 32 viagens simuladas, avaliadas às cegas: nota média 4,5 de 10. Os avaliadores são modelos, então a nota serve para comparar antes e depois, não como nota absoluta. As queixas repetidas:

| Problema | Exemplo |
| --- | --- |
| Tarde vazia | "Tarde livre para descansar" em 51 de 163 dias, 25 dos 32 roteiros |
| Nada marcante | Bodas em Urubici: jantar em "buffet simples", nada diferente no dia da comemoração |
| Pedido que some | "Oktoberfest", "vinho", "pôr do sol" pedidos no início e o roteiro não diz onde estão, nem por que ficaram de fora |
| Estrada otimista | Último dia "livre" com 9 a 26 h de ônibus; volta de voo suposta às 14h45 sem perguntar; baldeação sem espera |
| Aviso demais, texto genérico | Até 6 alertas num dia; "Vinícola da região com visita ou degustação" |

## 2. Regras que valem para todos

- Nada inventado: a sugestão sai do nosso banco, o motivo sai de uma regra do motor.
- Função nova fica no toque. O 1º dia continua na primeira tela do celular.
- Link antigo (com paradas travadas em `fixo`) abre igual a antes.
- Motor continua abaixo de 300 ms em celular fraco. Textos em pt e es.

## 3. Tardes

- Dia do meio, ritmo equilibrado, grupo que não precisa de descanso: a tarde ganha um programa leve, a até 10 km do almoço e de até 2h30. "Deixar livre" tira num toque.
- Grupo que descansa (criança pequena, idoso, mobilidade reduzida, gestante), ritmo leve ou dia mais leve: a tarde continua livre, com **uma ideia** (`day.idea`: lugar e distância) e o botão "Incluir".
- Sem lugar bom por perto: fica a tarde livre, como hoje.
- `gratis=free` ou orçamento apertado: só sugere programa gratuito.

## 4. Ponto alto

- `itinerary.highlight = { day, slot, placeId, why }`, um por viagem. Ordem: programa da ocasião (pedido, bodas) → pedido da pessoa → passeio incluído → mirante ou praia no pôr do sol → clássico da cidade.
- Selo discreto na parada, junto do "pedido por você" quando for o caso. Nunca marca um lugar que só entrou para preencher horário, praia com mar abaixo de 20 °C, praia que não aceita cachorro numa viagem com pet, praia de surfe com criança pequena nem o Corvo Branco com criança. Clássico a menos de 1,5 km da base perde a vez. Sem candidato, a viagem fica sem selo.
- Jantar combina com a categoria: em conforto e luxo, ou com ocasião, casa simples só entra se não houver outra na região.

## 5. "Você pediu"

- `src/prototype/asked.ts`, função pura: recebe o pedido e o roteiro pronto e devolve `{ label, day | null, reason? }[]`. Cobre `lugares`, `quero`, comida e noite.
- No topo, em até duas linhas: "Você pediu: Beto Carrero (dia 2) · Vinícola (dia 3)". Tocar leva ao dia.
- O que não coube diz o motivo conhecido (longe da base, fora da época, sem dias, combina mal com o "evitar"). Sem motivo conhecido, diz só que não coube. Substitui a lista atual de "não coube".

## 6. Chegada e volta

- Ônibus com duas passagens soma 2 h de espera na baldeação, como estimativa, e mostra a espera na linha da chegada.
- Volta de 9 h ou mais, de carro ou ônibus: o último dia é dia de estrada, sem a palavra "livre".
- Voo com horário suposto: a linha da volta já traz "Informar horário" no lugar em que se lê a suposição.

## 7. Avisos

- Um dia mostra 2 avisos; o resto fica em "Mais N dicas". No PDF saem todos.
- Prioridade: o que muda o plano ou a segurança (estrada longa, chegada tarde, noite na serra, frio da serra, fuso, mar com criança, comida na gestação) vem primeiro e nunca fica escondido, mesmo que passe de 2. O que é só agradável (hora do pôr do sol, sorvete, bar, café) vem por último.
- As 23 descrições genéricas são reescritas com o que o lugar tem de fato, ou saem.

## 8. Nota do usuário

Depois de baixar o PDF, a nota é gravada com um toque nas estrelas, e só então aparece "O que faltou?" (opcional).

## 9. Como medir

1. Os mesmos 32 perfis, com o mesmo avaliador: tardes vazias, avisos por dia, pedidos com resposta, nota média.
2. Uso real: nota no app e taxa de PDF por roteiro, no `npm run metrics`.
