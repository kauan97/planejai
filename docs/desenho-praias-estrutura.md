# Desenho: praias com estrutura

13/12/2026. **Status: aprovado pelo tech lead em 16/12/2026. Código pronto em 19/12/2026; faltam os dados (ver "Estado").** Item 15 do [plano](plano-melhorias-2026-12.md).

## Para quem

Família com criança pequena, idoso e cadeirante. Hoje o motor evita praia de surfe e trilha para eles, mas não sabe se a praia tem guarda-vidas, banheiro ou acesso.

## O que as fontes permitem

| Dado | Situação em 13/12/2026 |
|---|---|
| Guarda-vidas | O estado teve [429 postos em 35 municípios](https://www.nsctotal.com.br/?p=7027359) numa temporada recente. A posição de cada posto está no aplicativo CBMSC Cidadão; não achei lista pública por praia. Os postos abrem aos poucos na pré-temporada e quase todos fecham [depois do verão](https://www.nsctotal.com.br/?p=2443919). |
| Cadeira anfíbia e esteira | Reportagens citam de 7 a 9 praias de Florianópolis, mas são antigas. Falta a lista atual da prefeitura. |
| Banheiro, chuveiro e quiosque | Nenhuma fonte oficial encontrada. No nosso OSM, só uma praia tem alguma marca de acesso. |

## Proposta

1. **Começar só pelo guarda-vidas**, nas cerca de 30 praias que mais aparecem nos roteiros. Arquivo `data/<destino>/beach-structure.json`: praia, dado, temporada, fonte e data.
2. **Pedir a lista ao CBMSC** (e-mail ou Lei de Acesso à Informação). É gratuito e é a única fonte completa.
3. **No motor:** com criança, idoso ou gestante, a praia com guarda-vidas na temporada ganha pontos. Não vira filtro: falta de dado não é falta de guarda-vidas.
4. **Na tela:** uma linha, só na temporada e só com fonte: "Teve posto de guarda-vidas na temporada 2026/27. Confira a bandeira no dia". Nunca "praia segura".
5. **Acesso para cadeirante:** entra depois, com a lista da prefeitura. Banheiro e quiosque ficam de fora até existir fonte.

## Riscos

- O dado vence todo ano. O arquivo guarda a temporada, e o aviso some quando ela acaba.
- Dizer que há guarda-vidas onde não há é grave. Por isso a frase fala da temporada passada ou atual e manda conferir a bandeira.

## Pronto quando

- As praias mais indicadas de cada cidade de litoral têm o dado com fonte, ou estão marcadas como "não sabemos".
- Um teste impede a frase fora da temporada e sem fonte.
- O `travel-critic` confere 2 roteiros de família por cidade.

## O que preciso do tech lead

Ok para o desenho e para pedir a lista ao CBMSC em nome do projeto.

## Estado (19/12/2026)

- **Código pronto, sem dado no ar:**
  - `BeachStructureFile` em `schemas.ts`: temporada, `desde`/`ate`, fonte e praias; a temporada tem de bater com as datas;
  - `data:validate`: cada praia existe em `candidates/beach.json` e aparece uma vez só;
  - runtime: a tag `roteirosc:lifeguard`;
  - motor: +2 para criança < 12, idoso ou gestante, só nos dias dentro de `desde`–`ate`; não é filtro;
  - tela e PDF: a linha "Posto de guarda-vidas dos Bombeiros na temporada 2026/27. Confira a bandeira no dia", entre os dois primeiros motivos, nos dois idiomas;
  - testes em `src/prototype/lifeguard.test.ts`.
- **Temporada 2026/27 do CBMSC** ([noticias.sc.gov.br](https://noticias.sc.gov.br/cbmsc-reforca-acoes-para-a-temporada-de-verao-2026-2027-e-divulga-calendario-operacional/), lido em 19/12/2026):
  - pré-temporada desde 09/11, com postos aos poucos e mais nos fins de semana;
  - temporada de 17/12 a 14/02, com ~500 postos;
  - pós-temporada até 28/03/2027, com redução gradual.

  Usar `desde: 2026-12-17` e `ate: 2027-02-14`: fora disso o posto pode estar fechado.
- **A lista por praia não é pública:**
  - nem no site do CBMSC, nem nas notícias, nem no relatório da Estação Verão 2024/25 (PDF);
  - só o app CBMSC Cidadão (aba Praias) mostra os postos ativos;
  - a mesma aba diz quais postos têm cadeira anfíbia ("Praia acessível"), que é a fonte do passo 5.
- **Caminhos para o dado:**
  - (a) o tech lead abre o app e manda prints da aba Praias das 6 cidades, e eu transcrevo com a fonte "app CBMSC Cidadão, consultado em DD/MM";
  - (b) pedido pela Lei de Acesso à Informação (Ouvidoria-Geral do Estado), com prazo de 20 dias e mais 10 de prorrogação, que perde boa parte da temporada.

  Recomendo (a) agora e (b) para a temporada 2027/28.
