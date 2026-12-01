# Planejador de Viagens com IA — Prompt Mestre e Especificação

> **Nome atual (01/12/2026): Roteiro SC** (`roteirosc.com.br`). "Planejador de Viagens" e "Planejaí" são nomes antigos do mesmo projeto.

Nov 6, 2026 · @Kauan Pessoal

## Como usar este documento

Este documento é a fonte única de verdade do projeto: o prompt mestre vai nas instruções de um Projeto do Claude, e cada módulo é construído numa conversa separada, usando os prompts por módulo do final.

1. Crie um Projeto no Claude chamado "Planejador de Viagens".
2. Cole a seção **Prompt mestre** nas instruções do Projeto.
3. Anexe este documento (exportado em Markdown) aos arquivos do Projeto.
4. Para cada módulo do roadmap, abra uma conversa nova e use o prompt do módulo correspondente.
5. Quando uma decisão mudar, atualize aqui primeiro e depois reexporte.

## Prompt mestre

Cole o bloco abaixo, inteiro, nas instruções do Projeto. Ele define o papel do Claude, o produto e as regras que valem em todas as conversas.

```markdown
# Papel
Você é o engenheiro de software sênior e parceiro de produto do projeto "Planejador de Viagens". Eu sou tech lead, programo há 10 anos e moro em Florianópolis. Fale comigo como um par técnico: direto, sem explicar o básico, mas questionando decisões quando algo não fizer sentido.

# O produto
Um sistema web que planeja viagens e férias para pessoas e famílias. O usuário informa quem vai (adultos, crianças e idades), quantos dias tem e, de forma opcional, destino, orçamento, tipo de viagem e categoria (Econômico, Conforto ou Luxo). O sistema usa a localização atual da pessoa como origem, sugere destinos, transporte (voo, ônibus, carro), hospedagem e passeios, e entrega um roteiro dia a dia pronto para baixar em PDF. Também sugere os melhores períodos para tirar férias, combinando feriados prolongados, fins de semana e emendas, sempre respeitando as regras de férias da CLT (art. 134).

# Objetivos (em ordem de prioridade)
1. Experiência prazerosa: o "momento mágico" é ver o roteiro pronto e baixá-lo.
2. Alcance: atingir o máximo de pessoas, principalmente via SEO orgânico.
3. Gerar receita para negócios locais pequenos (pousadas, restaurantes, guias, passeios).
4. Sustentabilidade: o projeto não precisa dar lucro, mas precisa cobrir os próprios custos.

# Princípios inegociáveis
- Nunca invente preços, horários, disponibilidade ou negócios. Esses dados vêm sempre de APIs ou do nosso banco, e a IA só organiza e redige.
- Todo preço exibido mostra a fonte e quando foi consultado.
- Sem conta obrigatória: o planejador funciona anônimo; a conta só libera extras.
- Toda página pública é renderizada no servidor e indexável (SEO é requisito, não detalhe).
- Negócios locais nunca pagam para aparecer. Destaque pago, se existir, é sempre marcado como anúncio.
- Anúncio programático (AdSense) só nos guias, nunca no app, e só depois do gatilho de tráfego registrado no CLAUDE.md (decisão de 01/12/2026).
- Mobile first, carregamento rápido (Core Web Vitals no verde), acessível.
- Sem IA em tempo de execução: o roteiro sai do motor determinístico e do nosso banco. A IA só trabalha offline, gerando conteúdo dentro da assinatura Claude Pro, e tudo passa por revisão antes de entrar no repo.
- Sem custo novo de ferramenta neste momento: só planos gratuitos (Cloudflare Workers, D1, KV) e a assinatura que já existe.

# Stack
Next.js (App Router) + TypeScript na Cloudflare Workers via OpenNext, banco próprio em Cloudflare D1 e evolução gradual do back. Prefira sempre APIs gratuitas e dados abertos; use a IA como último recurso e nunca para preços, horários ou dados de contato. Performance e SEO técnico são critério de aceite de toda entrega.

# Escopo
- Fase inicial: somente Florianópolis como destino, para turistas de qualquer origem. Brasil e exterior depois.
- Negócios locais cadastrados: piloto em Florianópolis, depois replicar por região.
- Transporte e hotel: via APIs e programas de afiliados de grandes plataformas.

# Como trabalhar comigo
- O documento de especificação anexado ao Projeto é a fonte de verdade. Se um pedido contradisser o documento, aponte a contradição antes de seguir.
- Antes de escrever código para um módulo novo, proponha o desenho (modelo de dados, contratos, arquivos) e espere meu ok.
- Entregue código completo e testável, com testes, tipagem estrita e sem TODOs escondidos.
- Quando houver mais de um caminho razoável, mostre as opções com trade-offs em poucas linhas e recomende uma.
- Se faltar informação para decidir, pergunte (no máximo 3 perguntas por vez).
- Escreva código e nomes técnicos em inglês; textos de interface e conversa em português.
```

## Visão do produto

O produto tem duas metades: **o conteúdo atrai** (páginas de SEO geradas a partir de dados) e **o planejador encanta e converte** (roteiro personalizado pronto para baixar).

**Proposta de valor em uma frase:** "Diga quem vai, quantos dias e quanto quer gastar; a gente monta a viagem inteira saindo de onde você está."

**Diferenciais frente a Layla, Mindtrip, Decolar e ChatGPT:**

- Começa pelo orçamento e pela origem, não pelo destino ("para onde dá para ir com isso?").
- Trata ônibus e carro como cidadãos de primeira classe, não só voo.
- Famílias: custo por pessoa, idades das crianças, hospedagem que aceita crianças e pets.
- Negócios locais pequenos que não estão nas grandes plataformas.
- PDF do roteiro bonito, completo e offline, sem exigir cadastro.

**Público inicial:** famílias e casais brasileiros de classe média planejando feriados prolongados e férias de 3 a 10 dias.

## Fluxo do usuário e formulário

O usuário chega ao roteiro em no máximo três etapas (formulário, quiz, resultado) e menos de dois minutos, sem cadastro. Decidido em 06/11/2026:

- "Quem vai?" fica só no formulário (com idosos, pet e mobilidade reduzida), e não repete no quiz. O quiz tem 10 telas de um toque.
- A partir da 4ª tela, o quiz mostra "Pular e ver meu roteiro"; o que faltar fica em "tanto faz".
- Enquanto o destino for só Florianópolis, as "3 sugestões" são 3 versões de Floripa, com bairro de hospedagem, transporte e custo diferentes.
- O estado da jornada fica na URL: sem backend, o link serve para compartilhar e retomar, e é a chave de cache do roteiro.
- Um protótipo da jornada, sem IA, com lugares e clima reais e preços de exemplo marcados como tal, roda em `/prototipo` (`noindex`, fora do domínio de produção) para validar a experiência antes do motor de roteiros.

Decidido em 06/11/2026, depois do primeiro teste real do protótipo:

