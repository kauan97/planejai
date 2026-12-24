# Desenho: hospedagem cadastrada recomendada no roteiro

Aprovado pelo tech lead em 24/12/2026 (Cadastur só como selo, raio de 5 km, cartão aberto) e implementado no mesmo dia. Complementa o [desenho-cadastro-negocios.md](desenho-cadastro-negocios.md) e o [desenho-emails-negocios.md](desenho-emails-negocios.md).

## Objetivo

Recomendar a hospedagem cadastrada a quem **ainda não reservou**, de forma visível, honesta e medida. O benefício de se cadastrar fica claro para o dono, sem que o negócio decida o roteiro.

## Como é hoje (simulação de 24/12, de SP para Bombinhas, 4 dias, sem reserva)

- A prioridade vale só dentro da região da base. O Refúgio Chalés (Sertãozinho, região Zimbros) aparece em 1º só na versão "Sossego em Zimbros".
- Para o casal sem preferência (base no Centro) e para a família (base em Bombas), ele não aparece.
- Mesmo quando aparece, fica dentro do acordeão "Hospedagens mapeadas", abaixo dos botões do Booking.

## Regras

1. **Onde aparece**, nesta ordem, e só o que passa nos filtros do item 2:
   - (a) o mesmo bairro ou região da base (como hoje);
   - (b) até `REGISTERED_NEAR_KM` = 5 km de estrada (haversine × `roadFactor`) do centro da base, em qualquer região.

   No caso (b), a distância aparece no cartão: "a 4 km do Centro".
2. **Filtros** (nenhum é passado por cima):
   - capacidade ≥ tamanho do grupo;
   - categoria pela `lodgingTypes` de hoje;
   - nada marcado como evitar, nada só de barco;
   - `pet=1` só se a hospedagem marcou "aceita pet";
   - `mobilidade=1` só se marcou "acessível".

   O formulário só tem caixas positivas, então ausência quer dizer "não sabemos" e esconde nos dois casos. Criança não filtra (a capacidade já cobre); "aceita crianças" vira fato no cartão quando marcado.
3. **Quantas:** no máximo 2 cartões por versão. Entre duas ou mais cadastradas, a ordem é um embaralhamento com a semente do roteiro (destino, dias, origem e versão): estável ao recarregar, diferente entre roteiros. Nunca por clique, comissão ou ordem de cadastro.
4. **A base e o roteiro não mudam.** A cadastrada é uma sugestão de onde ficar. Quem escolhe "Vou ficar aqui" passa a ter o `hosp` (ver "O cartão"), e aí o roteiro é recalculado a partir dela, como no "Já tenho hospedagem".
5. **Sem cadastrada compatível,** a tela fica igual à de hoje, sem espaço vazio.

## O cartão (acima dos botões de reserva)

```
┌──────────────────────────────────────────────┐
│ [foto 4:3]  Refúgio Chalés                    │
│             Chalé · para até 2 pessoas        │
│             Sertãozinho · a 4 km do Centro    │
│             cadastrada no Roteiro SC          │
│  Por que esta? Para 2, a 2 km de Zimbros,     │
│  com vaga de carro.                           │
│  [Chamar no WhatsApp]  [Vou ficar aqui]       │
│  Não paga para aparecer aqui.                 │
└──────────────────────────────────────────────┘
  Ver mais opções em Centro pelo Booking ★  (os botões de hoje)
```

- **Etiqueta:** "cadastrada no Roteiro SC", nunca "parceira". "Parceiro" continua só no afiliado com ★ (CDC/CONAR).
- **"Por que esta?"** é montado só a partir de dados nossos: capacidade, distância, bairro e o que o dono marcou (pet, crianças, vaga, café). Sem preço, sem disponibilidade, sem nota.
- **Foto:** a 1ª foto aprovada do cadastro (R2, com direitos marcados), com `width`/`height` fixos e `loading="lazy"`. Sem foto, o cartão fica sem foto, como no resto do site.
- **Botão de contato:**
  - pousada ou hotel com WhatsApp **autorizado para publicar** (ver "Dados"): "Chamar no WhatsApp", com a mensagem pronta "Oi! Encontrei vocês no Roteiro SC. Vou para [cidade] de [ida] a [volta], em [N] pessoas. Tem disponibilidade?" A parte das datas sai quando não há `ida`/`volta`, e vira "em [mês]" quando só há o mês. Para `/es`, a mensagem vai em espanhol;
  - casa ou apartamento de temporada: "Ver o anúncio" (Airbnb ou Booking que o dono informou). Nunca o WhatsApp;
  - sem nenhum dos dois: o cartão não aparece.
- **"Vou ficar aqui":** grava `hosp=<id>` na URL, como o MyBookings, e mostra o aviso de hoje ("Você já tem reserva em…"). É desfeito pelo mesmo "Já tenho hospedagem".
- **PDF:** o cartão sai no PDF como linha de texto (nome, bairro, "cadastrada no Roteiro SC"), sem botão. Não é afiliado, então a regra "nada de afiliado no PDF" não se aplica.
- Português e espanhol, tema claro e escuro, foco visível, leitor de tela (o cartão é um `<article>` com o nome no título).

## E-mail de aprovação

O link deixa de usar `hosp`. Passa a abrir a versão cuja base está mais perto do negócio (`versao=<arquétipo>`), com o perfil que o mostra em 1º (para o Felipe: casal, `versao=sossego`). A rotina confere que o cartão aparece antes de gravar o `roteiro_link`.

