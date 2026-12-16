# Plano de vídeos e distribuição (03/12/2026 a Carnaval 2027)

Escrito pelo `marketing-strategist` em 03/12/2026, para revisão do tech lead. Números de mercado e metas são estimativas dele, não medições.

## 0. Tese e regras de produção

**Tese:** o vídeo orgânico mostra o "momento mágico" (roteiro pronto em 2 minutos) e as pousadas dão distribuição física, de confiança, no ponto de decisão. O verão 2026/27 é a janela; o SEO colhe a partir de 2027.

**Custo e esforço:** R$ 0 de mídia (gravação de tela, fotos próprias ou do Commons com crédito, voz sintética grátis do TikTok/CapCut, mascote em SVG). Esforço de 5–6 h/semana:
- 3 h de gravação em lote no sábado;
- 1 h de edição e agendamento;
- 1–2 h de comentários e WhatsApp das pousadas.

**Regras de roteiro:**
- Gancho em 2 s com texto na tela, sem logo.
- Legenda queimada sempre.
- Preço só como faixa "~", com "estimativa".
- Nunca prometer "sem anúncios". "Montar o roteiro é grátis" pode.
- Só mostrar o que o app faz hoje, com a origem e o orçamento que aparecem na tela.
- Rodapé: "Roteiro SC · roteirosc.com.br".

**Link:** TikTok e Reels não têm link clicável na legenda, então o link vai na bio. O link curto `roteirosc.com.br/v/vNN` redireciona para `/?via=video&utm_content=vNN`, para atribuir cada vídeo.

**Padrão dos vídeos semanais (12/12/2026, pedido do tech lead depois do s01):** o formato do s01 foi aprovado: fotos de paisagem com Ken Burns no gancho e depois a tela do app.
- **Voz:** a mesma do vídeo 02, gerada pelo Gemini TTS: voz `Leda` (desde 16/12/2026; antes era a `Autonoe`), modelo `gemini-3.1-flash-tts-preview` e a direção (STYLE) de `.cache/video/gemini-tts.mjs`. A direção pede uma fala levemente sorrindo, curiosa e informativa, como quem conta uma descoberta a um amigo, e "SC" falado "ésse cê". Gravar com `TTS=gemini`, nunca com edge-tts.
  - **Cota:** a cota grátis é de 10 falas por dia por modelo. Use o cache em `.cache/video/voice-cache/`, para não gastar a cota de novo ao regravar.
- **Legendas:** iguais às do `rec-02.mjs`:
  - cartão escuro `rgb(15 42 58/.9)`, peso 700 e 15,5 px;
  - palavras-chave em `<em>` laranja `#ffc061`;
  - *pop* a cada fala;
  - classe `.top` quando a legenda cobre o conteúdo.
  - **Fonte:** copie o CSS e o `__caption` do `rec-02.mjs` atual, sem editar esse arquivo (ele é do vídeo 02).
- **Imagens:** paisagens de qualidade e, quando houver, clipes curtos de vídeo (3–5 s).
  - **Fontes:** Commons/MTur Destinos (domínio público ou CC BY), Unsplash, Pixabay (API; tem pouco de SC) e Pexels (à mão; a chave da API está pausada).
  - **Licenças:** nada em CC BY-SA. YouTube só com termos claros.
  - **Conferência:** o `travel-critic` confere se cada imagem é mesmo o lugar dito.
- **Pendência:** regravar o s01 (Beto Carrero, `.cache/video/rec-s01.mjs`) com essa voz e essas legendas, trocando as fotos fracas, assim que a cota do Gemini voltar. Depois vêm s02 (BC 3 dias), s03 (praia com criança em Floripa) e s04 (janeiro em SC), no mesmo padrão.
- **Gravação:** sempre no display `:117`. O `:99` é da gravação do vídeo 02.
- **Vídeo 02, rodada de 15/12/2026 (pedido do tech lead, revisado pelo `ux-critic` e pelo `marketing-strategist`):**
  - **Sem zoom de câmera:** ele não gostou.
  - **Mesmo ritmo do começo ao fim:** a abertura estava a 6,2 sílabas/s, contra 4,0–4,8 no meio. Versões novas escolhidas pela medida, e a abertura sem `atempo`.
  - **Capa de abertura:** "Ei," no quadro 0, depois "você!", o símbolo da marca animado (mapa de SC em branco, a rota se desenhando e o pin caindo) e a pergunta com "Santa Catarina" em laranja. Sai para cima, opaca, com um whoosh. A coruja saiu da capa (o tech lead achou mal desenhada nesse tamanho).
  - **Legenda sem faixa cinza atrás.**
  - **"Pronto! Três versões":** entra junto com a tela das versões (o último toque do quiz espera a fala).
  - **Fala das cidades:** testada e retirada a pedido (ficou melhor sem). Ficaram no card final o "Exemplo de roteiro" e o selo "6 destinos em SC".
  - **Efeitos em `.cache/video/sfx.mjs`, sintetizados:** teclado mecânico, clique de mouse no "Montar", pops, whoosh e ticks.
  - **Versão curta (~27 s):** abertura, versões, troca e final.
  - **Recusadas pelo tech lead por ora (o vídeo será o fixado do Instagram):** encurtar a longa para ~45 s (cortar "Personalizar", juntar a marca ao gancho e enxugar as falas de digitação e quiz); mostrar o resultado antes do processo; digitar outra cidade no exemplo.

