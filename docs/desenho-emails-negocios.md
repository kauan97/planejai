# E-mails do cadastro de negócios (23/12/2026)

Pedido do tech lead: avisar o responsável em dois momentos, (1) "recebemos, está em análise" e (2) "aprovado", e o
segundo e-mail leva um link de roteiro que já usa o negócio, para ele ver que funciona. O resultado de cada envio
(enviado ou falhou) aparece em `/admin/negocios`. Aprovado pelo tech lead em 23/12/2026, com as três recomendações:
Resend, botão no painel para o e-mail de aprovação e resposta para `contato@roteirosc.com.br`.

**Código:** `src/app/api/negocio/email.ts` (envio e textos), `src/admin/business-mail.ts` (botão e rótulos),
`src/app/admin/acoes/negocio-email/route.ts`, `migrations/0020_business_email.sql`. O link `via=negocio` não conta:
`track.ts` não envia nada e `/api/evento` recusa (`UNCOUNTED_VIA`).

**Para ligar (tech lead, uma vez):** criar a conta no Resend e o domínio `envio.roteirosc.com.br`, pôr os registros SPF
e DKIM que ele mostrar no DNS da Cloudflare, rodar `npx wrangler secret put RESEND_API_KEY` e aplicar a migração 0020 no
D1 remoto junto com o deploy. Para testar local, ponha `EMAIL_ALLOWLIST=seu@email` e `RESEND_API_KEY` no `.dev.vars`.

## Envio

- **Serviço:** Resend, no plano gratuito (3.000 por mês, 100 por dia; o cadastro tem teto de 40 por dia), chamado
  por `fetch` no Worker, com a chave em segredo do Wrangler. É uma ferramenta nova, mas gratuita. O Cloudflare Email
  Service no plano Free só envia para endereços verificados na conta, então não serve para escrever aos donos.
- **Remetente:** `Roteiro SC <negocios@envio.roteirosc.com.br>`. SPF e DKIM ficam num subdomínio, sem mexer no e-mail
  do domínio raiz.
- **Só quando o contato é um e-mail.** Se o contato é WhatsApp, o painel mostra "sem e-mail".
- **Nada de envio fora da produção:** em dev e preview, só para os endereços de `EMAIL_ALLOWLIST`. Testes usam um
  `fetch` falso e nunca chamam o Resend.

## Os dois e-mails

1. **Recebido:** sai depois de gravar o cadastro (`ctx.waitUntil`, sem atrasar a resposta). Diz o que acontece agora
   (conferência pelo Roteiro SC, sem prazo prometido) e que nunca cobramos para aparecer.
2. **Aprovado:** sai pelo botão "Enviar e-mail de aprovação" em `/admin/negocios`, que só aparece quando o negócio já
   está no app e tem um link de roteiro (`roteiro_link`, gravado pela rotina "cadastra os negócios aprovados"
   depois do deploy). Assim o link nunca aponta para algo que ainda não está no ar, e nenhum teste dispara para um
   dono de verdade.
   - Hospedagem: `/roteiro?destino=…&hosp=<id>&via=negocio`, com o roteiro saindo dela.
   - Restaurante, bar, atração ou passeio: o mesmo link com `inclui`/`fixo` prendendo o lugar num dia.

## Métricas

- `via=negocio` fica fora do funil e da contagem de roteiros (`/api/evento` não grava esse `via`), e o link
  continua fora das métricas mesmo quando o dono o compartilha.

## Painel

- Uma linha por cadastro: `E-mail: recebido ✓ 23/12 · aprovação ✗ falhou [tentar de novo]`.
- Colunas novas em `business_submissions`: `email_recebido`, `email_aprovado` ('enviado' | 'falhou' | 'sem-email')
  e as datas, além de `roteiro_link`. O motivo da falha fica só como código (ex.: `rate_limit`), nunca o endereço.

## LGPD

- A caixa de consentimento já cobre o "contato sobre este cadastro". A `/privacidade` passa a citar o Resend como
  operador de envio. O endereço não vai para log nem workflow.

## 24/12/2026: textos novos e o print do app

- Textos dos dois e-mails reescritos pelo `copywriter` (assunto, pré-cabeçalho escondido, botão "Ver o roteiro"). O de aprovação tem tom de comemoração, sem afirmar visibilidade medida.
- O de aprovação leva o print do app embutido (anexo inline do Resend, `content_id: roteiro-print`): o 1º dia e o cartão do negócio, com contorno laranja. A rotina gera o print com `scripts/business-print.mjs --upload` (R2 `negocios/print/<envio>.jpg`); sem print, o e-mail sai sem imagem.
- O `roteiro_link` da hospedagem não usa mais `hosp`: abre o roteiro de um viajante comum que cabe nela, com `#stay-<id>` (ver [desenho-hospedagem-cadastrada.md](desenho-hospedagem-cadastrada.md)).
