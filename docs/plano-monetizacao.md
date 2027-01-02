# Plano de monetização (03/12/2026)

Os agentes consultados foram `revenue-strategist` (comercial, criado hoje), `product-critic`, `marketing-strategist` e `seo-critic`. As comissões vêm de pesquisa web de 03/12/2026, com as fontes no fim. **As receitas são estimativas**, porque ainda não temos dado real de clique nem de conversão.

## A decisão em uma frase

Montar o roteiro continua grátis. A receita vem de **links de afiliado nas buscas de reserva que já existem**, sem mudar a ordem nem o que o motor recomenda:
- primeiro hospedagem, passeios e ônibus;
- voo só como extra, porque paga quase nada;
- depois um **piloto de pousadas parceiras**, que no começo deve render mais que os afiliados.

AdSense continua esperando o gatilho do CLAUDE.md.

## Decisões do tech lead (03/12/2026)

- **Pessoa física** nesta primeira fase, sem MEI. Os programas têm de aceitar CPF.
- ~~Só aparece o que paga~~ → **revisto em 04/12/2026 (produto + UX, escolha do tech lead): mesmos botões com ou sem parceiro.** → **revisto em 28/12/2026: só link com afiliado nosso, mais Booking, Airbnb e Rentcars; os outros ficam ocultos até o programa aprovar.** Hospedagem: Booking + Airbnb (Hostelworld no Mochileiro); ônibus: ClickBus + Buser (Quero Passagem quando aprovar); voo: Google Voos + Skyscanner. O programa aprovado só troca o link. **Identificação vigente (desde 05/12/2026, ver CLAUDE.md):** ★ nos botões de reserva dos blocos que têm link de afiliado (com "parceiro do Roteiro SC" para leitor de tela; nunca nos links "Reservar no X") e a linha única "Reserve pelos links do Roteiro SC: você paga o mesmo preço e ajuda a manter o app grátis" em "Antes de ir", só se houver parceiro no roteiro. O clique sem parceiro é medido como `-sem` para ver a canibalização.
- **A busca já vem filtrada:** quartos pelo grupo (`roomsFor`: casal ou família = 1 quarto; senão 1 a cada 2 adultos) e nota mínima 7 (`MIN_REVIEW_SCORE`, `nflt=review_score=70` na Booking).
- **Aviso no tom de "apoie":** "Reservando por estes botões, você ajuda a manter o Roteiro SC grátis…", sempre dizendo que há comissão e que o preço não muda.
- **Cadastros nos programas:** o tech lead faz depois (pendente).

## Programas para pessoa física (pesquisa do `revenue-strategist`, 03/12/2026)

| Ordem | Categoria | Programa | Aceita CPF? | Comissão / cookie |
|---|---|---|---|---|
| 1 | Hospedagem | **Travelpayouts → Booking: recusado em 05/12/2026** (tráfego insuficiente; Booking, Trip.com, Viator, Agoda e outros 16 bloqueados; reenvio após 3 meses de tráfego estável). Caminho agora: Awin (Booking/Expedia) ou Stay22 | sim, "qualquer pessoa com canal público" | 4–5%, só a sessão (Agoda 6%, 1 dia) |
| 1 | Ônibus | ClickBus + Buser como links simples; **Quero Passagem (Awin): não usar** mesmo se aprovar (conversão de 0,01%) | sim (PF listada) | 5%, 30 dias |
| 1 | Passeios | **Civitatis direto** (GetYourGuide pela Travelpayouts como segunda opção) | a confirmar por e-mail | 8–10%, 30 dias |
| 2 | Ônibus | **DeÔnibus (Awin), ligada em 12/12/2026** no lugar da ClickBus, só em trecho conferido, com até duas passagens (`data/br/deonibus.json`) | sim | 5%, 1 dia |
| 2 | Carro | **QEEQ (Travelpayouts), ligada em 04/12/2026**; Rentcars (Awin) como primeiro botão, simples até aprovar. Rentalcars saiu do catálogo da Travelpayouts | sim (mesma conta) | 5–10%, 30 dias |
| — | Fora por exigir CNPJ | Decolar, Buser; Booking BR na Awin está fechado | não | — |
| — | Voo | Nenhum programa para PF com comissão relevante. **Aviasales descartada em 12/12/2026** (só inglês e USD; pior para o usuário que o Skyscanner) | — | Google Voos + Skyscanner como links simples |
| — | Seguro | **Melhor Seguro (Awin), ligado em 12/12/2026**: uma linha no "Antes de ir", só origem no Brasil, fora do PDF | sim | eCPC ~R$ 6 |
| — | eSIM | **Airalo + Saily (Travelpayouts), ligados em 04/12/2026**, só para origem no exterior (`ext-*`), no card de chegada | sim | — |
| plano B | Hospedagem | **Stay22**: sem tráfego mínimo; só o deep link no botão Booking, nunca o script "Allez" (conferir repasse, saque mínimo e PF) | a confirmar | — |

