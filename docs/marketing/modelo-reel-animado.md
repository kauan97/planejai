# Modelo de reel 100% ilustrado (a partir do especial de BC, 28/12/2026)

Aprovado pelo tech lead ("ficou perfeito"). Reúne o que dá para reaproveitar, o que ele corrigiu e como renderizar. O código fica em `.cache/video/anim/` (não versionado, só nesta máquina).

**Para um reel novo:** copie `especial-bc-verao.mjs` com outro nome e troque `NAME`, `LINES`, `TIMELINE`, as marcas de `T.c` e os efeitos `fxs`. Importe a cena e o áudio dos arquivos existentes; desenho novo vai em arquivo novo. Não edite `especial-bc-verao*.mjs`, `engine.mjs` nem `page-lib.js`: outros reels dependem deles. Não apague `.cache/video/tmp-anim/ebc/`.

## Componentes

**`especial-bc-verao-cena.mjs`**: paisagens e bonecos em SVG. Entra na página com `window.SC = (${SCENES})(A)`; todas as funções devolvem texto SVG para um quadro de 1080 × 1920. Inclua `W.defs` uma vez por quadro.

| Função | O que desenha |
| --- | --- |
| `person(x, y, s, o)` | Boneco humano, com os pés em (x, y) e ~215 px de altura em `s = 1`. Aparência: `skin`, `hair`, `suit`, `shirt`, `girl`, `kid`, `curly`, `cap`. Pose: `arms [esq, dir]` em graus (0 = caído, 150 = para cima), `sit`, `hop`, `tilt`, `look [x, y]`. Rosto: `happy`, `sad`, `wow`, `blink`. Acessórios: `mask`, `ring`, `swim` |
| `city(t, o)` | Orla de BC em perspectiva, com prédios, avenida, carros e guarda-sóis. `cam` avança a câmera, `mirror` inverte o lado |
| `skyline(t, id, o)` | BC de frente para a baía: `"s"` pôr do sol, `"n"` noite, `"r"` chuva. `lit` (0 a 1) acende os prédios da esquerda para a direita; `sunY` põe o sol |
| `wheel`, `cable`, `lar`, `beach` | Roda-gigante, bondinho na mata, Laranjeiras, praia ao pôr do sol |
| `sky`, `sea`, `hill`, `bush`, `palm`, `parasol`, `boat`, `cloud`, `clouds`, `gulls` | Peças soltas para montar cenário novo |

Estilo: contorno `#0d2540` grosso, mar em faixas de azul, areia creme, mata verde viva, bonecos de cabeça grande.

**`especial-bc-verao.mjs`**: as peças abaixo vivem dentro de `TIMELINE`; copie o que for usar.
- `CAST`, `who()` e `hero()`: a mesma família (ela, ele, criança) do começo ao fim.
- `ti()`: título em que cada letra pula. `step()`: número do capítulo + lugar. `zoom()`: câmera lenta.
- `ticket()` com `confetti()`: ingresso que revela ROTEIROSC letra por letra. `AD()`: aviso de publicidade.
- `shark`, `penguin`, `otter`, `gondola`, `pod`, `bubbles`, `gust`, `env` (envelope).
- Cena `site`: celular no canto esquerdo com 3 telas reais (`s1` a `s3.jpg` em `tmp-anim/ebc/p/`). Cena `cta`: botão "Seguir" e cartões.
- `window.cover`: a capa.

**`especial-bc-verao-audio.mjs`**: `music()` (batida de 120 BPM) e `effects()`, tudo sintetizado, sem áudio de terceiros. Efeitos: `slam`, `pop`, `whoosh`, `tick`, `flap`, `plim`, `splash`, `rain`, `thunder`, `drip`, `boing`, `rip`, `click`, `shimmer`. A música segue marcas da história (`water`, `hush`, `drop`, `end`), que precisam ser refeitas para o reel novo.

**`ticket-scene.mjs`**: cena de cupom para reel com **foto** (`photo-reel.mjs`, `map-tour.mjs`). No reel ilustrado, use o `ticket()` acima.

## O que o tech lead corrigiu

- Desenho em cima de foto real fica artificial: tudo ilustrado.
- Bonecos humanos conduzem a história; a coruja só aparece na primeira e na última cena.
- O site aparece no canto, minimalista, nunca no meio, com a tela inteira e legível.
- Cupom: a dica vem primeiro, o cupom entra breve e com ingresso animado, e o site vem depois dele. O reel não pode parecer propaganda.
- Rascunho com a voz grátis; Gemini só depois do ok dele.
- Voz: "Oceânic" com acento no `say` para soar em português, e a grafia certa no `cap`. A primeira frase da roda-gigante soou rasa: prefira convite concreto ("vá às dezenove horas para ver o pôr do sol lá de cima e a cidade acendendo!").

## Comandos

Da raiz do repositório, com `R=.cache/video/anim/<reel>.mjs`:

| Etapa | Comando |
| --- | --- |
| Só a voz e as marcas de tempo | `VOICE_ONLY=1 node $R` |
| Um quadro por segundo | `STILLS=1 node $R` |
| Quadros exatos | `AT=1.2,3.4 ATDIR=<pasta existente> node $R` (a voz roda antes) |
| Rascunho 540 × 960 | `node $R` |
| Só a capa | `COVER=1 node $R` |
| Final com Gemini | `DRAFT=0 TTS=gemini node $R` |

- Cada execução limpa a pasta temporária do reel, a menos que receba `KEEP=1`. Dois processos no mesmo reel precisam de `KEEP=1` ou de `TMPD` diferentes.
- **Toda execução grava a voz de novo**, inclusive `AT`, `COVER`, `PART` e `ONLY_MIX`. Depois da voz aprovada, copie os `<fala>.raw.wav` para outra pasta e use `VOICE_FROM=<pasta>` com o mesmo `TTS`: mantém a gravação e não gasta a cota do Gemini.
- `FROM` e `TO` (segundos) com `PART=1` renderizam só um trecho; `ONLY_MIX=1` remonta o vídeo com os quadros que já existem.
- O Chromium roda com `--disable-gpu`: sem mapa 3D, cada quadro sai mais rápido. Reel com mapa 3D usa o `openPage` do `engine.mjs`.

## Para o Réveillon de BC (29/12, 17h45)

O que muda, conforme a referência já descrita na memória `reels-27-28-share-rerender`:
- **Serve direto:** `skyline(t, "n", { lit })` para a noite, `beach`, `city`, `person` e os efeitos. **Falta criar:** fogos, placas amarelas, polaroids com fita, mapa 3D com pinos e linha de rota.
- O especial de BC sai no mesmo dia às 8h: gancho, abertura, capa e estrutura precisam ser diferentes. Não repita "Cancelaram o show em BC?" nem o envelope.
- Toda programação de cidade (horário, local, atração, grátis) precisa de fonte oficial e data. Sem fonte, fica fora.
- Cupom só se couber numa dica de atração, com o aviso de publicidade.
