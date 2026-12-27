# Desenho: melhorias do funil a partir dos dados de uso

**Estado (27/12/2026): lote 1 (itens 1 a 4) no ar (versão 675ddcfa, migração 0032 aplicada).** Do lote 2, 5a, 5b, 5c, 5d e 5f estão no ar desde 27/12 (migração 0033); 5e espera ~100 visitas medidas.

## Evidência

Base: 53 roteiros, ~36 pessoas estimadas. A jornada detalhada só existe desde 24/12 (11 pessoas): serve de indício, não de taxa.

| Ponto | O que os dados mostram | Força |
| --- | --- | --- |
| Formulário | 62 inícios, 45 na 1ª pergunta, 38 na 4ª. 31 de 40 passam de 2 min até o roteiro | Boa |
| PDF | Depois da correção de 20/12: ~24 pessoas, 2 com PDF (~8%; meta 15–25%) | Média |
| Home → cidade | 28 entradas do Instagram: 7 tocaram numa cidade e só 1 delas chegou à ferramenta. 11 saíram sem tocar | Média |
| Guias | 9 visitas, 0 cliques para montar | Fraca |
| Crianças | 2 de 11 só puseram os filhos depois de ver as sugestões | Fraca |
| Versão mais barata | ~7 de 11 que pediram econômico ficaram com a 3ª | Fraca |
| "Jantar e cama" | 4 de 11 alternaram a opção | Fraca |
| Personalizar | Aberto por 4, aplicado por 1 | Fraca |
| Tour | Pulado por 6 de 10 | Fraca |

## Lote 1

### 1. Medição (vai primeiro, para comparar antes e depois)

- **Onde a pessoa para no formulário.** Etapas novas `f-origem`, `f-quem`, `f-quando`, `f-extras`, `f-continuar`, gravadas na 1ª interação com cada cartão. O evento leva só o nome do cartão, nunca o valor (a gestante fica de fora por construção).
- **PDF de verdade.** Hoje `pdf` conta também o toque no navegador do Instagram, onde nada baixa. Passa a contar só quando a impressão abre; dentro do app fica só `pdf-app`. **O número de PDF pode cair por isso.**
- **Saída do Instagram.** Eventos `abrir-chrome` e `copiar-link`.
- **Hubs das cidades** entram em `guide_reads` (`visita` e `cta`).
- **Pessoas no `/admin`.** Os roteiros sem código de visitante contam hoje como uma pessoa cada. Passam a aparecer à parte ("N roteiros antigos, sem código"), e as taxas por pessoa usam só quem tem código.
- **`npm run metrics`:** `guia-onde-ficar` deixa de aparecer como hospedagem.

**Dados:** migração `0032_form_cards.sql`. A tabela `steps` tem `CHECK` na coluna `step`, então é recriada com a lista nova, copiando as linhas. `guide_reads` não muda.
**Arquivos:** `api/evento/event.ts`, `api/evento/trips.ts`, `api/guia/vote.ts` (aceita hub só em leitura, não em voto), `_ui/track.ts`, `src/admin/metrics.ts`, `scripts/metrics.mjs`, `roteiro/Actions.tsx`.

### 2. Formulário

- **O essencial primeiro:** Para onde → De onde → Quem vai → Quando. Depois, sob "Se quiser, deixe mais a sua cara": Não quero perder → Já reservei → orçamento, categoria e chegada.
- **"Continuar" fica disponível quando o essencial foi visto**, sem exigir rolar os opcionais. Eles continuam abertos logo abaixo.
- **Idade da criança:** o seletor começa em "Idade?" em vez de presumir 6 anos. Sem idade, "Continuar" leva até o campo e diz o que falta. A URL só recebe idade escolhida.
- **Conferência nas sugestões:** uma linha "2 adultos, sem crianças · Mudar", que volta ao cartão Quem vai.

**Revê uma decisão sua:** a de 05/12 ("Continuar" só depois de rolar tudo). A de 12/12 (opcionais sempre abertos) fica de pé.
**Arquivos:** `planejar/Planner.tsx`, `sugestoes/SugestoesView.tsx`, `src/i18n/ui/{pt,es}.ts`. Sem mudança na query string.
**Risco:** menos gente informar o orçamento. Se a parcela de roteiros com orçamento cair mais de 10 pontos, os opcionais voltam para cima do botão.

### 3. PDF dentro do Instagram

- **Android:** "Abrir no Chrome" leva ao roteiro com uma barra no topo, "Seu roteiro está pronto: Baixar PDF". É um toque, e não impressão automática, que o navegador pode barrar.
- **Sem Chrome instalado:** o link ganha `S.browser_fallback_url`.
- **A pessoa não vira outra.** O link leva uma chave temporária `passe` (código do visitante, data em que ele nasceu e código do roteiro). A página lê, guarda e apaga da URL na chegada. Os 30 dias não recomeçam, e o roteiro não conta duas vezes.
- **`passe` nunca entra** em link copiado, compartilhado, curto ou na jornada, senão um amigo herdaria o código.
- **iPhone:** segue com instrução e copiar link, com texto mais curto. Não há caminho garantido para abrir o Safari.
- **Um segundo "Baixar PDF" no fim do último dia**, igual para todos os navegadores.

