# Reel 16: fila da SC-401 × caminho pelo leste (24/12/2026, 12h)

Inspirado no reel viral de rota secreta de Bombinhas (@soucarlosfranca): mantidos o número de choque, a linha que se desenha no mapa, os passos numerados e o 'salva e manda'. Mudados: cidade, mapa escuro nosso inclinado, fila com carrinhos, semáforo de decisão, cortinas diagonais (o portal circular foi do reel 15), voz Gemini.

## Decisões (travel-critic e social-strategist, 23/12)
- Não é atalho: pelo leste são uns 7 km a mais e só compensa com a 401 vermelha e a Lagoa livre. Sem 'secreta', sem Santinho, sem horário inventado.
- 'Via Ratones' descartada: no OSM a Estrada Intendente Antônio Damasco sai e volta à SC-401.

## Falas
hook: { say: "Antes de subir a esse cê quatro zero um, | olhe uma coisa no mapa."
e1: { say: "Dois de janeiro: | fila da Avenida da Saudade | até as praias do Norte. | Doze quilômetros."
e2: { say: "A quatro zero um é a via principal pro Norte. | Mas tem outro caminho: | pela Lagoa | e pelo Rio Vermelho, | até Ingleses."
e3: { say: "Não é atalho: | são uns sete quilômetros a mais. | Então, abra o mapa do trânsito: | quatro zero um vermelha e Lagoa livre? | Vá pelo leste."
e4: { say: "Vai pra Jurerê? | Aí é pela quatro zero um: | saia cedo | e fuja da volta no fim da tarde."
cta: { say: "Salva e manda pra quem vem pra Floripa! | Marque aquele seu amigo nos comentários. | Mais tarde: Floripa com chuva. | Siga o Roteiro SC para mais dicas!"

## Fatos com fonte
- NSC Total 02/01/2026 (mapa do Waze ~13h): fila na SC-401 "desde a Avenida da Saudade, no Itacorubi, até a SC-402, no acesso às praias" (Jurerê, Canasvieiras, Daniela). Mesmo dia: SC-404 (Itacorubi→Lagoa) a 3 km/h, SC-403/406 (Ingleses) 11 km/h. Guarda Municipal alertou fila no fim da tarde, na volta da praia.
- NSC 20/12/2023: PMRv estima +20–30% de carros na SC-401 na semana do Ano-Novo; trecho SC-402→acesso Santo Antônio ~60 mil veículos/dia (média nov.).
- OSM/OSRM (sem trânsito): Itacorubi→Ingleses pela SC-401+SC-403 = 24,9 km / 25 min; pelo leste (SC-404 Lagoa → Av. das Rendeiras → SC-406 Rio Vermelho) = 31,7 km / 37 min. "Via Ratones" não existe como desvio (laço que volta à 401).
- Nosso guia /destinos/florianopolis/dicas: "SC-401 e pontes congestionam no fim da manhã e no fim da tarde. Sair cedo e agrupar os passeios por região."


## v2 (24/12/2026): só mapa, saindo da Ponte Hercílio Luz

Pedido do tech lead no painel (24/12, 01h23): o v1 era óbvio e as fotos atrapalhavam o mapa. A v2 é só mapa, com pequenas animações (cadeado, relógio, semáforo, barra do dia com um carrinho como cursor) e as cortinas entre capítulos.

**Falas:**
- Fila na 401? Saindo da Ponte Hercílio Luz, três praias, três jeitos de fugir.
- **Ingleses:** 31 km pela 401. Vermelha no mapa? Olhe a Lagoa: livre, vá pelo leste, uns 7 km a mais. Travada também? Aí só o horário resolve.
- **Jurerê:** 24 km, e sem desvio: é 401 e 402. Aqui, o que muda é a hora.
- **Campeche:** uns 15 km, metade de Ingleses, pela Via Expressa Sul, fora do eixo do Norte. Só a saída da praia enche no fim da tarde.
- **2 de janeiro:** no último 2 de janeiro, as rodovias travaram da manhã ao início da tarde. Na volta, às 16h30, Jurerê já tinha trânsito, e às 19h a Lagoa parou.
- **Conclusão:** então, vá cedo, e volte antes das 16h.

**Fatos:**
- **Distâncias** (OSRM/OSM, sem trânsito, saindo da cabeceira da Ponte na Ilha):
  - Ingleses: 30,7 km, pela Beira-Mar, Av. da Saudade, SC-401 e SC-403.
  - Jurerê: 24,4 km, pela SC-401 e SC-402.
  - Campeche: 14,8 km, pela Via Expressa Sul (trecho sul da SC-401), Elevado Oscar Manoel da Conceição, SC-405 e Av. Pequeno Príncipe.
  - Leste: a partir do Itacorubi, 24,9 km contra 31,7 km. A diferença de ~7 km vale igual saindo da Ponte, porque o trecho até o Itacorubi é comum às duas rotas.
- **NSC Total, 02/01/2026** ([p=7770225](https://www.nsctotal.com.br/?p=7770225)): Waze por volta das 13h; "congestionou rodovias entre a manhã e o início da tarde"; SC-404 a 3 km/h.
- **NSC Total, 02/01/2026** ([p=7770581](https://www.nsctotal.com.br/?p=7770581)): saída de Jurerê com trânsito intenso nos dois sentidos por volta das 16h30; Lagoa parada por volta das 19h; saída do Novo Campeche com filas.
- **"Volte antes das 16h" é inferência** a partir das 16h30. Não há fonte de hora exata para o "cedo".

**Revisão:**
- **travel-critic:**
  - O leste deixou de ser vendido como fuga e virou regra de decisão.
  - "As rodovias travaram", no lugar de "a ida".
  - Campeche com o aviso da saída da praia.
  - Não procede: dizer que o leste dá "1 km a mais". Ele confundiu a medição a partir do Itacorubi.
- **social-strategist:**
  - gancho "Fila na 401? 3 jeitos de fugir", com a 401 desenhada desde o 1º quadro;
  - rótulos 1,5× maiores;
  - um plano de câmera por fala;
  - barra do dia sincronizada com a voz;
  - "metade de Ingleses".
