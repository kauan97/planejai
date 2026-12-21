# Reel 06: Bombinhas, não pague 2 taxas (TPA)

Status (20/12/2026): **versão 3**, refeita depois do pedido no `/admin` ("conteúdo mais rico, animação mais rica, animada e dinâmica"). Voz Leda (Gemini), ~35 s. Postagem sugerida: **domingo, 20/12, 12h**, porque o fim anuncia o reel de segunda ("dica 07: 2 Natais num dia só").

Script: `.cache/video/anim/video-06-tpa-bombinhas.mjs` (a v2 está ao lado, em `.v2.mjs`). Render: `TTS=gemini TRIM_PAUSES=1 TEMPO=1.16 DRAFT=0`.

## O que mudou da v2

- **Conteúdo:** saiu "o que é a TPA" e entrou como pagar uma vez só, o passeio que cabe na ida ou na volta e a praia pelo vento.
- **Erro corrigido:** a v2 mostrava uma cancela. Não existe: a placa é lida por câmera.
- **Animação:** um cenário por trecho (mapa com câmera, estrada, praia com os dias passando, relógio de 24 h, rota real do Beto Carrero até Bombinhas, mapa do vento com bússola).
- **Revisão:** `travel-critic` e `social-strategist` no rascunho. Entraram as 24 h contadas da entrada, o período na tela, o gancho em vermelho e a praia em movimento.

## Fatos e fontes (conferidos em 20/12/2026)

- **Período e cobrança por veículo:** 15/11 a 15/04, [LC 185/2013](https://bombinhas.sc.gov.br/uploads/sites/369/2021/12/1101326_Lei_Complementar_1852013___Institui_a_TPA.pdf). Temporada atual até 15/04/2027 ([SBT News, 15/11/2026](https://sbtnews.sbt.com.br/noticia/brasil/bombinhas-sc-passa-a-cobrar-taxa-ambiental-para-turistas)).
- **Câmera, sem barreira, 24 h corridas da primeira passagem:** [ND Mais, 07/11/2025](https://ndmais.com.br/meio-ambiente/o-que-e-tpa-de-bombinhas-como-funciona/). A nova cobrança depois de 24 h também está no [Melhores Destinos](https://www.melhoresdestinos.com.br/taxa-bombinhas-2026.html) e no [InfoMoney](https://www.infomoney.com.br/?p=3105198).
- **30 dias para pagar:** ND Mais e [NSC, 22/06/2026](https://www.nsctotal.com.br/?p=7950494), citando a prefeitura. Depois disso há multa.
- **Pagamento antecipado e R$ 40 por carro:** SBT News, 15/11/2026. O valor só aparece na legenda.
- **Não confirmado na fonte oficial:** o site da prefeitura bloqueia a leitura automática. As regras de 24 h e 30 dias vêm da imprensa, por isso a legenda manda conferir.
- **Rota:** OSRM/OpenStreetMap, Beto Carrero, Balneário e Bombinhas, 73 km.
- **Vento:** `content/bombinhas/praias.json`.
- **Símbolos:** o pórtico, a placa "CORUJA 1" e o celular são ilustrações.

## Kit do post

- **Link:** entra sozinho em `roteirosc.com.br/ig` (campo `link`: `bombinhas/onde-ficar`).
- **Rótulo de IA:** ligado (voz sintética).
- **Comentário fixado:** o do `post.json`.

### Story (à mão)

Postar 30 min depois do reel. Arte 9:16: a capa do reel. Figurinha de link: `https://roteirosc.com.br/destinos/bombinhas/onde-ficar?via=ig-story-tpa`, com o texto "Onde ficar em Bombinhas".
