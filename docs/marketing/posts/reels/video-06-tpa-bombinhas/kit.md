# Reel 06: "Vai de carro pra Bombinhas? Tem taxa pra entrar", a TPA

Status (19/12/2026): **final**, ~35 s em 1080×1920, voz Leda (Gemini). Por pedido do tech lead, foi gravado direto com o Gemini, sem a rodada de revisores sobre os quadros. Ele avalia no `/admin`. Postagem sugerida: **domingo, 20/12, 12h**, porque o reel 05 prometeu "amanhã, dica 06".

**Revisão 1 (20/12/2026, pedido no `/admin`):** o fim anuncia o reel de amanhã, "Amanhã: dica 07 · Natal no Vale" (o reel 04, segunda 12h15), como o reel 05 fez, e a legenda repete o anúncio. Render com `TRIM_PAUSES=1 TEMPO=1.16`, ~36 s.

Script: `.cache/video/anim/video-06-tpa-bombinhas.mjs`. Base: o reel 05 (modelo vigente), com estas mudanças:
- rota real do OSM (OSRM, `route-bombinhas.json`, 15 km) da BR-101 em Porto Belo até o Centro;
- o carro para numa cancela com a etiqueta "TPA" na entrada de Bombas, e a cancela abre quando aparece o comprovante no celular;
- no "acesso só", a rota fica vermelha e forma uma fila de carros.

## Fatos e fontes

Só frases dos guias no ar: `onde-ficar` (o mais completo), `3-dias` e `praias`.
- **Base legal:** a TPA vem da Lei Complementar 185/2013, com o PDF no site da prefeitura.
- **Quando e como é cobrada:** de 15/11 a 15/04, por veículo que entra. Na temporada 2026/27, a cobrança voltou em 15/11/2026, segundo a imprensa local.
- **O que o vídeo não diz:** valor, isenções e forma de pagamento. Isso fica para o site oficial da prefeitura.
- **Antes de sair:** pagar antes e guardar o comprovante no celular é conselho nosso, e já está nos guias.
- **Acesso:** a cidade tem uma única via pavimentada de acesso, a partir de Porto Belo (Melhores Destinos). Em sábado de verão e feriado, chegue cedo ou fora do pico.
- **A cancela é um símbolo:** fica onde a Av. Gov. Celso Ramos vira Av. Leopoldo Zarling, em Bombas. O vídeo não afirma onde fica o ponto de cobrança.

## Kit do post

- **Link:** entra sozinho em `roteirosc.com.br/ig` quando o reel sai (campo `link` do `post.json`, que aponta para `bombinhas/onde-ficar`). Não precisa trocar a bio.
- **Rótulo de IA:** ligado (voz sintética).
- **Comentário fixado:** "Você vai pra Bombinhas nesta temporada? Conta aqui 👇". Responder cada comentário em até 1 h.

### Story (à mão)

Postar 30 min depois do reel. Arte 9:16: a capa do reel. Figurinha de link: `https://roteirosc.com.br/destinos/bombinhas/onde-ficar?via=ig-story-tpa`, com o texto "Onde ficar em Bombinhas".