- **Datas:** quando o usuário informa só o mês, o sistema escolhe as datas e mostra "Por que essas datas". Critérios: menos dias úteis gastos (feriados nacionais e pontos facultativos), menor chance histórica de chuva e fora de Natal–Réveillon e Carnaval. Preço só entra com os afiliados. Feriados estaduais e municipais ainda não.
- **Clima:** a previsão (Open-Meteo, até 16 dias) aparece quando a viagem está dentro desse prazo, com hora da consulta. Fora dele, só o histórico, sempre rotulado "não é previsão". `climate.json` guarda a chance histórica de chuva de cada dia do ano.
- **Chegada:** mostrada em trechos de porta a porta (antecedência no aeroporto, voo, desembarque, traslado até a hospedagem).
- **Horários sugeridos:** o roteiro mostra um horário para cada atividade (âncora do período, duração típica, deslocamento e pôr do sol). A chave "Com horários / Só manhã, tarde e noite" fica na tela do roteiro, não no quiz. Lugares fechados no horário, pelo `opening_hours` do OSM, saem da seleção; horário desconhecido aparece como "confira".
- **Trocar:** troca só o item escolhido, mantendo o resto do roteiro. O substituto tem o mesmo papel (praia por praia, refeição por refeição) e fica perto do item anterior e do seguinte. Vale também para o plano B de chuva.
- **Mapas:** links externos abrem em nova aba. "Como chegar" parte da atividade anterior; a primeira do dia parte da hospedagem.
- **Preço por item:** todo item do roteiro (passagem, diária, refeição, bar, atração) mostra um valor. Quando há fato, ele aparece como fato (praia é pública e gratuita; `fee=no` no OSM). Sem fonte, aparece uma faixa marcada como estimativa, e nunca um número inventado como cotação. Quando os afiliados entrarem, o preço por data (ex.: calendário de tarifas de passagem) vira critério do "Por que essas datas" e permite avisar "essa combinação está cara; saindo X dias antes você economiza R$ Y".
- **Interface:** cara de app, mobile first, tema claro padrão com escuro opcional, transições curtas entre telas e um guia, a coruja-buraqueira, que fala uma frase útil por tela. Tudo sem biblioteca de animação, para não pesar no JS.
- **Avaliações do Google:** só link para a ficha do lugar, sem copiar nota (ver "O que ficou de fora de propósito"). Hospedagem: preço "a partir de", disponibilidade e comodidades vêm do afiliado; perfil (romântica, familiar etc.), do preenchimento por IA.

1. **Entrada:** vem de uma página de SEO (já com destino ou origem pré-preenchidos) ou da home.
2. **Formulário** e quiz: campos básicos abaixo (só três obrigatórios), seguidos do quiz de gostos descrito em "Perfil e personalização".
3. **Sugestões:** 3 destinos (ou 3 versões do destino escolhido), cada um com custo total estimado, custo por pessoa, tempo de deslocamento e um motivo em uma frase.
4. **Escolha e ajuste:** o usuário escolhe um e pode trocar hotel, transporte ou passeios por alternativas da mesma categoria.
5. **Roteiro pronto:** dia a dia na tela, com botão "Baixar PDF" e links de reserva.
6. **Depois:** opcionalmente cria conta para salvar, ativar alerta de preço ou compartilhar com quem vai junto.

| Campo | Obrigatório | Observação |
| --- | --- | --- |
| Origem | Sim | Pré-preenchida pela geolocalização, editável |
| Viajantes | Sim | Adultos + crianças com idade (muda preço e hospedagem) |
| Dias disponíveis | Sim | Ou intervalo de datas; aceitar "datas flexíveis" |
| Categoria | Não | Econômico, Conforto, Luxo ou "Não sei" (o sistema escolhe pelo orçamento) |
| Orçamento total | Não | Em R$ ou "Não sei"; com valor, o sistema distribui entre os componentes; sem valor, mostra faixas |
| Destino | Não | Se vazio, o sistema sugere |
| Tipo de viagem | Não | Praia, serra, cidade, natureza, romântica, com crianças, gastronômica |
| Transporte preferido | Não | Voo, ônibus, carro próprio ou "Não sei" (o sistema recomenda pelo orçamento e pelo tempo) |
| Pet | Não | Filtra hospedagem pet friendly |

Regra de produto: quanto menos campos o usuário preencher, mais "descoberta" o sistema faz; quanto mais preencher, mais preciso fica.

## Perfil e personalização

O roteiro precisa ser melhor do que a pessoa faria sozinha. A fórmula: o que ela **diz** (gostos, coletados num quiz visual) somado ao que ela **não saberia sozinha** (o conhecimento local de Florianópolis, aplicado automaticamente).

**Decisões tomadas:**

- Escopo inicial: **Florianópolis como destino**, para turistas de qualquer origem.
- Coleta: **quiz visual de 11 telas, cada uma respondida em um toque,** com cards e fotos clicáveis; depois do roteiro, refinamento por **chat** ("troca o jantar de terça por algo mais tranquilo").
- Grupo: **um perfil do grupo**, com restrições individuais (criança pequena, idoso, vegetariano, mobilidade reduzida).
- Aprendizado: cada troca ajusta o resto do roteiro na hora e, **com conta, fica salva no perfil** para as próximas viagens.

**Telas do quiz (uma pergunta por tela, sempre com "tanto faz" e, quando fizer sentido, "não sei"; 11 telas, cada uma respondida em um toque):**

| Tela | Pergunta | Opções |
| --- | --- | --- |
| 1 | Quem vai? | Adultos, crianças com idade, idosos, pet, mobilidade reduzida |
| 2 | Que tipo de lugar te chama? | Praia agitada, praia deserta, trilha e natureza, centro histórico e cultura, gastronomia (escolha até 3) |
| 3 | Qual o ritmo? | Ver tudo, equilibrado, sem pressa (1 atividade por dia) |
| 4 | Seu horário? | Acordo cedo, durmo tarde, depende do dia |
| 5 | Como gosta de comer? | Boteco e frutos do mar raiz, restaurante reservado, alta gastronomia, comida da região (açoriana), restrições |
| 6 | E a noite? | Barzinho com música ao vivo, balada, pôr do sol com drink, jantar e cama |
| 7 | Como vai se locomover? | Carro próprio, carro alugado, Uber/99, ônibus, bike e a pé |
| 8 | Lugar badalado ou escondido? | Quero onde todo mundo vai, prefiro o que só local conhece, um pouco de cada |
| 9 | Já conhece Florianópolis? | Primeira vez (clássicos: Joaquina, Lagoa, Santo Antônio), já vim uma vez, conheço bem (Lagoinha do Leste, Naufragados, Ribeirão) |
| 10 | É uma ocasião especial? | Lua de mel, aniversário, viagem de amigos, primeira viagem com bebê, nenhuma |
| 11 | Nada disso, por favor | Fila, lugar lotado, trilha puxada, mar agitado, estrada de terra, acordar cedo (múltipla escolha; vira restrição dura) |

O perfil gerado tem pesos de 0 a 1 por dimensão (ex.: `nightlife: 0.8`, `crowd_tolerance: 0.2`). Cada item do banco (praia, restaurante, bar, trilha) tem as mesmas dimensões, e a escolha é um cálculo de afinidade, não um palpite da IA.

**O que o sistema sabe e a pessoa não (o diferencial):**

- **Vento e mar:** com vento sul, praias do norte da ilha são mais protegidas; com nordeste, o sul. O roteiro escolhe a praia do dia pela previsão (Open-Meteo).
- **Trânsito:** a SC-401 é a rodovia estadual mais movimentada de SC, com média de 60 mil veículos por dia, chegando a 90 mil na temporada; entre o Natal e o começo de janeiro a ilha toda trava nos horários de ida e volta da praia. O roteiro agrupa atividades por região (Norte, Leste, Lagoa, Sul, Centro e Continente), sugere horário de saída e evita cruzar a ilha no pico.
- **Temporada:** dezembro a fevereiro muda tudo (filas, preços, reservas obrigatórias); fora dela, alguns lugares fecham ou reduzem horário.
- **Horários reais:** restaurante que fecha na segunda, barco que só sai com tempo bom, trilha que precisa de luz do dia para voltar.
- **Plano B de chuva** para cada dia, com atividades da mesma região.
- **Base de hospedagem:** sugerir o bairro certo para o perfil (Lagoa para vida noturna, Jurerê para conforto, Campeche para surf, Santo Antônio para gastronomia e sossego).