- **Pagamento:** Travelpayouts por PayPal ou transferência, em USD; Awin em euro, com 5% de desconto do câmbio.
- **Imposto:** renda do exterior vai para o carnê-leão. A retenção de INSS/ISS/IR na Awin para pessoa física está a confirmar com eles e com um contador.
- **Teste obrigatório depois de aprovado:** conferir num navegador e no celular se o redirect do afiliado mantém `no_rooms`, `age` e `nflt=review_score=70`. Antes do teste, a nota 7+ não é promessa.
- **Até a primeira aprovação:** o "Onde ficar" mostra o bairro e o motivo, sem botão; "Já tenho reserva" continua.

## O que os agentes concluíram

- **Voo paga pouco:** a Aviasales dá cerca de 1,1% da passagem, uns R$ 10 por bilhete. Skyscanner e Kayak recusam site novo.
- **Onde está o dinheiro:**
  - hospedagem (Booking via Travelpayouts ou Awin);
  - passeios: a Civitatis paga 8–10% com cookie de 30 dias e já vende o bate-volta para BC/Unipraias e o Beto Carrero;
  - ônibus (DeÔnibus, Quero Passagem, FlixBus e Buser), que importa porque o nosso público viaja por terra.
- **A Booking fechou o programa direto em 06/2025.** No Brasil, o caminho é Awin ou Travelpayouts. O cookie dela dura só a sessão.
- **Sem comissão:** Airbnb, ClickBus e Google Voos continuam como links simples.
- **Receita estimada por 1.000 roteiros:** R$ 20 (pessimista), R$ 150 (base) ou R$ 800 (otimista), ou seja, R$ 0,02 a R$ 0,80 por roteiro. As comissões entram 60–120 dias depois do checkout. Nos primeiros 6 meses, a receita deve ser **pequena (R$ 50–1.700 no total)**. O valor desse período está em medir e criar vínculos.
- **Pousadas parceiras:** 10 pousadas a ~R$ 49/mês dão ~R$ 490/mês, mais que os afiliados até uns 3 mil roteiros/mês.
  - Elas aparecem num bloco separado, "Pousadas parceiras em <bairro>", marcado "Parceiro", e nunca mudam a escolha do motor.
  - Só cobrar depois de mostrar dados da própria pousada: pelo menos 10 hóspedes que abriram o roteiro.
  - **Como medir (06/12/2026):** o link curto (`short_links.hits`) e o `via` do funil (`npm run metrics`) já contam aberturas. Quando o `parceiro=` existir, ele precisa entrar no `shareQuery` (`src/prototype/share-query.ts`), para que cada pousada tenha seu próprio código e a contagem seja dela. Só números agregados, nunca cruzar nota do "Ajudou?" com clique de reserva por pessoa.
  - Formato mínimo: o parâmetro `parceiro=<slug>` põe o logo e o contato da pousada no PDF e usa a pousada como base. Nada de widget nem painel antes de 5 clientes.

## Regras (produto + SEO)

1. **O motor decide, nunca a comissão.**
   - Um teste barra `engine.ts` e `affinity.ts` de importarem `booking.ts`.
   - A ordem dos botões é fixa, declarada no código.
   - Sem "melhor oferta", "recomendado" ou preço sem fonte e data.
2. **Onde os links aparecem:** só em "Como chegar" e "Onde ficar", no Resumo, depois dos dias.
   - Nada nas sugestões, no quiz, no "Montando", no topo do roteiro ou nos cartões de parada.
   - Passeios da Civitatis só no menu ⋯ das paradas com produto correspondente (lista curada).
   - **Nunca na faixa de fatos da página de lugar** ("Acesso livre", "~1h30 de visita", "Ver no mapa"): o fato não pode parecer venda (`revenue-strategist`, 06/12/2026). Candidato do mês 4–6, junto com os guias: um link de passeio abaixo do texto, só para atrações com produto Civitatis na lista curada.
