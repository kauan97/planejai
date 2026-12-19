# Desenho: espanhol, etapa E3 (quem sai da Argentina, do Uruguai e do Paraguai)

19/12/2026. **Status: aprovado pelo tech lead em 19/12/2026 (câmbio pela opção a, as 6 origens novas); implementado no mesmo dia, local, sem deploy.** Etapas anteriores no `docs/CONTEXTO.md` (E1 30/11, E4 06/12, E2 16/12).

## O que já funciona e o que falta

| Parte | Hoje | Falta |
|---|---|---|
| Origens | 6 cidades do exterior (`FOREIGN_ORIGINS`, coordenada do Wikidata) | Nome em espanhol na tela ("Montevidéu", "Assunção"); poucas cidades |
| Voo | Rotas de EZE, AEP, COR, ROS, MVD e ASU curadas com fonte (`airport-routes.json`, 06/12) | Nada de estrutura; só conferir a temporada 2026/27 |
| Carro | Distância em linha reta × fator da estrada do destino | Buenos Aires → Floripa sai ~1.480 km; o real é ~1.800 km pela fronteira. Sem tempo de aduana, sem aviso de documentos |
| Ônibus | Mesma conta do Brasil (km / 60) | O texto fala da rodoviária; não diz que é linha internacional |
| Datas | Feriados do Brasil, ditos "feriado en Brasil" | Feriados e férias da Argentina, do Uruguai e do Paraguai |
| Dinheiro | Só R$ | Total aproximado em US$ |

## Proposta

1. **Nomes em espanhol.** Um campo `es` em `FOREIGN_ORIGINS` (Montevideo, Asunción) e na busca de origem. Mais 6 origens com fluxo real para SC: Mendoza, La Plata, Mar del Plata, Santa Fe, Paraná, Ciudad del Este. Coordenadas e população vêm do Wikidata, como as atuais.
2. **Carro pela fronteira.** Arquivo `data/br/border-routes.json`:
   - para cada origem do exterior, o passo de fronteira usual (Paso de los Libres–Uruguaiana, Santo Tomé–São Borja, Chuy, Ponte da Amizade);
   - os km por estrada até o passo, pelo OSRM público (grátis), com data;
   - uma margem de aduana marcada como estimativa.

   O motor usa esses km no lugar da linha reta só para as origens do exterior.
3. **Aviso de quem vem de carro** (já decidido em 06/12): um bloco "Antes de cruzar" com o que pedem a Receita Federal, a Polícia Federal e o argentina.gob.ar:
   - documento de identidade (DNI ou cédula);
   - autorização para menor viajando sem os dois pais;
   - seguro obrigatório do carro no Mercosul ("carta verde");
   - documento do carro.

   Cada linha leva a fonte e a data da conferência. Aparece só no espanhol, só com origem do exterior e só de carro.
4. **Ônibus internacional.** O rótulo vira "Ómnibus internacional hasta …". O tempo continua uma estimativa com a aduana somada. Empresa e preço só com fonte; sem fonte, nada.
5. **Feriados de lá.** Arquivo `data/br/holidays-ar-uy-py.json` com os feriados de 2027 tirados dos decretos oficiais. Na escolha de datas em espanhol, o feriado do país da origem e as férias de inverno (julho) aparecem no lugar dos do Brasil.
6. **US$ aproximado (PTAX).** A cotação de venda do dólar vem da API aberta do Banco Central (Olinda, grátis). Duas formas de trazer:
   - **(a) Worker `/api/cambio` com cache de 24 h (recomendado).** Cotação do dia e nada novo no bundle. Precisa de backend, mas é uma chamada pública, sem dado pessoal. Se falhar, o US$ some.
   - **(b) Na hora do `data:runtime`.** Zero backend, mas a cotação fica com a idade do último deploy, de dias a semanas.

   **Em produção (19/12/2026):** o Banco Central recusa os IPs da Cloudflare (403); o Worker cai para a taxa de referência do Banco Central Europeu (Frankfurter) e a tela nomeia essa fonte.
   Na tela, ao lado do total: "≈ US$ 1.240 (dólar PTAX del 18/12)". O orçamento continua em R$. Valor em dólar ou peso nunca vira orçamento (regra vigente).

## Fora desta etapa

- **Guias em espanhol:** ficam presos ao gatilho do Search Console. Em 19/12 eram 26 impressões em 17 dias vindas da Argentina, do Paraguai, do Chile e do Uruguai, com zero clique. Reavaliar em meados de janeiro.
- **Seguro viagem como afiliado:** depende de programa aprovado (`plano-monetizacao.md`).
- **Câmbio em peso argentino:** são várias cotações e muda rápido. Só US$.
- **Nota sobre pagamento (Pix, cartão):** só se aparecer fonte oficial clara. Não achei nenhuma até aqui.

## Pronto quando

- Origem do exterior em espanhol mostra o nome local, a rota pela fronteira com os km da fonte e, de carro, o aviso com as fontes.
- O `i18n.test.ts` cobre 3 viagens novas saindo do exterior: carro de Buenos Aires, ônibus de Montevidéu e voo de Assunção.
- Um teste impede o US$ sem data e o aviso sem fonte.
- O `travel-critic` confere os 3 trajetos e o aviso.
- O `npm run eval:personas` continua verde.

## Decisões do tech lead

1. Câmbio: opção (a), Worker com cache, ou (b), no deploy?
2. As 6 origens novas: ok ou outra lista?
3. Ok para o resto do desenho?