## Dados

- **`OwnerPick`** (`schemas.ts`) ganha:
  - `kind: "inn" | "rental"` (do `tipo` do cadastro);
  - `offers?: ("pet" | "criancas" | "acessivel" | "estacionamento" | "cafe")[]`;
  - `whatsapp?: string` (só com `whatsapp_public: true` no cadastro; `refine`: rental nunca tem WhatsApp);
  - `listing?: url` (Airbnb ou Booking informado);
  - `cadastur?: { number, checked_at }`: selo "Cadastur", conferido na base aberta do MTur (dados.turismo.gov.br); não é condição para aparecer;
  - `photo?: { key, width, height }`.
- **Cadastro (`business.ts`, `BusinessForm.tsx`, migração 0021):**
  - caixa "Pode mostrar este WhatsApp no roteiro para os viajantes chamarem" (marcada por padrão só para pousada e hotel, desligável), com a frase de consentimento ajustada;
  - campo opcional "Número do Cadastur".
- **Validação (`validate.ts`):** `whatsapp` só com `kind: "inn"`; `listing` obrigatório para `rental`; foto só com direitos marcados.

## Medição (pequena, o funil já existe)

- O clique já é medido pelo `reserva`. Ganha os detalhes `cadastrada-<id>-whatsapp`, `cadastrada-<id>-anuncio` e `cadastrada-<id>-ficar`.
- **Exibição:** evento novo `cadastrada`, uma vez por aba e por roteiro, com o id. É o número que mostra ao dono que o cartão aparece ("seu cartão apareceu em 37 roteiros este mês").
- `npm run metrics` ganha o bloco "Hospedagens cadastradas": exibições e cliques por id, por dia e por `via`.
- `utm_campaign` à parte **não entra**: a `via` já carrega a campanha (`ig-<post>`), e o `utm_source` já cai nela.
- Nada pessoal, nada de texto livre. `via=negocio` continua fora do funil.

## Arquivos

- `src/data/schemas.ts`, `src/data/validate.ts`, `src/prototype/runtime.ts` (tags novas), `data/bombinhas/picks.json`.
- `src/prototype/engine.ts`: `itinerary.registered` (até 2, com `km`) separado de `itinerary.lodging`.
- `src/app/(pt)/(app)/roteiro/RegisteredStay.tsx` (novo) e `ItineraryView.tsx`, `prototipo.module.css`, PDF.
- `src/prototype/whatsapp-message.ts` (novo, sem zod) com teste.
- `src/i18n/ui/pt.ts`, `es.ts`.
- `src/app/(pt)/(app)/_ui/track.ts`, `src/app/api/evento/event.ts`, `scripts/metrics.mjs`.
- `src/app/api/negocio/business.ts`, `BusinessForm.tsx`, `migrations/0021_business_whatsapp_public.sql`, `/admin/negocios` (mostra as duas respostas novas).
- `src/app/api/negocio/email.ts` (link da versão).
- Testes: filtros (capacidade, pet, acessível, categoria, raio), ordem estável da semente, mensagem do WhatsApp (com e sem datas, pt/es), schema (rental sem WhatsApp), evento e o `metrics`.

## Fora do escopo

Painel do dono, login, pagamento, avaliações, página só de cadastradas, troca do Booking.

## Como ficou (24/12/2026)

- **Motor:** `registeredStays` (`engine.ts`) monta `itinerary.registered`; a cadastrada que vira cartão sai da lista do
  acordeão. Na viagem com duas cidades (`combo.ts`), sem cartão: o "Vou ficar aqui" ainda não sabe escolher a cidade, e
  a cadastrada continua em 1º na lista de cada uma.
- **Tela:** `RegisteredStay.tsx` e `RegisteredStay.module.css`; texto em `itinerary.stay` (pt e es); mensagem e motivo
  em `registered-stay.ts`. O link `#stay-<id>` abre o Resumo e rola até o cartão.
- **Cadastro:** migração `0028_business_whatsapp_public.sql` (`whatsapp_publico`, `cadastur`), a caixa e o campo no
  formulário, e as duas respostas no `/admin/negocios`.
- **Medição:** evento `cadastrada` com `<id>-exibida|whatsapp|anuncio|ficar` na tabela `clicks`; bloco próprio no
  `npm run metrics`.
- **E-mail de aprovação:** texto do `copywriter`, botão "Ver o roteiro" e o print do app embutido (anexo inline do
  Resend, `cid:roteiro-print`), lido do R2 em `negocios/print/<envio>.jpg` (`scripts/business-print.mjs`). Sem print, o
  e-mail sai sem imagem. Não afirma visibilidade medida: no dia da aprovação ainda não há exibição.
- **Barra fixa do roteiro (pedido do mesmo dia):** botões de 44 px no celular e a dica do PDF só depois do 1º toque.

### Mensagem do WhatsApp mais rica (24/12/2026)

Pedido do tech lead: a mensagem pronta traz tudo o que o dono precisa para responder com preço, uma linha por fato: datas e noites (ou o mês, "ainda sem data fechada"), quem vai (adultos, idosos, crianças com idade), de onde sai e, só se o viajante escolheu a chegada, como vai (a sugestão do motor não é o plano dele), pet, quarto acessível, e "Tem disponibilidade? Qual seria o valor para essas datas?". Cita o Roteiro SC com o domínio. Nunca gestante nem orçamento. O WhatsApp do Refúgio Chalés foi ligado no mesmo dia, com a autorização do dono combinada pelo tech lead.