3. **Celular:** no máximo 2 botões por bloco.
4. **PDF:** desde 02/01/2027 (tech lead), um bloco "Ingressos da sua viagem" depois do orçamento, só com as atrações que estão no roteiro: QR e link por `/i/<id>?de=pdf`, para o papel não levar a oferta vencida. Fora isso, sem afiliado; só o link de volta ao site. Desde 06/12/2026 o PDF tem QR e link curto (`/r/<código>`, `via=qr`): é canal de volta ao roteiro online, onde ficam as reservas. Se um dia quisermos monetizar o PDF, o caminho é "Reservar pelo roteiro online", não link de afiliado impresso.
5. **Guias e páginas de lugar:** desde 28/12/2026, ingresso de atração liberado onde fizer sentido ([desenho-ingressos-afiliados.md](desenho-ingressos-afiliados.md)); os outros afiliados seguem fora. Antes: sem afiliado por enquanto. **O roteiro ganha os links já:** ele não é indexado, então o Google não o avalia (domínio novo + monetização é o pior cenário para a avaliação de qualidade do Google). Reavaliar em 4–6 semanas com o Search Console, começando por 3–5 guias fortes, com até 1 link por seção.
6. **Aviso** (revisto em 05/12/2026; o texto de 03/12 acima dos botões saiu):
   - ★ nos botões de reserva dos blocos com link de afiliado, com "parceiro do Roteiro SC" para leitor de tela;
   - em "Antes de ir", uma linha única "Reserve pelos links do Roteiro SC: você paga o mesmo preço e ajuda a manter o app grátis", que só aparece se houver parceiro no roteiro;
   - a parte da comissão e do preço não pode sair do texto (CONAR, CDC e termos dos programas);
   - a página `/sobre` ganha "Como ganhamos dinheiro".
7. **Links de afiliado:**
   - `rel="sponsored nofollow noopener"`;
   - link direto do programa, sem rota `/ir/` própria: menos requisições ao Worker e destino visível;
   - nenhum script ou widget de afiliado (CWV e LGPD);
   - nunca `Offer` nem `AggregateRating` no JSON-LD.
8. **"Já tenho reserva" vence o botão:**
   - com o hotel informado, o "Onde ficar" já esconde a busca;
   - **fazer o mesmo com a passagem** quando `chega`/`parte` estiverem informados;
   - ao voltar à aba depois de um clique de reserva, mostrar "Já reservou? Informe aqui e ajustamos o roteiro".
9. **Medir sem dado pessoal:**
   - `reserva` com `tipo` (hospedagem, ônibus, voo, passeio), `parceiro` (id do link) e `local`;
   - `reserva_vista`, quando o bloco aparece na tela;
   - `reserva_informada`, quando a pessoa preenche "Já tenho reserva";
   - um `subid` por tipo e local no link, nunca por pessoa;
   - a conversão real sai do painel de cada programa.

## Fases

| Quando | O que | Quem |
|---|---|---|
| **Esta semana** | Inscrição na **Travelpayouts** (aceita pessoa física, sem tráfego mínimo; Booking, GetYourGuide, Rentalcars, Aviasales) | tech lead |
| | Inscrição na **Civitatis** direto (afiliados.pt@civitatis.com) | tech lead |
| | Inscrição na **Awin Brasil** como PF: Booking BR, DeÔnibus, Rentcars, Quero Passagem, FlixBus | tech lead |
| | E-mail ao Open-Meteo perguntando sobre o uso comercial do histórico já agregado | tech lead |
| | Código das regras 1–9, ainda sem ids de afiliado (fica pronto para ligar link por link) | Claude |
| | Trocar a fonte do histórico climático por fontes que permitem uso comercial | Claude, se aprovado |
| **Ao aprovar cada programa** | Pôr o id e ligar `affiliate: true` naquele link; conferir o deep link num celular real | Claude + tech lead |
| **Mês 2–3** | MEI (destrava Buser, Decolar, NF da Awin e as pousadas); piloto de pousadas com `parceiro=` | tech lead + Claude |
| **Mês 4–6** | Testar preço com 3–5 pousadas; afiliado em 3–5 guias se o Search Console permitir | ambos |
| **12 meses** | Negociar taxa própria (Civitatis 10%, Rentcars); seguro viagem só no espanhol (E3); AdSense pelo gatilho | ambos |

