---
name: reel-mapa
description: Formato de reel "tour pelo mapa" do Roteiro SC — voo contínuo sobre o mapa de satélite de SC, parando em cada lugar com uma miniatura de foto real (cartão tipo polaroid), pílula numerada com nome e cidade, contador "N/total" e uma dica curta por lugar. Use para pautas de lista e comparação ("5 praias de água calma entre Floripa e Garopaba", "4 mirantes da serra", "onde ficar em Floripa por região"), sempre que o tema for vários lugares que fazem sentido no mapa. Referência: reel do @soucarlosfranca "10 praias de SC em 20 s" (folha em referencia-folha.jpg).
---

# Reel "tour pelo mapa" (Roteiro SC)

Formato adotado em 25/12/2026 a partir do reel do @soucarlosfranca, "10 praias mais lindas de SC em 20 s". A folha de contato com 1 quadro por segundo está em [referencia-folha.jpg](referencia-folha.jpg) (arquivo original em `~/Downloads/snapinsta-1798211600611.mp4`, 24 s, 720×1280). Abra a folha antes de desenhar um reel novo neste formato.

Todas as regras de reel do `CLAUDE.md` e da [pauta de reels](../../../docs/marketing/pauta-reels-animados.md) continuam valendo. Esta skill cobre só o que é próprio do formato.

## O que a referência faz e nós copiamos

| Tempo | O que aparece |
| --- | --- |
| 0–2 s | Mapa de satélite da costa inteira com **todos os pinos acesos**, e o título grande entrando palavra por palavra ("10 PRAIAS / DE SC / EM 20 s"). O gancho é a promessa da lista. |
| a cada ~1,8 s | A câmera **voa** (pan e zoom contínuos, sem corte) até o pino seguinte. O pino pulsa, e um **cartão de foto** (borda branca, canto arredondado, sombra, leve inclinação de 1–3°) entra com escala e um pouco de rotação. Embaixo, uma **pílula escura** com o número num círculo, o nome em negrito e a cidade em caixa alta pequena. No topo, o contador **"N/10"**. |
| saída | O cartão sai com desfoque e queda de opacidade **enquanto a câmera já se move**, então nunca há quadro parado. |
| fim | A câmera abre de novo para a costa inteira com todos os pinos, e entra o CTA de comentário ("QUAL VOCÊ ACRESCENTARIA? / Faltou alguma? Comenta"). |

O que faz funcionar: a geografia dá a ordem e o ritmo (a pessoa sente que está "descendo a costa"); a foto é real e grande; cada lugar tem um único bloco de texto, curto; e a promessa numérica cria a vontade de ver até o fim.

## Como adaptamos ao Roteiro SC

