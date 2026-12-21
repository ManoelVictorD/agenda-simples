# Produto: Agenda Viva

Agenda Viva: agendamento multi-profissional para clínicas e salões com lembrete anti-falta pelo WhatsApp (mensagem pronta, sem custo por envio), confirmação, lista de espera com encaixe e indicadores de ocupação e faltas. Demo local + API SaaS multi-tenant, em pt-BR.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## Produto, persona e métricas (ESP-01)

Jobs-to-be-done (JTBD): quando a recepção abre o dia, quer saber quem ainda não confirmou, chamar quem espera pelo horário que vagou e enxergar a receita em risco, para o profissional não ficar parado com horário vago.

Métrica North Star: horários confirmados ou reocupados por encaixe da lista de espera por semana de agenda. Definição registrada neste documento; a demonstração não coleta telemetria, então nenhum valor é afirmado sem medição do próprio negócio.

Métrica de guarda: nenhum cliente cai em horário já ocupado do mesmo profissional e nenhum lembrete custa por envio.

## Árvore de oportunidade e solução (ESP-01, baseline A131)

Método de Teresa Torres (Product Talk): resultado mensurável no topo, oportunidades do cliente no meio, soluções comparadas embaixo e teste de suposição antes de construir a próxima evolução.

Resultado: aumentar os horários confirmados ou reocupados por semana, que é a North Star acima, sem elevar o custo por lembrete acima de zero na rota adotada.

Oportunidades derivadas da dor documentada no README:

- A falta sem aviso só aparece quando o horário já vagou, tarde demais para chamar a lista de espera.
- A recepção não tem uma fila única de quem falta confirmar nas próximas 48 horas, com a mensagem pronta.
- O cancelamento não vira encaixe sozinho: ninguém cruza data, profissional e duração com quem espera.
- O dono não enxerga receita prevista, receita em risco e perda com faltas no mesmo lugar da agenda.

Soluções comparadas:

| Solução | Como ataca a oportunidade | Custo e risco | Decisão |
|---|---|---|---|
| Lembrete por link wa.me com mensagem pronta e um toque da recepção | Fila de não confirmados, pedido de SIM ou NÃO e registro do envio, sem API paga | Exige o toque humano e não lê a resposta sozinho | Adotada: resolve a dor sem custo por mensagem, que é a promessa central do produto |
| API oficial de mensagens com disparo e leitura automática da resposta | Confirmação sem toque da recepção | Custo por conversa, número dedicado, aprovação de modelo e dependência de terceiro | Descartada nesta etapa: quebra a promessa de custo zero por envio antes de provar que o toque humano é o gargalo |
| Planilha de faltas e telefonema manual da recepção | Registro posterior da falta | Não previne, não cruza lista de espera e depende de memória | Descartada: é o estado atual que gera a dor, não uma solução |
| Página pública de autoagendamento por tenant | Cliente marca sozinho nos horários livres | Expõe agenda, pede regra antifraude e não ataca a falta de quem já marcou | Adiada e registrada no roadmap: ataca aquisição, não a falta |

Teste de suposição da próxima evolução (confirmação automática da resposta SIM ou NÃO, hoje no roadmap): hipótese declarada de que a recepção deixa de registrar a confirmação em parte relevante dos casos mesmo após o cliente responder. Método barato antes de construir: durante duas semanas de uso real, contar lembretes enviados, respostas recebidas e registros feitos na agenda. Limiar declarado antes, como hipótese e não como fato: só construir a leitura automática se mais de 1 em cada 5 respostas ficar sem registro no mesmo dia. Abaixo disso, o toque humano não é o gargalo e a evolução perde para a página de autoagendamento.

## Classificação de Kano das funcionalidades (ESP-01, baseline A158)

Método de Kano e outros (1984): cada funcionalidade é classificada pelo efeito assimétrico de presença e ausência sobre a satisfação. Origem desta classificação: hipótese registrada com evidência do uso documentado no README, sem amostra de clientes; por isso nenhum coeficiente de satisfação ou de insatisfação é afirmado. Quando houver amostra, aplica-se o par de perguntas funcional e disfuncional e registram-se os coeficientes.

| Funcionalidade | Situação | Classe | Justificativa |
|---|---|---|---|
| Bloqueio de conflito do mesmo profissional | Existente | Obrigatória | Dois clientes no mesmo horário destroem a confiança na agenda; a presença não encanta, a ausência reprova |
| Agenda do dia por profissional com expediente e duração | Existente | Obrigatória | É o objeto mínimo do produto; sem ela não há o que confirmar |
| Lembrete anti-falta sem custo por envio | Existente | Desempenho | Quanto mais lembretes certos a recepção envia, menos falta; satisfação cresce com a cobertura da fila |
| Lista de espera com encaixe sugerido e mensagem pronta | Existente | Atrativa | O cliente do produto espera agenda e lembrete; recuperar o horário cancelado sem esforço surpreende |
| Indicadores de ocupação, receita em risco e taxa de falta | Existente | Desempenho | Mais clareza de número, mais decisão boa; valor proporcional à leitura semanal |
| Exportação e importação em JSON com revalidação | Existente | Obrigatória | Dado do negócio preso no produto é inaceitável para clínica e salão, mesmo que raramente usado |
| Página pública de autoagendamento | Candidata | Atrativa | Encanta quem quer marcar fora do horário comercial, mas a ausência não gera reclamação de quem já usa a agenda |
| Confirmação automática da resposta SIM ou NÃO | Candidata | Desempenho | Vale na proporção do retrabalho que elimina; entra só se o teste de suposição acima passar do limiar |
| Relatórios mensais de ocupação e receita recuperada | Candidata | Desempenho | Ajuda o fechamento do mês; não substitui o indicador do dia |
| Tema visual personalizado por tenant | Candidata | Indiferente | Não muda falta, ocupação nem receita; fora do plano sem justificativa registrada |
| Disparo em massa promocional para toda a base | Candidata | Reversa | Transforma lembrete de compromisso em spam, arrisca bloqueio do número e fere a confiança; fora sem justificativa registrada |

Regra de decisão: funcionalidade obrigatória incompleta reprova o lançamento, mesmo com atrativas prontas. Indiferente e reversa não entram sem justificativa registrada neste documento.
