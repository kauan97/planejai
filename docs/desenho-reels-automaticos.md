# Reels automáticos em 2 fases (24/12/2026)

Aprovado pelo tech lead em 24/12/2026. Todo dia às 9h, a sessão de automações levanta as pautas e produz os 2 reels do **dia seguinte** (12h e 18h, todos os dias), com a voz grátis. O tech lead aprova o roteiro e as imagens no `/admin`, e só então o Claude grava a voz do Gemini. A versão final já entra aprovada na fila.

## Fluxo

```
9h    vigia: "## PAUTAS: reels de <amanhã>" (só os horários vagos; dia cheio = não acorda)
      Claude: pesquisa → docs/marketing/pautas/<amanhã>.json (PautaDaySchema, src/social/pauta.ts)
            → para cada horário: roteiro → travel-critic + social-strategist (1 rodada, resposta curta)
            → fotos → render de rascunho (TTS=edge, DRAFT=1) + folha de quadros
            → post.json com phase "roteiro" e script → social stage → commit e push só do post.json
/admin: "Aprovar roteiro e imagens" (aprovar-social.yml, acao roteiro → phase roteiro-ok)
        ou "Pedir alteração" (como hoje: o Claude refaz o rascunho e roda stage)
vigia (a cada 5 min): "## VERSÃO FINAL" para cada post em roteiro-ok
      Claude: render final (TTS=gemini, mesmas falas) → social final <id> --nota "voz Gemini"
            → confere scriptHash, phase final, stage, approve → commit e push só do post.json
publicar-social.yml publica no horário. Ele ainda pode "Tirar da fila".
```

Sem aprovação do roteiro, nada sai: o post fica pendente e o horário passa.

## Fases (`post.json`)

| `phase` | Status | O que é |
| --- | --- | --- |
| `roteiro` | pendente | Rascunho com voz grátis. `approve` recusa; o painel mostra o roteiro, as imagens e as fontes, com o botão "Aprovar roteiro e imagens" |
| `roteiro-ok` | pendente | Aprovado em `scriptApproved` (hash, revisão, data). O vigia acorda o Claude para a final |
| `final` | aprovado | `social final` confere que falas e fotos são as aprovadas (`scriptHash`) e aprova |

- **`script`:** `lines` (id e texto de cada fala), `images` (o que mostra e o crédito), `sources` (rótulo, URL e data, no mínimo 1) e `pauta` (o dia do arquivo de pautas).
- **Fala ou foto que muda depois da aprovação** faz o `stage` voltar o post para `roteiro`, e ele revisa de novo. Corrigir só a fonte não muda o hash.
- **Post sem `phase`:** o fluxo manual continua igual, com o hash de revisão inalterado.

## Pautas: como escolher

**Fontes, nesta ordem:**
- alertas e notícias de SC: Defesa Civil SC, NSC Total, ND+, prefeituras;
- previsão: Epagri/Ciram, INMET;
- balneabilidade: IMA;
- calendário: feriados, eventos, temporada;
- dados do site: guias, `data/`, `licoes-por-cidade.md`;
- **banco de dicas** dos guias, para os dias sem notícia.

**Nota de 0 a 5 em cada critério:**
- `decisao`: ajuda a decidir o que ver, quando ir, em que ordem;
- `atualidade`;
- `gancho`: número, pergunta ou contradição nos 2 primeiros segundos, com o que a pessoa perde ou ganha. **Abaixo de 4, a pauta é descartada** (26/12);
- `variedade`: tema, abertura, capa e estrutura diferentes dos últimos 5 posts;
- `imagem`: foto ou vídeo bom do lugar, sem CC BY-SA.

**Teste do repost (tech lead, 26/12), antes da nota:** complete "vou mandar isso para ___ porque ___" e registre a frase no `porQueAgora`. Sem resposta concreta, a pauta é descartada. A meta é tempo médio de 15 s ou mais; o detalhe está no Padrão da [pauta de reels](marketing/pauta-reels-animados.md).

Vence a soma maior. Empate vai para quem tem `decisao` maior.

**Regras que valem igual:**
- Todo fato com fonte e data. Fato histórico também precisa de fonte. Sem fonte, a pauta é descartada, e o motivo fica no arquivo.
- Nada de preço, horário ou telefone sem fonte. Na dúvida, a pauta vira uma dica de como conferir.
- O guia do `link` precisa estar no ar na data do post.
- **A `reserva` é o tema do 1º reel do dia seguinte:** o reel das 18h termina com "Amanhã: <reserva>" e o das 12h com "Mais tarde: <tema das 18h>", no cartão final e na legenda, fora da voz (26/12). Na manhã seguinte, a reserva entra como a candidata favorita, e só cai se surgir notícia mais forte. Nesse caso, a legenda do reel que anunciou a reserva não promete o que não vai sair: a fala diz o tema, não a hora.

**Cada reel segue as regras do CLAUDE.md:**
- recorte de ~4 s do site antes da última dica ([pauta](marketing/pauta-reels-animados.md), 26/12);
- imagens reais e movimento constante;
- `@roteiro_sc` no topo, sem ícone de rede, e o mesmo vídeo para as quatro redes: o `post.json` já nasce com `targets.youtube`, `targets.facebook` e `targets.tiktok` ([outras redes](desenho-publicacao-instagram.md));
- "Marque aquele seu amigo nos comentários!";
- o gancho do próximo reel;
- última fala "Siga o Roteiro SC para mais dicas!";
- 1º comentário com `roteirosc.com.br/ig` e `@roteiro_sc`.

## Produção do vídeo

- Cada reel é um `.cache/video/anim/<id>.mjs` sobre o `engine.mjs`. O ponto de partida é o reel mais recente com estrutura **diferente** da do anterior.
- **Rascunho:** `TTS=edge` (Francisca, grátis), em resolução final, porque o painel mostra esse vídeo. O render final só troca a voz e retima pelas falas.
- **Gemini:** só depois de `roteiro-ok`. O cache por hash da fala impede gasto em re-render.
- **Fábrica de cenas:** a primeira peça é a `.cache/video/anim/photo-reel.mjs` (24/12/2026), um reel de fotos montado a partir de uma configuração (falas, fotos, enquadramentos, títulos, etiquetas, carimbos, chuva, fontes, fechamento e capa). O reel novo é só um arquivo de dados (modelo: `video-17-floripa-chuva.mjs`); troque a paleta e a ordem das cenas para não repetir o anterior. Próximas peças: o mapa curto em movimento abrindo para a foto (reel 15 v3) e o contador.

## Custo

Tudo dentro da assinatura Pro e do Gemini grátis. A trava de 95% do uso semanal do vigia vale. Se ela travar, o reel do dia seguinte não é feito, e a ronda das 9h30 avisa que a fila tem menos de 2 posts futuros.

## Arquivos

- `src/social/schema.ts`: `phase`, `script`, `scriptApproved`, `scriptHash` e `backToScriptReview`.
- `src/social/cli.ts`: `roteiro-ok` e `final`, com as travas no `approve` e no `stage`.
- `src/social/pauta.ts` e o seu teste.
- `.github/workflows/aprovar-social.yml`: a ação `roteiro`.
- `src/admin/actions.ts`, `status.ts`, `timeline.ts`, `store.ts` e `github.ts`.
- `src/app/admin/acoes/roteiro/route.ts` e `src/app/admin/post/[id]/page.tsx`: o cartão "Roteiro da voz" e o botão.
- `scripts/automation-watch.mjs`: `missingSlots`, `finalsDue` e os passos PAUTAS e VERSÃO FINAL.
