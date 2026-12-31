# Progresso por segmento

Quanto falta para o MVP lançado e validado. Pedido do tech lead em 13/12/2026: atualizar conforme o projeto evolui.

**Como se mede:** cada segmento tem uma lista de critérios verificáveis. Feito vale 1, parcial 0,5 e falta 0; a porcentagem é a soma dividida pelo total. Nunca mude um número sem mudar o critério e escrever a evidência no histórico. Os critérios foram propostos pelo `product-critic` em 13/12/2026, sem abrir o repositório, e corrigidos na conferência: são uma estimativa, e a primeira revisão deve conferir cada um.

**Fase atual: aperfeiçoamento do motor.** Próxima sugerida: validação com pessoas (8 a 10 no celular).

| Segmento | % | Pontos | O que mais falta |
|---|---|---|---|
| Experiência | 78 | 7/9 | Teste com pessoas reais |
| Conteúdo | 81 | 6,5/8 | Rotina de atualização e revisão de fatos |
| Infra e testes | 88 | 7/8 | Privacidade e LGPD, e conferir a versão no ar |
| Motor | 69 | 5,5/8 | Preços e voos com fonte melhor |
| Dados e curadoria | 63 | 5/8 | Aeroportos regionais e jantares na serra |
| SEO | 72 | 6,5/9 | Tráfego orgânico: 25 cliques desde 03/12, posição média 14,7 |
| Mobile e desempenho | 63 | 5/8 | Medir em campo a correção do toque lento, no ar desde 31/12 (INP p75 era de até 300 ms do formulário às sugestões); teste no iPhone |
| Marketing | 81 | 6,5/8 | Primeiro contato medido de um negócio parceiro |
| Receita | 44 | 4/9 | Comissão de hospedagem e tráfego |
| Validação com pessoas | 50 | 4/8 | 20 pessoas com nota 4,5 ou mais; nenhuma avaliação gravada até 30/12/2026 |
| Espanhol | 71 | 5/7 | Guias e revisão de nativo |

## Critérios

- **Experiência:** até 3 telas e menos de 2 min (0,5) · roteiro editável (1) · PDF (1) · mapa (1) · "Conte sua viagem" (1) · orçamento que não fecha (1) · tour e mascote (1) · acessibilidade auditada (0,5) · teste de usabilidade (0)
- **Conteúdo:** Florianópolis profunda (1) · outras cidades com 5 ou mais guias no ar (1: os 5 hubs, que só abrem com o 5º guia, no ar em 30/12) · assinatura (1) · filtro de qualidade (1) · cadência (1) · revisão de fatos (0,5) · feriados 2027 (1) · rotina de atualização (0)
- **Infra e testes:** produção no Workers (1) · testes automáticos (1) · publicação diária dos guias (1) · validação de dados e tipos (1) · QA no navegador (1) · versão atual no ar (0,5) · monitoramento em campo (1: no ar, com dados reais; vigia de hora em hora, erros do navegador e tela de erro desde 31/12) · privacidade e LGPD (0,5)
- **Motor:** restrições duras (1) · afinidade e rascunhos (1) · plano de orçamento (1) · logística, vento e horários (1) · 80 perfis dentro do orçamento (0,5: 4 passam do teto, p11, p25, p29 e p43, em 29/12) · clássicos e último dia (0,5: falta testar no ar) · preços com fonte (0,5) · voos com confiança alta (0)
- **Dados e curadoria:** 6 destinos importados (1) · rascunhos revisados (1) · fotos (1) · estrutura de praia e passeios de barco (0,5) · aeroportos (0,5) · preços (0,5) · tabela bairro e região revisada (0) · lacunas de Urubici, Blumenau e Garopaba (0,5)
- **SEO:** site indexável (1) · sitemap e dados estruturados (1) · testes que barram regressão (1) · páginas indexadas (1: 71 de 75 em 28/12) · Core Web Vitals em campo (0,5: home e guias no verde, mas só 31 medições de LCP nos guias e hubs quase sem amostra) · tráfego orgânico (0) · Search Console em uso (0,5) · hubs e links internos (1) · imagens próprias (0,5)
- **Mobile e desempenho:** `qa:layout` (0,5: sem WebKit neste PC) · Core Web Vitals em campo (0,5: no celular, p75 de LCP até 1,5 s, INP até 150 ms e CLS até 0,01; do formulário às sugestões, INP até 300 ms, medidos antes da correção de 31/12) · JS do roteiro (0,5) · motor em menos de 300 ms com CPU lenta (0,5: com CPU 4x mais lenta, 212 ms em 4 dias e 318 ms em 10) · páginas estáticas (1) · dias recolhidos no celular (1) · Safari real (0,5: bugs do iPhone do tech lead corrigidos) · PDF no celular (0,5)
- **Marketing:** estratégia (1) · marca (1) · imagem de compartilhamento (1) · vídeos publicados (1: posts no ar desde 17/12) · parcerias (0,5: cadastro de negócios no ar, com transfer e agências de passeio; falta o primeiro negócio entrar) · tráfego medido (0,5) · vigilância no INPI (0,5) · calendário rodando (1: 23 posts, ao menos um por dia de 17 a 30/12)
- **Receita:** plano (1) · Awin (0,5) · QEEQ (1) · identificação de afiliado (1) · programas premium (0) · hospedagem com comissão (0) · DeÔnibus (0,5) · receita real (0) · custos cobertos (0)
- **Validação com pessoas:** eventos (1) · funil por etapa (1) · avaliação no app (1) · 20 pessoas (0) · nota 4,5 com amostra (0) · 40% chegam ao roteiro, com amostra confiável (0,5: 62%, 67 de 108, em 28 dias; pode incluir testes nossos de antes do `?interno=1`) · Core Web Vitals em campo (0,5: ver Mobile) · teste moderado (0)
- **Espanhol:** rotas (1) · dicionários (1) · rascunhos `.es` (1) · origens e rotas AR/UY/PY (1) · "Contá tu viaje" (1) · guias (0) · revisão de nativo (0)

