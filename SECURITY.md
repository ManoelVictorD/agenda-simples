# Política de Segurança — Agenda Viva

## Como reportar uma vulnerabilidade

Use o **reporte privado de vulnerabilidades** do GitHub deste repositório:
https://github.com/ManoelVictorD/agenda-simples/security/advisories/new
(aba Security → Report a vulnerability). Não abra issue pública com detalhe
de falha antes da correção. O `security.txt` publicado no site aponta para
o mesmo canal.

Prazo de resposta: confirmação de recebimento em até 72 horas e plano de
correção comunicado ao reportador. Falha crítica é tratada com prioridade
máxima, com correção e nova verificação antes de qualquer outra entrega.

## O que o projeto faz com dados

- **Demonstração (GitHub Pages):** nenhum dado sai do navegador. A agenda
  fica cifrada no armazenamento local de quem usa (AES-GCM, chave
  não-extraível guardada no IndexedDB do aparelho); os dados exibidos são fictícios.
  Não há analytics, cookie de rastreamento nem requisição externa.
- **Lembrete:** o link `wa.me` abre o WhatsApp de quem atende com a
  mensagem pronta. Nenhum dado passa por servidor deste projeto.
- **API (`server/`):** autenticação por token por tenant, isolamento entre
  tenants, validação de toda entrada no servidor, log sem dado pessoal
  (telefone só mascarado), erro genérico com ID de referência. Segredos só
  por variável de ambiente, nunca no código.

## Práticas aplicadas

Baseline de segurança completa do programa de projetos (ver
`THREAT-MODEL.md`): Gitleaks com trava de configuração, TruffleHog com
verificação de validade, Semgrep, CodeQL `security-extended`, Trivy,
OWASP ZAP, OSSF Scorecard, Socket, SBOM, lockfile de Actions, Dependabot,
secret scanning com push protection, branch protection, CSP restritiva e
console do navegador silencioso verificado em navegador real.

## Versões suportadas

A versão mais recente da branch `main` é a suportada.
