# Modelo de Ameaças — Agenda Viva

## O que é

Agendamento multi-profissional para clínicas e salões com lembrete
anti-falta pelo WhatsApp (link `wa.me` com mensagem pronta, sem API paga),
confirmação, lista de espera com encaixe e indicadores. Duas superfícies:

1. **Demonstração estática** no GitHub Pages — dados fictícios, estado só
   no navegador de quem usa, cifrado em repouso com AES-GCM e chave
   não-extraível no IndexedDB, zero requisição externa.
2. **API SaaS multi-tenant** (`server/`, Node puro, zero dependências) —
   núcleo testado; em produção roda atrás de HTTPS com persistência em
   banco com isolamento por tenant.

Baseline aplicada: seção 1 completa (A1–A51), seção 2 para a API
(back-end/dados) e seção 3 para a demonstração estática, do documento de
baseline de segurança do programa de projetos. Nenhum item obrigatório em
NÃO PASSA; itens sem superfície neste projeto estão marcados N/A com o
motivo abaixo — N/A é ausência de superfície, não exceção.

## Ativos

- Agenda e telefones de clientes de cada tenant (dado pessoal, LGPD).
- Token de acesso de cada tenant.
- Integridade da agenda (conflito de horário = dano operacional direto).
- Repositório e cadeia de suprimentos do CI.

## Ameaças e controles

| Ameaça (OWASP) | Controle |
|---|---|
| Vazamento entre tenants (A01 Broken Access Control / API1 BOLA) | Estado isolado por tenant; toda rota exige `X-Tenant-Id` + token Bearer do tenant, comparado em tempo constante; teste de isolamento no CI |
| Autenticação fraca ou ausente (A07) | Sem token configurado o servidor não sobe (falha fechado); token só por variável de ambiente (B5) |
| Injeção / XSS (A05) | Validação de toda entrada no servidor e na importação JSON (A9); renderização com escape de todo dado do usuário; CSP restritiva sem `unsafe-inline`/`unsafe-eval`; sem SQL neste núcleo |
| Configuração insegura (A02) | Headers de segurança na API; CSP via meta + frame-buster no Pages (host sem header customizado); `security.txt`; console silencioso verificado (A39) |
| Cadeia de suprimentos (A03) | Zero dependências npm; Actions por SHA + `actions.lock` com transitivas; Dependabot, Socket, Trivy, Scorecard, SBOM, dependency review |
| Segredo vazado (A04/A08) | Gitleaks histórico completo + trava A51, TruffleHog com verificação de validade, secret scanning + push protection, pre-commit |
| Abuso / DoS (API4) | Rate limiting por IP, limite de payload de 64 KB, timeouts de cabeçalho e requisição (A20/B8) |
| Erro que vaza detalhe (A10 Mishandling of Exceptional Conditions) | Erro genérico + ID de referência; nenhum caminho falha aberto — auth, validação e transição inválida negam |
| Duplicação por repetição (A22) | `Idempotency-Key` na criação; máquina de estados explícita de status |
| Log com dado pessoal (A09) | Log estruturado sem telefone cheio (só mascarado), sem token, sem conteúdo de mensagem (A11) |
| Sondagem silenciosa do repositório | Canary URL (A49) PLANTADA 12/12/2026: https://canarytokens.com/stuff/dz3ky1yfvrphspusi22g8asy6/index.html — alerta para victorduarterabelo@gmail.com (tipo URL, nunca credencial) |

## Itens N/A e por quê

- **A24 (container):** sem Docker neste projeto.
- **A27 (domínio próprio):** publicado em `github.io`; sem domínio próprio.
- **A29 (service worker):** sem PWA/service worker; nada é cacheado além do
  cache HTTP do host.
- **A31/A37 (migrations/RLS):** núcleo sem banco; a persistência de produção
  entra com RLS por tenant e gate no CI (roadmap em `docs/architecture.md`).
- **A33 (descompactação):** nenhum arquivo compactado é processado; importação
  é JSON com teto de tamanho e revalidação.
- **A48 (modelo de ML):** nenhum modelo é carregado.
- **B11 (upload):** sem upload de arquivo na API; importação JSON da demo é
  local, com teto de 2 MB e revalidação item a item.
- **B13/B27/B31 (pagamentos):** sem pagamento neste projeto.
- **B24/B25 (storage/realtime):** sem storage de arquivos nem canal realtime.

## Decisões registradas

- **Lembrete sem API paga:** link `wa.me` com mensagem pronta. O envio é de
  quem atende, pelo número do negócio — custo zero e nenhum dado de cliente
  passa por intermediário. A contrapartida (envio manual de um toque) é o
  desenho do produto, não uma limitação escondida.
- **Demonstração local:** estado no navegador prova o fluxo completo sem
  expor dado de ninguém; a API é o caminho SaaS testado.
- **Zero dependências:** elimina a maior superfície de cadeia de suprimentos
  (A36) ao custo de escrever o núcleo à mão — código pequeno e auditável.

## Auditoria 12/12 — passadas 3/4

- Reativação pela API checa conflito (409) igual à interface: double-booking
  não entra nem por cancelamento + reativação.
- Auth: tenant lido com `Object.hasOwn` (`__proto__`/`constructor` = 401),
  token precisa ser texto com pelo menos 32 caracteres e vir com o esquema
  `Bearer`; configuração inválida impede a subida.
- Idempotência serializada por tenant+chave antes da leitura do corpo, com
  fingerprint SHA-256 do corpo (reuso com outro corpo = 422), TTL de 24h e
  teto de chaves; rate limit e estado por tenant também têm teto/poda.
- Criação valida passado, expediente, término após o fechamento e status
  inicial ativo; lembrete só em agendamento ativo; janela de lembretes
  unificada em 48h.
- Tenant novo nasce vazio; a clínica fictícia só entra com `seedDemo`
  (`AGENDA_SEED_DEMO=1`), nunca misturada a dado real.
- Servidor estático de desenvolvimento serve só a allowlist da demonstração
  (dotfiles, `.git/` e `server/` fora), com ou sem `dist/`.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: web.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; ZAP baseline agendado; fuzz em CI; uptime horário Pages (A28); console silencioso A39 em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 5 | XSS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 6 | SSRF | N/A | superfície inexistente neste repo (backend/mcp) — nunca por improbabilidade |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 11 | Desserialização/upload/path traversal | N/A | superfície inexistente neste repo (backend/desktop/mcp) — nunca por improbabilidade |
| 12 | XXE/zip-slip | N/A | superfície inexistente neste repo (backend/desktop) — nunca por improbabilidade |
| 13 | Rate limit/custo/DoS | N/A | superfície inexistente neste repo (backend/ia/mcp) — nunca por improbabilidade |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | N/A | superfície inexistente neste repo (auth/backend/dados) — nunca por improbabilidade |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | N/A | superfície inexistente neste repo (backend/dados) — nunca por improbabilidade |
| 39 | Log forjado/ausente | N/A | superfície inexistente neste repo (auth/backend) — nunca por improbabilidade |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |
