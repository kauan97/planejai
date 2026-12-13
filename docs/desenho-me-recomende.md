# Desenho: "Me recomende" com orçamento, carro e as 6 cidades

Escrito em 13/12/2026. **Status: aprovado e implementado em 13/12/2026 e publicado no mesmo dia.** O que saiu diferente está na seção 9. Item 2 de [plano-melhorias-2026-12.md](plano-melhorias-2026-12.md).

## 1. O que está errado hoje

Conferido em `src/prototype/recommend.ts` e em simulação local:

| Problema | Exemplo |
|---|---|
| Não olha o orçamento | Casal de Londrina, junho, R$ 4.000: vai para Urubici, com a versão recomendada em ~R$ 4.320 (p48) |
| Nunca indica Balneário Camboriú nem Garopaba; Blumenau só no inverno e sem carro | 0 de 1.296 combinações para as duas primeiras |
| Manda quem não tem carro para Bombinhas | Família de Curitiba, janeiro, só transporte público. O próprio `combo-pairs.ts` diz que Bombinhas precisa de carro |
| **A cidade pode mudar no meio do roteiro** | `destino=auto` é recalculado a cada mudança da URL: em julho, trocar a locomoção para ônibus leva de Urubici para Blumenau e as paradas escolhidas se perdem |

O último pioraria com orçamento na regra: mexer no valor no Personalizar trocaria a cidade. Por isso ele vem primeiro.

## 2. A cidade é escolhida uma vez

- A tela "Montando" escolhe e grava a cidade na URL: `destino=blumenau&rec=1`. Ela já carrega a origem, necessária para o custo, e todo o fluxo do formulário passa por ali.
- Dali em diante a viagem tem cidade fixa. Ajustar orçamento, locomoção ou interesses não muda de cidade.
- `rec=1` só diz "fomos nós que escolhemos": mantém a frase da coruja e o "por que aqui" do PDF, e o formulário volta com "Me recomende" marcado.
- **Links antigos** com `destino=auto` (salvos ou compartilhados) continuam na regra atual, congelada, e abrem na mesma cidade de hoje.
- O evento do funil continua recebendo a cidade, sem campo novo. Nada sensível (`gest`) vira motivo gravado.

## 3. Como escolhe

**Passo 1, filtro: quem não pode ser.**

| Situação | Sai |
|---|---|
| Escolheu ir sem carro | Urubici, Bombinhas e Garopaba |
| Criança de até 3 anos, gestante ou "evitar mar agitado" | Garopaba |
| Pediu praia | Urubici e Blumenau |
| Menos de 3 dias | Urubici |

Se o filtro tirar todas, vale Florianópolis.

**Passo 2, pontos: quem combina mais.** De 0 a 3 por interesse:

| | Floripa | Bombinhas | BC | Garopaba | Blumenau | Serra |
|---|---|---|---|---|---|---|
| Praia sossegada | 1 | 3 | 1 | 2 | – | – |
| Praia movimentada | 3 | 1 | 3 | 1 | – | – |
| Natureza | 2 | 2 | 1 | 2 | 1 | 3 |
| Cultura | 2 | 0 | 0 | 0 | 3 | 0 |
| Gastronomia | 3 | 0 | 2 | 0 | 2 | 2 |

Ajustes:
- dezembro a março: +2 nas cidades de praia;
- junho a agosto: +3 na serra, +1 em Blumenau;
- mar calmo necessário: +3 em Bombinhas, +1 em BC;
- criança de 4 a 12 anos: +2 em BC, +1 em Bombinhas e Blumenau;
- balada: +3 em BC e Floripa;
- lua de mel ou pedido: +2 na serra, +1 em Garopaba;
- evitar lotação de dezembro a fevereiro: −2 em BC, −1 em Floripa;
- empate: Floripa, pela variedade.

**Passo 3, orçamento: só troca se resolver.**
- Compara o custo da versão recomendada de cada cidade, na categoria da pessoa.
- Se a 1ª cabe, fica. Se não cabe, vai para a próxima que cabe.
- Se nenhuma cabe, fica a 1ª e a tela de orçamento mostra as saídas, como hoje.

Motivo: o custo quase não muda entre as cidades, exceto na serra, por causa do carro alugado. Trocar pela mais barata sem resolver só piora a viagem. Na simulação, uma família do Rio sairia de Bombinhas para Floripa por R$ 200, e nenhuma das duas cabia.

## 4. O que a pessoa vê

- **Frase da coruja**, com o motivo que decidiu: "Escolhi Florianópolis: natureza e boa mesa dentro dos seus R$ 4.000. A Serra combinava mais, mas passava do valor."
- **Um link discreto** abaixo: "Prefere a Serra Catarinense?", com a 2ª colocada. Um toque, sem tela nova.
- Textos em pt e es, por template. Sem valor inventado: só o que a pessoa digitou.

## 5. Simulação

Regras escritas num teste temporário, já removido. A regra "só troca se resolver" saiu desta simulação, então p49 é o resultado esperado com ela.

