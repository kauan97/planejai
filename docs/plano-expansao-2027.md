# Plano de expansão 2027: próximas cidades

Escrito em 12/12/2026. **Status: aprovado pelo tech lead em 12/12/2026**, com as decisões 1 e 2 do item 8. Feitas as correções de dados do item 4 (falta o `city:doctor`). O desenho da serra está em [desenho-serra.md](desenho-serra.md), aguardando ok.

Base: pareceres de `travel-critic`, `seo-critic`, `marketing-strategist`, `revenue-strategist`, `product-critic` e um agente arquiteto, com os pontos decisivos conferidos no código e na web. As horas e a demanda de busca são **estimativas dos agentes**: não houve acesso ao Search Console, ao Google Trends nem ao funil do D1.

## 1. Decisão proposta

1. **Próxima expansão: a serra.** São Joaquim e Bom Jardim da Serra entram **dentro do destino `urubici`**, no ar até o fim de abril de 2027, antes do inverno.
2. **Até lá, o verão é das 6 cidades atuais:** divulgar, medir e fechar os defeitos que uma cidade nova multiplicaria.
3. **Uma expansão por vez.** Laguna começa como guia. São Francisco do Sul fica para o verão de 2027/28.

Os seis pareceres põem a serra em primeiro ou a reforçam. A receita não muda a ordem: a diferença entre cidades é de centavos por roteiro.

## 2. Ordem

| Quando | O quê | Como entra | Horas (com as correções do item 4) |
|---|---|---|---|
| Até abr/2027 | **São Joaquim + Bom Jardim da Serra** | Municípios do destino `urubici` | 7–9 h |
| Maio/2027 | **Baleias** (Garopaba, Imbituba e Laguna) | 1 guia em Garopaba | 1–2 h |
| Set–out/2027 | **São Francisco do Sul** | Destino novo; Itapoá só se os dados sustentarem | 8–10 h |
| Depois, se houver busca | **Laguna**; **Praia Grande (cânions)** | A decidir | 8–10 h; 13–16 h |

**Extensões baratas, sem data:** Porto Belo (já coberta na busca de Bombinhas), Piçarras e Governador Celso Ramos.

**Fora como destino:** Joinville (viagem de negócios), Treze Tílias, Lages, Nova Trento e Jaraguá do Sul. No máximo, viram guia.

**Onde os pareceres divergiram:**
- **São Francisco do Sul:** viagem queria na Onda 2; marketing acha que não move; SEO vê pouco volume, mas boa chance de posição. É destino de verão, e o próximo verão que dá para alcançar é o de 2027/28. Na Fecomércio SC de 2026, 49,7% dos turistas vieram do Paraná e 28,9% de SC.
- **Laguna:** o guia custa pouco e mostra se há busca antes de gastar curadoria.
- **Praia Grande:** o `travel-critic` descartou dizendo que o acesso aos cânions é por Cambará do Sul (RS). Isso vale para a parte alta, mas a trilha do Rio do Boi começa a cerca de 12 km do centro de Praia Grande, com guia obrigatório. Continua candidata; fica para depois por ser a mais cara em curadoria e por receber muita gente por Porto Alegre, aeroporto que não temos como chegada.

## 3. Serra: desenho inicial

O desenho detalhado (configuração, versões, contratos) é o próximo passo e também espera ok.

- **Nome:** "Serra Catarinense (Urubici e São Joaquim)" no formulário e no "Me recomende". O id `urubici`, a URL `/destinos/urubici` e os títulos publicados **não mudam**. "Serra catarinense" já é apelido do destino no código.
- **Configuração:** `osmRelation` vira lista, como em BC, Blumenau e Garopaba. `searchBox` e `bounds` crescem para oeste e sul. São Joaquim e Bom Jardim viram regiões. Os slugs atuais não podem mudar.
- **Versões:** hoje são 3, todas com base em Urubici. Proposta: uma versão "Vinhos e frio", com base em São Joaquim. Decidir no desenho se ela substitui uma das três ou se o destino passa a ter quatro.
- **Motor:** o Rio do Rastro, hoje bate-volta de Urubici (95 min), precisa funcionar a partir das duas bases. Nenhum dia comum pode cruzar a serra entre as duas cidades.
- **Vinícolas:** Urubici tem só uma com degustação confirmada (Thera). São Joaquim é onde esse tipo de parada ganha volume; cada uma entra com fonte e aviso de reserva.
- **Combos:** nenhum par novo. Um destino separado pediria até 6.
- **Chegada:** Florianópolis, como hoje. O aeroporto de Lages fica fora.

**Guias, no máximo 3 por semana:** como São Joaquim não é destino próprio, o lote de lançamento de 5 por semana não se aplica. As URLs seguem o padrão de Pomerode (`/destinos/blumenau/pomerode`), e não `/destinos/sao-joaquim/...`, como sugeriu o `seo-critic`: reforçam um hub que já existe e evitam um hub raso.

| Guia | Responde |
|---|---|
| `urubici/sao-joaquim` | O que fazer em São Joaquim |
| `urubici/vinicolas` | Quais visitar, com reserva e distância |
| `urubici/neve` | Onde e quando costuma nevar, sem prometer neve |
| `urubici/serra-do-rio-do-rastro` | Bom Jardim, mirante, horário e estrada |

O guia `urubici/inverno` já fala de geada e neve. Antes de escrever `neve`, o `seo-critic` confere no Search Console se vale uma página nova ou se basta reforçar a atual.

## 4. Antes da serra

**Dados e ferramentas (cerca de 15 h):**

