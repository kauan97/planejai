# Plano de melhorias: 14/12/2026 a 31/01/2027

Versão 2, de 13/12/2026, depois do deploy do "Me recomende". Substitui a versão 1 do mesmo dia. **Status: aprovado pelo tech lead em 13/12/2026.** Módulo novo ainda passa por desenho, e nada vai para o ar sem pedido.

**Objetivo:** pôr gente de verdade usando o app nesta temporada, com o celular e o roteiro firmes o bastante para o teste valer.

## O que os números dizem (13/12)

| Medida | Resultado | Leitura |
|---|---|---|
| Uso na semana 49 | 33 formulários abertos, 48 roteiros, 2 avaliações no total | Pouco uso, quase todo direto, e pode incluir o nosso. Não dá para decidir função nova por ele |
| Salto de layout ao abrir o roteiro | CLS 1,37 na 1ª visita (bom: até 0,1) | Quase tudo é a animação do tour; o rodapé soma 0,19 na abertura seguinte |
| Maior travada ao abrir, CPU 4x mais lenta | 212 ms (4 dias), 318 ms (10 dias) | Perto do alvo de 300 ms. Não precisa de backend |
| "Trocar", CPU 4x mais lenta | 341 ms (4 dias), 723 ms (10 dias) | Lento no toque mais usado do roteiro |
| Plano B de chuva, 80 perfis | 308 planos: 25 num forte ou museu ao ar livre, 19 a mais de 15 km | Erra justo no dia de chuva |
| Repetição, 80 perfis | Em Bombinhas, 2 restaurantes aparecem nos 11 roteiros; Museu da Cerveja em 9 de 10 de Blumenau | Pouca personalização, e poucos negócios recebem tudo |
| Cartões sem motivo | 0 de 1.148 | Resolvido. Sobram os genéricos, como "Restaurante no centro de Urubici" |

Medido em produção com Chromium simulando celular (mediana de 3), e com o motor nos perfis do `eval:trips`. Não substitui um aparelho real.

## Etapa 1: firme no celular (14 a 18/12)

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 1 | Conferir no iPhone a versão no ar (tech lead) | "Me recomende", "Trocar", tour e PDF vistos | 15 min |
| 2 | Tour e rodapé sem salto de layout | CLS até 0,1 na 1ª visita e na seguinte, com checagem no `qa:journey`. **Feito em 13/12** (celular 0; desktop 0,09) | P |
| 3 | Plano B coberto e perto | 0 ao ar livre; mais de 15 km só quando não houver opção, e avisado. **Feito em 13/12** | P |
| 4 | "Trocar" rápido em celular fraco | Até 200 ms (4 dias) e 400 ms (10 dias) com CPU 4x mais lenta. **13/12: 236 ms (era 367) e 361 ms (era 742)** | M |

## Etapa 2: pessoas (16/12 a 10/01)

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 5 | Kit do teste: convite, 3 tarefas, ficha de notas | Pronto em 15/12 | P |
| 6 | Primeira rodada: 3 pessoas antes do Natal | Travas anotadas | Tech lead: ~30 min por pessoa |
| 7 | Corrigir o que travou 2 das 3 pessoas | Correções no ar antes da 2ª rodada | M |
| 8 | Segunda rodada: 5 a 7 pessoas, de 26/12 a 10/01 | Nota média e travas registradas | Tech lead |

A versão 1 deixava o teste inteiro para depois do Natal. Três pessoas já mostram as travas grosseiras e ainda dá tempo de corrigir na temporada.

## Etapa 3: roteiro menos repetido (21/12 a 08/01)

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 9 | Variar restaurantes entre lugares de nota parecida, sempre igual para o mesmo link | Nenhum restaurante em mais de 60% dos perfis de uma cidade; `eval:trips` sem piora | M, com desenho |
| 10 | Motivos genéricos viram motivos úteis | Só com fato que tenha fonte; começa por Urubici e Bombinhas | M |
| 11 | Um aviso visível por parada, o resto no toque | `qa:layout` sem problema | P |

**Risco do 9:** mexe no resultado de links já compartilhados. O desenho precisa dizer como um link antigo continua abrindo o mesmo roteiro.

## Etapa 4: conteúdo novo (11 a 31/01)

A ordem sai do teste. Candidatos: passeio de barco e mergulho em Bombinhas e Florianópolis; praias com estrutura (guarda-vidas, banheiro, quiosque). Só com fonte.

## Em paralelo (tech lead)

- **Vídeo 1, "Roteiro em 2 minutos":** gravar depois da etapa 1. O calendário de [plano-videos.md](plano-videos.md) começava em 05/12 e nenhum saiu. É o canal que pode trazer gente ainda nesta temporada.
- **Google:** pedir a indexação das 3 pendentes de [indexacao.md](indexacao.md) e reler o Search Console em 19/12. Com menos de 35 indexadas, adiar os guias de Blumenau (21 a 25/12).
- **Receita:** cobrar a Civitatis e decidir sobre o Stay22, hoje o caminho sem tráfego mínimo para comissão de hospedagem.

## Saiu do plano

- **Corvo Branco menos repetido:** os restaurantes se repetem mais; entra no item 9.
- **Medir o motor:** feito em 13/12. Virou o item 4.

## Fora até fevereiro

Cidade nova, guias além da fila, novas etapas do espanhol, anúncios, backend e mudança de títulos em massa.

## Cuidado com a `main`

O deploy diário publica tudo o que estiver na `main` nos dias com guia na fila (quase todo dia útil até 30/12). O trabalho é direto na `main`, sem branch (tech lead, 13/12/2026): o commit fica local e só recebe push quando puder ir ao ar.
