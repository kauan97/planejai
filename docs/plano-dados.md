# Plano de dados: além do OpenStreetMap (04/12/2026, para aprovação)

Pesquisa do `revenue-strategist` (termos das fontes) e do `travel-critic` (curadoria por cidade), em 04/12/2026, depois da avaliação com 50 perfis. Aprovado no mesmo dia.

**Andamento (04/12/2026):**
- **Feito:**
  - avisos de época e de lugar (`src/prototype/notices.ts`);
  - hospedagem do Overture como exemplo;
  - Overture de BC;
  - Foursquare importado;
  - restaurante e bar do Overture promovidos com dupla fonte;
  - lugares fechados retirados.
- **Esperando revisão:** curadoria por cidade. O levantamento está em `docs/CONTEXTO.md`, e as casas noturnas do Foursquare estão em `data/<dest>/foursquare.json`.
- **Esperando os passeios curados:** Cadastur (campos já conferidos).

## Por que

O OSM resolve a geografia: praias, trilhas, mirantes e bairros. Não resolve o resto:
- **hospedagem:** poucas e sem categoria (66 em BC, 42 em Urubici);
- **noite:** nenhuma balada de verdade;
- **restaurantes:** sem horário confiável e sem sinal de qualidade;
- **o que faz a viagem ser boa:** vinícola, café colonial, passeio de barco, praia acessível.

## Fontes, todas gratuitas e com uso comercial

| Fonte | Licença | O que traz | Uso |
|---|---|---|---|
| OpenStreetMap (já usamos) | ODbL | geografia, praias, trilhas, mirantes | continua a base |
| Overture Places (já importado, só na busca) | CDLA-Permissive / Apache / CC0, por fonte | nome, categoria, site, `confidence`, `operating_status` | **passa a recomendar** quando `confidence` é alta e outra fonte confirma |
| Foursquare OS Places | Apache 2.0 | categoria (mais de 1.000), site, telefone, `date_closed` | completar categoria e site; tirar lugar fechado; achar casas noturnas |
| Cadastur (Ministério do Turismo) | ODbL | agências, guias e hospedagens cadastradas | selo "cadastrado no Cadastur" em passeios e guias |
| Wikidata | CC0 | atrações e patrimônio; vinícolas a medir | só para lacunas de nicho |
| Curadoria (travel-critic + tech lead) | nossa, com fonte e data | baladas, passeios, vinícolas, regras de época | lista curta por cidade |

**Fora:**
- Google Places, Tripadvisor e scraping: os termos proíbem guardar ou reutilizar.
- Travelpayouts para dado de hotel: o Hotellook fechou em 20/10/2025. Hotel fica no link de busca, sem preço guardado.
- Nota e horário: nenhuma fonte aberta traz. A nota continua no link do Google.

## Etapas

1. **Overture recomendando, com cautela.**
   - Promover a "recomendável" restaurante, bar e casa noturna com `confidence ≥ 0,8` (limiar a calibrar com amostra de SC) e que exista também no OSM ou no Foursquare (mesmo nome a até 80 m).
   - Hospedagem do Overture entra como exemplo no "Onde ficar".
   - Tudo marcado com a fonte. A curadoria do `travel-critic` passa pelos rascunhos, como hoje.
2. **Foursquare OS Places.**
   - Importação offline por trimestre, recortada para as 4 regiões.
   - Usar para categoria, site, telefone, fechar o que tem `date_closed` e achar `nightclub` e `beach club`.
   - Cuidado de licença: guardar em arquivo próprio, sem misturar no banco do OSM (o ODbL é share-alike).
