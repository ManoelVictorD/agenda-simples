# Contrato da API/MCP — Agenda Viva

Rotas/ferramentas detectadas no código: `/api/`, `/api/appointments`, `/api/auth/login`, `/api/auth/me`, `/api/dashboard`, `/api/history`, `/api/products`, `/api/professionals`, `/api/reminders/due`, `/api/services`, `/api/stats`, `/api/waitlist`, `/dist/`, `/health`, `/login`, `/produtos`, `/tests/`, `/usr/bin/chromium`, `/usr/bin/chromium-browser`, `/usr/bin/google-chrome`.

Regras do contrato (ESP-05): validação na borda, erro genérico sem
vazar interno, autenticação/autorização fail-closed onde há escrita,
rate limit e timeout em chamada externa, idempotência em escrita
repetível, request-id e log JSON sem PII, `/health` para liveness.
Mudança incompatível sobe a versão maior (SemVer) e entra no CHANGELOG.
Carga: `tests/carga.k6.js` (p95 < 500ms) quando há serviço HTTP.