**Arquivos:** `roteiro/in-app.ts`, `roteiro/Actions.tsx`, `_ui/track.ts`, `_ui/journey.ts` (`DROP_KEYS`), `src/prototype/share-query.ts` (`DROP`), dicionários.
**Só dá para confirmar num Android real, dentro do Instagram.** O teste automático cobre o link gerado e a limpeza da URL.

### 4. Da cidade para o roteiro

- **Hub:** botão "Montar roteiro em <cidade>" logo depois da introdução, com o destino preenchido. Hoje ele só existe no fim da página. O do fim continua.
- **Home:** os chips de cidade continuam indo para os hubs.

**SEO:** URL, title, H1 e texto não mudam. O link para `/planejar` já existe na página. A medição acrescenta um script pequeno aos hubs; o `seo-critic` revisa, e LCP e CLS são medidos antes e depois.
**Arquivos:** `destinos/[cidade]/page.tsx`, `destinos/GuideReads.tsx`.

## Lote 2 (amostra pequena: mudanças baratas e fáceis de desfazer)

- **5a. Versão econômica:** para quem escolheu Econômico ou Mochileiro, a versão mais barata aparece em 1º, com a diferença em reais. Só muda a ordem na tela (`SugestoesView.tsx`), não o motor. `versao-N` é a posição na tela, então o evento passa a dizer também se era a mais barata. **Ajuste da revisão (27/12):** a versão barata de quem pede Econômico é a de Mochileiro (hostel ou camping), então o cartão diz o que muda ("Hospedagem em hostel ou camping e refeições mais simples"). Com criança, gestante, idoso ou mobilidade reduzida ela não vai para o 1º lugar: fica onde estava, com o selo "A mais barata". `-barata` só marca quando a diferença aparece no preço. **Como avaliar:** `npm run metrics`, bloco "Roteiros Econômico e Mochileiro, por semana"; o que decide é o PDF, não o clique. `trips.versao` é o número do motor (3 = a versão barata), não a posição na tela.
- **5b. "Jantar e cama":** a opção apaga as outras sem avisar. Ganha o texto "só isso, sem programa à noite" e fica separada das demais (`quiz.ts` e a tela do quiz).
- **5c. Personalizar:** quem pula o tour hoje nunca vê a dica do Personalizar, porque pular marca as duas como vistas. As marcas ficam separadas, e a dica aparece depois que a pessoa rola o 1º dia. No desktop ela fica no canto da janela, porque em cima da barra cobria "Reservar sua viagem". Some em 12 s ou depois de uma tela de rolagem.
- **5d. Tour:** de 6 passos para 3 (trocar parada, personalizar, baixar PDF), com o restante no "?" do roteiro. **Feito em 27/12, com o ok do tech lead:** a 1ª visita mostra os 3; o "Ajuda" abre o completo (6 passos no celular, 7 no desktop), agora com o PDF antes de "Hora de reservar".
- **5e. Guias:** botão para montar o roteiro no meio do texto, só nos guias em que `meio` for bem maior que `fim`. Espera ~100 visitas medidas.
- **5f. INP do `/planejar`** (até 300 ms; meta 200): medir qual toque é lento, com CPU 4x mais lenta, antes de escolher a correção. **Feito (27/12):** o calendário criava um formatador de data por dia e avaliava o mesmo dia várias vezes. O script por toque caiu de 23% a 49% ("1º semestre", de 46 para 23 ms). O tempo total por toque quase não mudou, porque o resto é estilo e pintura: a meta de 200 ms só se confirma com o dado de campo.

## Fora do código

- Pedir à mão, no Search Console, a indexação de `balneario-camboriu/verao-com-criancas`.
- Não mexer em títulos agora.

## Critério de sucesso

Leitura quando houver ~50 pessoas novas com código, ou em 4 semanas:

| Medida | Hoje | Alvo |
| --- | --- | --- |
| Início → 1ª pergunta | 45 de 62 (73%) | ≥ 85% |
| Roteiro → PDF | 3 de 53 roteiros (~6%; pela conta antiga, 4) | ≥ 15% |
| Hub → ferramenta | 1 de 7 | ≥ 25% |

Como ler:

- **PDF.** Até o deploy do lote 1, `pdf` contava também o toque dentro do Instagram, onde nada baixa: 1 dos 4 roteiros com PDF era isso. Os ~8% por pessoa da seção Evidência vêm da conta antiga. O histórico (`trips.pdf_at`) não foi corrigido, então não compare antes e depois sem esse desconto. O toque no app fica em `pdf-app`.
- **Orçamento.** Hoje 25 de 53 roteiros (47%) trazem orçamento. Se cair mais de 10 pontos nos roteiros novos, os cartões opcionais voltam para antes do "Continuar".
- **Hub → ferramenta** se lê pela jornada, por pessoa. `guide_reads` conta toques, serve de tendência.
- **Android e iPhone separados.** No Android, "Abrir no Chrome" leva o código da pessoa e o roteiro (`passe`). No iPhone o link é copiado sem ele, e quem abre no Safari conta como outra pessoa.

Com esse volume, a leitura mostra direção, não prova. Por isso os lotes saem separados, e não como teste A/B.

## Entrega

Testes, typecheck, `data:validate`, `qa:layout` e `/revisao` (`ux-critic`, `product-critic` e, pelo item 4, `seo-critic`). Tudo local. A migração 0032 só roda em produção junto do deploy que você pedir, **antes** de o Worker subir. Se o deploy não for em 27/12/2026, ajuste a data "desde 27/12/2026" em `src/app/admin/metricas/page.tsx`.
