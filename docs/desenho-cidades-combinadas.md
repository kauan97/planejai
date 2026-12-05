# Desenho: cidades combinadas (até 4)

Escrito em 04/12/2026 a pedido do tech lead, depois de uma entrevista com usuário. Teve contribuições do `product-critic` e do `travel-critic`. **Aguarda aprovação: nada foi implementado.**

## O problema

Hoje cada roteiro cobre uma cidade (`destino`), mas quem tem de 6 a 10 dias quer, por exemplo, juntar Floripa e Bombinhas. A regra até aqui era "uma cidade por roteiro, pares fixos depois".

## Princípios

- **Quem decide a divisão é o motor.** A pessoa escolhe as cidades, ou aceita uma sugestão; noites, ordem e dia de troca vêm prontos, com o motivo.
- **Cada trecho é um roteiro de uma cidade só.** A combinação é uma lista de trechos com um dia de troca entre eles, o que reaproveita o motor, a curadoria, as versões e os preços que já temos.
- **Simplicidade:** nenhuma tela a mais. A combinação entra nas sugestões e no "Conte sua viagem", e no formulário fica escondida atrás de um toque.

## Regras de viagem

São do `travel-critic`. Os tempos de estrada são aproximados e precisam de conferência (OSRM, PRF, viações) antes de valer.

| Combinação | Estrada (baixa / verão) | Quando faz sentido |
|---|---|---|
| Floripa + Bombinhas | ~1h15 / 2–3 h | a partir de 5 dias |
| Floripa + BC | ~1h15 / 2–3 h | a partir de 5 dias |
| BC + Bombinhas | ~50 min / 1h30+ | a partir de 4 dias |
| Floripa + Urubici | ~3h–3h30 (BR-282) | só de carro, 6+ dias, 2+ noites na serra |
| Trio no litoral (Floripa → BC → Bombinhas, em linha) | — | 7+ dias |
| 4 cidades (litoral + Urubici) | — | 9+ dias, de carro, nunca na alta temporada |

- **Noites mínimas por trecho:** 2 no litoral e 2 na serra, ou 3 se a viagem tiver trilha.
- **Limite por perfil:**
  - criança pequena: até 2 cidades até 7 dias;
  - idosos: até 2 cidades, e serra só de carro;
  - sem carro: até 2 cidades, só no eixo da BR-101, e sem Urubici.
- **Temporada:** no Natal–Réveillon e no Carnaval, no máximo 2 cidades. O dia de troca nunca cai em sexta à tarde nem no domingo de volta do feriado, e a estimativa de estrada dobra nesses dias.
- **Ordem conforme a chegada:**
  - Pousou em FLN: começa em Floripa e sobe para o norte.
  - Pousou em NVT: começa por BC ou Bombinhas e desce.
  - Veio de carro: começa pela ponta mais perto de casa, sem voltar pelo trecho já feito.
  - A volta pode sair de outro aeroporto (decisão pendente, ver as perguntas).
- **Dia de troca:**
  - check-out às 10h e saída cedo no verão;
  - um passeio leve no caminho (Porto Belo, Governador Celso Ramos);
  - check-in às 14h;
  - conta como meio dia de programa.
- **Ônibus entre cidades:** aparece como "ônibus intermunicipal, horários a confirmar", com link de busca e sem horário inventado.
- **Cidade fora da cobertura** (Garopaba, Blumenau, Gramado): dizemos com honestidade que não está coberta e não montamos o trecho.

## Jornada

1. **Sugestões:** continuam 3 cartões. Quando os dias e o perfil permitem, um deles vira uma combinação, por exemplo "Floripa + Bombinhas: 4 + 3 noites, 1 dia de troca (~1h15)", com o custo por pessoa e a diferença para uma cidade só.
2. **"Me recomende":** pode devolver uma combinação.
3. **"Conte sua viagem":** um texto como "floripa e bombinhas" vira combinação. Se a pessoa pedir algo fora das regras, por exemplo 4 cidades em 5 dias, explicamos e propomos o que cabe.
4. **Formulário:** depois de escolher o destino, aparece um link discreto "＋ Juntar outra cidade", que fica desligado quando os dias não comportam. Isso depende da pergunta 1.
5. **Roteiro:**
   - o Dia 1 continua na primeira tela;
   - uma faixa fina diz "Floripa até o dia 4, depois Bombinhas";
   - o dia de troca tem a parada "Trecho" (carro ou ônibus, tempo e custo), no padrão da chegada.
