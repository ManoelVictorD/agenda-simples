# SLO da Agenda Viva

Serviço medido: a demonstração pública no GitHub Pages
(https://manoelvictord.github.io/agenda-simples/) e, quando auto-hospedado,
o servidor em `server/` que atende a agenda multi-profissional.

## Alvos (SLO)

- **Disponibilidade da demonstração: 99,5%** das verificações horárias
  do workflow `uptime.yml` (GET na página publicada, HTTP 200 e conteúdo
  esperado) em janela móvel de 30 dias.
- **Latência da página publicada:** p95 de até 2 s na mesma verificação
  horária (o teto duro da sonda é 15 s; passar disso conta como falha).
- **Correção do agendamento:** conflito de horário do mesmo profissional
  é invariante, não meta estatística. Qualquer agendamento duplo aceito
  é incidente, fora do orçamento abaixo.

## Error budget

99,5% em 30 dias de sondas horárias (cerca de 744 verificações) dão um
error budget de 0,5%, ou seja, no máximo 3 verificações falhas no mês
(cerca de 3,6 h de indisponibilidade). Queima de metade do orçamento em
7 dias congela publicação de funcionalidade nova até a causa ser corrigida
e a suíte ficar verde no commit publicado. Orçamento estourado: só entra
correção de confiabilidade, e a publicação volta pelo procedimento de
ROLLBACK de `docs/ROLLBACK.md` (reverter para a release anterior boa,
republicar o Pages e conferir a agenda abrindo com console limpo).

## Medição e revisão

A fonte da medição é o histórico do workflow `uptime.yml`; mês sem
sonda rodando é mês sem SLO comprovado, nunca mês cumprido por silêncio.
Alvo e orçamento são revistos a cada release maior e quando a agenda
passar a rodar hospedada para clientes reais, porque aí a sonda horária
deixa de bastar e a janela passa a ser medida por minuto.

## Quando a Agenda Viva chama uma pessoa (2026-12-26)

Clínica e salão vivem de horário: o chamado humano aqui nasce quando
a página pública ou a API auto-hospedada param de aceitar agendamento,
ou quando um conflito de horário do mesmo profissional passa, porque
o impacto é paciente e cliente chegando ao mesmo tempo. Urgente,
acionável e visível precisam coexistir: queda confirmada em duas
verificações seguidas, ou agendamento duplo aceito, com rollback ou
correção identificados. Lentidão isolada da demonstração, falha única
de uptime que se recupera sozinha e aviso de dependência nova ficam
na issue e no orçamento de erro, sem acordar ninguém. Repetir o mesmo
alerta para a mesma causa já em tratamento também não chama: quem já
está agindo não precisa ser chamado de novo.