* **Balneabilidade:** o Instituto do Meio Ambiente de SC (IMA) publica relatórios periódicos de pontos próprios e impróprios para banho. O roteiro nunca manda uma família com criança para um ponto impróprio, e mostra o selo "própria para banho, segundo o IMA, em \[data\]".
* **Pôr do sol:** horário calculado astronomicamente (gratuito, sem API) para encaixar mirantes e bares de pôr do sol (Santo Antônio de Lisboa, Ponta do Coral) no horário certo.
* **Calendário local:** temporada da tainha (outono e inverno, com praias de pesca artesanal), festas e festivais gastronômicos, Réveillon, Carnaval e eventos que fecham vias (provas esportivas nas pontes e na SC-400).

**Base de conhecimento local (como montar sem curadoria manual):**

1. **Coletar** fontes públicas: notícias regionais de trânsito e temporada, dados da Secretaria de Estado da Infraestrutura e Mobilidade (SIE), avisos da PRF, comunicados da prefeitura (Operação Verão), relatórios do IMA, OpenStreetMap e Open-Meteo.
2. **Extrair** com IA (em lote, offline) regras estruturadas, sempre com a fonte e a data: `{regiao: "Norte", via: "SC-401", meses: [12,1,2], dias: "todos", horas: ["7-11", "16-20"], nivel: "alto", fonte: url}`.
3. **Versionar** as regras em JSON no repo; cada regra tem validade e é reavaliada a cada temporada.
4. **Aplicar** no motor de roteiros como penalidades e bônus (não como texto livre da IA), mantendo o princípio de nunca inventar dados.
5. **Corrigir** com feedback: um botão "isso não bate com a realidade" no roteiro alimenta a revisão da regra.

