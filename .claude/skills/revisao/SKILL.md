---
name: revisao
description: Revisão completa do Roteiro SC depois de uma entrega maior (tela nova, fluxo novo, mudança visual relevante, mudança no motor ou nos dados). Roda as checagens automáticas, percorre a jornada no navegador com prints e manda os revisores (ux-critic, product-critic, travel-critic, seo-critic) olharem o que mudou. Use sem esperar pedido ao terminar uma entrega maior; o tech lead pediu para não testar à mão o que os agentes podem antecipar.
---

# Revisão completa (Roteiro SC)

Objetivo: o tech lead não deve precisar testar à mão algo que esta rotina pega. Rode tudo, corrija o que é claramente bug, e só depois apresente o resultado filtrado, com a sua opinião.

## Quando rodar

- Automaticamente, sem perguntar, ao fim de toda entrega **maior**: tela ou componente novo, mudança de fluxo, mudança visual relevante, regra nova no motor, dados novos.
- Não rodar em mudança pequena (texto, um ajuste de CSS, um bug pontual): cada revisor consome a cota do Claude Pro. Nesses casos, só os passos 1 e 2.

## Passos

1. **Checagens de código e dados** (sempre):
   - `npm test`
   - `npm run typecheck`
   - `npm run data:validate`
   - se `understand.ts` mudou: `npm run -s eval:personas` (meta: zero erros fora das lacunas aceitas no fixture)
   - se algum dado mudou: `npm run data:runtime` antes dos testes
2. **Jornada no navegador** (sempre que houver mudança visível):
   - garanta o servidor: `curl -s -o /dev/null http://localhost:3000/prototipo || (npm run dev &)` e espere responder;
   - `npm run -s qa:journey` → relatório e prints em `.cache/qa/<data>/` (report.md, PNGs);
   - se a entrega trouxe tela ou ação nova, **acrescente o passo correspondente em `scripts/qa/journey.mjs` antes de rodar** (check com nome em português, condição verificável, print);
   - abra os prints principais com Read e confira você mesmo antes de chamar os revisores.
   - **layout em aparelhos e navegadores (obrigatório em toda mudança visual, 02/12/2026):** `npm run -s qa:layout`. Ele roda as duas jornadas (roteiro e artigos) em WebKit (iPhone SE, 12, Pro Max, iPad), Chromium (Androids de 320 a 412 px, desktop 1280/1440) e Firefox, e procura rolagem lateral, sobreposição, controle cortado pela borda e texto vazando. Tem de terminar com zero problemas; o relatório e os prints anotados ficam em `.cache/qa/layout/<data>/`. Tela nova entra na lista `SCREENS` de `scripts/qa/layout.mjs`.
3. **Revisores** (em paralelo, em segundo plano, cada um com o caminho dos prints e um resumo do que mudou):
   - `ux-critic`: sempre que houver mudança visual;
   - `product-critic`: jornada, escopo, monetização, prioridades;
   - `travel-critic`: regra do motor, roteiros, logística, temporada, dados de lugares;
   - `seo-critic`: páginas públicas, rotas, metadados, performance.
   Peça respostas curtas, numeradas e implementáveis (arquivo e o que mudar). Os agentes de produto e UX não têm web; se precisarem de pesquisa externa, rode antes um agente geral de pesquisa e passe o relatório.
4. **Aplicar e filtrar**:
   - corrija direto o que for bug ou claramente certo e barato; rode de novo os passos 1–2;
   - o que depender de decisão do tech lead (custo, escopo, princípio da especificação) vira pergunta, no máximo 3;
   - descarte o que já estava resolvido ou que contradiz a especificação, dizendo por quê.
5. **Documentar**: atualize `docs/CONTEXTO.md` (histórico de decisões, estado atual, pendências) e, se mudou regra do projeto, o `CLAUDE.md`.
6. **Relatório ao tech lead** (português, direto): o que foi checado e passou (números), o que os revisores levantaram e o que foi aplicado, o que ficou para decisão dele.

## Regras

- Nunca commit, push ou deploy sem pedido.
- Não apresente o relatório bruto de um revisor: sempre filtrado, com a sua opinião.
- Se o QA falhar por tempo (modo dev ainda compilando), torne o passo robusto (`until(...)`) em vez de aumentar esperas fixas.
