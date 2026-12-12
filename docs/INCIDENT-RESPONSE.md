# Plano de Resposta a Incidente — Agenda Viva

1. **Quem age:** o mantenedor (Manoel Victor Duarte), acionado pelo reporte
   privado do GitHub, pelo `security.txt` ou por alerta do CI/monitoramento.
2. **Conter:** revogar o token do tenant afetado (trocar `AGENDA_TOKENS`),
   tirar a API do ar se houver vazamento ativo e preservar logs com o ID de
   referência das respostas afetadas.
3. **Prazo:** falha crítica com dado pessoal — contenção imediata e correção
   em até 24 horas, com nova verificação completa antes de republicar.
4. **Comunicar:** tenant afetado avisado com o que aconteceu, que dado foi
   atingido e o que foi feito; se houver dado pessoal de clientes do
   tenant, apoiar a comunicação à ANPD e aos titulares (LGPD art. 48).
5. **Registrar:** post-mortem curto no repositório (causa, impacto,
   correção, controle novo na baseline/CI para não repetir).
