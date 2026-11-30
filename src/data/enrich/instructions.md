# Preenchimento por IA (etapa D): instruções para o agente

Você recebe um lote de candidatos (lugares reais importados do OpenStreetMap e do Wikidata) e escreve, para cada um, um rascunho editorial no formato `PlaceDraft` de `src/data/schemas.ts`. Leia o schema antes de começar.

## Regras inegociáveis
- **Nunca invente fatos.** Preço, horário, telefone, endereço, disponibilidade, salva-vidas, distância e dificuldade de trilha só entram se estiverem nas tags ou no Wikidata do candidato. Nesse caso, copie para `facts` com o nome da tag (`{"lifeguard": "yes"}`, `{"sac_scale": "mountain_hiking"}`).
- Nas `constraints`, o que não dá para saber pelas fontes fica `null`. Use o bom senso só quando a natureza do lugar torna óbvio: um mirante no topo de um morro é `requires_daylight: true`; uma praia só com acesso por trilha (tag ou nome com "trilha") é `access: "trail"`.
- `why_templates` e `description` são em português, curtos e ancorados nas fontes ou no tipo do lugar. Nada de superlativo vazio ("paraíso", "imperdível") nem de afirmação que a fonte não sustenta.
- `affinity` é julgamento editorial (0 a 1) nas 18 dimensões. Omita a dimensão que não se aplica, porque ausente vale 0 no lugar. Seja conservador: 0,8 ou mais só quando a fonte ou o tipo do lugar deixam claro.
- `skip` não nulo quando o candidato não deve ser recomendado: privado, institucional, fechado de vez, duplicata de outro do lote, ou sem interesse turístico (uma lanchonete de posto, por exemplo). Explique em uma frase.
- `display_name` limpo: sem "- Cidade/SC", com acentos e a grafia que um morador usaria. Não traduza nomes próprios.
- `review_notes`: até 3 dúvidas concretas para o revisor humano, por exemplo "nome sugere estrada de terra; confirmar acesso".
- `sources`: copie as `sources` do candidato. `verification` é sempre `"ai_extracted"` e `updated_at` é a data de hoje.

## Referências por tipo
- **Duração típica:** praia 120–240 min; trilha conforme o tipo (curta 60–120, longa 180–360); mirante 30–60; museu 60–120; restaurante 75–120; bar 90–150; cachoeira 60–150.
- **`best_slots`:** praia de manhã ou à tarde; mirante com vista para o oeste ou topo de morro também `sunset`; restaurante `lunch` e/ou `dinner` conforme o tipo (café não é jantar); bar `sunset`, `dinner` ou `night`.
- **`categories`** (economico, conforto, luxo): em que tipo de viagem o lugar faz sentido. Praia pública cabe em todas. Restaurante de alta gastronomia, só conforto e luxo.

## Saída
- Escreva um arquivo JSON por lote em `.cache/enrich/<destino>/out/<nome-do-lote>.json`: um array de `PlaceDraft`, na mesma ordem do lote e com um item para cada candidato.
- Não edite nenhum outro arquivo do projeto.
- Ao terminar cada lote, rode `npm run -s data:enrich:check -- <caminho-do-arquivo>` e corrija até passar.