## 1. Dez roteiros (15–40 s)

| # | Título | Duração e público | Gancho | O que mostra | CTA |
|---|---|---|---|---|---|
| v01 | Roteiro em 2 minutos | 30 s, amplo | "Viagem montada em 2 minutos. De graça." (cronômetro) | Formulário (Curitiba, 2 adultos, 4 dias), quiz de 4 toques, Montando, 3 versões, roteiro | "Monte o seu. Montar é grátis." |
| v02 | Vento × praia (Floripa) | 25 s, casais e locais | "Você está na praia errada. Hoje o vento é sul." | Mapa com o vento, praia abrigada × batida, roteiro no lado certo (usar a regra que o app aplica no mês gravado) | "Seu roteiro pelo vento, no link." |
| v03 | Plano B de chuva (Bombinhas) | 20 s, famílias | "Choveu na viagem. E agora?" | O dia de chuva e o plano B com "Trocar" | "Baixe o PDF sem cadastro." |
| v04 | Quanto custa Bombinhas? | 35 s, família com 2 crianças | "Quanto custa uma semana em Bombinhas com 2 crianças?" | Orçamento, "Como distribuímos seus R$ X", faixas de estimativa, "falta R$ X". Dizer na voz: "valores são faixas estimadas" | "Teste com o seu orçamento." |
| v05 | "Conte sua viagem" por voz | 25 s, jovens e casais | A pessoa falando a viagem no microfone | Cartão "Entendi" preenchido e o roteiro. Não dizer que o áudio não sai do aparelho (passa pelo serviço do navegador) | "Experimenta falar." |
| v06 | Urubici: serra no verão | 30 s, casais | "Urubici em 3 dias, sem sofrer com estrada ruim." | Fotos aprovadas do Corvo Branco e do Rio do Rastro, base rural, "Por que aqui?" | "Roteiro de Urubici no link." Reaproveitar em junho e julho |
| v07 | Feriadão: qual dia sair? | 20 s, PR, RS e SP | "Esse feriado dá pra emendar. Veja como." | Datas com motivo e o guia de feriados 2027 | Guia de feriados no link |
| v08 | Floripa en 2 minutos (es) | 30 s, argentinos | "¿Vas a Floripa este verano? Armá tu viaje en 2 minutos." | `/es`, origem Buenos Aires, 2 adultos, 7 dias, valores em R$ | "Probalo gratis en roteirosc.com.br/es." |
| v09 | ¿Qué playa hoy? El viento manda (es) | 25 s, argentinos | "No vayas a la playa equivocada." | Igual ao v02, em espanhol, mais o plano B | "Bajá el PDF sin registrarte." |
| v10 | Bastidores: de onde vêm os dados | 25 s, todos | "Esse roteiro não inventa preço." | Fontes, aviso de estimativa, PDF, revisão por morador. Não dizer "100% humano" nem "sem IA"; dizer "sem IA em tempo real" | "Baixe o PDF, sem cadastro." |

Cada link leva `?via=video&utm_content=vNN`. O v08 e o v09 apontam para `/es`.

## 2. Calendário

**Cadência:** 4 vídeos por semana na pré-temporada e 5 em dezembro e janeiro. Cada um sai no TikTok e no Reels no mesmo dia, perto das 12h ou das 19h; calibrar pelos 10 primeiros posts. São 10 formatos, que se repetem trocando cidade, perfil e gancho.

| Período | Tema | Posts/semana | Plano |
|---|---|---|---|
| 05/12 a 20/12 | Pré-temporada, Natal e Réveillon | 4 | 05/12 v01, 07/12 v04, 09/12 v02, 12/12 v03, 14/12 v05, 16/12 v08, 19/12 v07 |
| 21/12 a 03/01 | Quem ainda decide Natal e Réveillon | 5 | 22/12 v01 (Réveillon), 24/12 v10, 26/12 v09, 28/12 v02 em outra cidade, 30/12 v04, 02/01 v05 |
| 04/01 a 31/01 | Férias de janeiro, argentinos, fevereiro | 5 | v03 e v04 "com criança"; v08 e v09 três vezes cada (Floripa, Bombinhas); v06 como fuga do calor |
| 01/02 a 10/02 (Carnaval de 05 a 10/02/2027, conferir) | Carnaval de última hora | 5 | v07 e v04 ("Carnaval: onde ficar"), v01 e v02 em 03 e 04/02; no Carnaval, só repostar o melhor |

