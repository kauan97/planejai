# Plano de melhorias: 14/12/2026 a 31/01/2027

Escrito em 13/12/2026. **Status: plano aprovado pelo tech lead em 13/12/2026.** Cada item de código ainda passa por desenho, quando for módulo novo, e nada vai para o ar sem pedido.

**Objetivo:** deixar motor e celular prontos para testar com pessoas e só depois escalar. Base: [progresso.md](progresso.md), [licoes-por-cidade.md](licoes-por-cidade.md) e o levantamento de 12/12.

## Etapa 1: antes do Natal (14 a 23/12)

| # | Melhoria | Pronto quando | Situação |
|---|---|---|---|
| 1 | Conferir no iPhone a versão que entra no ar em 14/12 (~6h) | BC 4 dias, Blumenau 5 dias, "Trocar" e São Joaquim com vinícolas vistos pelo tech lead | Espera o deploy |
| 2 | "Me recomende" com orçamento, carro e as 6 cidades | Critérios em [desenho-me-recomende.md](desenho-me-recomende.md) | Publicado em 13/12; falta testar no iPhone |
| 3 | Cartões e avisos: motivo útil e um aviso visível por parada | Nenhum cartão com motivo vazio; `qa:layout` sem problema | A fazer |
| 4 | Medir o motor com a CPU 4 a 6 vezes mais lenta | Número registrado; otimizar só acima de 300 ms | A fazer |

## Etapa 2: teste com pessoas (26/12 a 10/01)

| # | Melhoria | Pronto quando | Situação |
|---|---|---|---|
| 5 | 8 a 10 pessoas no celular (o tech lead convida; roteiro e ficha de notas prontos antes) | Notas e travas anotadas | A fazer |
| 6 | Corrigir o que travou, cruzando com o funil (`npm run metrics`) | Travas repetidas resolvidas | Depende do 5 |

## Etapa 3: conteúdo do roteiro (11 a 31/01)

| # | Melhoria | Pronto quando | Situação |
|---|---|---|---|
| 7 | Barco e mergulho em Bombinhas e Florianópolis | Só itens com fonte, com dias e restrições | A fazer |
| 8 | Praias com estrutura (guarda-vidas, banheiro, quiosque) | Praias principais com fonte | A fazer |
| 9 | Plano B de chuva coberto e perto da base do dia | Nenhum plano B ao ar livre ou longe nos 80 perfis | A fazer |
| 10 | Corvo Branco menos repetido | Medir a frequência antes de mexer | A fazer |

## Em paralelo (tech lead)

- **Google:** 3 páginas pendentes em [indexacao.md](indexacao.md); reler o Search Console em 19/12. Com menos de 35 indexadas, adiar os guias de Blumenau.
- **Vídeos:** o calendário de [plano-videos.md](plano-videos.md) começava em 05/12. Primeiro: "Roteiro em 2 minutos".
- **Receita:** cobrar a Civitatis e decidir sobre o Stay22.

## Fora até fevereiro

Cidade nova, guias além da fila, novas etapas do espanhol, anúncios e mudança de títulos em massa.

## Cuidado com a `main`

O deploy diário publica tudo o que estiver na `main` nos dias com guia na fila (quase todo dia útil até 30/12). Melhoria nova fica num branch até o teste do tech lead.
