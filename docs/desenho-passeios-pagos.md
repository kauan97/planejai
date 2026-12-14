# Desenho: passeios pagos no roteiro

Proposta de 13/12/2026, **aguardando o ok do tech lead**. Pedidos dele: melhorar os passeios pagos, que estão fracos, e dar uma pequena prioridade ao que existe na Civitatis, já pensando nos links de afiliado.

## Por que está fraco

O app só conhece **lugares** (um ponto no mapa). Escuna, mergulho, tour guiado e tirolesa são **programas**: têm saída, duração, período, meses e idade mínima, e o OpenStreetMap não traz nada disso. O inventário do `revenue-strategist` achou 110 programas, 91 deles com página na Civitatis (`.cache/reputacao/passeios.json`).

| Cidade | Registros | Na Civitatis | Entram primeiro |
|---|---|---|---|
| Florianópolis | 36 | 32 | barco pirata da ponte, barco à Ilha do Campeche, free tour do Centro, tour completo da ilha |
| BC, Itapema e Penha | 29 | 26 | ingresso Beto Carrero, barco pirata da Barra Sul, Unipraias com tirolesa, roda-gigante, aquário |
| Bombinhas e Porto Belo | 10 | 7 | barco pirata, mergulho no Arvoredo (operadora a conferir), tour 4x4 das praias |
| Garopaba e Imbituba | 18 | 15 | tour das praias, trilhas guiadas, Serra do Rio do Rastro saindo de Imbituba |
| Urubici e São Joaquim | 12 | 8 | tour completo de Urubici, bike nos vinhedos, tour de vinícolas, Sky Bike (a conferir) |
| Blumenau e Pomerode | 5 | 3 | Spitz Pomer |

- **Sem fonte confiável hoje:** rafting e quadriciclo, em qualquer cidade.
- **Baleia de barco: não oferecer.** A Gazeta do Povo (25/07/2026) diz que a observação embarcada está proibida pela Justiça. Só de terra, que o app já tem.

## Modelo

`data/<destino>/tours.json`, com schema Zod: `id`, `name`, `type` (barco, mergulho, aventura, tour guiado, degustação, ingresso), `start` (ponto do mapa já nosso ou coordenada com fonte), `duration_minutes`, `period`, `months`, `min_age`, `restrictions`, `needs_calm_sea`, `place_id` (a atração correspondente, se houver), `pages` (plataforma e URL), `status` de reputação, `sources`, `checked_at`. Sem preço: a tela diz "confira na página".

## No roteiro

1. **Sem mudar nada sozinho no começo:** o programa aparece como oferta depois do roteiro pronto, igual ao bate-volta de hoje ("Cabe um passeio de barco no dia 3. Pôr no roteiro?"). Uma oferta por viagem.
2. **"Incluir" no Personalizar:** "Passeio de barco", "Mergulho", "Aventura" e "Tour guiado", só onde houver programa conferido. Quem marca recebe no roteiro, num dia que caiba.
3. **Filtros duros:** mês, idade mínima, gestante, mobilidade, pet, mar calmo, dia de chegada e de volta.
4. **Atração com ingresso que já temos** (Beto Carrero, Cristo Luz, roda-gigante, aquário): só ganha o link de reserva.

## Prioridade para a Civitatis

Um ponto a decidir: a regra do produto diz que **negócio nunca paga para aparecer** e que o motor não conhece afiliados (há teste para isso). Dar ponto porque paga comissão quebraria as duas.

**Saída recomendada:** o ponto vai para **"dá para reservar online, com cancelamento claro"**, em qualquer plataforma, e só como desempate entre programas igualmente bons. Na prática beneficia quase sempre a Civitatis, que tem 91 dos 110, por um motivo que serve ao viajante. O link de afiliado entra depois, em `affiliates.ts`, sem o motor saber.

- **Link:** qualquer página da Civitatis aceita `?aid=<código>`; comissão de 8% a 10% e cookie de 30 dias ([página de afiliados](https://www.civitatis.com/br/afiliados/), 13/12/2026).
- **Nota com 1 a 3 opiniões não conta como evidência:** precisa de uma segunda fonte.

## Ordem

1. Links de reserva nas atrações com ingresso que já temos.
2. Schema, validação e os ~20 programas da tabela, conferidos um a um.
3. Oferta no roteiro; depois, as opções em "Incluir".
