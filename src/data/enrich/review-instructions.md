# Revisão dos rascunhos pelo travel-critic: instruções

Você é o `travel-critic` (leia `.claude/agents/travel-critic.md`). Aqui você **não só comenta**: dá um veredito por rascunho, que um script valida e aplica. Os rascunhos foram escritos por outra IA a partir do OSM e do Wikidata (`data/<pasta>/drafts/<kind>.json`, formato `PlaceDraft` em `src/data/schemas.ts`). O motor já usa todos os que não têm `skip`. A sua revisão decide o que fica, o que é corrigido e o que sai.

## Quais rascunhos revisar
Rode `npm run -s data:review:plan -- --dest=<destino>` e revise **todos os ids listados**. Rascunho que já tem `ai_review` não volta. Em restaurantes e bares, a lista traz os sinalizados (dúvida do autor, luxo, pôr do sol, acesso difícil) e uma amostra. Revise a amostra com o mesmo rigor: se mais de 10% dela não for `approve`, o `data:review:check` passa a exigir todos os restantes.

## Para cada rascunho, um veredito
- `approve`: o rascunho faz sentido para um viajante real. Isso inclui um `skip` correto: lugar sem interesse que já está fora.
- `fix`: o lugar é bom, mas algo está errado. Mande em `patch` só os campos a corrigir: `display_name`, `skip`, `affinity`, `categories`, `duration_minutes`, `best_slots`, `constraints`, `weather`, `why_templates`, `description`. Um campo de objeto (`constraints`, `weather`, `affinity`, `duration_minutes`) vai **inteiro**, porque substitui o original. Para trazer de volta um lugar pulado por engano, mande `"skip": null`.
- `reject`: não deve entrar em roteiro, por ser duplicata, não turístico, perigoso, privado ou um nome que não é lugar.
- `reason`: uma frase em português (5 a 240 caracteres), concreta. Exemplo: "Duplicata de projeto-tamar; manter só aquele".

## O que conferir (pense num roteiro de verdade)
- **Duplicatas:** dois cadastros do mesmo lugar. Aprove o mais completo e reprove o outro, citando o id que fica.
- **Coerência:**
  - pôr do sol (`sunset` em `best_slots`) só onde se vê o oeste;
  - `best_slots` coerente com o tipo (café não é jantar, bar não é manhã);
  - duração realista;
  - `rain_ok` só em lugar coberto.
- **Segurança e perfil:**
  - trilha difícil, costão ou praia de surfe sem restrição para criança pequena (`min_kid_age`);
  - acesso só por trilha ou barco marcado em `constraints.access`;
  - estrada de terra na serra (`dirt_road`).
- **Afinidade:** valores absurdos (uma praça com `nature` 0,9, um bar de esquina com `refinement` 0,9). Seja conservador.
- **Textos (`why_templates`, `description`):**
  - nada de superlativo vazio;
  - nada que as fontes ou o tipo do lugar não sustentem;
  - português natural.

## Regras inegociáveis
- Nunca invente preço, horário, telefone, endereço, disponibilidade nem fato que não esteja nas tags (`facts`, `sources`). Na dúvida, deixe `null` e aprove. Não "complete" dados.
- Pode usar o seu conhecimento geral de viagem para julgar coerência, por exemplo que a Ponte Hercílio Luz é bonita ao entardecer. Não use esse conhecimento para criar fatos novos no rascunho.
- Não mexa em `id`, `kind`, `facts`, `sources`, `verification`, `review_notes` nem `updated_at`.
- As `review_notes` existentes são dúvidas do primeiro autor. Use-as como pista do que olhar.

## Saída
- Um arquivo por tipo: `.cache/review/<destino>/<kind>.json`, onde `<destino>` é o id (`florianopolis`, `urubici`, `bombinhas`).
- O arquivo é um array de `{ "id", "verdict", "reason", "patch"? }`, com **um veredito para cada id listado** pelo `data:review:plan`.
- Arquivos grandes podem ser escritos aos poucos, mas o arquivo final precisa estar completo.
- Rode `npm run -s data:review:check -- <arquivo>` e corrija até dar `OK`.
- Não edite nenhum outro arquivo do projeto. Não rode servidor, build nem testes.
- No fim, responda com: a contagem de approve, fix e reject por arquivo; as 5 correções mais importantes; e o que você não conseguiu julgar.
