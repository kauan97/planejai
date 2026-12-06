# Para aprovar (06/12/2026, trabalho da madrugada)

Tudo abaixo foi levantado pelos revisores ou pela entrevista e **não foi feito**, porque muda produto, dados com fonte ou páginas indexadas. Para cada item, uma recomendação. Responda pelo número.

## 1. Guias "massivos" (entrevista) — visual, sem mudar title, H1 nem URL

**Medido:** os guias têm de 680 a 1.400 palavras. Não são longos para um guia de viagem. A sensação de "massivo" vem do celular: blocos de texto seguidos, listas longas e nenhum resumo no topo.

- **Opção A (recomendada):**
  - caixa "Em 30 segundos" no topo, com 3 a 5 linhas (campo novo `resumo` no schema, escrito pelo `copywriter`);
  - listas longas de lugares em cartões com foto pequena, nome e uma linha;
  - dicas em cartões destacados;
  - mais espaço entre seções;
  - no celular, o "Nesta página" vira uma faixa rolável, fixa no topo ao rolar.
  - SEO: o texto continua todo no HTML e nada vai para `<details>` fechado. Title, H1 e URL não mudam, então o guardrail não é acionado. O LCP precisa continuar no verde, então as fotos dos cartões entram com `loading="lazy"` e dimensões fixas.
- **Opção B:** seções longas em acordeão fechado. É mais curta na tela, mas o Google pesa menos o texto escondido e a pessoa precisa de mais toques. Não recomendo.
- **Esforço da A:** 1 sessão de código mais 1 do `copywriter` para os resumos de 31 guias. Os resumos entram em lotes; mudar o texto não conta como "guia novo".

## 2. "Guias para a sua viagem" no Resumo do roteiro, por regra

- **Hoje:** há um guia da cidade no Resumo e o de trilhas no ⋯ das trilhas.
- **Proposta:** até 2 guias escolhidos por regra:
  - criança → "com crianças";
  - chuva no mês → "chuva";
  - Carnaval ou janeiro nas datas → o guia da época;
  - pet → o guia de pet, quando existir.
- Fica dentro do acordeão do Resumo, em nova aba, sem bloco novo.
- **Recomendo fazer junto com o item 1.**

## 3. Dia mais leve: duas regras a mais (travel-critic)

- **3a. Praia lotada:** no dia leve, só praia com `crowd` ≤ 0,5 do rascunho, e só na alta temporada. Campeche e Praia Mole em janeiro não são calmas.
  - **Risco:** em Floripa, em janeiro, sobram poucas praias perto da base. Sem candidata, a manhã vira almoço sem pressa.
  - **Recomendo:** sim.
- **3b. Garopaba, julho a novembro:** o dia leve com criança ou idoso ancora na Armação Baleeira ou no mirante das baleias, em vez de praia fria. **Recomendo:** sim.
- **Já feito sem esperar:** o dia leve respeita o horário do lugar (`best_slots`) e, sem criança, não pega parque infantil.

## 4. Curadoria com fonte (a pesquisar e gravar, como na regra de pet)

- **Urubici:** marcar `dirt_road` e o acesso por trilha curta na Cachoeira da Neve, no Xaxim e no Mundo Novo, e criar um aviso de geada de junho a agosto ("sair depois das 9h"). As fontes divergem, então pesquiso página a página e só gravo o que estiver confirmado.
- **Bombinhas:** a Piscina Natural da Sepultura com criança pequena só de dezembro a março (banho). Fora disso, vira caminhada sobre pedras.
- **Mirante das baleias** (Garopaba/Imbituba e Floripa): `season` de julho a novembro, para o motor não escolher fora da temporada.
- **Pergunta:** posso fazer essa pesquisa sozinho e gravar com fonte, como você autorizou para pet, mar e aberto/fechado?

## 5. Ocasião "bodas" (product-critic)

- **Hoje:** "aniversário de casamento" não vira mais "Aniversário". O quiz pergunta a ocasião.
- **Proposta:** renomear a opção do quiz "Lua de mel" para "Lua de mel ou bodas". O motor já trata do mesmo jeito (jantar especial, pôr do sol). No "Entendi", o selo diz "Bodas". Não cria uma ocasião nova.
- **Recomendo:** sim.

## 6. Antes do próximo deploy (técnico)

- **Migrações:** `npx wrangler d1 migrations apply roteirosc --remote` (0003 reportes, 0004 links curtos, 0005 avaliações).
- **iPhone real:**
  - "Baixar PDF" abre a impressão depois de buscar o código? Se o Safari bloquear, a impressão passa a abrir na hora e o QR cai no link longo.
  - "Compartilhar" abre a folha de compartilhar.
- `npm run seo:snapshot` depois do deploy.