| Item | Por quê | Esforço |
|---|---|---|
| Cache do Foursquare ignora a área (`foursquare-run.ts:22`) | Com cache local, São Joaquim sairia sem dados e **sem erro**. Conferido no código | parte de 3 h |
| Teto de rascunhos por rodada, não por cidade (`prepare.ts:40`) | Cada nova rodada libera mais 220 restaurantes e 70 bares. Conferido no código | parte de 3 h |
| `local-facts.test.ts` não confere `rough`, `noSunset` e `seasonSpots` | Um id errado desliga uma regra de segurança em silêncio | parte de 3 h |
| Triagem de restaurantes e bares | Em Blumenau, 480 dos 716 rascunhos eram desse tipo, e a revisão aprovou 86% sem mudança | 5–6 h |
| `npm run city:doctor -- --dest=<id>` | Diz o que falta do checklist e bloqueia `listed: true` com erro | 6–8 h |

Na triagem, a revisão continua completa para praias, trilhas e atrações. Em restaurantes e bares, cobre os sinalizados e uma amostra de 15%; se mais de 10% da amostra tiver erro, revisa tudo.

Ficam para São Francisco do Sul: listas geradas da configuração, lições como testes por destino, scaffold e sugestão de combos. O kit inteiro (31–38 h) só se paga em 4 a 5 cidades.

**Resultado do teste retroativo (12/12/2026), com os vereditos reais:** em Blumenau, o teto levaria a 160 rascunhos em vez de 480; nos 480 que existiram, a revisão cairia para 231 vereditos, com 4 erros leves escapando. Em Florianópolis, nenhum erro escaparia. Em cidade pequena a economia é quase zero, porque quase todo rascunho tem dúvida anotada. Ressalva: a regra de sinalização foi ajustada olhando esses mesmos dados, então a primeira cidade nova é o teste de verdade.

**Produto:**
- "Me recomende" não olha o orçamento e só devolve Urubici, Bombinhas ou Florianópolis (`recommend.ts`). Incluir orçamento e falta de carro antes de ampliar a serra.
- Corvo Branco em quase todo roteiro de Urubici: variar.
- Urubici: jantares vazios na base rural.

**Receita:** cobrar a Civitatis e decidir sobre o Stay22. A serra tem as diárias mais altas entre as candidatas.

## 5. Calendário

| Período | Trabalho |
|---|---|
| 14 a 30/12 | Fila atual de guias, sem mudança (o último sai em 30/12). 19/12: reler o Search Console |
| Janeiro | Correções e triagem; "Me recomende"; teste com 8 a 10 pessoas no celular; divulgação do verão |
| Fevereiro | `city:doctor`; desenho da serra aprovado; importação e rascunhos |
| Março | Revisão, curadoria das vinícolas e 10 perfis; primeiros guias, se a indexação permitir |
| Abril | Serra no ar e restante dos guias. **Limite: 30/04** |
| Maio | Guia das baleias (fecha também o prazo da temporada) |
| Julho e agosto | Reforço dos guias de Blumenau para a Oktoberfest; decisão sobre São Francisco do Sul |

## 6. Condições para liberar

**Guias novos:** 45 ou mais páginas indexadas (eram 27 em 12/12). Se não chegar, os dados entram no app e os guias esperam.

**Serra no app (`npm run eval:trips` e revisão dos roteiros prontos):**
- nenhum jantar vazio nas versões recomendadas;
- pelo menos 8 restaurantes revisados por base (eram 15; calibrado em 12/12 com o OSM: Urubici inteira tem 16);
- nenhum pôr do sol com volta por serra no escuro;
- aviso de gelo, neblina e estrada com fonte e `validUntil`;
- quem vai sem carro recebe aviso ou outro destino;
- checklist e lições percorridos, e `travel-critic` sobre o resultado.

**Próxima cidade (São Francisco do Sul):** 40% de quem começa chega ao roteiro e 15% baixa ou compartilha, com pelo menos 200 inícios. Sem esse volume, vale o teste com pessoas.

## 7. Riscos

| Risco | Sinal | Reação |
|---|---|---|
| Google não rastreia o site novo | Menos de 45 indexadas no fim de janeiro | Segurar guias, reforçar links internos |
| Dois guias disputando "neve" e "inverno" | As duas URLs na mesma consulta | Fundir no mais forte, com 301 |
| São Joaquim com poucos restaurantes ou vinícolas com fonte | Contagem logo após a importação | Manter como bate-volta de Urubici, sem base própria |
| Curadoria não cabe na agenda | Importação não pronta até 28/02 | Lançar só São Joaquim; Bom Jardim continua bate-volta |

## 8. Decisões do tech lead

1. **Serra dentro de `urubici`, com o nome "Serra Catarinense" no formulário?** Recomendado: sim.
2. **Revisão por amostra em restaurantes e bares?** Recomendado: sim, com a trava de 10%.
3. **Quantas horas por semana entre janeiro e abril?** São cerca de 25 h de correções e serra, fora os guias e os itens de produto. Com menos de 2 h por semana, o prazo de abril não fecha.

## Fontes conferidas

- [Fecomércio SC, Temporada de Verão 2026](https://www.fecomercio-sc.com.br/wp-content/uploads/2026/03/Temporada-de-Verao-2026.pdf) (lida pelo resumo da busca; abrir o PDF antes de citar em guia)
- [Mala de Aventuras, trilha do Rio do Boi](https://www.maladeaventuras.com/trilha-do-rio-do-boi-sc/) e [Viagens e Caminhos, Praia Grande](https://www.viagensecaminhos.com/praia-grande-sc/)
- [NSC Total, vinícolas da serra com degustação](https://www.nsctotal.com.br/?p=7428186)
