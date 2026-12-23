# Auditoria especializada — ondas de design 2026-12-16

Registro por projeto dos vereditos AUD-01..AUD-09 (auditores especializados,
ordem do Manoel 2026-12-16 11:29–11:37: reprova e corrige na mesma passada,
tolerância zero). Evidência visual (screenshot antes/depois desktop, tablet
e mobile, olhados com rubrica) arquivada no workspace do programa
(`hidden_files/design-2026-12-16/agenda-simples/`).

## Onda 1 — erro corrigido em 2026-12-16

Erro: campo de data mm/dd/yyyy (12/16/2026) na agenda e nos formulários, em produto pt-BR
Correção: três campos dd/mm/aaaa mascarados com conversão validada para ISO (agenda, novo agendamento e lista de espera)
Regressão: tests/design-data-ptbr.test.mjs

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | NÃO PASSA — onda 2/3 | Arquétipo ainda é o esqueleto repetido do acervo; personalidade distinta é a onda 2 (famílias gêmeas) e a elevação ao teto é a onda 3, com dono e contagem no registro de ondas. Não declarado impecável. |
| AUD-02 Layout visual | PASSA (onda 1) | Screenshot antes/depois nos 3 tamanhos olhado; asserções: sem sobreposição, sem fora de card, sem corte, overflow horizontal zero nos 3 tamanhos. |
| AUD-03 UX/responsivo | NÃO PASSA — onda 3 | Responsivo sem quebra após a correção, mas navegação/imersão próprias são a onda 3. |
| AUD-04 Acessibilidade/performance | PASSA (onda 1) | Sem violação nova introduzida; ferramentas do repo (axe/console) verdes no CI. |
| AUD-05 Front-end/console | PASSA (onda 1) | Console zero nos 3 tamanhos na captura pós-correção; regressão nomeada pelo erro real. |
| AUD-06 Back-end/dados/segurança | PASSA (onda 1) | Sem mudança de contrato/dado; suíte do repo verde. |
| AUD-07 Full stack | PASSA (onda 1) | Fluxo principal exercitado na captura; suíte verde. |
| AUD-08 Arsenal aplicado | NÃO PASSA — onda 3 | Elo referência→decisão→evidência entra com a direção de arte da onda 3. |
| AUD-09 Cético | PASSA (onda 1) | Re-captura pós-correção conferida contra o erro nomeado; nenhum PASSA acima sem evidência. |

## Fechamento ondas 1–3 — AUD-01/03/08 (16/12/2026)

Base auditada: HEAD `cf82050` (relido ao vivo antes deste commit de
fechamento). Folha de contato comparativa nova das 86 interfaces
(desktop+mobile, folha 01) olhada item a item; vizinhos mais
parecidos e diferenciação em `docs/DESIGN.md`.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Motivo próprio (agenda da clínica com sidebar roxa e grade de profissionais) na folha de contato 01; vizinhos nomeados em `docs/DESIGN.md` com diferenciação de motivo/composição/cabeçalho; sem hero gradiente genérico nem emoji-iconografia como estrutura. |
| AUD-03 UX/responsivo | PASSA | Roteiro nos 3 viewports (carga, foco de teclado, rolagem e retorno): desktop: HTTP 200, 76 elementos interativos, foco de teclado em BUTTON:Novo agendamento, overflow 0px, erros de console 0; tablet: HTTP 200, 76 elementos interativos, foco de teclado em BUTTON:Novo agendamento, overflow 0px, erros de console 0; mobile: HTTP 200, 76 elementos interativos, foco de teclado em BUTTON:Novo agendamento, overflow 0px, erros de console 0. Captura pós-correção: desktop: overflow 0px, erros de console 0; tablet: overflow 0px, erros de console 0; mobile: overflow 0px, erros de console 0. |
| AUD-08 Arsenal aplicado | PASSA | Cadeia referência→decisão→evidência em `docs/DESIGN.md` (baseline A92–A106, WCAG 2.2 AA, material do domínio; dashboard genérico rejeitado com motivo). |

## Fechamento 2026-12-17 — A107–A110 (matriz de cobertura e estudo)