| Viagem | Hoje | Novo |
|---|---|---|
| Londrina, casal, junho, R$ 4.000 (p48) | Urubici, passa do valor | Florianópolis, ~R$ 3.280 |
| Rio, filhos de 6 e 8, janeiro, mar calmo (p49) | Bombinhas | Bombinhas |
| Curitiba, filho de 4, janeiro, sem carro | Bombinhas | Balneário Camboriú |
| Porto Alegre, casal, outubro, cultura e gastronomia | Florianópolis | Florianópolis, com Blumenau em 2º |
| São Paulo, bebê de 2, janeiro, praia sossegada | Bombinhas | Bombinhas |
| São Paulo, lua de mel, julho | Urubici | Urubici |

Em 1.296 combinações saindo de São Paulo (nem toda combinação é igualmente comum na vida real):

| | Floripa | Bombinhas | BC | Blumenau | Serra | Garopaba |
|---|---|---|---|---|---|---|
| Hoje | 576 | 504 | 0 | 72 | 144 | 0 |
| Novo | 268 | 368 | 325 | 261 | 74 | 0 |

**Garopaba continua sem vencer** nessa grade, que não tem lua de mel nem dois interesses juntos. Ela aparece em 2º (casal, fevereiro, praia sossegada e natureza). Forçar a entrada só por equilíbrio seria pior; o `travel-critic` avalia se falta um sinal real, como surfe ou baleias.

## 6. Código

| Arquivo | Mudança |
|---|---|
| `src/prototype/choose-destination.ts` (novo) | `chooseDestination(trip) → { id, reason, second }`. Importa o motor; o motor não o importa (sem ciclo) |
| `src/prototype/engine.ts` | Função exportada com o custo da versão principal só pela configuração. `buildVersions` não serve: no navegador só a cidade da viagem está carregada |
| `src/prototype/recommend.ts` | Regra atual congelada para links antigos |
| `params.ts`, `trip.ts`, `query.ts` | Campo `rec`, com o teste de paridade |
| `MontandoClient.tsx` | Escolhe quando a origem chega e só então baixa a cidade. Se a origem falhar, escolhe sem orçamento |
| `SugestoesView.tsx`, `brief.ts`, `Planner.tsx` | Frase, 2ª opção e "Me recomende" marcado |
| `text/pt.ts`, `text/es.ts`, `i18n/ui` | Textos |

**Custo:** 0,35 ms por recomendação neste PC. O risco é a espera no "Montando", porque a cidade só começa a baixar depois da origem; a tela já dura cerca de 3 s.

**SEO:** nenhum efeito. São telas `noindex`, e nenhuma URL pública muda.

## 7. Pronto quando

1. p48 dentro do orçamento em `eval:trips`.
2. Em toda a grade: ninguém sem carro em cidade que exige carro, nem criança pequena ou gestante em Garopaba.
3. Nenhuma cidade trocada por orçamento quando a nova também não cabe.
4. Mudar orçamento, locomoção ou interesse no roteiro nunca muda a cidade.
5. Link antigo com `destino=auto` abre na mesma cidade de hoje.
6. Custo pela configuração igual ao da versão principal, nas 6 cidades.
7. Testes, typecheck, `qa:journey` e `qa:layout` passando, e `travel-critic`, `product-critic` e `ux-critic` sobre o resultado.

Esforço: 1 a 2 dias.

## 8. Decisões do tech lead

1. **Cidade fixa depois da escolha?** Recomendado: sim.
2. **Mostrar a 2ª opção num link?** Recomendado: sim.
3. **Os pontos da seção 3 batem com o que você conhece?** São proposta minha, ainda sem o `travel-critic`.

## 9. O que saiu diferente e o que ficou em aberto

- **Frase:** a comparação com o orçamento só aparece quando o preço do cartão também cabe. A escolha usa a estimativa da configuração, que em geral fica de 5% (Econômico) a 12% (Conforto) acima do cartão. Em 1.152 viagens simuladas, a cidade trocou 40 vezes; a recusada nunca caberia pelo cartão, e em 3 a escolhida passava um pouco.
- **Caminho de volta:** depois de "Prefere a Serra Catarinense?", o link vira "Voltar para Florianópolis" (`ou` na URL, só nessa tela).
- **Sem carro:** o texto diz "ônibus ou aplicativo" e não cita o Beto Carrero, que fica em Penha.
- **"Escolher outras datas":** mantém a cidade. "Ajustar minhas respostas" volta com "Me recomende" marcado.
- **Bug antigo corrigido:** trocar de cidade nas sugestões (também em "Trocar por…" do orçamento) quebrava a tela, porque o motor rodava antes de os dados chegarem.

**Pontos revistos depois do `travel-critic` (tech lead, 13/12/2026):**

1. "Evitar lotação" de dezembro a fevereiro: −2 também em Bombinhas.
2. Agosto a outubro, temporada de baleias: +2 em Garopaba, com motivo próprio.
3. Balada: −2 na Serra.
4. Serra no inverno com bebê, gestante ou idoso: mantida como estava.