- **Duração e ritmo:** 30–35 s, com a voz Gemini Leda. São **5 ou 6 lugares** (não 10), com ~4 s cada, porque cada lugar ganha **uma dica útil** na voz e num chip curto sobre o cartão: para quem é, quando ir, o que fazer lá. Só nome e cidade não basta (regra de relevância). O título diz o que a pessoa ganha sem contar quantos lugares faltam ("Praias de água calma...", não "5 praias"; 01/01/2027, pedido #14).
- **A foto carrega o reel:** o cartão ocupa de **55 a 65% da largura** e fica na tela em pelo menos 70% do tempo. Em cada lugar, o cartão troca de foto uma vez (2 fotos por lugar), o que mantém a troca visual a cada 1,5–2 s. O mapa nunca fica parado: a câmera está sempre em pan ou zoom, mesmo com o cartão aberto (drift lento de 2–4%).
- **Ordem geográfica:** os lugares seguem a costa (norte → sul, ou ao redor da ilha), para que o voo seja curto e legível. O voo entre dois lugares dura de 0,6 a 1,0 s, com easing, e a câmera abre um pouco no meio do caminho (zoom out → in) quando a distância passar de ~15 km.
- **Moldura da marca:** `@roteiro_sc` no topo, sem ícone de rede, como em todo reel. **Sem contador "N/5" e sem número na pílula (01/01/2027, pedido #14: o contador faz a pessoa sair antes).** A pílula usa o azul-mar `#0b6fa4` com um ponto laranja, em Inter. As legendas palavra por palavra seguem o padrão do video-02, na faixa inferior, sem cobrir a pílula.
- **Crédito:** no rodapé do cartão, em letra pequena ("Foto: Autor / Unsplash"), como na referência, e o crédito do mapa ("Contém dados modificados Copernicus Sentinel 2026" ou "© colaboradores do OpenStreetMap") na pílula de fonte minúscula do rodapé.
- **Recorte do site:** ~4 s antes da última parada (12–18 s), conforme a pauta de reels. As telas vêm de `.cache/video/app-shots.mjs` e entram no `map-tour.mjs` por `cfg.app = { line, quizA, quizB, tap, roteiro, pdf, url }`. Com paradas longas ele escorrega para depois dos 18 s (~21 s no reel 19): ponha o recorte uma parada antes ou encurte as falas.
- **Final:** o "Amanhã: ..." fica só no cartão e na legenda, fora da voz (26/12); o `followCue` não pode depender dessa palavra. A câmera abre para todos os pinos. A voz e a tela seguem o fecho obrigatório: pergunta de comentário do tema ("Qual você acrescentaria?") → "Compartilhe com seus amigos!" (desde 28/12/2026) → "Siga o Roteiro SC para mais dicas!" (última fala, exatamente assim).
- **Capa:** o quadro de abertura com todos os pinos e o título, diferente da capa dos últimos posts (regra de variedade). Não usar este formato em dois reels seguidos.

## O que não copiamos

- **Fotos CC BY-SA** (a referência usa várias): proibidas. Use as fontes de sempre (Unsplash, Pixabay, Commons em domínio público ou CC BY), e o lugar sem foto boa sai da lista. Foto horizontal no cartão é ótima: o cartão aceita 4:3 e 3:2 sem corte duro.
- **"As mais lindas"** sem critério: o nosso título promete algo útil e verificável ("de água calma", "com estacionamento", "para ir de ônibus"). Cada afirmação da voz tem fonte na pauta do dia.
- **Mapa de satélite de terceiros com restrição** (Esri World Imagery, Google, Mapbox Satellite, EOX s2cloudless de 2018 em diante, que são não comerciais): não usar.

## Base do mapa

Ordem de preferência:

1. **Mosaico próprio do Sentinel-2 L2A** (Copernicus, 10 m, uso comercial livre com o crédito "Contém dados modificados Copernicus Sentinel [ano]"), baixado do catálogo aberto Earth Search na AWS (sem chave), de uma cena com pouca nuvem do verão, recortada da costa de SC e salva como JPEG grande em `.cache/video/broll/satelite/`. O voo é a câmera percorrendo essa imagem. 10 m por pixel aguenta quadros de **8 a 15 km de largura**: não aproximar mais que isso, o detalhe fino quem dá é a foto do cartão.
2. **EOX Sentinel-2 cloudless 2016** (CC BY 4.0, crédito "Sentinel-2 cloudless – s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)"), se o mosaico próprio der nuvem ou emenda feia.
3. **Mapa vetorial do OpenFreeMap**, no estilo escuro da marca (`addMap` do `engine.mjs`), quando o tema for urbano ou o satélite não ajudar.

## Passo a passo

1. **Pauta:** escolha 5–6 lugares do mesmo eixo geográfico, com a dica de cada um e a fonte (busca na web em toda pauta). Os lugares vêm do nosso banco (`data/<destino>/`) sempre que possível, e o guia de destino do link está no ar.
2. **Fotos:** 2 por lugar, boas e reais, com o crédito anotado. Monte uma folha das candidatas antes de escolher.
3. **Roteiro:** uma linha de gancho (o que a pessoa ganha ou perde, na 1ª fala e no 1º quadro, nunca só o título da lista; testes de gancho e de repost na pauta de reels), uma por lugar (nome + dica, até ~12 palavras) e o fecho obrigatório. O `travel-critic` e o `social-strategist` revisam **antes da voz**.
4. **Coordenadas:** de cada pino, do OSM ou do nosso `places.json`, nunca de memória.
5. **Render:** rascunho em baixa resolução com voz grátis (`phase: "roteiro"` no fluxo automático), folha de contato com 12 quadros e revisão dos dois agentes sobre a folha. Depois da aprovação no `/admin`: voz Gemini, render final, `social stage` e push só do `post.json`, como em todo reel.
6. **Checklist antes do final:** nenhum quadro parado; cartão na tela em ≥ 70% do tempo; sem contador nem número na pílula; a pílula bate com a voz; crédito de cada foto e do mapa; sem foto CC BY-SA; fecho obrigatório na ordem certa; capa diferente das últimas.

## Implementação (25/12/2026)

- **Template:** [`.cache/video/anim/map-tour.mjs`](../../../.cache/video/anim/map-tour.mjs) (`mapTour(cfg)`), no molde do `photo-reel.mjs`: o reel só declara dados. O ensaio que valida o formato é o `teste-reel-mapa.mjs`, que grava no scratchpad e não vai para a fila. Comece um reel novo copiando esse arquivo.
- **Satélite:** mosaico próprio do Sentinel-2 L2A em tiles XYZ (z8–z14) em `.cache/video/broll/satelite/tiles/`, gerado por `.cache/video/sat-tiles.py` com as cenas de 03/01/2026 (blocos 22JGR e 22JGQ: Penha a Floripa) e 19/12/2025 (22JGP: Garopaba e Imbituba), baixadas do catálogo aberto Earth Search (sem chave). A banda B08 (infravermelho) faz a máscara de água: o mar cinza com reflexo do sol vira um azul-petróleo escuro, como na referência, e a emenda entre as datas some. Para outra região (a serra, por exemplo), busque a cena no STAC, baixe `TCI.tif` e `B08.tif` em `raw/`, inclua o bloco em `SRC`/`NIR` e na `BBOX` e rode:
  `.cache/video/uv-x86_64-unknown-linux-gnu/uv run --with rasterio --with numpy --with pillow --with mercantile python -I .cache/video/sat-tiles.py`
- **Config:**

```js
await mapTour({
  NAME, PAL: { a: "#e2507a", pin: "#ffb020" },
  LINES: { hook, s1, s2, ..., cta },          // uma fala por parada; o cta segue o fecho obrigatório
  title: { kicker: "Litoral de SC", lines: ["5 praias", "de água calma"] },   // a linha que não cabe encolhe sozinha
  stops: [{ line: "s1", name, city, at: [lon, lat], km: 9, photos: ["k1", "k2"], tip: { text: "água calma", bg } }],
  IMG: { k1: [arquivo, w, h, "Autor / Unsplash"] },
  src: [["s1", "s3", "Fonte do fato"]],
  cta: { ask: ["Qual você", "acrescentaria?"], nextLabel: "Amanhã:", next: "tema do próximo", followCue: "Amanhã" },
  cover: { big, line2: [...], tag },
});
```

- **Comandos:** os mesmos do `photo-reel` (`STILLS=1 STEP=0.5` para a folha de quadros, `DRAFT=0 TTS=gemini` para o final, `COVER=1` só para a capa). O motor avisa quando a foto é vertical ou pequena, e quando uma parada fica curta demais (menos de 2,6 s).
- `km` é a largura do quadro na parada: de 8 a 15. Abaixo de 8 km a imagem de 10 m borra.