**Regras do calendário:**
- Duas semanas antes de cada pico, mais v04 ("quanto custa").
- Nunca repetir um vídeo na mesma semana.
- Se um vídeo passar de 3× a média, refazer com outra cidade.
- Responder todo comentário em 24 h, com o link.

## 3. Kit para pousadas (piloto de 10: 6 em Bombinhas, 4 em Urubici)

**O que a pousada ganha:** nada a pagar e nada a vender. Oferece ao hóspede um roteiro pronto em PDF, com chuva, vento e orçamento. Não ganha posição, destaque nem comissão: negócio local nunca paga para aparecer, e a pousada não vira "recomendada" por isso.

**Como escolher:**
- pousadas pequenas, com o dono presente, Instagram ativo e nota 4,5+ no Google, que recebam famílias e casais;
- sem redes nem resorts;
- dar preferência a quem responde rápido no WhatsApp;
- 3 abordagens por semana, só por contato público do negócio.

**Mensagem de WhatsApp:**
> Oi, [nome]! Tudo bem? Sou o Kauan, morador de Florianópolis, e criei o Roteiro SC (roteirosc.com.br), um site grátis que monta o roteiro de [Bombinhas/Urubici] com vento, chuva, orçamento e PDF para o hóspede levar. Queria te oferecer um cartaz com QR para a recepção. Não custa nada e não tem pegadinha: o hóspede monta o roteiro e a sua pousada fica como ponto de partida. Posso te mandar o arquivo para imprimir?

**Cartaz (A5, com QR):**
- **Título:** "Seu roteiro em Bombinhas, pronto em 2 minutos" (na serra: "Seu roteiro na serra, pronto em 2 minutos").
- **Texto:** "Diga quem vai e quanto quer gastar. A gente monta. Grátis, sem cadastro, com PDF para levar. Plano B para dia de chuva incluído."
- **QR:** `https://roteirosc.com.br/?via=pousada&utm_source=<pousada-slug>`
- **Rodapé:** "Dica da [pousada]. O Roteiro SC é independente e não é um site oficial."

**O que medir por pousada:**
- visitas, roteiros e PDFs por `utm_source`;
- uma foto do cartaz no lugar;
- uma conversa com a pousada depois de 4 semanas.

Impressão: cerca de R$ 1–3 por cartaz (estimativa).

## 4. Métricas e critérios

**Funil por canal e por `utm_content`:**
- etapas: visitou → começou o formulário → viu o roteiro → baixou o PDF ou compartilhou;
- metas do projeto: ≥ 40% de quem começa chega ao roteiro; 15–25% baixa ou compartilha;
- os números vêm da medição anônima (`/api/evento` + D1, `npm run metrics`).

**Planilha de segunda-feira (15 min):**
- vídeos postados e visualizações médias;
- retenção, compartilhamentos e salvamentos;
- cliques na bio e visitas com `via=video`;
- taxas do funil;
- pousadas com o cartaz ativo e as visitas de cada uma.

**North star:** roteiros por semana vindos de `via=`.

**Decisão em ~02/01/2027, depois de 4 semanas** (limites estimados):

| Resultado | Decisão |
|---|---|
| 3 vídeos com 5 mil+ visualizações, ou 100+ roteiros por semana de `via=video` | Dobrar: 6 posts por semana e variações dos formatos que funcionaram |
| 1–3 mil visualizações médias e conversão ≥ 40% | Manter e testar ganchos novos |
| < 500 visualizações médias depois de 20 posts e < 20 visitas por semana | Pausar e focar em pousadas e parcerias |

**Pousadas:** fica quem gerar ≥ 10 roteiros em 4 semanas; troca quem não pôs o cartaz e recruta mais 5.

**Se muita gente visita e pouca chega ao roteiro,** o problema é o produto: corrigir o formulário antes de gravar mais.

## Não fazer

- Comprar seguidores ou listas, ou mandar mensagem em massa em grupos (LGPD).
- Postar sem legenda.
- Prometer preço fixo, "sem anúncios" ou "100% sem IA".
- Impulsionar antes de medir.
- Cobrar ou prometer destaque a pousada.

## Pendências levantadas pelo plano

- **Link curto `/v/vNN` e contadores do funil:** entram no bloco de medição.
- **Vento × praia (v02 e v09):** gravar só o que o app mostra no mês da gravação.
- **Feriados argentinos (08/12 e o possível "puente" de 07/12):** não estão no app em espanhol (etapa E3). Por enquanto, citar só no vídeo e conferir a data.