3. **Curadoria curta por cidade**, com fonte e data, só como "Adicionar" e com o aviso "confira antes" até confirmar:
   - **BC:** Barco Pirata. O Green Valley (Camboriú) e o Warung (Itajaí) estão a confirmar, porque o Warung pode ter fechado. Praia Central acessível (deck e cadeira anfíbia, em frente à Rua 4.500).
   - **Floripa:**
     - Bar do Boni (Lagoa);
     - casas de Jurerê (P12, Pacha, Posh, Stage), com a programação a confirmar;
     - Café de la Musique, reclassificado de restaurante para noite;
     - escuna pelo Campeche;
     - **Ilha do Campeche:** cerca de 800 visitas/dia, das 9h às 17h, com agendamento obrigatório (confirmar no IPHAN e na Floram);
     - Praia Acessível (7 a 9 praias).
   - **Bombinhas e Porto Belo:**
     - Barco Pirata (Civitatis);
     - mergulho na ponta sul do Arvoredo, só com operadora credenciada;
     - noite: sem fonte, não entra.
   - **Serra:** vinícolas Thera e Serra do Sol (Urubici); Villa Francioni, Pericó e Quinta da Neve (São Joaquim, entram como bate-volta). Café colonial está sem fonte.
4. **Avisos de época e de lugar** (`LocalRule` com fonte e data), as mais valiosas por menor esforço:
   - **TPA de Bombinhas:** de 15/11 a 15/04, por veículo (carro R$ 40); moradores de Bombinhas e Porto Belo são isentos. Falta confirmar se vale por 24 h ou por entrada.
   - **Beto Carrero e pet:** só animal pequeno em caixa de transporte ou cão-guia. As fontes divergem; avisar "confirme com o parque".
   - **Corvo Branco:** "estrada de terra, pode ter gelo e obra; confira antes".
   - **Réveillon:** em BC (Shakira em 31/12, cerca de 1 milhão de pessoas) e em Floripa (Jurerê e Lagoa esgotam), aviso de pico: "reserve antes".
   - **Carnaval:** pico, com mais de 90% de ocupação em BC em 2025; aviso de reserva.
5. **Selo Cadastur:** primeiro conferir os campos reais (CNPJ, município, atividade); depois, selo em agências e guias de passeio.

## Regras que não mudam

- Nada de inventar negócio, preço ou horário. Sem fonte, fica "a confirmar".
- O motor só **escolhe sozinho** o que tem duas fontes ou curadoria. O resto entra pelo "Adicionar".
- Negócio nunca paga para aparecer.
- Cada fonte nova vai para `/creditos` com a atribuição exigida.

## Ordem sugerida e esforço (estimativa)

1. Avisos de época e de lugar (etapa 4): ~2 h. Maior valor imediato.
2. Overture recomendando com dupla fonte (etapa 1): ~4 a 6 h, com calibração e testes no `eval:trips`.
3. Foursquare OS Places (etapa 2): ~4 h, mais o download.
4. Curadoria por cidade (etapa 3): ~1 h por cidade de revisão sua.
5. Cadastur (etapa 5): ~2 h, depois de ver os campos.

## Fontes da pesquisa

- [Foursquare OS Places](https://docs.foursquare.com/data-products/docs/fsq-places-open-source)
- [Overture: atribuição](https://docs.overturemaps.org/attribution/)
- [Fim do Hotellook](https://support.travelpayouts.com/hc/en-us/articles/29534131568530-FAQ-on-the-closure-of-Hotellook)
- [Cadastur (dados abertos)](https://dados.turismo.gov.br/dataset/agencia-de-turismo)
- [TPA Bombinhas, Portal Tela, 15/11/2026](https://www.portaltela.com/brasil/2026/11/15/bombinhas-sc-comeca-a-cobrar-taxa-ambiental-de-turistas-veja-valores/)
- [Ilha do Campeche, NSC](https://www.nsctotal.com.br/?p=7740996)
- [Vinícolas de altitude, NSC](https://www.nsctotal.com.br/noticias/o-que-saber-antes-de-visitar-as-vinicolas-de-altitude-da-serra-catarinense)
- [Réveillon BC 2026/27, NSC](https://www.nsctotal.com.br/entretenimento/shakira-no-reveillon-de-balneario-camboriu-tem-todos-os-ingressos-open-bar-e-preco-a-partir-de-r-375)
