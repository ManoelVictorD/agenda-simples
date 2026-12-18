# Arquitetura — Agenda Viva

## C4 nível 1 — contexto
Agenda Viva: agendamento multi-profissional para clínicas e salões com lembrete anti-falta pelo WhatsApp (mensagem pronta, sem custo por envio), confirmação, lista de espera com encaixe e indicadores de ocupação e faltas. Demo local + API SaaS multi-tenant, em pt-BR. atende a persona de `docs/PRODUTO.md`. Fronteiras:
usuário/navegador ou cliente da API de um lado; este repositório do
outro; serviços externos só os declarados no README, nenhum implícito.

## C4 nível 2 — contêineres
- Interface/serviço deste repositório (código-fonte na raiz/`src/`).
- Testes automatizados no CI como contêiner de verificação.
- Release fechada (tag SemVer → SBOM + atestação) como entrega.

## Regras (fitness)
Núcleo de regra puro e testável; borda (UI/rede/disco) depende do
núcleo. Timeout e erro genérico em toda chamada externa; idempotência
onde há escrita repetível. Decisões novas viram ADR em `docs/adr/`.