**Métrica que manda:** cliques em reserva por 100 roteiros, por tipo e programa. Se o bloco for visto por mais de 60% e o clique ficar abaixo de 2%, o problema é o lugar ou a oferta, não o tráfego.

## Bloqueios

- **Histórico climático:**
  - **Situação:** o motor usa dados do Open-Meteo baixados pela API gratuita, que é só para uso não comercial. A previsão já saiu do Open-Meteo e vem do MET Norway.
  - **Opções:**
    - (a) e-mail ao Open-Meteo, de graça;
    - (b) 1 mês do plano comercial, por ~US$ 99, a confirmar;
    - (c) trocar a fonte (06/12/2026: a temperatura do mar de Garopaba já vem da NOAA; chuva e vento históricos seguem no Open-Meteo e continuam pendentes antes do primeiro afiliado grande). Para temperatura, chuva e vento: **NASA POWER**, uso comercial permitido. Para temperatura do mar: **NOAA OISST**, domínio público. A alternativa é o ERA5 do Copernicus.
  - **Recomendação:** (a) + (c).
- **MEI/CNPJ:** Travelpayouts, Civitatis e Awin (na entrada) aceitam pessoa física; receita do exterior vai para o carnê-leão. Buser, Decolar e as pousadas exigem CNPJ. Confirmar o CNAE com um contador e as regras novas de NFS-e para afiliados. Ter emprego CLT não impede ter MEI, salvo cláusula no contrato de trabalho.
- **Domínio novo:** a Awin pode recusar. O plano B é Travelpayouts mais Stay22.

## O que não fazer

- Ordenar por comissão.
- Pop-up, interstitial, banner fixo, urgência falsa ou "a partir de R$" sem fonte.
- Afiliado no PDF além do QR de ingresso das paradas do roteiro (02/01/2027); nos guias, qualquer afiliado que não seja ingresso de atração (28/12/2026).
- Script de afiliado que reescreve links (o "drive" da Travelpayouts).
- Lomadee, Skyscanner ou Kayak agora.
- Seguro viagem doméstico.
- Páginas "melhores hotéis em X".
- Cobrar de pousada antes de provar valor.
- Ligar AdSense junto com os afiliados.

## Fontes principais (consultadas em 03/12/2026)

