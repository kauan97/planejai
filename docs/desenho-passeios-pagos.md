# Desenho: passeios pagos no roteiro

**Aprovado pelo tech lead e aplicado em 14/12/2026 (1ª etapa).**

## No ar

- **Dados:** `data/<destino>/tours.json` (`programs` viram lugares do app, no ponto de saída; `links` dão tipo e página de reserva a lugares que já temos). Sem preço, vaga nem nota.
- **5 programas:** free tour no Centro (Floripa), barco pirata (BC e Bombinhas), Sky Bike (Urubici) e Spitz Pomer (Pomerode).
- **Já tínhamos e agora contam como passeio de barco:** Ilha do Campeche, Anhatomirim e Ilha de Porto Belo.
- **Link "Reservar (Civitatis)"** em 10 atrações nossas e em 4 dos 5 programas (a Sky Bike não está lá). É link simples até a parceria sair.
- **Quando entra:** só se a pessoa marcar em "Incluir" (Passeio de barco, Aventura, Tour guiado) ou aceitar a oferta do Resumo, uma por viagem e nunca junto com o bate-volta.
- **Quem recebe:** gestante não recebe barco nem aventura; altura mínima, tamanho do grupo, pet e cadeira de rodas seguem a página.
- **Desempate:** entre dois à mesma distância, vence o que dá para reservar online (vale 3 km). O motor não sabe qual é a plataforma nem se há comissão.

## Falta

- **Parceria aprovada:** pôr `civitatis` em `affiliates.ts`. Antes disso, incluir os cartões das paradas no cálculo de `anyPartner` (`ItineraryView.tsx`), para a frase de identificação aparecer.
- **Programas de mais de 4 horas** (barco pirata de Floripa, tour completo, mergulho no Arvoredo): não cabem num período do dia.
- **Garopaba e Imbituba:** nenhum programa com segunda fonte.
- **Conferir:** horários de saída dos barcos e do free tour; regras de pet e acesso da Sky Bike.

# Proposta original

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

## Passeios de mais de 4 horas (14/12/2026)

- `duration_minutes` vai até 720. Acima de 240 min, um programa nosso (`programs`, nunca um `link`) ocupa um dia inteiro no meio da viagem pelo mesmo caminho do dia de parque (`parkDay`/`anchoredPark`, `stop.fullDay`): nunca na chegada nem na volta, só com 3 dias ou mais e sem bebê (menos de 3 anos).
- Só entra se a pessoa marcar o tipo em "Incluir" ou aceitar a oferta do Resumo (o cartão diz "Ocupa um dia inteiro no meio da viagem"). Parque pedido pelo nome ganha do passeio, e o passeio ganha do parque que o motor ofereceria sozinho. Bate-volta (`dayTrips`) ganha de tudo.
- Horário: saída às 8h30, ou às 7h30 para trilha (`adventure`) no verão de praia (travel-critic). O fim é a duração da página. Depois, jantar perto da hospedagem. Dica fixa do dia: conferir o ponto de encontro, a saída, o almoço e o cancelamento por tempo ruim.
- `covers`: os lugares nossos que o passeio visita saem dos outros dias (o tour de Urubici tira Morro da Igreja, Avencal, Véu de Noiva, Belvedere e Inscrições Rupestres).
- Programas: barco pirata saindo da ponte Hercílio Luz e trilha guiada à Lagoinha do Leste (14+) em Florianópolis; tour completo por Urubici. Fonte: página da Civitatis (13/12/2026) e o ponto de partida no OSM.
- Ficaram de fora: excursões para outra cidade (conflitam com cidades combinadas), safári de Bombinhas (12 h, avaliação de 2023), mergulho no Arvoredo (embarque em Floripa, sem segunda fonte), tour do vinho de São Joaquim (vinícolas não nomeadas).
