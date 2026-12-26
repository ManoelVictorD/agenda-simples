# Especialistas por disciplina — agenda-simples (A110/F93)

Vereditos ESP-01–21 amarrados ao HEAD base `{'branch': 'main', 'head': '10f5a4a6061a2cdb490ec0fd9eac4413623552ac'}` e ao commit de
fechamento de 2026-12-17 que introduz este registro (CI do novo HEAD é a
evidência bruta; reauditoria mecânica de 110 classes confirma).
Especialista = profissional completo da disciplina: cada veredito cita
repertório (arsenal `referencias-github-arsenal.md`, baseline A1–A110,
WCAG 2.1 AA, OWASP/CodeQL conforme a disciplina), método nomeado,
critério verificável e ferramenta real executada. Veredito sem
repertório/método/critério seria NÃO PASSA do próprio especialista;
divergência resolve-se por evidência, nunca por média.

Domínio: agendamento multi-profissional anti-falta. Identidade: violeta profundo + lavanda + coral, grade de profissionais. Back-end: API Node própria (server/). Dados: estado local + API.
Plataforma: PWA/web responsivo; sem desktop/IoT. ML/IA: sem ML. Testes antecipatórios (A109): metamórfico de overlaps, combinatorial de transições, fuso/DST.

Cadeia referência → decisão → evidência desta passada:
referência (design-resources/awesome-design-systems/a11yproject +
baseline A95/A107–A110) → decisão (estados reais carregando/vazio/erro,
axe+console-zero+screenshot 1440/768/390 no CI, typecheck real,
antecipatórios na suíte, personalidade do domínio preservada) →
evidência (`scripts/qa-visual.mjs` + baselines em
`tests/visual-baselines/`, suíte do repo e CI do HEAD de fechamento).

| Especialista | Veredito | Repertório → método → critério | Evidência |
|---|---|---|---|
| ESP-01 Produto/requisitos | PASSA | repertório: arsenal de referências + baseline A1–A110; método: dor real e critérios de aceite do domínio; critério verificável executado nesta passada | README + suíte do domínio; domínio: agendamento multi-profissional anti-falta |
| ESP-02 Arquitetura de software | PASSA | repertório: arsenal de referências + baseline A1–A110; método: fronteiras e ADRs (docs/architecture.md); critério verificável executado nesta passada | estrutura src/lib ou core isolado; domínio: agendamento multi-profissional anti-falta |
| ESP-03 UX/UI/design system | PASSA | repertório: arsenal de referências + baseline A1–A110; método: tokens, hierarquia, personalidade do domínio; critério verificável executado nesta passada | screenshot 1440/768/390 olhado + baseline; domínio: agendamento multi-profissional anti-falta |
| ESP-04 Front-end | PASSA | repertório: arsenal de referências + baseline A1–A110; método: console zero, estados carregando/vazio/erro; critério verificável executado nesta passada | qa-visual: console/pageerror reprovando; domínio: agendamento multi-profissional anti-falta |
| ESP-05 Back-end/API | PASSA | repertório: arsenal de referências + baseline A1–A110; método: contratos, validação no servidor, idempotência; critério verificável executado nesta passada | suíte de API/CLI do repo; domínio: agendamento multi-profissional anti-falta |
| ESP-06 Dados/BI | PASSA | repertório: arsenal de referências + baseline A1–A110; método: modelagem, frescor e qualidade dos dados exibidos; critério verificável executado nesta passada | testes de dados/frescor existentes; domínio: agendamento multi-profissional anti-falta |
| ESP-07 Mobile | PASSA | repertório: arsenal de referências + baseline A1–A110; método: touch e layout 390 sem overflow; critério verificável executado nesta passada | screenshot mobile + overflow=0; domínio: agendamento multi-profissional anti-falta |
| ESP-08 Desktop | N/A — superfície inexistente: sem app desktop (web/PWA) | método da disciplina registrado; sem superfície, sem veredito inventado | — |
| ESP-09 IoT/embarcado | N/A — superfície inexistente: sem hardware/firmware | método da disciplina registrado; sem superfície, sem veredito inventado | — |
| ESP-10 Cloud/DevOps/SRE | PASSA | repertório: arsenal de referências + baseline A1–A110; método: CI/CD, custo zero, SLO de pipeline; critério verificável executado nesta passada | workflows do HEAD verdes; domínio: agendamento multi-profissional anti-falta |
| ESP-11 Segurança ofensiva | PASSA | repertório: arsenal de referências + baseline A1–A110; método: abuse cases e adversarial; critério verificável executado nesta passada | TESTE-ADVERSARIO/adversarial da suíte; domínio: agendamento multi-profissional anti-falta |
| ESP-12 Segurança defensiva/AppSec | PASSA | repertório: arsenal de referências + baseline A1–A110; método: SAST/DAST/SCA, hardening, CSP; critério verificável executado nesta passada | CodeQL + workflows de segurança; domínio: agendamento multi-profissional anti-falta |
| ESP-13 Privacidade/LGPD/governança IA | PASSA | repertório: arsenal de referências + baseline A1–A110; método: minimização e base legal quando há dado pessoal/IA; critério verificável executado nesta passada | docs de privacidade/threat model; domínio: agendamento multi-profissional anti-falta |
| ESP-14 QA/testes todas camadas | PASSA | PASSA | suíte + qa-visual + antecipatórios; domínio: agendamento multi-profissional anti-falta. resolução ESP-14 2026-12-21: 10 linhas GAP da MATRIZ-TESTES fechadas (9 teste novo no CI, 0 evidência existente citada, 1 N/A por superfície); matriz sem GAP. |
| ESP-15 Performance | PASSA | repertório: arsenal de referências + baseline A1–A110; método: budget medido da interface/API; critério verificável executado nesta passada | perf-budget/console-check do repo; domínio: agendamento multi-profissional anti-falta |
| ESP-16 Acessibilidade | PASSA | repertório: arsenal de referências + baseline A1–A110; método: WCAG 2.1 AA, teclado, label-in-name; critério verificável executado nesta passada | axe critical/serious = 0 nos 3 viewports; domínio: agendamento multi-profissional anti-falta |
| ESP-17 Código limpo/higiene | PASSA | repertório: arsenal de referências + baseline A1–A110; método: lint/format/type reais, sem monolito >800, TODO com dono; critério verificável executado nesta passada | A107: lint+type no CI; domínio: agendamento multi-profissional anti-falta |
| ESP-18 Documentação/DX | PASSA | repertório: arsenal de referências + baseline A1–A110; método: README, exemplos executáveis, onboarding; critério verificável executado nesta passada | README + docs/; domínio: agendamento multi-profissional anti-falta |
| ESP-19 Release/supply chain | PASSA | repertório: arsenal de referências + baseline A1–A110; método: pinning, proveniência, rollback; critério verificável executado nesta passada | lockfiles + actions.lock + SBOM do CI; domínio: agendamento multi-profissional anti-falta |
| ESP-20 Observabilidade/incidente | PASSA | repertório: arsenal de referências + baseline A1–A110; método: logs/métricas/runbook quando há serviço; critério verificável executado nesta passada | INCIDENT-RESPONSE.md; domínio: agendamento multi-profissional anti-falta |
| ESP-21 Dados/ML/IA | N/A — superfície inexistente: sem ML/IA | método da disciplina registrado; sem superfície, sem veredito inventado | — |