- [Travelpayouts/Booking](https://www.travelpayouts.com/en/offers/bookingcom-affiliate-program)
- [Skift sobre o fim do programa direto da Booking](https://skift.com/2025/05/30/why-booking-com-cut-thousands-of-affiliate-partners-and-what-comes-next/)
- [Civitatis afiliados](https://www.civitatis.com/br/afiliados/)
- [Awin DeÔnibus](https://ui.awin.com/merchant-profile/65292)
- [Awin Buser](https://ui.awin.com/merchant-profile/121032)
- [Awin Rentcars](https://ui.awin.com/merchant-profile/114348/commission-groups)
- [Termos Awin BR](https://www.awin.com/docs.awin.com/Legal/Publisher+Terms/2025/BR_PT-Awin-Brazil-Publisher-terms-August-2025.pdf)
- [Open-Meteo pricing](https://open-meteo.com/en/pricing)
- [Sebrae PR sobre NF de afiliados](https://sebraepr.com.br/comunidade/artigo/programa-de-afiliados-e-nota-fiscal-o-que-muda-a-partir-de-agosto-de-2026)

## Pedidos em andamento (04/12/2026)

- **Awin BR (aprovada):**
  - **aprovados em 11/12/2026:** DeÔnibus e Melhor Seguro (ligados em 12/12) e Quero Passagem (desligado);
  - pendentes: Rentcars, Buser, DeÔnibus, FlixBus, Quero Passagem, Outlet de Passagens, Expedia, Allianz Travel, Melhor Seguro e Viator;
  - **Quero Passagem:** não usar mesmo se aprovar (conversão de 0,01%, eCPC zero);
  - **Outlet de Passagens (aprovado em 22/12/2026, desligado):** a regra era nota acima de 7 no Reclame Aqui nos últimos 6 meses e venda de passagem comum. A nota passa (9,2, RA1000, de 06 a 11/2026), mas o produto é só ônibus e a tarifa "Melhor Preço" esconde a empresa e o horário até depois de pagar, sem alteração e com taxa de cancelamento de até 32% (outletdepassagens.com.br/sobre e /ajuda, 22/12/2026). Fica desligado até nova decisão. Teste de 22/12 (o tech lead pediu no lugar do ClickBus nas rotas para Florianópolis): o link `/disponibilidade?data_ida=DDMMAAAA&data_volta=...&origem_id=<id>&destino_id=1101&num_psgr=N&deep=true` abre a busca preenchida, mas de 15 origens grandes só São Paulo, Curitiba e Foz têm passagem para Florianópolis, e as três já têm DeÔnibus (o ClickBus nunca aparece). Awinmid provável 71273 (perfil na Awin), a confirmar no Link Builder;
  - **Seguro (Melhor Seguro em 1º, por ser comparador, e Allianz em 2º):** antes de propor o lugar, conferir se vendem para quem não mora no Brasil.
- **Travelpayouts:**
  - ligados: QEEQ, Airalo e Saily;
  - **premium recusado em 05/12/2026** (Booking, Trip.com, Viator, Agoda e outros, por falta de tráfego): reenviar depois de 3 meses de tráfego estável (no mínimo março de 2027);
  - o Hotellook foi encerrado em 10/2025.
- **Civitatis:** cadastro em aprovação; links ocultos no roteiro até lá (28/12/2026).
- **Parksnet (28/12/2026):** ingressos de BC, Penha, Pomerode, Gaspar e Itapema. Cadastro feito, plano Creators; link `link.parksnet.com.br/roteirosc` (`bookingAgency=8017`) e cupom `ROTEIROSC` ativos e testados em 10 atrações de BC. Integração no ar desde 28/12 ([desenho](desenho-ingressos-afiliados.md)).
  - **Marco zero dos cliques (29/12/2026, madrugada, print do portal):** 30 cliques, **todos de teste** (tech lead). Beto Carrero 7, Roda FG 7, Multiparque 6, Unipraias 4, Combo Pomerode 2, Cristo Luz 2, Circuito BC Total 1, Oceanic 1. Descontar esses 30 de toda leitura de dezembro; clique real só conta a partir do reel especial de BC (29/12, 8h). Teste nosso por `curl` ou navegador também pode contar no portal: anotar aqui.
  - **Comissão (portal, "Tabela de comissões", print de 29/12/2026):** 10% na maioria das atrações. Exceções que valem em SC: Grupo Dreams, 25% no passaporte e 15% nos parques individuais (nenhum entre as nossas atrações); **opcionais do Beto Carrero, 7%** (o ingresso do parque segue nos 10%).
  - **Comissão estimada por ingresso** (10% sobre o preço com cupom de 28/12; a base ainda não foi confirmada): Beto Carrero ~R$ 14,40 (preço de 30/12), Barco Pirata ~9,10, Unipraias ~8,40, Oceanic ~7,60, Cristo Luz ~7,10, Roda FG ~5,90, Aventura Jurássica ~5,90, Zoo ~5,70, Classic Car Show ~4,00.
  - **Teto para anúncio:** um pedido de 3 ingressos de R$ 75 rende ~R$ 22. Com 2% a 3% de compra (suposição), cada pessoa que abre um ingresso vale R$ 0,45 a 0,67; acima disso o anúncio dá prejuízo. Para pagar R$ 280: ~13 pedidos, ou 430 a 650 pessoas abrindo ingresso. Refazer com a taxa real quando houver 100 a 150 pessoas.
  - **1º anúncio (29/12/2026, cancelado no dia):** R$ 18,71, 240 visitas ao site, 6 pessoas abriram ingresso (~R$ 3,10 cada), 3 seguidores, 0 venda. Leitura completa no [CONTEXTO](CONTEXTO.md), 29/12/2026 (2).
  - **Perguntar ao Willian:** os 10% incidem sobre o preço com cupom? Quando a comissão é paga? A devolução em 7 dias vale para todas as atrações?