6. **Resumo:**
   - uma hospedagem por cidade, cada uma com bairro, motivo e o seu bloco de reserva, com as datas daquele trecho;
   - carro e eSIM uma vez só;
   - orçamento com total e valor por pessoa em destaque, e a divisão por cidade num acordeão.
7. **Mapa e PDF:**
   - o mapa enquadra cada dia na sua cidade;
   - o PDF tem uma seção por cidade, e o trecho entra como item do dia.

## Técnica

- **URL:**
  - `destino=florianopolis,bombinhas` (até 4) e `noites=4,3`, este opcional, porque o motor decide;
  - `destino=florianopolis` continua igual, então os links antigos valem;
  - `fixo` continua por dia global e não muda.
- **Motor:**
  - `planLegs(trip)` aplica as regras acima e devolve os trechos `{destino, noites, versão}` e os dias de troca;
  - `buildItinerary` roda por trecho, com o deslocamento de dias, e junta tudo;
  - a chegada vale para o 1º trecho e a volta para o último.
- **Trecho entre cidades:** distância de estrada pelos centros, com o fator de estrada e o multiplicador de alta temporada. Depois, pela matriz OSRM offline.
- **Custos:**
  - `itineraryCosts` soma os trechos e o deslocamento;
  - `budgetPlan` usa a soma;
  - a hospedagem é calculada por trecho.
- **Dados no navegador:**
  - cada destino é um JSON, e Floripa pesa ~109 KB comprimido;
  - os de uma combinação carregam juntos;
  - meta: o motor em menos de 300 ms num celular fraco com 2 cidades. Medir antes de liberar 3 ou 4.
- **SEO:** a ferramenta é `noindex`, então nada muda. Página pública de combinação ("Floripa + Bombinhas em 7 dias") só com conteúdo próprio, dentro da fila de 3 guias por semana.
- **Reservas:**
  - um bloco de hospedagem por trecho;
  - passagem só na chegada e na volta;
  - carro uma vez, retirado no aeroporto da chegada.

## Fases

| Fase | Entrega | Critério para seguir |
|---|---|---|
| A | Pares no litoral (Floripa+Bombinhas, Floripa+BC, BC+Bombinhas) nas sugestões e no "Conte sua viagem"; motor por trechos; trecho de troca; Resumo e PDF por cidade | `eval:trips` com perfis de combinação, revisão do `travel-critic`, motor < 300 ms |
| B | Floripa + Urubici (só de carro); trio no litoral; "＋ Juntar outra cidade" no formulário | escolha do par ≥ 15% entre quem vê, sem queda na conclusão (`/api/evento`) |
| C | 4 cidades (9+ dias, de carro, fora da alta temporada) | sinal de uso da fase B |

Estimativa: a fase A é a maior, por causa do motor por trechos e de todas as telas. As fases B e C reaproveitam o que a A construir.

## Decisões do tech lead (05/12/2026)

1. **A pessoa pode montar a combinação.** Ela entra pelo formulário ("＋ Juntar outra cidade"), além das sugestões e do "Conte sua viagem".
2. **Ida e volta pelo mesmo aeroporto.** Não oferecemos voltar por outro (Navegantes fica fora de Floripa). Para isso, a ordem das cidades é montada de forma que a última fique perto do aeroporto ou da rodoviária de chegada. Exemplo: quem chega em FLN começa em Bombinhas e termina em Floripa, e o trecho até o aeroporto no último dia fica curto.

3. **Sem carro, só Floripa + BC.** Com Bombinhas, a viagem vai de carro (05/12/2026).
4. **Distâncias pela tabela OSRM** entre os bairros-base (`data/br/combo-routes.json`), com o trânsito da época por cima.
5. **Só a etapa A neste primeiro momento.**

## Perguntas ao tech lead (versão original)

1. **Escolha manual:** a pessoa pode montar a combinação no formulário ("＋ Juntar outra cidade"), ou, no começo, ela vem só como sugestão do sistema (recomendação do `product-critic`)?
2. **Voltar por outro aeroporto** (chegar em FLN e voltar por NVT, quando o roteiro termina no norte): isso é o padrão, com o motivo, ou só uma opção?
3. **Liberação:** a fase A vai ao ar sozinha e medimos, ou só lançamos depois de B e C prontas?