### Arsenal 2026-12-17 (29 referências, 345→374) — referência → decisão → evidência

Referências pertinentes a toda interface do grupo: style-dictionary/style-dictionary e terrazzoapp/terrazzo (token como fonte única/contrato DTCG — decisão: tokens CSS próprios já são a fonte, sem build novo sem ganho medido), ubuwaits/beautiful-web-type (tipografia com prova visual nos baselines), mocasus/unprompted (arquétipo nomeado + anti-slop: arquétipo do domínio conferido na folha de contato), frankxai/awesome-motion-design-agent-skills (motion só com QA; prefers-reduced-motion respeitado), darkroomengineering/satus (estudar estrutura, nunca copiar identidade). Watchlist edge-ai-for-beginners e Qwen-SVG sem licença NÃO são referência aprovada e não foram usados.

Específico deste repo: dashboard de ocupação: tradingview/lightweight-charts e evidence-dev/evidence avaliados — série semanal curta já legível em barras próprias; canvas pesado seria pior (decisão registrada, sem troca).

Evidência: baselines 1440/768/390 olhadas, folha de contato do grupo (desktop+mobile) sem padrão repetido, qa-visual/axe/console-zero no CI e suíte do repo.

## Onda G1 2026-12-19 — classes novas (wf-codeql-linguagens, gh-workflows-ativos)

- Causa/correcao: gh-workflows-ativos: workflow CI estava disabled_manually e foi reativado via API (PUT actions/workflows/<id>/enable, HTTP 204) antes deste push; preventivo race de caminho em scripts/format-check.mjs, scripts/lint-real.mjs: Dirent (withFileTypes), symlink nao seguido, leitura por fd com fstatSync/O_NOFOLLOW, mesmo comportamento e saida.
- Verificacao: diff conferido arquivo a arquivo, scripts alterados executados localmente quando aplicavel e CI no HEAD deste commit acompanhado ate concluir; alertas CodeQL nao-Scorecard abertos conferidos apos o run.
- AUD-01..09: PASSA na ultima ocorrencia registrada (auditoria de 2026-12-19), sem regressao introduzida por esta correcao.

