# Agenda Viva

**Agendamento multi-profissional para clínicas e salões, com lembrete anti-falta pelo WhatsApp — mensagem pronta, sem custo por envio.**

Clínica e salão perdem dinheiro toda semana com falta sem aviso: o horário fica vago, o profissional parado e ninguém da lista de espera é chamado a tempo. A Agenda Viva ataca exatamente essa dor: quem ainda não confirmou entra na fila de lembretes, a recepção envia a mensagem pronta com um toque (link `wa.me`, sem API paga e sem cobrança por mensagem), a confirmação muda o status na hora e, quando alguém cancela, a agenda sugere quem da lista de espera cabe naquele horário — com a mensagem de encaixe já escrita.

**Demonstração ao vivo:** https://manoelvictord.github.io/agenda-simples/

## Captura de tela

![Captura de tela da interface do projeto](tests/visual-baselines/desktop.png)

## O que faz

- **Agenda do dia multi-profissional** — coluna por profissional, expediente configurável, serviços com duração e preço.
- **Bloqueio de conflito** — dois clientes nunca caem no mesmo horário do mesmo profissional; horário ocupado nem aparece como opção.
- **Lembrete anti-falta sem custo** — fila de quem não confirmou nas próximas 48 horas, mensagem pronta no WhatsApp pedindo SIM/NÃO, registro de lembrete enviado.
- **Confirmação e estados** — agendado → confirmado → concluído, com falta e cancelamento registrados (máquina de estados explícita).
- **Lista de espera com encaixe** — ao cancelar, a agenda cruza data, profissional e duração e sugere quem chamar, com mensagem pronta.
- **Indicadores** — ocupação do dia, receita prevista, receita em risco sem confirmação, perda com faltas, taxa de falta histórica e ocupação dos próximos 7 dias.
- **Dados do negócio** — exportação e importação em JSON com revalidação item a item; na demonstração, tudo fica no navegador de quem usa.

## Como rodar a demonstração

Requer Node.js 24.24.0 ou mais novo (versão com o patch de segurança vigente).

```bash
npm ci
npm test          # 49 testes (domínio, API, segurança estática)
npm run build     # gera dist/ validado
npm start         # serve a demonstração localmente
```

## API SaaS (back-end)

O núcleo multi-tenant está em `server/` (Node puro, zero dependências), com a mesma lógica de domínio da demonstração validando tudo no servidor:

```bash
AGENDA_TOKENS='{"clinica-vitta":"<token-longo-do-tenant>"}' PORT=8787 npm run api
```

| Rota | O que faz |
|---|---|
| `GET /health` | saúde do serviço |
| `GET /api/professionals` | profissionais, serviços e expediente do tenant |
| `POST /api/professionals` | cadastra profissional do tenant (`name`, `role?`, `color?` #RRGGBB; 409 se o nome já existe) |
| `POST /api/services` | cadastra serviço do tenant (`name`, `minutes` 5–480, `price?`; 409 se o nome já existe) |
| `GET /api/appointments?date=AAAA-MM-DD` | agenda do dia + indicadores |
| `POST /api/appointments` | cria agendamento (409 em conflito; `Idempotency-Key` evita duplicar) e devolve o link de lembrete |
| `PATCH /api/appointments/:id` | muda status (`confirmado`, `cancelado`, `faltou`, `concluido`, `lembrete_enviado`); ao cancelar, devolve encaixes sugeridos da lista de espera |
| `POST /api/waitlist` | entra na lista de espera |
| `GET /api/reminders/due` | fila de lembretes devidos, com mensagem e link prontos |
| `GET /api/stats?date=AAAA-MM-DD` | indicadores do dia e taxa de falta histórica |

Autenticação por token Bearer por tenant (`X-Tenant-Id` + `Authorization`), isolamento total entre tenants, limite de payload, rate limiting, timeouts, erro genérico com ID de referência e log sem dado pessoal. Sem `AGENDA_TOKENS` o servidor não sobe — falha fechado. Em produção, a API roda atrás de HTTPS com o estado persistido em banco com isolamento por tenant (ver `docs/architecture.md`).

## Arquitetura

- `src/lib/` — lógica pura de domínio (validação, agenda, lembrete, estado), partilhada entre demonstração, testes e API.
- `src/app.js` + `index.html` + `styles.css` — interface da demonstração, sem framework e sem dependência externa.
- `server/` — API SaaS multi-tenant testada.
- `tests/` — testes de domínio, API e verificações estáticas de segurança.
- `docs/architecture.md` — desenho, decisões e caminho de produção.

## Privacidade e LGPD

Na demonstração, nenhum dado sai do navegador: a agenda fica cifrada no armazenamento local (AES-GCM, chave não-extraível no aparelho) e os nomes/telefones exibidos são fictícios. O lembrete abre o WhatsApp de quem atende com a mensagem pronta — nenhum dado passa por servidor deste projeto e não há custo por mensagem. Na API, telefone nunca vai para log (só mascarado) e cada tenant só enxerga a própria agenda.

## Segurança

- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/stuff/dz3ky1yfvrphspusi22g8asy6/index.html — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento. Nunca acesse a URL plantada.

- CSP restritiva, frame-buster, `security.txt` e console do navegador totalmente silencioso, verificado em navegador real no CI.
- CI com Gitleaks (histórico completo + trava de configuração), TruffleHog com verificação de validade, Semgrep, CodeQL `security-extended`, Trivy, OWASP ZAP contra o site publicado, OSSF Scorecard, Socket, dependency review, SBOM e lockfile de Actions com transitivas.
- Actions fixadas por SHA, permissões mínimas por job, Dependabot com alertas e atualizações de segurança, secret scanning com push protection, branch protection e reporte privado de vulnerabilidades.
- Como reportar uma falha: ver [SECURITY.md](SECURITY.md). Modelo de ameaças: [THREAT-MODEL.md](THREAT-MODEL.md).

## Próximos passos / Roadmap

- Persistência da API em PostgreSQL com isolamento por tenant (RLS) e trilha de auditoria.
- Página pública de autoagendamento por tenant, com os horários livres em tempo real.
- Confirmação automática: leitura da resposta SIM/NÃO e baixa do status sem toque da recepção.
- Relatórios mensais de ocupação, faltas e receita recuperada pela lista de espera.

## Licença

MIT — ver [LICENSE](LICENSE). Feito por Manoel Victor Duarte.


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm start
npm run api
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