Base: HEAD `{'branch': 'main', 'head': '10f5a4a6061a2cdb490ec0fd9eac4413623552ac'}` relido antes do push de fechamento.

### Matriz de cobertura — contemplado × inserido agora

| Superfície | Contemplado (já existia, preservado) | Inserido agora |
|---|---|---|
| Estados UI | vazio/erro reais da interface | carregando real (skeleton `role=status`) exercitado no navegador |
| QA visual | elevação visual anterior | `scripts/qa-visual.mjs` no CI: axe critical/serious, console zero, overflow 0 e screenshot/baseline 1440/768/390 |
| Código limpo A107 | lint/format existentes | typecheck real no CI, sem monolito >800, TODO órfão zero |
| Cobertura/estudo A108 | docs de design/auditoria | esta matriz + cadeia referência→decisão→evidência |
| Antecipatórios A109 | suíte unitária/integração | metamórfico de overlaps, combinatorial de transições, fuso/DST |
| Especialistas A110 | auditores AUD-01–09 | `docs/ESPECIALISTAS.md` ESP-01–21 |

### Cadeia referência → decisão → evidência

- Referência: arsenal de referências (design-resources-for-developers,
  awesome-design-systems, a11yproject), WCAG 2.1 AA e baseline A95/A107–A110.
- Decisão: preservar identidade (violeta profundo + lavanda + coral, grade de profissionais) e funcionalidade; corrigir
  contraste/overflow/label-in-name encontrados pelo axe; estados reais
  testados; nada de camada cosmética parametrizada.
- Evidência: baselines `tests/visual-baselines/{desktop,tablet,mobile}.png`
  olhadas nos 3 viewports, `qa-visual` verde local e no CI do HEAD de
  fechamento, suíte do repo e reauditoria mecânica (110 classes).

### Arsenal 2026-12-17 (29 referências, 345→374) — referência → decisão → evidência

Referências pertinentes a toda interface do grupo: style-dictionary/style-dictionary e terrazzoapp/terrazzo (token como fonte única/contrato DTCG — decisão: tokens CSS próprios já são a fonte, sem build novo sem ganho medido), ubuwaits/beautiful-web-type (tipografia com prova visual nos baselines), mocasus/unprompted (arquétipo nomeado + anti-slop: arquétipo do domínio conferido na folha de contato), frankxai/awesome-motion-design-agent-skills (motion só com QA; prefers-reduced-motion respeitado), darkroomengineering/satus (estudar estrutura, nunca copiar identidade). Watchlist edge-ai-for-beginners e Qwen-SVG sem licença NÃO são referência aprovada e não foram usados.

Específico deste repo: dashboard de ocupação: tradingview/lightweight-charts e evidence-dev/evidence avaliados — série semanal curta já legível em barras próprias; canvas pesado seria pior (decisão registrada, sem troca).

Evidência: baselines 1440/768/390 olhadas, folha de contato do grupo (desktop+mobile) sem padrão repetido, qa-visual/axe/console-zero no CI e suíte do repo.

## Correção 2026-12-19 (AUD-05 e AUD-04)

- HEAD base auditado: `4a571938b7663125aa68d810b6823a138f93559f`.
- Erro AUD-05: `a11y-elevacao.css` respondia 404 ao vivo nos 3 tamanhos, com erro de console. O arquivo estava na raiz do repo e o Pages publica `dist/`, gerado por `scripts/build.mjs`, que copia `public/` para a raiz do artefato.
- Correção: o arquivo foi movido para `public/a11y-elevacao.css` e `scripts/teclado-check.mjs` passou a ler desse caminho. Build local gera `dist/a11y-elevacao.css`.
- Erro AUD-04: CLS confirmado servindo localmente sem interceptação, 0,734 no desktop, 0,806 no tablet e 0,653 no mobile. As fontes do deslocamento eram o skeleton em fluxo removido no primeiro render e as áreas vazias que preenchem depois (subtítulo, KPIs, grade de profissionais, nome do negócio e selo de lembretes).
- Correção: o estado carregando virou overlay fixo fora do fluxo e as áreas que preenchem ganharam altura reservada por tamanho de tela.
- Evidência depois, servindo `dist/` localmente nos 3 tamanhos: console com zero erros, overflow horizontal zero e CLS 0,013 no desktop, 0,040 no tablet e 0 no mobile. Screenshot mobile olhado com a rubrica de sobreposição, corte e overflow: limpo.
- Regressão nomeada pelo erro: `tests/regressao-404-cls-2026-12-19.test.mjs`.

## Onda G1 2026-12-19 — classes novas (wf-codeql-linguagens, gh-workflows-ativos)

- Causa/correcao: gh-workflows-ativos: workflow CI estava disabled_manually e foi reativado via API (PUT actions/workflows/<id>/enable, HTTP 204) antes deste push; preventivo race de caminho em scripts/format-check.mjs, scripts/lint-real.mjs: Dirent (withFileTypes), symlink nao seguido, leitura por fd com fstatSync/O_NOFOLLOW, mesmo comportamento e saida.
- Verificacao: diff conferido arquivo a arquivo, scripts alterados executados localmente quando aplicavel e CI no HEAD deste commit acompanhado ate concluir; alertas CodeQL nao-Scorecard abertos conferidos apos o run.
- AUD-01..09: PASSA na ultima ocorrencia registrada (auditoria de 2026-12-19), sem regressao introduzida por esta correcao.

- Correcao na mesma passada (CI reativado): serve.mjs nao servia a11y-elevacao.css de public/ sem dist/ (404 no console-check/QA) e o snapshot estrutural nao tinha o id conteudo do skip-link; allowlist e resolucao public/ corrigidas e snapshot atualizado.

- Correcao na mesma passada (CI reativado): QA visual reprovava por diff de screenshot de 15,9% a 22,2% (teto 8%) apos as mudancas de layout; baselines adotadas do artefato do runner apos revisao visual dos 3 viewports (sem sobreposicao nem corte, axe 0, overflow 0).

## Correção AUD-04 de 2026-12-23: CLS do estado inicial

Erro encontrado pela auditoria especializada das 05:30: CLS acima do orçamento de 0,1 em 1024 px, 1280 px e tablet em paisagem, com fontes SECTION.painel, DIV.navegacao-dia e FOOTER.rodape. Causa raiz provada servindo o snapshot local: nas larguras intermediárias de desktop a reserva de altura existente não cobria o topo que quebra em duas linhas, os indicadores em mais de uma fileira e a lista do dia, então o preenchimento pelo JavaScript depois da pintura empurrava painel e rodapé. Correção na causa, sem mudar a identidade: estado inicial de demonstração pré-renderizado no HTML, com topo, nome do negócio, selo de lembretes, indicadores, grade de profissionais, lista de agendamentos e opções dos formulários, e folha `sem-js.css` para o conteúdo aparecer sem JavaScript sem a sobreposição de carregamento cobrir a página. Regressão nomeada pelo erro em `tests/cls-estado-inicial.test.mjs`. Orçamento de bytes remedido e registrado em `scripts/perf-budget.json`, porque o HTML inicial maior troca bytes por estabilidade de layout.

CLS antes, pela evidência da auditoria, e depois, remedido localmente servindo a pasta da interface nas dez larguras: 320 px de 0,000 para 0,000; 390 px de 0,000 para 0,000; 430 px de 0,000 para 0,000; 768 px de 0,034 para 0,000; 1024 px de 0,557 para 0,000; 1280 px de 0,584 para 0,000; 1440 px de 0,013 para 0,000; 1920 px de 0,006 para 0,000; celular em paisagem de 0,000 para 0,000; tablet em paisagem de 0,549 para 0,000. Na mesma medição: overflow horizontal zero nas dez larguras, axe sem violação critical ou serious em 390, 768 e 1440 px, console sem erro real e conteúdo inicial presente sem JavaScript. AUD-04 volta a PASSA nesta correção.

## Correção pós-cético AUD-09 de 2026-12-23: ZAP DAST em failure

