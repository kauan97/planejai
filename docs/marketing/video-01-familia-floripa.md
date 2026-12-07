# Vídeo 01: "Floripa com 2 crianças, montado em 40 segundos"

Reels, TikTok e Shorts, vertical 9:16, 30–45 s, sem rosto. Rascunho em 06/12/2026; versão narrada em 07/12/2026.

## Material

- **Vídeo narrado (07/12/2026):** `.cache/video/out/video-01.mp4`, 1080×1920, 30 fps, H.264 + AAC. Narrado por um pai, com voz sintética local, a mãozinha em cada toque e as legendas na tela.
  - **Para gerar de novo:** com `npm run dev` rodando, use `node .cache/video/rec.mjs`. Leva ~3–5 min. `DRY=1` faz só a passada seca e mostra o que o app devolveu.
  - **Falas:** as falas e os instantes de cada uma ficam em `.cache/video/out/video-01-falas.json`.
- **Como funciona:**
  - Uma passada seca faz a jornada e guarda o que o app devolveu: a versão, a faixa de preço, o Dia 1 e o Dia 2, a parada trocada e a nova.
  - As falas são montadas desses dados. Se a faixa não aparecer ou se a troca não mudar a parada, o script para.
  - O Piper gera um WAV por fala.
  - A gravação espera cada fala terminar antes do próximo toque.
  - O ffmpeg põe cada fala no seu instante.
- **Ferramentas, todas grátis e em `.cache/video/`, fora do git:**
  - Piper TTS 1.5 (MIT), num venv criado pelo `uv`.
  - Voz `pt_BR-cadu-medium`, licença CC0 (uso comercial livre). O Piper não tem voz feminina em pt-BR, por isso o narrador é um pai. Para trocar de voz, use `VOICE=faber` ou `VOICE=jeff`.
  - `ffmpeg-static` (libx264 e AAC).
  - Overlay `hand.js`, com a mão, as legendas e o cartão final.
- **Tela:** iPhone 15/16 Pro Max, 430×764 CSS px, ampliada com lanczos. Fica um pouco mais macia que uma gravação no aparelho.
- **Versão de lançamento:** se a nitidez incomodar, grave a tela no iPhone com os mesmos toques e use as mesmas falas, com a voz do tech lead ou o áudio do WAV.

## Roteiro (gravado em 07/12/2026, servidor local)

**Texto digitado:** "4 dias em Floripa em março, eu, minha esposa e as crianças de 5 e 8 anos, saindo de Curitiba de carro. Até R$ 6 mil."

**Quiz, com toques de verdade:** Praia deserta + Trilha e natureza → Equilibrado → Pôr do sol com drink → Nenhuma.

| Tela | Fala (pai) |
| --- | --- |
| Home, campo "Conte sua viagem" | "Quatro dias em Floripa, com duas crianças e seis mil reais. Será que dá?" |
| Digitando | "Escrevi do meu jeito: quem vai, de onde a gente sai e quanto quero gastar." |
| Cartão "Entendi" | "Ele entendeu tudo: as crianças de cinco e oito anos, saindo de Curitiba, de carro." |
| Quiz: lugares | "Aí é só tocar no que a gente gosta: praia sossegada e um pouco de trilha." |
| Quiz: ritmo e noite | "Ritmo equilibrado, e um pôr do sol no fim do dia." |
| Sugestões ("Sossego no Sul", base Campeche) | "Em segundos, três versões da viagem. A Sossego no Sul fica entre {faixa}, dentro do orçamento." A faixa vem do cartão. |
| Roteiro: Dia 1 (pôr do sol e jantar) e Dia 2 (praia às 8h) | "Dia a dia, com horário: praia logo cedo, que é melhor com criança, e o motivo de cada parada." |
| Trocar a praia do Dia 2 | "Não curtiu {parada}? Troca num toque." Na gravação de 07/12, foi Praia do Morro das Pedras → Praia do Rita. |
| Baixar PDF e a página impressa | "E baixa em PDF, pra levar sem internet." |
| Cartão final com o logo | "Roteiro SC. Grátis e sem cadastro." |

**Legenda do post:** "Montei 4 dias em Floripa com as crianças em menos de 1 minuto 🏖️ Diz quem vai e quanto quer gastar, que o Roteiro SC monta o resto: praia, comida, horário e orçamento. Grátis e sem cadastro. Link na bio."

**Hashtags (no máximo 5):** #florianopolis #viagemcomcriancas #santacatarina #roteirodeviagem #floripa

## Ganchos alternativos (teste A/B, um por post)

1. "Quanto custa 4 dias em Floripa com 2 crianças? Pedi pro app montar."
2. "Parei de passar 3 horas montando roteiro de viagem."
3. "Floripa em março com criança: o app me mandou pra praia às 8h, e tem motivo."

## Cuidados

- **Valores:** o número na tela é faixa de exemplo. Nunca escrever "custa R$ 3 mil" na legenda; escrever "cabe no orçamento".
- **Imagem:** sem marca do governo de SC, nada de bandeira ou brasão.
- **Áudio:** a narração já vem no MP4. Se quiser música, use só a da biblioteca da rede, bem baixa sob a voz, e nunca uma baixada de fora.
- **Voz sintética:** algumas redes pedem o rótulo de conteúdo gerado por IA. Marque a opção ao postar.
- **Primeiros posts:** medir retenção nos 3 primeiros segundos antes de impulsionar (plano de marketing: anúncio pago só com conversão medida).
