# Plano de melhorias: 14/12/2026 a 31/01/2027

Versão 4, de 13/12/2026, com a etapa 1 e os passos A e B no ar. **Status: aprovada em 13/12; passo D pronto, ainda fora do ar.** Módulo novo ainda passa por desenho, e nada vai para o ar sem pedido.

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

## Feito em 13/12 e no ar

Da etapa 1, falta só a conferência no iPhone (item 1).

### Passo A: preparar o teste

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 5 | Kit do teste: mensagem de convite, 3 tarefas, ficha de notas | Você consegue convidar alguém sem escrever nada. **Feito em 13/12:** [teste-com-pessoas.md](teste-com-pessoas.md) | P |
| 12 | Orçamento digitado no Personalizar vale mesmo sem tocar em "Aplicar" | "Ver roteiro" e voltar do navegador levam o valor digitado. **Feito em 13/12** (o botão saiu) | P |
| 11 | Um aviso visível por parada, o resto no toque | `qa:layout` sem problema. **Feito em 13/12** | P |

### Passo B: refeições e motivos

O tech lead já fez entrevistas com várias pessoas, e muitos dos bugs corrigidos vieram delas. Novas rodadas ficam para quando o app estiver mais maduro (13/12/2026); o [kit](teste-com-pessoas.md) está pronto. Os itens 6, 7 e 8 saem da fila.

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 9 | Restaurantes menos repetidos: [desenho](desenho-variedade-restaurantes.md) | **Feito em 13/12**; a meta de 60% só em Florianópolis, o resto depende do 14 | M |
| 13 | Preço e distância da refeição | **Feito em 13/12:** faixa de luxo só em casa revisada como luxo; no dia mais leve, almoço perto da praia | P |
| 14 | Mais casas de prato típico: Garopaba, Blumenau, Urubici, Bombinhas e BC | **Garopaba feita em 13/12** (71% → 60%). **Blumenau feita em 13/12** (83% → 51%). **Bombinhas, Urubici, Balneário e Florianópolis feitas em 13/12**; limites registrados no CONTEXTO. Só com fonte; nenhum restaurante em mais de 60% dos perfis, ou o limite da cidade registrado | M |
| 10 | Motivos genéricos viram motivos úteis | **Parcial:** feito nas casas curadas do item 14; o resto virou o item 19 | M |

## Próximos passos (a partir de 14/12)

A ordem abaixo é a de execução.

### Passo D: guias com as regras novas (14 a 16/12)

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 16 | **Feito em 13/12, no ar** (2 de 6 guias mudaram, 5 refeições; sem revisão de agentes, pela mudança pequena). Os roteiros de exemplo dos guias usam as regras novas de refeição. Hoje usam as antigas: "Garopaba em 3 dias", que sai em 14/12, mostra jantar numa lanchonete | Antes e depois de cada guia comparados; o texto do guia não contradiz o roteiro; URL, title e H1 iguais; `seo-critic` e `travel-critic` sem bloqueio | M |

### Passo E: nenhum dia sem refeição (16 a 22/12)

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 17 | **Feito em 13/12: zero refeições vazias.** Refeições vazias. Em 81 dias simulados por perfil: Urubici de luxo, 18 almoços e 18 jantares; outros perfis de Urubici, cerca de 9; Bombinhas de luxo, 12 jantares; Florianópolis de luxo, 9 jantares; Blumenau, cerca de 9 almoços | No máximo 2 por perfil; onde não houver casa com fonte, o roteiro diz o que fazer (cozinhar na pousada, comer no caminho) | M |
| 18 | **Feito em 13/12** (o teto era palpite do avaliador; a tela já oferece versão dentro dele). Perfil p52, 6% acima do teto (R$ 9.570 para R$ 9.000) | `eval:trips` sem falha, ou o app avisa que não fecha | P |

### Passo F: motivos e dados duvidosos (até 30/12)

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 19 | **Feito em 13/12 (local).** Motivos genéricos que sobraram, do mais mostrado para o menos | Os 10 restaurantes mais sugeridos de cada cidade com motivo próprio e fonte | M |
| 20 | **Feito em 13/12 (local); a Casa Negra entrou em 16/12.** Dados duvidosos: Pão Saloio (endereço em Lages), Porto do Contrato (ainda funciona?), site errado da Casa da Lagosta, Schornstein duplicada, Casa Negra Trutaria fora da base | Cada um corrigido com fonte ou escondido | P |

Limite conhecido: o Bodegão aparece em 93% dos roteiros simulados de Urubici. Sem mais casas com fonte, a repetição não cai; a Casa Negra ajuda.

### Passo G: praias com estrutura (janeiro)

| # | Melhoria | Pronto quando | Tamanho |
|---|---|---|---|
| 15 | **Desenho aprovado em 16/12; código pronto em 19/12, falta a lista de postos ([desenho-praias-estrutura.md](desenho-praias-estrutura.md)).** Guarda-vidas, banheiro e quiosque nas praias principais, para famílias e idosos | Desenho aprovado antes do código; só com fonte (Bombeiros, prefeitura) | M/G |

Passeio de barco e mergulho ficam para depois.

## Em paralelo (tech lead)

- **Vídeo 1, "Roteiro em 2 minutos":** já existe, em outro PC do tech lead. Falta publicar.
- **Google:** pedir a indexação das 7 páginas de [indexacao.md](indexacao.md), copiar a chave do Search Console para este PC (`~/.config/roteirosc/gsc-key.json`) e reler o Search Console em 19/12. Com menos de 35 indexadas, adiar os guias de Blumenau (21 a 25/12).
- **Receita:** cobrar a Civitatis e decidir sobre o Stay22, hoje o caminho sem tráfego mínimo para comissão de hospedagem.

## Saiu do plano

- **Corvo Branco menos repetido:** os restaurantes se repetem mais; entra no item 9.
- **Medir o motor:** feito em 13/12. Virou o item 4.

## Fora até fevereiro

Cidade nova, guias além da fila, novas etapas do espanhol, anúncios, backend e mudança de títulos em massa.

## Cuidado com a `main`

O deploy diário publica tudo o que estiver na `main` nos dias com guia na fila (quase todo dia útil até 30/12). O trabalho é direto na `main`, sem branch (tech lead, 13/12/2026): o commit fica local e só recebe push quando puder ir ao ar.
