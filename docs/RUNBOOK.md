# Runbook de operação: Agenda Viva

Procedimento de operação da demonstração pública e da API, derivado do
README, dos workflows em `.github/workflows/`, de `docs/SLO.md`,
`docs/ROLLBACK.md` e `docs/INCIDENT-RESPONSE.md` deste repositório.

## O que está no ar

- Demonstração pública no GitHub Pages:
  https://manoelvictord.github.io/agenda-simples/
  Publicada pelo workflow `pages.yml` (Deploy Pages) a cada push no
  `main`, a partir do `dist/` gerado por `scripts/build.mjs`.
- API SaaS multi-tenant em `server/` (Node puro, zero dependências),
  quando auto-hospedada pelo mantenedor. Na demonstração, nenhum dado
  sai do navegador de quem usa.

## Subida

Requer Node.js 24.24.0 ou mais novo.

Demonstração local:

```bash
npm ci
npm test
npm run build
npm start
```

API auto-hospedada:

```bash
AGENDA_TOKENS='{"clinica-vitta":"<token-longo-do-tenant>"}' PORT=8787 npm run api
```

Sem `AGENDA_TOKENS` o servidor não sobe: falha fechado, por desenho.
Em produção, a API roda atrás de HTTPS, com o estado persistido em
banco com isolamento por tenant, como descrito em
`docs/architecture.md`. Token de tenant nunca vai para log, issue ou
commit; telefone nunca vai para log, só mascarado.

Publicação da demonstração: push no `main` dispara o workflow
`pages.yml`, que constrói e publica o `dist/` no Pages. Não há passo
manual de deploy além do push e da conferência do workflow verde.

## Saúde

- API: `GET /health` responde a saúde do serviço. É a primeira
  conferência quando a API auto-hospedada parecer fora do ar.
- Demonstração: o workflow `uptime.yml` roda de hora em hora, faz GET
  na página publicada esperando HTTP 200 e conteúdo esperado, e abre
  uma issue de monitoramento se falhar (só uma por vez). Job vermelho
  em Actions e issue aberta são o alerta.
- Alvos de `docs/SLO.md`: disponibilidade de 99,5% das verificações
  horárias em janela móvel de 30 dias, latência p95 de até 2 s na
  mesma verificação e conflito de horário do mesmo profissional como
  invariante: qualquer agendamento duplo aceito é incidente.
- Error budget: no máximo 3 verificações falhas no mês. Queima de
  metade do orçamento em 7 dias congela funcionalidade nova até a
  causa ser corrigida e a suíte ficar verde no commit publicado.
- Workflows de guarda a cada push no `main`: CI (testes, build e
  segurança), Deploy Pages, ZAP DAST contra o site publicado,
  Scorecard, secret scan, trava do canário, fuzz, pre-commit e
  socket. HEAD publicado só está saudável com todos verdes.
- A URL do canário de detecção registrada no README nunca é acessada,
  nem para testar: acessá-la dispara o alerta de monitoramento.

## Incidente

1. Confirmar o sintoma na fonte: issue do `uptime.yml`, run vermelho
   em Actions ou `GET /health` sem resposta. Não agir por relato sem
   conferir o estado ao vivo.
2. Página fora do ar ou quebrada: conferir o último run do
   `pages.yml` e do CI no HEAD publicado. Se o defeito entrou no
   último push, seguir o rollback abaixo antes de tentar correção
   nova em cima do estado quebrado.
3. ZAP DAST vermelho: ler o artefato do relatório e a contagem por
   risco no log do gate HIGH. Alerta fora de `.zap/rules.tsv` reprova
   o job por desenho (fail_action true). Regra nova só vira IGNORE
   com falso positivo provado e justificativa na própria linha, como
   foi feito com a regra 10031 em 2026-12-23; HIGH sem correção exige
   registro no THREAT-MODEL e plano.
4. Suspeita de vazamento ou token comprometido: seguir
   `docs/INCIDENT-RESPONSE.md`. Revogar o token do tenant afetado
   trocando `AGENDA_TOKENS`, tirar a API do ar se houver vazamento
   ativo, preservar logs com o ID de referência das respostas
   afetadas, conter de imediato e corrigir em até 24 horas quando
   houver dado pessoal, com nova verificação completa antes de
   republicar.
5. Comunicar o tenant afetado com o que aconteceu, que dado foi
   atingido e o que foi feito. Havendo dado pessoal de clientes do
   tenant, apoiar a comunicação à ANPD e aos titulares.
6. Registrar post-mortem curto no repositório: causa, impacto,
   correção e controle novo no CI para o mesmo erro não repetir.

## Rollback

Procedimento de `docs/ROLLBACK.md`, sem tocar dado do usuário:

1. Identificar a última release ou tag boa em GitHub Releases.
2. Restaurar o artefato dela: no Pages, redeploy do commit da tag;
   no serviço auto-hospedado, imagem ou binário da release.
3. Verificar: demonstração abrindo, console limpo e suíte verde no
   commit restaurado.
4. Registrar causa e correção no CHANGELOG antes de nova release.
5. Exercitar este roteiro a cada release maior (drill).

## Contatos e escalação

- Mantenedor e único operador: Manoel Victor Duarte, acionado pelo
  reporte privado do GitHub, pelo `security.txt` ou por alerta do CI
  e do monitoramento, como consta em `docs/INCIDENT-RESPONSE.md`.
- Dúvida de uso: issue com o template de melhoria ou bug, conforme
  `SUPPORT.md`.
- Vulnerabilidade: relato privado seguindo `SECURITY.md`, nunca issue
  pública com detalhe explorável.
