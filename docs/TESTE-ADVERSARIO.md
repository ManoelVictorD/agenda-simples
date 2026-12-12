# Teste Adversário — Agenda Viva (antes da publicação)

Vetores tentados contra a demonstração e a API, com o resultado:

| Vetor | Resultado |
|---|---|
| XSS por nome de cliente (`<script>` na importação JSON e no formulário) | Bloqueado: escape em toda renderização + CSP sem `unsafe-inline`; item hostil é sanitizado na importação (teste automatizado) |
| JSON de importação quebrado, gigante ou com tipos errados | Bloqueado: teto de 2 MB, revalidação item a item, inválido descartado sem quebrar |
| Acesso à API sem token, com token errado e tenant inventado | Negado com 401 em todos os casos (fail-closed) |
| Tenant A lendo a agenda do tenant B | Isolamento provado em teste automatizado |
| Criar dois agendamentos no mesmo horário (corrida/duplicação) | Conflito retorna 409; repetição com a mesma `Idempotency-Key` devolve a resposta original sem duplicar |
| Transição de status proibida (concluído → cancelado) | Negada com 422 pela máquina de estados |
| Payload gigante / JSON quebrado na API | 413 / 400 com erro genérico + ID de referência, sem stack trace |
| Telefone inválido gerando link quebrado | Validação rejeita; link só é gerado com número normalizado |
| Reativar cancelado sobre horário já ocupado | Bloqueado por checagem de conflito na reativação |
| Enumeração de rotas e erro verboso | 404 genérico com referência; nenhum detalhe interno na resposta |

Nenhum vetor burlado sem correção. Os vetores acima viraram testes
automatizados em `tests/` e rodam em todo CI.
