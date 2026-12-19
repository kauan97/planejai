# Reel 04: Natal em Blumenau e Pomerode, 3 avisos antes de ir

Status (19/12/2026): **3ª versão de rascunho**, cortada para ~37 s pela regra nova de 30–35 s (antes, 52 s) em 540×960 e a voz genérica (edge-tts). Já passou por uma rodada do `ux-critic` e do `social-strategist`:
- gancho com perda e curiosidade ("em dois dias, não tem o show de luzes"), e o aviso 1 revela quais;
- capa sem a caixa solta, com o cartão "✗ 2 dias sem show de luzes" ocupando o vazio do recorte 3:4;
- CTA com "mande pra quem vai" antes da pergunta;
- calendário maior.

Decidido pelo tech lead (19/12): o bônus fica, mas encurtado para uma frase. Depois, pela regra nova de reels com 30–35 s (ver "Decisões" na estratégia de Instagram), as falas foram enxugadas para ~37 s; a versão de 52 s ficou guardada fora do repositório. Também pediu: a fonte pequena embaixo da legenda, a coruja do início no chão de neve e a pronúncia "Pomerôde" (ô fechado; o texto falado leva o acento, a legenda não). A versão final terá a voz Leda (Gemini) depois da aprovação. Postagem prevista: **terça, 23/12**, com o guia `blumenau/pomerode` no ar no mesmo dia.

Script: `.cache/video/anim/video-04-natal-vale.mjs`. Modelo: o reel 03, com as evoluções:
- o 1º quadro já é a capa e está vivo: neve, casas enxaimel genéricas, cordão de luzes e a árvore que acende em 0,7 s;
- o calendário de dezembro leva o ✗ no 24 e no 31, e a árvore apaga no "não tem o show";
- a semana de Pomerode acende de quinta a domingo, a barraca do mercado abre "às 16h" e o relógio corre até as 22h;
- o ingresso "Entrada grátis" divide a cena com a roda-gigante, que tem a etiqueta de R$, e as moedas caem no pote;
- o bônus mostra a rota Blumenau → Pomerode se desenhando, com uma árvore em cada ponta;
- a coruja usa gorro de Natal, e o último meio segundo volta ao 1º quadro.

## Fatos e fontes (conferidos em 18/12/2026)

- **Blumenau, 24 e 31/12, sem o show de luzes;** nos outros dias o show é às 19h30. Em 24 e 31/12, brinquedos, alimentação e mercado funcionam das 10h às 17h. Fonte: [Turismo Blumenau, Natal 2026](https://www.turismoblumenau.com.br/natal-2026/) (site oficial), confirmado pela [Prefeitura de Blumenau, 10/11/2026](https://www.blumenau.sc.gov.br/secao/noticias/135990).
- **Pomerode: o Mercado de Natal abre de quinta a domingo, das 16h às 22h, até 03/01/2027.** Há horários especiais em 24/25 e 31/12–01/01, sem detalhe, então o vídeo diz só "confira". Fonte: [Visite Pomerode](https://visitepomerode.com.br/programacao-do-natal-em-pomerode-2026-tudo-o-que-voce-precisa-saber/).
- **Entrada grátis nos dois, com os brinquedos cobrados à parte.** Fontes: [Turismo Blumenau, guia de 10/12/2026](https://www.turismoblumenau.com.br/guia-do-natal-em-blumenau-2026-o-que-fazer-horarios-e-como-aproveitar-a-programacao/) e Visite Pomerode.
- **Pomerode a cerca de 30 km de Blumenau,** pela SC-418. Fonte: o nosso guia `content/blumenau/o-que-fazer.json`.
- **Ficam de fora:**
  - o preço dos brinquedos (R$ 25) e o cartão cashless, que só aparecem na imprensa;
  - o "mercado de Pomerode fechado em 24 e 31/12", que só um blog afirma e que contraria a regra de quinta a domingo;
  - as datas de desfile, que acabam em 22/12;
  - o fim do show de luzes, porque as fontes divergem entre 03/01 e 10/01.
- **Marca:** nada de logo, foto ou desenho da Vila Germânica. A árvore, as casas e a roda-gigante são genéricas.

## Kit do post

- **Link 2 da bio no dia:** `https://roteirosc.com.br/destinos/blumenau/pomerode?via=ig-reel-natal-vale`. O guia entra no ar em 23/12, no deploy da manhã.
- **Rótulo de IA:** ligado, porque a voz é sintética.
- **Comentário fixado:** "Qual delas você não sabia? Responda 1, 2 ou 3 👇"

### Legenda

```
Natal em Blumenau e Pomerode: 3 avisos antes de ir.
Qual delas você não sabia?

1. Blumenau: nos dias 24 e 31/12 não tem o show de luzes da Vila Germânica, e brinquedos, comida e mercado fecham às 17h. Nos outros dias, o show é às 19h30 (Turismo Blumenau).

2. Pomerode: o Mercado de Natal abre só de quinta a domingo, das 16h às 22h, até 3 de janeiro. No Natal e no Ano-Novo há horários especiais: confira antes no Visite Pomerode.

3. Nos dois, a entrada é de graça, mas os brinquedos são pagos à parte. Separe um pouco do orçamento.

Bônus: Pomerode fica a uns 30 km de Blumenau. Dá para ver os dois Natais na mesma viagem, cada um num dia.

Mande para quem vai com você.

O guia de Pomerode (Rota do Enxaimel, café colonial e como chegar saindo de Blumenau) está no link da bio.

Horários conferidos em 18/12/2026 nos sites oficiais. Podem mudar: confira antes de sair.

#blumenau #pomerode #natalemblumenau #natalempomerode #santacatarina #viagememfamilia
```