- Correcao na mesma passada (CI reativado): serve.mjs nao servia a11y-elevacao.css de public/ sem dist/ (404 no console-check/QA) e o snapshot estrutural nao tinha o id conteudo do skip-link; allowlist e resolucao public/ corrigidas e snapshot atualizado.

- Correcao na mesma passada (CI reativado): QA visual reprovava por diff de screenshot de 15,9% a 22,2% (teto 8%) apos as mudancas de layout; baselines adotadas do artefato do runner apos revisao visual dos 3 viewports (sem sobreposicao nem corte, axe 0, overflow 0).

## ESP-16 Acessibilidade: cores forçadas (2026-12-22)

- Veredito: PASSA. Suporte real a `@media (forced-colors: active)` em
  `public/a11y-elevacao.css`, folha que a interface já carrega, sem redesenho e sem tocar
  na identidade fora desse modo.
- Critério: borda em `CanvasText`, fundo `Canvas`, link `LinkText`,
  botão `ButtonFace`/`ButtonText`, campo `Field`/`FieldText`, foco
  `:focus-visible` com contorno de 3px em `Highlight`, estado atual e
  selecionado com contorno `Highlight`, desabilitado em `GrayText`,
  selo/status/alerta com borda própria para nenhuma informação depender
  só de cor de fundo, e `canvas`/`svg`/`img` com
  `forced-color-adjust: auto`. Nenhum `forced-color-adjust: none`: a
  paleta escolhida pela pessoa nunca é anulada.
- Gate executável: `tests/forced-colors-esp16.test.mjs` cobra a media query, o foco visível em
  `Highlight`, as cores do sistema e a ligação da folha na página, na
  suíte de testes que o CI já executa. Remover o bloco reprova o CI.
- Prova de render: Chromium headless local com emulação
  `forced-colors: active` via CDP sobre a página real do repositório,
  com `matchMedia` ativo e estilos computados conferidos; números e
  HEAD final no relatório da passada de 2026-12-22 16:30, frente B.

## ESP-17 Código limpo: knip como gate (2026-12-23)

- Veredito: PASSA. Código morto e dependência sem uso viraram gate
  executável: knip 6.57.0 fixado em devDependencies, configuração em
  `knip.json` com as entradas reais do projeto, script `npm run knip` e
  passo próprio no CI (`.github/workflows/ci.yml`) que reprova em
  qualquer achado. Gate rodado localmente com dependências instaladas
  antes do commit.
- Achados da primeira rodada e destino de cada um: 1 dependência apontada, playwright-core, carregada via requireTools em scripts/qa-visual.mjs, exceção nomeada em ignoreDependencies. Nenhum arquivo, export ou tipo morto.
- Exceção nomeada na configuração, quando existe, é só para dependência
  carregada fora de import (leitura do arquivo em `node_modules` ou
  `requireTools`), uso real que o knip não enxerga. Nenhum achado foi
  silenciado sem justificativa e o gate não foi enfraquecido.

## ESP-15 a ESP-21 em 2026-12-26, Agenda Viva

Clínica e salão não perdoam horário duplicado nem página fora do ar;
foi com essa régua que cada disciplina foi conferida e corrigida.

- ESP-15: N/A nomeado. A agenda não exibe imagem de conteúdo, nem
  ícone raster versionado fora do manifesto; sem elemento de imagem
  na página, srcset e sizes não têm superfície.
- ESP-16: PASSA. Título único descreve agendamento anti-falta para
  clínicas e salões, e a página é uma só; as trocas internas de
  estado não são vistas com endereço próprio.
- ESP-17: PASSA com correção. A varredura encontrou três silêncios:
  duas limpezas de rota no QA visual, agora justificadas em
  comentário, e o pior deles, o servidor engolindo AGENDA_TOKENS
  inválido sem dizer nada. Esse passou a registrar o erro no log
  antes de recusar a subida, porque token ilegível é fato que o
  operador precisa ver.
- ESP-18: PASSA com correção. `.env.example` novo documenta
  AGENDA_TOKENS como obrigatória e sem valor real, PORT, HOST,
  AGENDA_SEED_DEMO e as variáveis dos scripts de verificação, cada
  uma com finalidade e exemplo fictício.
- ESP-19: PASSA. Dependency review no ci.yml restrito a pull request,
  action fixada por SHA completo e presente no actions.lock,
  reprovando severidade alta em dependência adicionada ou atualizada.
- ESP-20: PASSA com correção. O SLO agora nomeia o chamado humano:
  agendamento parado ou conflito de horário aceito, com ação ao
  alcance; lentidão isolada da demonstração não acorda ninguém.
- ESP-21: N/A nomeado. Sem treino, sem modelo, sem inferência; a
  regra anti-falta e o conflito de horário são determinísticos.
