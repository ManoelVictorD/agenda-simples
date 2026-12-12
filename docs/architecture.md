# Arquitetura — Agenda Viva

## Desenho

```
Demonstração (GitHub Pages)          API SaaS (server/)
index.html + styles.css              Node puro, zero dependências
src/app.js  ──┐                      server/api.mjs ──┐
              ├── src/lib/ (domínio puro, partilhado) ┤
tests/ ───────┘   validate · schedule · reminder      └── estado por tenant
                  seed · store                        (memória neste núcleo)
```

A regra de negócio mora uma vez só, em `src/lib/`, sem DOM e sem rede:
validação de entrada, conflito de horário, horários livres, lista de
espera, lembretes devidos, indicadores e máquina de estados. A
demonstração, os testes e a API consomem exatamente o mesmo código — o
que é testado é o que roda.

## Decisões

- **Lembrete por link `wa.me`:** mensagem pronta, envio de quem atende,
  custo zero, nenhum intermediário com dado de cliente. É o diferencial
  de custo do produto para clínica e salão pequenos.
- **Multi-tenant por isolamento de estado + token por tenant:** cada
  negócio só enxerga a própria agenda; autenticação comparada em tempo
  constante; sem token configurado, o servidor não sobe.
- **Zero dependências npm:** superfície de cadeia de suprimentos mínima;
  `npm audit`, Socket e Trivy provam isso a cada execução do CI.
- **Estado da demonstração no navegador:** fluxo completo testável sem
  conta e sem expor dado; exportação/importação JSON com revalidação.

## Caminho de produção

1. Persistência em PostgreSQL com RLS por tenant (uma política por
   operação), trilha de auditoria de transições e backup com PITR.
2. HTTPS na borda com HSTS; tokens por tenant com rotação e escopo mínimo.
3. Página pública de autoagendamento por tenant sobre os horários livres.
4. Leitura da resposta SIM/NÃO para baixa automática da confirmação.
5. Relatórios mensais: ocupação, faltas e receita recuperada por encaixe.

## Qualidade

49 testes (`node:test`, sem dependência): domínio, API de ponta a ponta
(autenticação, conflito, idempotência, isolamento entre tenants, limites)
e verificações estáticas de segurança. Console do navegador silencioso
verificado em Chromium real, local e no CI. Build da demonstração valida
CSP, ausência de URL em claro e `security.txt` antes de publicar.
