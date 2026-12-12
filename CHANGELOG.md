# Changelog — Agenda Viva

## Não lançado — auditoria 12/12 passadas 3/4

- API: reativação com checagem de conflito, auth à prova de tenant de
  protótipo, idempotência serializada com fingerprint e TTL, regras de
  criação (passado/expediente/status), tenant novo vazio e tetos de memória.
- Demo: servidor de desenvolvimento com allowlist, salvamento serializado e
  interface bloqueada até a carga do estado terminar.

## 1.0.0 — 2026-12-12

- Agenda multi-profissional com bloqueio de conflito e expediente configurável.
- Lembrete anti-falta pelo WhatsApp com mensagem pronta (link `wa.me`, sem custo por envio) e fila de quem não confirmou.
- Confirmação, conclusão, falta e cancelamento com máquina de estados explícita.
- Lista de espera com sugestão de encaixe ao cancelar e mensagem pronta.
- Indicadores: ocupação, receita prevista, receita em risco, perda com faltas, taxa de falta e semana.
- API SaaS multi-tenant testada (`server/`): autenticação por tenant, idempotência, rate limiting, limites e isolamento.
- Demonstração local no GitHub Pages com exportação/importação JSON revalidada.
- Baseline de segurança completa no CI (Gitleaks + trava, TruffleHog, Semgrep, CodeQL, Trivy, ZAP, Scorecard, Socket, SBOM, lockfile de Actions) e console silencioso verificado.