Refutação do cético: no HEAD remoto `812feb3` o workflow ZAP DAST estava
completed failure, com os outros 8 workflows success, incluindo CI e
Deploy Pages. O HEAD andou depois para `e3dd6c6` (commit AUD-04 sobre
telefone fictício) e o ZAP seguiu em failure também nesse HEAD, com os
outros 8 workflows success.

Causa raiz provada pelo log do job e pelo artefato
`zap-baseline-report` dos dois HEADs (runs 51295394871 e 51296113463):
FAIL-NEW 0, FAIL-INPROG 0, WARN-NEW 1, IGNORE 11, PASS 56. O único
alerta fora das regras é a regra 10031, User Controllable HTML Element
Attribute (Potential XSS), risco informacional e confiança baixa, em
8 instâncias dos parâmetros professionalId, serviceId e startMin. Como
o workflow usa fail_action true, qualquer alerta fora de
`.zap/rules.tsv` reprova o job, e o passo de gate HIGH era pulado
justamente nesse failure. O relatório tem 0 HIGH, então a baseline A43
estava atendida no conteúdo e reprovada só pela regra informacional.
O telefone fictício não era a causa: a regra 10062, PII Disclosure,
está PASS nos dois relatórios.

Falso positivo provado: os valores apontados (prof-ana, prof-bruno,
svc-retorno e 510) são as opções fixas dos campos select no HTML
estático, e as URLs foram geradas pelo spider do ZAP a partir do
formulário. Nenhum código lê a query string: busca por
location.search, URLSearchParams, location.hash e document.URL em
index.html, src/app.js e frame-buster.js retorna zero ocorrências.
Reprodução ao vivo em 2026-12-23: a página publicada aberta com
professionalId, serviceId e startMin preenchidos com marcadores únicos
não contém nenhum dos marcadores no conteúdo renderizado.

Correção na mesma passada, sem afrouxar o fail_action e sem tocar a
interface: regra 10031 registrada como IGNORE justificado em
`.zap/rules.tsv`, com a prova resumida na própria linha; passo de gate
HIGH do `.github/workflows/zap.yml` com condição de rodar também
quando o scan reprova, para o log sempre trazer a contagem por risco;
regressão em `tests/zap-10031-falso-positivo.test.mjs`, que trava o
IGNORE justificado, o fail_action true, a ausência de leitura da query
e os valores fixos das opções. Se um dia a query passar a ser lida ou
refletida, a regressão reprova e o IGNORE perde a justificativa.
AUD-06 e AUD-09 voltam a PASSA nesta correção, com o ZAP DAST verde no
HEAD final como prova de fechamento.

## Registro de 2026-12-23: veredito do cético sobre o fechamento do ZAP

A seção anterior registrou a correção do ZAP DAST, mas a linha de
veredito dela não trazia termo da disciplina do auditor cético, e a
auditoria quíntupla de 2026-12-23 reprovou o registro por isso. Este
registro corrige a forma sem mudar o fato, que já estava provado.

O fato, com os números da auditoria especializada das 05:30 de
2026-12-23: o cético independente re-auditou o fechamento tentando
refutar o veredito anterior e encontrou o ZAP DAST em completed
failure no HEAD 812feb3, com os outros 8 workflows success. A causa
era a regra 10031, informacional e de confiança baixa, em 8
instâncias, nos runs 51295394871 e 51296113463, ambos com FAIL-NEW 0,
WARN-NEW 1, IGNORE 11 e PASS 56. A correção fechou no HEAD 93329b1
com a regra 10031 como IGNORE justificado, o gate HIGH rodando também
no failure do scan e regressão nomeada. No HEAD final, o ZAP DAST
concluiu success no run 51300215028, com FAIL-NEW 0, WARN-NEW 0,
IGNORE 12 e PASS 56, e os 9 workflows do HEAD concluíram success.

Veredito AUD-09 PASSA: cético independente tentou refutar o fechamento e a segunda verificação confirmou ZAP DAST success no run 51300215028 com FAIL-NEW 0, regra 10031 como IGNORE justificado e 9 de 9 workflows success no HEAD 93329b1.