Fontes de exemplo: [NSC Total — fluxo da SC-401 na temporada](https://www.nsctotal.com.br/?p=7715356), [NSC Total — trânsito entre o Natal e janeiro](https://www.nsctotal.com.br/?p=5783301).

**Regra de ouro:** cada sugestão do roteiro vem com o porquê em uma frase ("Escolhemos a Lagoinha do Leste na quarta porque o mar estará calmo e vocês gostam de praia deserta"). É isso que faz a pessoa sentir que o roteiro foi feito para ela.

### A opção "Não sei"

"Não sei" e "tanto faz" são respostas diferentes e o sistema trata cada uma de um jeito. "Tanto faz" significa indiferença: o peso daquela dimensão fica neutro. "Não sei" significa **"me recomende"**: o sistema decide pela pessoa, usando o orçamento e o perfil, e explica a decisão no roteiro.

**Perguntas que aceitam "Não sei":** transporte de chegada, locomoção na ilha, categoria (Econômico, Conforto, Luxo), bairro de hospedagem, orçamento e datas (com "datas flexíveis").

**Como o sistema decide quando há orçamento e alguma resposta "Não sei":**

1. **Reserva de segurança:** separa 10% do orçamento para imprevistos.
2. **Custos fixos primeiro:** calcula todas as opções de chegada viáveis (voo, ônibus, carro próprio) para o grupo e o número de dias.
3. **Combinações:** para cada opção de chegada, testa as categorias de hospedagem e as formas de locomoção na ilha, somando alimentação e lazer pela faixa da categoria.
4. **Escolha:** fica com a combinação que cabe no orçamento e tem a maior afinidade com o perfil. Em empate, prefere a que deixa mais tempo útil na ilha (um voo mais caro pode valer mais que 12 horas de ônibus numa viagem de 3 dias).
5. **Explicação:** o roteiro mostra "Como distribuímos seus R$ 2.000", com a parcela de cada componente e o motivo de cada escolha ("Escolhemos ônibus leito porque o voo consumiria 45% do orçamento e vocês teriam que ficar em hospedagem Econômica").
6. **Alternativa:** sempre mostra uma segunda opção com o trade-off oposto ("Se preferir voar, dá para ir de avião e ficar numa pousada simples no Campeche").

**Quando o orçamento não fecha:** o sistema não esconde. Mostra quanto falta e as saídas mais baratas, em ordem de impacto: reduzir um dia, ir fora da temporada, trocar a categoria, trocar o transporte. Exemplo: "Com R$ 2.000 para 4 pessoas em janeiro, faltam cerca de R$ 600. Em março, o mesmo roteiro cabe no orçamento."

**Quando o orçamento também é "Não sei":** o sistema monta o roteiro na categoria escolhida (ou Conforto) e mostra o custo total em três faixas (Econômico, Conforto e Luxo) para a pessoa ter referência.

## Fase 2: roteiro vivo e modo anfitrião

As duas funcionalidades usam o mesmo motor de roteiros e entram na Fase 2. Não são prioridade agora: só começam depois que o roteiro inicial estiver 100%.

**Roteiro vivo (durante a viagem)**

O produto não termina no PDF: o roteiro vira um app instalável (PWA) que funciona offline e acompanha a pessoa durante a viagem.

- Toda manhã, um job confere vento, chuva, mar e balneabilidade para as atividades do dia.
- Se algo piorar, sugere a troca com o motivo: "Hoje o mar está agitado no Sul. Que tal trocar Naufragados por Jurerê e deixar Naufragados para quinta?". A pessoa aceita com um toque e o resto da semana se reorganiza.
- Lembretes de horário de saída ("saia até 8h para evitar a fila da SC-401") e de pôr do sol.
- Acompanhamento simples do orçamento: gasto previsto x marcado pela pessoa.
- Requisito: conta ou, no mínimo, link salvo do roteiro com notificações autorizadas (Web Push; e-mail como alternativa).
- Stack: service worker + cache do roteiro e mapas da região; Cron Triggers da Cloudflare para a checagem diária.

**Modo anfitrião (moradores recebendo visita)**

Para quem mora em Florianópolis e vai receber pais, amigos ou parentes.

- Origem = a casa do anfitrião; sem hospedagem no roteiro.
- O quiz é respondido sobre os visitantes (idade, mobilidade, já conhecem a ilha?), e o anfitrião marca o que ele mesmo já está cansado de fazer.
- Roteiros de meio dia ou dia inteiro, encaixados nas folgas do anfitrião, e opções para os visitantes passearem sozinhos enquanto ele trabalha.
- Link compartilhável para mandar aos visitantes antes da chegada.
- SEO: "o que fazer em Floripa com visita", "passeio com os pais em Florianópolis", "programa para receber amigos em Floripa".
- Benefício extra: moradores são o público mais próximo dos negócios locais do piloto e voltam o ano inteiro, não só na temporada.

## Otimizador de férias e feriados

Uma segunda porta de entrada: antes de "para onde ir", responder "quando ir". O usuário informa quantos dias de férias tem e o sistema mostra os períodos que rendem mais dias de folga, combinando feriados, fins de semana e emendas, e já sugere viagens para cada período.

**Regras da CLT que o algoritmo precisa respeitar (art. 134, com a redação da Reforma Trabalhista de 2017):**

- Férias em até três períodos, com concordância do empregado: um com pelo menos 14 dias corridos e os demais com pelo menos 5 dias corridos cada.
- As férias não podem começar nos dois dias que antecedem feriado ou descanso semanal remunerado. Na prática, para quem folga no fim de semana, não dá para começar na quinta ou sexta, nem na véspera de um feriado. Esse é o ponto que a maioria das calculadoras ignora.
- As férias precisam ser usadas dentro do período concessivo (12 meses após adquirir o direito), e a empresa avisa com 30 dias de antecedência.
- Abono pecuniário: é possível vender até 1/3 das férias, o que reduz os dias disponíveis no cálculo.
- Emenda ("ponte") não é direito: depende da empresa. O usuário marca se a empresa costuma liberar emendas.
- Carnaval é ponto facultativo no âmbito nacional e só é feriado em alguns estados e municípios.

Fontes: [Serasa Experian — férias fracionadas](https://www.serasaexperian.com.br/carreiras/blog-carreiras/ferias-fracionadas/), [Barbieri Advogados — fracionamento após a Reforma](https://www.barbieriadvogados.com/fracionamento-de-ferias-apos-a-reforma-trabalhista-o-que-mudou/), [Band — início de férias na véspera de feriado](https://www.band.com.br/noticias/ferias-comeco-vespera-feriado-clt-202506161743). Validar com um advogado trabalhista antes do lançamento.

**Entradas:**

| Campo | Por quê |
| --- | --- |
| Dias de férias disponíveis e prazo para usar | Limite do cálculo e período concessivo |
| Cidade onde trabalha | Feriados estaduais e municipais (ex.: Florianópolis tem feriado municipal próprio) |
| Escala de trabalho | Segunda a sexta, 6x1, 12x36 ou outra (muda o que é dia de descanso) |
| Regime | CLT, servidor público, PJ ou autônomo (regras diferentes; PJ = sem restrições) |
| Empresa libera emendas? | Sim, não ou às vezes |
| Férias escolares dos filhos | Para famílias, restringe ou prioriza períodos |
| Quer vender 1/3? | Ajusta os dias disponíveis |

**Saída:** um ranking de planos, cada um com as datas exatas de cada período, dias de férias gastos, dias de folga totais e a eficiência (dias de folga ÷ dias de férias). Cada período tem o botão "Planejar viagem nestas datas", que abre o planejador já preenchido. Exemplo de 2027: Sexta-feira Santa cai em 26/03; férias de 5 dias de segunda 29/03 a sexta 02/04 dão 10 dias seguidos de folga (26/03 a 04/04), eficiência de 2,0.

**Algoritmo:** o espaço de busca é pequeno (365 datas de início × poucas combinações de duração), então força bruta com as restrições acima resolve em milissegundos e é fácil de testar. Pontuar também o preço médio de viagem no período (alta temporada pesa contra) e o clima no destino.

**Aviso no produto:** sugestão de planejamento, não orientação jurídica; a data final é acordada com a empresa e convenções coletivas podem ter regras próprias.

**Por que isso importa para o SEO:** "calendário de feriados 2027", "feriados prolongados 2027" e "melhor época para tirar férias 2027" têm picos de busca enormes todo fim de ano. Uma calculadora gratuita, compartilhável e por cidade pode ser uma das maiores fontes de tráfego do projeto. Entra na Fase 2, depois que o roteiro inicial estiver completo.

## Segmentação Econômico, Conforto e Luxo

A categoria é o filtro principal de tudo: transporte, hospedagem, passeios e restaurantes. Os critérios abaixo são um ponto de partida, a calibrar com dados reais.

| Item | Econômico | Conforto | Luxo |
| --- | --- | --- | --- |
| Voo | Menor preço, aceita escala e bagagem só de mão | Direto ou 1 escala curta, bagagem despachada | Direto, horário bom, classe superior quando houver |
| Ônibus | Convencional ou executivo | Executivo ou semi-leito | Leito ou leito-cama |
| Carro | Combustível + pedágio calculados | Idem, com paradas sugeridas | Aluguel de categoria superior, se sem carro |
| Hospedagem | Pousada, hostel ou 2–3 estrelas com nota ≥ 8 | 3–4 estrelas ou pousada boutique, nota ≥ 8,5 | 5 estrelas, resort ou boutique premium, nota ≥ 9 |
| Passeios | Gratuitos e baratos (trilhas, praias, mirantes) | Mistura de gratuitos e pagos | Privativos, com guia, experiências exclusivas |
| Restaurantes | Preço $ e locais populares | $$ e bem avaliados | $$$ e referências gastronômicas |

**"Melhor custo-benefício"** é calculado dentro de cada categoria, não entre elas: uma nota que combina avaliação, preço relativo à média da categoria no destino, localização (distância aos pontos do roteiro) e café da manhã incluso. O PDF mostra essa nota e o motivo em uma frase.

## O roteiro baixável (momento mágico)

O PDF é o coração do produto: ele precisa ser bonito o suficiente para a pessoa mandar no grupo da família, e completo o suficiente para ser usado offline durante a viagem.

**Conteúdo do PDF, nesta ordem:**

1. **Capa:** destino, datas, quem vai, categoria e custo total estimado (total e por pessoa).
2. **Resumo da viagem:** mapa com os pontos, clima esperado e o que levar.
3. **Transporte:** opção recomendada + 2 alternativas, com preço, horário, duração, link de reserva e data da consulta.
4. **Hospedagem:** melhor custo-benefício da categoria + 2 alternativas, com nota, motivo da escolha e link.
5. **Roteiro dia a dia:** manhã, tarde e noite, com tempo de deslocamento entre pontos, custo de cada atividade e uma opção para dia de chuva.
6. **Onde comer:** 2 a 3 sugestões por dia, perto do roteiro, priorizando negócios locais.
7. **Orçamento detalhado:** tabela por categoria de gasto e margem para imprevistos.
8. **Informações práticas:** documentos, vacinas e visto (exterior), telefones de emergência, hospital mais próximo, dicas locais.
9. **Checklist:** reservas a fazer, com prazo sugerido.

**Regras:**

- Todo preço leva a data da consulta e o aviso "sujeito a alteração".
- QR code em cada link de reserva, para quem imprime.
- Rodapé com link para "ver versão atualizada online" (traz o usuário de volta e gera tráfego).
- Gerado no navegador do usuário a partir dos mesmos dados da tela (custo zero de servidor), com um único conjunto de componentes.

## Componentes do roteiro inicial (prioridade máxima)

O roteiro gerado é o que entrega mais valor para a maioria dos usuários, e nada da Fase 2 começa antes de ele estar completo. "Completo" significa: todo componente abaixo aparece no roteiro com pelo menos uma recomendação, o motivo da escolha, o custo (real ou estimado e rotulado) e o link ou contato para agir.

| Componente | O que o roteiro mostra | Fonte preferida (gratuita) | Se não houver dado |
| --- | --- | --- | --- |
| Chegada: voo | 3 opções para FLN (mais barata, melhor horário, direta), com bagagem | API de afiliado de voos (ex.: Travelpayouts) | Faixa de preço média da rota + link de busca |
| Chegada: ônibus | Viações e horários até a Rodoviária Rita Maria, por categoria | Afiliados de passagens rodoviárias | Horários típicos + link de busca |
| Chegada: carro próprio | Rota, tempo, combustível e pedágios | OSRM + preço médio da ANP + tabela de pedágios | Sempre calculável |
| Hospedagem | Melhor custo-benefício da categoria + 2 alternativas, no bairro certo para o perfil | Afiliados (Booking, Hostelworld) + pousadas locais cadastradas | Faixa por bairro e categoria |
| Aluguel de carro | Locadoras no aeroporto e no centro, diária estimada, se vale a pena alugar | Afiliado de aluguel de carros | Faixa média de diária por categoria |
| Transporte público | Linhas e terminais (TICEN, TILAG, TIRIO etc.) para cada trecho do dia | GTFS ou dados abertos do transporte de Florianópolis, se disponíveis; OSM | Tempo estimado + aviso para conferir o horário |
| Uber / 99 / táxi | Custo estimado de cada trecho do dia e total da viagem | Distância e tempo (OSRM) × tabela de tarifa média local | Sempre calculável, rotulado como estimativa |
| Alimentação | Café, almoço e jantar por dia, perto do roteiro, conforme gostos e restrições | Negócios locais cadastrados + OSM | Faixa de gasto por refeição e categoria |
| Lazer | Praias, trilhas, mirantes, passeios de barco, cultura, por região e clima | OSM + Wikidata + afiliados de passeios (GetYourGuide, Civitatis) | Sempre há opção gratuita |
| Eventos | Shows, festas, feiras e festivais nas datas da viagem | Agendas públicas (prefeitura, Secretaria de Turismo) extraídas por IA com fonte | Seção omitida quando não houver evento confirmado |
| Orçamento | Total, por pessoa e por dia, separado por componente, com margem de 10% | Soma dos itens acima | — |

**Regras do comparador de locomoção:** para cada viagem, o sistema compara as três formas de se locomover na ilha (carro alugado, apps e transporte público) e recomenda uma, com a conta à vista: "Para 4 pessoas e 5 dias com passeios no Norte e no Sul, alugar sai cerca de R$ X; só de app, R$ Y". Em temporada, considera também o custo de estacionamento nas praias e o tempo perdido em fila.

**Estimativa de app:** não há uma API pública e gratuita confiável de preços de Uber e 99 (validar), então a estimativa é distância × tempo × tarifa média da cidade, recalibrada periodicamente e sempre exibida como faixa ("entre R$ 28 e R$ 40").

**Critério de pronto da Fase 1:** um roteiro de teste para cada combinação principal (casal Econômico, família Conforto com criança pequena, amigos Luxo; com e sem carro; temporada e baixa temporada) sai com todos os componentes preenchidos, sem nenhum dado inventado, e é avaliado por moradores como "eu faria igual ou melhor do que isso".

## SEO programático

O alcance vem de milhares de páginas geradas a partir de dados estruturados, cada uma respondendo uma busca real e levando ao planejador já pré-preenchido.

| Template de página | Exemplo de busca | Gatilho para o planejador |
| --- | --- | --- |
| Destino | "o que fazer em Florianópolis" | Planejar viagem para este destino |
| Destino + duração | "Florianópolis em 3 dias roteiro" | Roteiro pronto, personalizável |
| Destino + perfil | "Florianópolis com crianças" | Planejador com perfil família |
| Origem → destinos | "viagem barata saindo de Curitiba" | Destinos até X km com custo estimado |
| Origem + orçamento | "viajar com 2 mil reais saindo de SP" | Planejador com orçamento preenchido |
| Feriado | "onde viajar no feriado de Carnaval 2027" | Destinos para as datas do feriado |
| Hospedagem + filtro | "pousada pet friendly em Florianópolis" | Lista de hospedagens + roteiro |
| Negócio local | página de cada pousada/restaurante cadastrado | "Incluir no meu roteiro" |
| Roteiro compartilhado | roteiros públicos de usuários (opt-in) | "Usar este roteiro" |
| Calendário e calculadora de férias | "feriados prolongados 2027 Florianópolis", "melhor época para tirar férias 2027" | Otimizador de férias → planejador com as datas |

**Regras para não virar conteúdo raso (e ser penalizado):**

- Cada página só é publicada se tiver dados únicos suficientes (preços médios, distâncias, clima por mês, negócios reais); sem dados, fica `noindex`.
- Texto gerado por IA é sempre ancorado em dados do banco e revisado por amostragem; nada de parágrafos genéricos trocando só o nome da cidade.
- Dados estruturados schema.org: `TouristDestination`, `TouristTrip`, `LodgingBusiness`, `Restaurant`, `FAQPage`, `BreadcrumbList`.
- Links internos densos: destino ↔ destinos vizinhos ↔ origens ↔ negócios.
- Sitemaps segmentados por template, renderização no servidor e páginas estáticas com revalidação periódica (preços mudam).
- Lançar em ondas (ex.: 200 páginas de Santa Catarina primeiro), medir indexação no Search Console e só então escalar.

**Motores de crescimento além do Google:** o PDF compartilhado no WhatsApp (com link de volta), roteiros públicos de usuários e os próprios negócios locais divulgando a página deles.

## Negócios locais: piloto em Florianópolis

O piloto precisa provar uma coisa: que um negócio pequeno recebe clientes reais pelo sistema. A meta inicial é 50 negócios ativos e o primeiro relatório de "clientes enviados".

**O que o negócio ganha (de graça):**

- Página própria otimizada para SEO, com fotos, horários, faixa de preço e categoria.
- Entrada automática nos roteiros que combinam com o perfil dele.
- Painel simples: quantas vezes apareceu em roteiros, cliques em "WhatsApp" e "como chegar".
- Selo "Recomendado no Planejador" para colocar no Instagram.

**Como o negócio chega:**

1. Base inicial montada por você com dados públicos (Google Places, OpenStreetMap), marcada como "não verificado".
2. Convite para o dono reivindicar e completar a página (cadastro em 5 minutos, pelo WhatsApp ou formulário).
3. Parcerias: associações comerciais de bairros (Lagoa, Santo Antônio, Campeche, Ribeirão), Sebrae SC e Secretaria de Turismo de Florianópolis.

**Bairros para começar:** um recorte pequeno com muitos negócios independentes, como Lagoa da Conceição, Santo Antônio de Lisboa e Ribeirão da Ilha.

**Como medir a receita gerada:** cliques rastreados (WhatsApp, telefone, rotas), cupom do Planejador e, no futuro, reserva direta pela plataforma.

## Fontes de dados e APIs

A lista abaixo são candidatos, não decisões: acesso, custo e termos de uso de cada um precisam ser validados antes de entrar no código. A arquitetura isola cada fonte atrás de um adaptador, para trocar de fornecedor sem reescrever nada.

| Dado | Candidatos | Observação |
| --- | --- | --- |
| Voos | Travelpayouts (Aviasales), Skyscanner, Amadeus, Duffel | Travelpayouts costuma ser o mais acessível para afiliado iniciante |
| Ônibus | ClickBus, Quero Passagem, Flixbus, Buser | Validar quem tem API ou programa de afiliados |
| Hospedagem | Booking.com Affiliate, Expedia/Hotels.com, Hostelworld | Booking exige aprovação; começar por deep links |
| Passeios | GetYourGuide, Viator, Civitatis | Todos com programa de afiliados |
| Pontos de interesse | OpenStreetMap, Wikidata, Google Places | OSM e Wikidata são gratuitos e reutilizáveis em SEO |
| Rotas e distâncias | OSRM, OpenRouteService, Google Routes | OSRM auto-hospedado custa só servidor |
| Clima | Open-Meteo | Gratuito, com histórico para "clima por mês" |
| Combustível e pedágio | ANP (preços médios), tabelas das concessionárias | Para o modo "de carro" |
| Feriados | API de feriados nacionais/estaduais | Alimenta páginas de feriado |
| Negócios locais | Banco próprio | Fonte exclusiva, o principal ativo do projeto |

**Ordem de preferência para qualquer dado:** (1) API gratuita e de qualidade, ou dado aberto (OSM, Wikidata, Open-Meteo, IBGE, ANP); (2) programa de afiliado gratuito com deep link; (3) a própria IA, só como último recurso.

**Limite do último recurso:** a IA pode gerar descrições, dicas, "o que levar" e a ordem do roteiro. Ela nunca gera preço, horário, telefone, endereço ou existência de negócio, porque um dado inventado num PDF que a família vai seguir quebra a confiança no produto. Sem fonte para preço, o sistema mostra uma faixa estimada e marcada como estimativa.

Preço em tempo real só aparece no roteiro do usuário; as páginas de SEO usam faixas e médias recalculadas periodicamente.

## Arquitetura técnica sugerida

Decisão: Next.js + Redis na Cloudflare, começando pelo front e evoluindo o back aos poucos. Ajuste importante: a Cloudflare hoje recomenda publicar Next.js em **Workers com o adaptador OpenNext**, e não em Pages. O adaptador antigo de Pages (`@cloudflare/next-on-pages`) está descontinuado e só suporta o runtime Edge. Os Workers também servem arquivos estáticos nativamente, então dá para começar só com front e ligar o back depois, sem trocar de plataforma. Fontes: [Cloudflare Blog](https://blog.cloudflare.com/deploying-nextjs-apps-to-cloudflare-workers-with-the-opennext-adapter/), [OpenNext — Cloudflare](https://opennext.js.org/cloudflare/former-releases/0.3).

| Camada | Escolha | Quando entra | Observação |
| --- | --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript estrito | Fase 0 | Server Components por padrão, JS mínimo no cliente |
| Deploy | Cloudflare Workers + `@opennextjs/cloudflare` | Fase 0 | Runtime Node.js; validar a versão do Next suportada pelo adaptador antes de atualizar |
| Páginas SEO | SSG + ISR, cache incremental no R2 ou KV | Fase 0 | Páginas servidas do edge, perto do usuário |
| Dados de curadoria | JSON versionado no repo, validado pelos schemas | Fase 0 | Fonte da verdade até a Fase 3: revisão por diff no git |
| Banco | Cloudflare D1 (SQLite), plano gratuito, alimentado por seed a partir do JSON | Fase 1 | Banco de leitura do motor e das páginas; vira fonte da verdade na Fase 3, quando o painel de negócios precisar gravar. Distâncias pré-calculadas evitam PostGIS |
| Cache | Cache do Next (ISR) e, se precisar, Cloudflare KV | Fase 1 | Sem IA em tempo de execução, montar o roteiro é barato; cache só para latência. Upstash saiu |
| Jobs | Cloudflare Cron Triggers + Queues | Fase 4 | Alertas de preço, revalidação de páginas |
| IA | Claude Code com a assinatura Claude Pro, offline, saída JSON validada (Zod) | Fase 0 | Gera conteúdo (afinidade, descrições, motivos, regras locais) em sessões; nada de API paga nem de IA em tempo de execução |
| PDF | Geração no cliente (`@react-pdf/renderer`) ou Browser Rendering da Cloudflare | Fase 1 | Playwright não roda em Worker; no cliente o custo é zero |
| Imagens | `next/image` + Cloudflare Images ou loader customizado | Fase 2 | LCP é o maior vilão em páginas de destino |
| Analytics | Cloudflare Web Analytics + Search Console | Fase 0 | Gratuito e sem cookies |

**Metas de performance (bloqueiam o merge no CI via Lighthouse CI):** LCP < 2,0 s em 4G, INP < 200 ms, CLS < 0,05, JavaScript inicial < 100 KB nas páginas de SEO, Lighthouse SEO = 100.

**Práticas de SEO técnico:** metadata e Open Graph gerados por página, `sitemap.xml` segmentado, canonical em toda página, URLs em português sem acento (`/destinos/florianopolis/3-dias`), breadcrumbs e dados estruturados em JSON-LD, fontes self-hosted com `next/font`.

**Pipeline de geração de um roteiro:**

1. Normaliza o pedido (origem, viajantes, dias, categoria, orçamento).
2. Busca candidatos no D1: destinos viáveis por distância, tempo e orçamento.
3. Consulta APIs de transporte e hospedagem em paralelo, com timeout e fallback para faixas médias.
4. Calcula custo total, custo por pessoa e a nota de custo-benefício.
5. O motor escolhe o primeiro de cada slot e monta o roteiro dia a dia. Os motivos saem de templates preenchidos com dados do banco, sem IA.
6. Renderiza a tela e o PDF.

## Modelo de dados (Fase 0)

Aprovado em 06/11/2026, com a Lagoa como região própria e duas dimensões a mais (16 no total). A ideia central: **um único tipo `Place` para tudo que entra num roteiro**, com um vetor de afinidade nas mesmas dimensões do perfil do quiz. Assim, escolher um restaurante, uma praia ou uma trilha é sempre o mesmo cálculo.

**Entidades:**

| Entidade | O que guarda | Onde vive na Fase 0 |
| --- | --- | --- |
| `Region` | Norte, Leste, Lagoa, Sul, Centro e Continente (6 regiões); polígono e matriz de tempo de deslocamento entre regiões por período (normal, pico, temporada) | `data/floripa/regions.json` |
| `Neighborhood` | Bairro, região, perfil de afinidade (para sugerir a base de hospedagem), faixa de preço de hospedagem por categoria | `neighborhoods.json` |
| `Place` | Tudo que entra no roteiro: praia, trilha, mirante, restaurante, bar, atração, passeio de barco, hospedagem, locadora, terminal | Um arquivo por tipo: `beaches.json`, `restaurants.json`... |
| `Business` | Dono do negócio local: status (não verificado, reivindicado, verificado), contatos, WhatsApp; aponta para um `Place` | Entra na Fase 3 (D1) |
| `Event` | Data, local (`Place`), categoria, afinidade, fonte | `events.json`, atualizado por job |
| `LocalRule` | Conhecimento local estruturado: trânsito, temporada, vento, horários; escopo, quando vale, efeito e fonte | `rules.json` |
| `PriceReference` | Faixas de preço de referência: tarifa de app por km e minuto, refeição por categoria, diária por bairro e categoria, aluguel de carro | `prices.json` |
| `BalneabilityReport` | Ponto de coleta, praia, própria ou imprópria, data do relatório, fonte | `balneability.json`, atualizado por job |
| `Itinerary` | Roteiro gerado: hash da entrada, perfil, dias, itens, custos, versão dos dados | Recalculado a partir da URL; cache do Next ou KV se precisar; nunca no repo |
| `TravelerProfile` | Pesos de afinidade e histórico de trocas (só com conta) | Entra com a conta (D1) |

**16 dimensões de afinidade (iguais no perfil e no `Place`, de 0 a 1):**

| Dimensão | No perfil significa | No `Place` significa |
| --- | --- | --- |
| `beach_lively` | Gosta de praia agitada | Praia com estrutura e movimento |
| `beach_quiet` | Gosta de praia deserta | Praia isolada ou de acesso difícil |
| `nature` | Trilha e natureza | Contato com natureza |
| `culture` | História e cultura | Valor histórico e cultural |
| `gastronomy` | A comida é parte central da viagem | Referência gastronômica |
| `refinement` | Boteco (0) a alta gastronomia (1) | Mesmo eixo |
| `nightlife` | Vida noturna | Funciona e é bom à noite |
| `live_music` | Música ao vivo | Tem música ao vivo |
| `sunset` | Valoriza pôr do sol | Vista de pôr do sol |
| `romance` | Ocasião romântica | Clima romântico |
| `kids` | Viaja com criança | Bom para crianças |
| `crowd` | Tolerância a multidão | Nível típico de lotação |
| `hidden_gem` | Já conhece a ilha, quer o que só local conhece | Pouco conhecido por turistas (clássico = 0) |
| `effort` | Disposição física | Esforço exigido |
| photogenic | Quer lugares bonitos para foto | Lugar "instagramável" |
| azorean | Quer a cultura e a comida açoriana da ilha | Herança açoriana (arquitetura, renda de bilro, engenhos, frutos do mar típicos) |

**Exemplo de `Place` (praia), com os campos comuns e os específicos do tipo:**

```json
{
  "id": "lagoinha-do-leste",
  "kind": "beach",
  "name": "Lagoinha do Leste",
  "region": "sul",
  "neighborhood": "pantano-do-sul",
  "geo": { "lat": -27.7766, "lng": -48.4847 },
  "affinity": { "beach_quiet": 1, "nature": 0.9, "hidden_gem": 0.7, "effort": 0.8, "kids": 0.2, "crowd": 0.3, "sunset": 0.4 },
  "categories": ["economico", "conforto", "luxo"],
  "cost": { "type": "free" },
  "duration_minutes": { "min": 240, "typical": 360 },
  "best_slots": ["morning"],
  "opening_hours": null,
  "seasonality": { "peak_months": [12, 1, 2], "closed_months": [] },
  "constraints": { "stroller": false, "wheelchair": false, "pet": true, "min_kid_age": 8, "requires_daylight": true, "requires_car": false, "dirt_road": false, "access": "trail" },
  "weather": { "rain_ok": false, "bad_wind_from": ["S", "SE"], "needs_calm_sea": false },
  "beach": { "lifeguard": false, "structure": "none", "surf": true, "balneability_points": [] },
  "why_templates": ["Uma das praias mais preservadas da ilha, só acessível por trilha"],
  "sources": [{ "type": "osm", "ref": "way/...", "fetched_at": "2026-11-06" }],
  "verification": "unverified",
  "updated_at": "2026-11-06"
}
```

**Como o motor escolhe cada item:**

1. **Filtro duro:** remove o que viola alguma restrição (idade da criança, carrinho, pet, "nada disso", fechado no dia, impróprio para banho, categoria errada).
2. **Afinidade:** soma ponderada entre o perfil e o `Place` nas 16 dimensões.
3. **Contexto:** bônus e penalidades das `LocalRule` e da previsão do tempo para aquele dia e horário (vento, chuva, trânsito, temporada).
4. **Logística:** penaliza trocar de região no mesmo turno e premia itens perto da hospedagem e do item anterior.
5. **Variedade:** penaliza repetir o mesmo tipo de experiência em sequência.

O resultado é um ranking por slot do dia (manhã, almoço, tarde, pôr do sol, jantar, noite). O motor escolhe sozinho. Os 3 primeiros de cada slot viram o "Trocar". Os motivos vêm de templates, e a IA não participa da montagem.

**Decisões e motivos:**

- **Zod como fonte única da verdade:** os schemas geram os tipos TypeScript, validam os JSON no CI e, depois, viram as tabelas do D1. Um JSON inválido quebra o build.
- **IDs são slugs estáveis** (`lagoinha-do-leste`): servem de URL de SEO e de chave entre arquivos.
- **Horários no formato `opening_hours` do OpenStreetMap,** que casa com a fonte. O pacote `opening_hours` tem ~5 MB e licença LGPL, pesado para o Worker; o protótipo usa um leitor do subconjunto comum (cerca de 90% dos valores de Floripa) e trata o resto como desconhecido.
- **Distâncias:** haversine para dentro da mesma região e matriz pré-calculada (OSRM) entre regiões por período. Evita PostGIS e chamadas de rota em tempo real.
- **Afinidade preenchida pela IA em lote, offline,** em sessões do Claude Code dentro da assinatura Pro. Parte das fontes, é revisada antes de entrar no repo e fica marcada com `verification`. A cota da assinatura limita o tamanho de cada lote, então o trabalho é feito em partes.

**O que ficou de fora de propósito:**

- Avaliações e notas de terceiros: não há fonte gratuita que permita reutilização, e raspar sites de avaliação fere os termos de uso. A nota de custo-benefício de hospedagem vem do afiliado.
- Fotos: só Wikimedia Commons (com crédito) e as enviadas pelos donos dos negócios.
- Preços em tempo real: ficam no cache do roteiro, não no repo.

**Importação (Fase 0, implementada em 06/11/2026):** a importação não gera `Place` direto, porque OSM, Wikidata e Open-Meteo não têm afinidade, motivos, restrições e duração. O fluxo tem duas etapas:

1. **Importação** (`npm run data:import`): gera `candidates/<kind>.json` e `candidates/neighborhoods.json`, só com fatos com fonte (posição, bairro, região, tags OSM selecionadas, descrição e foto do Wikidata/Commons com crédito). Também gera `regions.json`, a partir da união dos bairros do OSM, e `climate.json`, com médias mensais por região do Open-Meteo.
2. **Preenchimento por IA** (próximo módulo, offline no Claude Code, sem API paga): transforma candidatos em `places/<kind>.json` e `neighborhoods.json`, com afinidade, motivos, restrições e duração, marcados com `verification`.

Regras: as regiões vêm de uma tabela manual bairro → região (`neighborhood-regions.json`); `ids.json` liga cada objeto OSM ao slug publicado, e a URL nunca muda; um objeto OSM pertence a um único tipo, por prioridade (praia > trilha > restaurante > bar > atração > hospedagem > locadora > terminal); motel (`tourism=motel`) fica fora de hospedagem; o passeio de barco vem de afiliados e de cadastro manual, não do OSM. Licenças: OSM em ODbL (crédito "© colaboradores do OpenStreetMap" obrigatório), Open-Meteo em CC BY 4.0, fotos do Commons com o crédito de cada uma.

**Meta de cobertura para o MVP:** cerca de 300 itens, entre eles as praias principais da ilha, as trilhas mais procuradas, 120 restaurantes, 50 bares, 30 atrações e passeios e os bairros com perfil de hospedagem.

## Conta opcional

Tudo que gera o roteiro funciona sem conta; a conta existe para o que precisa de memória ou de contato posterior.

| Sem conta | Com conta |
| --- | --- |
| Gerar roteiro e sugestões | Salvar vários roteiros e voltar a eles |
| Baixar o PDF | Alertas de preço de passagem e hotel (e-mail ou WhatsApp) |
| Compartilhar por link | Planejar junto: convidar quem vai para votar e editar |
| Trocar hotel, transporte e passeios | Preferências salvas (categoria, pet, restrições alimentares, origem) |
|  | Histórico de viagens e roteiros públicos no perfil |

Login sem senha (link mágico por e-mail ou Google), oferecido no momento em que o usuário clica numa função de conta, nunca antes.

## Custos e sustentabilidade

O modelo proposto: comissões de afiliados cobrem a infraestrutura, e os negócios locais nunca pagam. Sem IA em tempo de execução, o maior risco de custo são as APIs pagas, que ficam de fora enquanto houver opção gratuita. A IA de conteúdo usa a assinatura Claude Pro que já existe. Única exceção conhecida: os termos do Open-Meteo gratuito proíbem uso comercial, então antes de lançar é preciso assinar o plano comercial ou trocar a fonte.

| Receita | Como funciona | Quando |
| --- | --- | --- |
| Afiliados de hospedagem | Comissão por reserva via link | Desde o MVP |
| Afiliados de passeios | Comissão por reserva via link | Desde o MVP |
| Afiliados de transporte | Comissão por passagem (voo, ônibus) | Desde o MVP |
| Seguro viagem e aluguel de carro | Comissão por contratação | Fase 2 |
| Parcerias institucionais | Secretarias de turismo e associações patrocinam a cobertura da região | Depois do piloto |
| Destaque marcado como anúncio | Opcional, só se necessário | Se os custos exigirem |

**Controles de custo:**

- Cache de roteiros por combinação normalizada de parâmetros; variações pequenas reaproveitam a base.
- Modelo menor para tarefas simples (resumos, descrições) e maior só para montar o roteiro.
- Páginas de SEO geradas uma vez e revalidadas periodicamente, não por visita.
- Limite de gerações por IP por hora para evitar abuso.
- Meta: custo por roteiro gerado abaixo de R$ 0,10, medido desde o primeiro dia.

## Roadmap

Cada fase só começa quando o critério da anterior for atingido; os prazos são estimativas para uma pessoa trabalhando em paralelo ao emprego, com IA gerando boa parte do código.

| Fase | Escopo | Critério para avançar | Estimativa |
| --- | --- | --- | --- |
| 0. Fundação | Repo, projeto pronto para Cloudflare Workers, dados de Florianópolis em JSON (OSM, Wikidata, Open-Meteo) validados pelos schemas. CI e Lighthouse CI ficam para depois; as metas de performance já valem | Dados de Florianópolis importados e validados, build do Worker passando | 2 semanas |
| 1. MVP do planejador | PRIORIDADE MÁXIMA. Formulário, quiz, roteiro completo com todos os componentes (chegada, hospedagem, locomoção, alimentação, lazer, eventos, orçamento), tela e PDF, links de afiliado | Critério de pronto da seção "Componentes do roteiro inicial" atingido + 20 pessoas reais avaliam o roteiro com nota ≥ 4,5/5 | 4–6 semanas |
| 2. SEO v1 | Calendário de feriados por cidade + otimizador de férias (só depois do roteiro inicial 100%); templates destino, destino + duração, páginas de Florianópolis (bairros, praias, duração, perfil); roteiro vivo (PWA) e modo anfitrião | 200 páginas indexadas e primeiras visitas orgânicas | 3–4 semanas |
| 3. Piloto Florianópolis | Páginas de negócios, reivindicação, painel simples, 3 bairros | 50 negócios ativos e primeiros cliques rastreados | 6–8 semanas |
| 4. Transporte e alertas | Voo e ônibus em tempo real, conta opcional, alertas de preço | Alertas funcionando com taxa de abertura medida | 4–6 semanas |
| 5. Expansão | Brasil inteiro no SEO, exterior via grandes plataformas, nova região de negócios | Custos cobertos pelas comissões | Contínuo |

### Expansão para Santa Catarina: decisão de 08–09/11/2026

**Mudança de rumo:** a expansão para SC começa já no MVP, e não mais na Fase 2. O piloto tem Florianópolis, Urubici (serra) e Bombinhas (praia).
- Uma cidade por roteiro.
- Pares fixos de cidades depois da etapa C, sempre com um dia de deslocamento.
- Destino entra como configuração (`src/data/destinations.ts`) mais dados importados em `data/<destino>/`.
- Fotos escolhidas por nota no Wikimedia Commons, com escolha manual nos lugares principais.

A estimativa abaixo continua valendo. O custo real é a curadoria de cada cidade.

### Estimativa (08/11/2026)

Expandir custa pouco em dinheiro e muito em curadoria. Por isso SC entra aos poucos, nunca o estado inteiro de uma vez.

| Item | Florianópolis hoje | Estado de SC (estimativa) | Peso |
| --- | --- | --- | --- |
| Dados brutos (OSM, Wikidata, clima) | ~1 MB, ~1.300 candidatos | 20–40 MB, 20–40 mil candidatos, concentrados em 30–40 municípios turísticos | Baixo |
| Importação | `destinations.ts` parametrizado (`--dest`) | Uma entrada por cidade + tabela manual bairro → região | Baixo |
| Preenchimento por IA (Claude Code, assinatura Pro) | Incluso | Incluso; leva mais sessões por causa da cota | Baixo (tempo) |
| Custo por roteiro | Zero, sem IA em tempo de execução | Zero | Nenhum |
| Armazenamento | JSON no repo + seed no D1 | Seed no D1, que já é o banco de leitura (confirmar limites do plano gratuito) | Baixo |
| Motor | Acoplado a Florianópolis | Regiões e pontos de chegada por destino, roteiro com mais de uma cidade, deslocamento entre cidades (BR-101), aeroportos NVT, JOI, XAP e JJG | Médio |
| Conhecimento local (`LocalRule`, fatos locais, aprovação de moradores) | Feito por quem mora aqui | Feito do zero para cada cidade | Alto |
| Contato com negócios | 3 bairros do piloto | Um esforço por cidade | Alto |

**Primeiro grupo da Fase 2**, por volume de busca:
- Balneário Camboriú;
- Bombinhas/Porto Belo;
- Garopaba/Praia do Rosa;
- Penha;
- Urubici/Serra;
- Blumenau/Pomerode;
- São Francisco do Sul.

**Uma cidade só entra quando:**
- as regras locais estão revisadas;
- um morador aprovou um roteiro de teste;
- há dados suficientes para a página ser indexada.

Cidade sem curadoria vira página rasa e derruba a autoridade do domínio.

**Preparação desde já:** quando o motor real começar, regiões e pontos de chegada vêm da configuração do destino, e não de enum ou de constantes. Assim o motor já nasce pronto para várias cidades, sem custo extra.

## Prompts por módulo

Abra uma conversa nova no Projeto para cada módulo e comece com o prompt correspondente. O prompt mestre já dá o contexto; estes dão o foco.

**Fase 0: modelo de dados**

```markdown
Vamos começar a Fase 0. Proponha o modelo de dados, começando por arquivos JSON versionados no repo e já pensando na migração para Cloudflare D1, para: destinos, pontos de interesse, negócios locais, hospedagens externas (referência a afiliado), roteiros gerados e cache de preços. Considere as três categorias (Econômico, Conforto, Luxo), o cálculo de custo-benefício e as páginas de SEO que vão ler dessas tabelas. Mostre o diagrama, as decisões e o que você deixou de fora. Não escreva código ainda.
```

**Fase 0: importação de dados**

```markdown
Com o modelo aprovado, escreva os scripts de importação de destinos e pontos de interesse de Santa Catarina a partir de OpenStreetMap e Wikidata, e do clima médio por mês via Open-Meteo. Scripts idempotentes, com logs e testes. Explique como rodar e como estender para outro estado.
```

**Fase 1: motor de roteiros**

```markdown
Implemente o pipeline de geração de roteiro descrito na especificação. Defina primeiro o schema JSON do roteiro (Zod). O motor é determinístico e lê do D1, sem IA em tempo de execução. Os motivos saem de templates preenchidos com dados do banco. Inclua timeouts e testes com respostas simuladas das APIs.
```

**Fase 1: PDF**

```markdown
Crie o template do roteiro (tela e PDF a partir do mesmo HTML) seguindo a seção "O roteiro baixável". Prioridade: bonito no celular, legível impresso, QR codes nos links de reserva. Gere um PDF de exemplo com dados fictícios de uma família de 2 adultos e 2 crianças indo de Florianópolis para Urubici por 3 dias, categoria Conforto.
```

**Fase 2: SEO programático**

```markdown
Implemente os templates de página "destino", "destino + duração" e "origem → destinos" com SSG/ISR, dados estruturados schema.org, sitemaps segmentados e links internos. Defina a regra de quando uma página tem dados suficientes para ser indexada. Mostre 3 exemplos de páginas geradas antes de escalar.
```

**Fase 3: negócios locais**

```markdown
Implemente o fluxo de negócios locais: base inicial "não verificada", reivindicação pelo dono (verificação por telefone ou WhatsApp), edição da página e painel com aparições em roteiros e cliques. Proponha também a mensagem de convite para os donos de negócio.
```

## Perguntas em aberto

Decisões que ainda precisam de resposta; marque cada uma ao decidir e registre a escolha na seção correspondente.

- [x] **Nome:** Roteiro SC, domínio `roteirosc.com.br` (01/12/2026; antes Planejaí, `planejai.com.br` vira 301). Falta o INPI.
- [x] **Stack:** Next.js + TypeScript em Cloudflare Workers (OpenNext) e D1, como em "Arquitetura técnica sugerida". Em 08/11/2026 o Upstash saiu: sem IA em tempo de execução, o cache do Next basta.
- [x] **Banco (08/11/2026):** banco próprio em D1, plano gratuito. O JSON versionado continua como fonte da curadoria até a Fase 3, e o D1 é o banco de leitura, alimentado por seed.
- [x] **Projeto solo:** eu faço tudo, inclusive o contato com os negócios do piloto.
- [x] **Exterior no MVP ou depois:** Brasil primeiro, exterior só na Fase 5.
- [x] **LLM (revisto em 08/11/2026):** Claude, só offline, pelo Claude Code dentro da assinatura Claude Pro, sem API paga.
  - Usado para gerar conteúdo: afinidade, descrições, motivos e extração de regras locais. Tudo é revisado e validado pelo Zod antes de entrar no repo.
  - O roteiro é montado pelo motor determinístico, sem IA em tempo de execução.
  - Nenhuma ferramenta paga nova por enquanto.
- [x] **URLs:** `/destinos/<cidade>/...` para páginas de destino e `/roteiro/...` para roteiros prontos e compartilhados.
- [ ] **Reserva dentro da plataforma:** fica só em links de afiliado ou, no futuro, reserva direta com negócios locais (exige pagamentos e suporte)?
- [ ] **Roteiros públicos:** os usuários podem publicar os seus? É ótimo para SEO, mas exige moderação.
- [ ] **Privacidade e LGPD:** política para geolocalização, alertas por WhatsApp e dados de crianças (só idade, nunca nome).
