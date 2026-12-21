# Reel 04: Dois Natais num dia só (Pomerode de tarde, Blumenau à noite)

Status (20/12/2026): **versão 3**, refeita depois do pedido no `/admin` ("a animação e o conteúdo achei pobre"). Postagem: **segunda, 21/12, 12h15**. Na tela: "Dica 07". O fim anuncia o reel de terça, "Floripa sem carro".

Script: `.cache/video/anim/video-04-natal-vale.mjs` (a v2 está ao lado, em `.v2.mjs`). Render: `TTS=gemini TRIM_PAUSES=1 TEMPO=1.16 DRAFT=0`.

## O que mudou da v2

- **Conteúdo:** os três avisos (sem show, fecha cedo, brinquedo pago) viraram um plano com horários: 16h Pomerode, 17h30 estrada, 19h30 Blumenau, e quando ir.
- **Animação:** um cenário por trecho (mapa, mercado, estrada com minimapa real, show de luzes com chuva, calendário), câmera em movimento e uma barra de horários. A luz do dia acompanha o relógio.
- **Revisão:** `travel-critic`, `social-strategist` e `ux-critic` no rascunho. Entraram a saída às 17h30 (folga para estacionar), o "quinta a domingo" e a legenda sem cobrir a coruja. Ficou de fora o "dá tempo de jantar", porque o horário não garante isso.

## Fatos e fontes (conferidos em 20/12/2026)

- **Pomerode:** Mercado de Natal das 16h às 22h, de quinta a domingo, até 03/01/2027; não funciona em 24 e 31/12; acesso gratuito; Kristal Tannenbaum ("árvore de Natal toda feita em cristal"); Stolen, Bretzel e bolachas natalinas; parque com roda-gigante. Fonte: [Visite Pomerode](https://visitepomerode.com.br/programacao-do-natal-em-pomerode-2026-tudo-o-que-voce-precisa-saber/).
- **Blumenau:** acendimento das luzes às 19h30, no palco externo, próximo à árvore de 23,80 m, todos os dias até 03/01, exceto 24 e 31/12; com chuva, no palco do Setor 1; entrada gratuita. Fontes: [guia do Turismo Blumenau](https://www.turismoblumenau.com.br/guia-do-natal-em-blumenau-2026-o-que-fazer-horarios-e-como-aproveitar-a-programacao/) e [programação](https://www.turismoblumenau.com.br/natal-2026/).
- **Estrada:** cerca de 30 km, de 40 min a 1 h (`content/blumenau/pomerode.json`). Sair às 17h30 é conselho nosso.
- **25/12 e 1º/01:** marcados como abertos, porque a página oficial só exclui 24 e 31.
- **Marca:** nada de logo, foto ou desenho da Vila Germânica. Casas, barracas e árvores são genéricas.

## Kit do post

- **Link:** entra sozinho em `roteirosc.com.br/ig` (campo `link`: `blumenau/o-que-fazer`, no ar em 21/12). O guia de Pomerode só sai em 23/12.
- **Rótulo de IA:** ligado (voz sintética).
- **Comentário fixado:** o do `post.json`.
- **Legenda:** a do `post.json`.