## Histórico

| Data | Mudança | Motivo |
|---|---|---|
| 30/12/2026 | Sem mudança de nota | Toques mais rápidos no roteiro: da sugestão para o roteiro, 568 → 80 ms em celular lento simulado. No ar em 31/12 (em produção, 80 e 120 ms). O critério só muda com o INP medido em campo |
| 30/12/2026 | Conteúdo 75 → 81, Infra 81 → 88, SEO 67 → 72, Mobile 56 → 63, Marketing 56 → 81, Validação 38 → 50. Os outros não mudam | Placar refeito: critérios já cumpridos seguiam com a nota antiga. Evidência em cada critério (D1, Search Console, fila de posts e hubs no ar). As linhas de histórico que estavam na tabela de segmentos vieram para cá |
| 29/12/2026 | Sem mudança de nota | Ingressos na home em abas por cidade, 9 → 17 atrações, todas com imagem e link nosso. Receita segue em 4/9 até a primeira venda |
| 28/12/2026 | Sem mudança de nota | Ingressos com cupom também na home, destaque com cupom que copia no toque e Cristo Luz como 5ª atração. Receita segue em 4/9 até a primeira venda |
| 28/12/2026 | Sem mudança de nota | Roteiro só com links de afiliado nosso, mais Booking, Airbnb e Rentcars, e ingressos com cupom, fases 1 e 2: roteiro, guias de BC, `/ig`, stories e reels. Receita segue em 4/9 até a primeira comissão |
| 26/12/2026 | Sem mudança de nota | Funil, lote 1 (no ar em 27/12): "Continuar" depois do essencial, PDF que sai do Instagram para o Chrome, botão no topo dos hubs e medição mais fina. A nota só muda com o número de campo: alvos em [desenho-melhorias-funil.md](desenho-melhorias-funil.md) |
| 26/12/2026 | Sem mudança de nota | Hospedagem cadastrada: WhatsApp do Refúgio Chalés ligado com a autorização do dono e mensagem pronta mais rica (noites, quem vai, origem, pet, acessibilidade, pedido de valor); versão com hospedagem própria não cita mais o bairro do arquétipo; "Ver no roteiro" no admin |
| 24/12/2026 | Sem mudança de nota | Cadastro automático: aprovado no admin entra no app pela sessão de automações, que avisa no sininho; o e-mail segue manual |
| 24/12/2026 | Sem mudança de nota | Hospedagem cadastrada vira cartão aberto em "Onde ficar" (região da base ou até 5 km), com WhatsApp autorizado ou anúncio, "Vou ficar aqui" e exibição e cliques medidos; e-mail de aprovação com o print do app. Parcerias seguem em 0,5 até o primeiro contato medido por um cartão |
| 23/12/2026 | Sem mudança de nota | Primeiro negócio cadastrado (Refúgio Chalés, Bombinhas) entra nos dados, com o selo e a casa do cadastro sem registro aberto no `picks.json`. Parcerias passam de 0,5 para 1 quando ele estiver no ar (falta deploy) |
| 23/12/2026 | Sem mudança de nota | Painel conta pessoas além de roteiros (código de visitante de 30 dias), gráfico de linhas por hora ou dia, filtro por data e destino, Roteiros por pessoa. Mede melhor os critérios de validação (40% e 15–25%, agora por pessoa no segundo), mas não muda nenhum: dependem de deploy e amostra |
| 23/12/2026 | Sem mudança de nota | Funil por pessoa com tempo por etapa e cliques de reserva por segmento e empresa no /admin (local). Mede por pessoa o critério "15–25% baixa ou compartilha o PDF", sem mudar a nota. |
| 22/12/2026 | Sem mudança de nota | Cadastro de negócios aceita casa de temporada de particular e fotos de hospedagem (R2). Parcerias seguem em 0,5 até o primeiro negócio entrar no app |
| 21/12/2026 | Sem mudança de nota | Cadastro de negócios no ar (deploy 3cd1e283) com transfer, agências de passeio e formulário por tipo; 6 passeios de barco curados em Floripa; métricas ao vivo. Parcerias seguem em 0,5 até o primeiro negócio aprovado entrar no app |
| 29/12/2026 | Sem mudança de nota | Preço do restaurante passou a ser da casa (0% das refeições mudam de preço com a categoria; antes, 95%), com fonte em 8 casas; evitar cozinha vale em toda refeição; preferências guardadas por 3 h; roteiro abre no topo. No Motor, "80 perfis dentro do orçamento" segue 0,5: agora 4 passam do teto (p11, p25, p29, p43) |
| 28/12/2026 | Sem mudança de nota | 32 usuários simulados em 3 rodadas (média 3,7 → 4,5; baixariam o PDF 4 → 10), limpeza do código e Lighthouse das páginas. Perfil simulado não conta no critério de teste com pessoas |
| 27/12/2026 | Sem mudança de nota | Tour do roteiro com 3 passos na 1ª visita (trocar, personalizar, PDF); o completo fica no Ajuda |
| 27/12/2026 | Sem mudança de nota | 1º reel (21) público no YouTube, no Facebook e no TikTok; reel novo usa um vídeo só para as quatro redes |
| 27/12/2026 | Sem mudança de nota | Funil, lote 2: versão mais barata em 1º para quem quer economizar, dica do Personalizar para quem pula o tour, menos processamento no calendário; horários do `/admin` em Brasília com minuto; piscada do quiz e toque perdido no Personalizar corrigidos. A nota só muda com o número de campo |
| 27/12/2026 | Sem mudança de nota | Ícones e links das quatro redes no rodapé, na página Sobre e nos dados estruturados |
| 27/12/2026 | Sem mudança de nota | TikTok no publicador de reels, pelo Buffer, com testes; falta o 1º envio |
| 27/12/2026 | Sem mudança de nota | Facebook no publicador de reels, com testes; falta o 1º envio |
| 27/12/2026 | Sem mudança de nota | Reels no YouTube Shorts com o canal ligado: estado por rede, vídeo neutro e a mesma aprovação do Instagram. A nota só muda com resultado medido no teste de 4 semanas |
| 24/12/2026 | Desempenho dos reels no admin (`/admin/reels`, leitura diária pela API do Instagram), no ar. As porcentagens não mudam | Nenhum critério virou: a coleta começa com a 1ª rodada do workflow. Depois ajuda a medir o critério de alcance do Marketing |
| 23/12/2026 | Botão de contato pelo WhatsApp pronto (local, aguardando o número). As porcentagens não mudam | Nenhum critério trata de canal de contato; ajuda o critério de parcerias só quando o primeiro dono chamar |
| 21/12/2026 | Marketing: de 50% para 56% | Cadastro de negócios (página, painel e selo) pronto, local: o critério de parcerias vale 0,5 até o primeiro negócio entrar no app |
| 19/12/2026 | Espanhol: de 57% para 71% | E3: 12 origens do exterior com nome em espanhol, rota pela fronteira (OSRM) com aduana estimada, "Antes de cruzar" com fonte oficial, feriados de AR/UY/PY e US$ pela PTAX (ainda local, sem deploy) |
| 19/12/2026 | Praias com guarda-vidas: código pronto, sem dado. A porcentagem de dados continua 63% | O critério de estrutura de praia segue parcial: a lista de postos por praia só existe no app CBMSC Cidadão. |
| 16/12/2026 | Espanhol: de 43% para 57% | E2: 1.369 textos de lugar (motivos, descrições, cozinhas e nomes de passeio) em espanhol nas 6 cidades, com teste que barra português (ainda local, sem deploy) |
| 18/12/2026 | Painel `/admin` com métricas, roteiros, interações e sino (local). As porcentagens não mudam | Nenhum critério virou: os de validação (40% chegam ao roteiro, nota 4,5) dependem de ir ao ar e ter amostra. O painel só facilita medir |
| 16/12/2026 | Dados: 95 lugares do outro lado da divisa do município sem bairro errado, Nipô duplicado escondido e Casa Negra em Urubici. A porcentagem continua 63% | Nenhum critério virou: as lacunas de Urubici, Blumenau e Garopaba seguem parciais |
| 16/12/2026 | Infra: de 75% para 81%. SEO: de 61% para 67% | Medição de Core Web Vitals em campo pronta, local (vale 0,5 até ir ao ar e ter dados; os critérios de CWV em campo de SEO, Mobile e Validação só viram com números). Indexação: 64 de 66 páginas na checagem de 16/12 |
| 15/12/2026 | Estratégia de Instagram aprovada, link do Instagram nos guias e no PDF, evento `guia` para visitas vindas do Instagram. Marketing continua em 50% | O critério "estratégia" já contava; "vídeos publicados" e "calendário rodando" só viram com posts no ar |
| 14/12/2026 | Espanhol: de 29% para 43% | "Contá tu viaje" no ar na home em espanhol, com as mesmas regras do português e testes próprios (E4) |
| 14/12/2026 | Passeios de mais de 4 horas (dia inteiro) e "na dúvida, remover". As porcentagens de motor e dados não mudam | Nenhum critério virou: a estrutura das praias segue em aberto |
| 14/12/2026 | Dados: ~105 casas novas e refeições em lugar conferido de 86% para 90% (Florianópolis, de 64% para 85%). Infra: deploy diário provado numa rodada completa. As porcentagens não mudam | A publicação diária já contava como feita; reputação não é critério da lista |
| 14/12/2026 | Passeios pagos, 1ª etapa: 5 programas e links de reserva. A porcentagem de dados continua 63% | O critério de estrutura de praia e barcos segue parcial: falta a estrutura das praias |
| 13/12/2026 | Dados: 1.125 lugares conferidos; refeições em lugar conferido foram de 57% para 86% das paradas simuladas. A porcentagem continua 63% | Reputação não é critério da lista, e o de lacunas segue parcial |
| 13/12/2026 | Motor e dados: troca entre tipos, último dia leve, motivos e horários das casas. As porcentagens não mudam | Nenhum critério virou: falta publicar e ouvir quem usa |
| 13/12/2026 | Dados: casas curadas com fonte em 6 cidades, no ar. A porcentagem continua 63% | O critério de lacunas segue parcial: ainda há refeições vazias em Urubici, Bombinhas, Florianópolis e Blumenau |
| 13/12/2026 | Motor: restaurantes menos repetidos e jantar sem lanchonete. A porcentagem continua 69% | Variedade não é critério; o p52 ainda estoura o orçamento |
| 13/12/2026 | Mobile e desempenho: de 50% para 56% | Medido em produção com CPU 4x mais lenta: maior travada de 212 ms (4 dias) e 318 ms (10 dias) |
| 13/12/2026 | Motor: p48 resolvido pelo "Me recomende" com orçamento. A porcentagem continua 69% | 79 de 80 perfis; falta o p52 |
| 13/12/2026 | Primeira medição | Base para comparar daqui em diante |
