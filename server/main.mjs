/**
 * main.mjs — entrada da API. Tokens por tenant vêm de variável de
 * ambiente (baseline B5: segredo nunca no código):
 *   AGENDA_TOKENS='{"clinica-vitta":"<token>"}' PORT=8787 node server/main.mjs
 * Sem AGENDA_TOKENS o servidor não sobe — falhar fechado (A30).
 */
import { createAgendaServer } from "./api.mjs";

let tokens = {};
try {
  tokens = JSON.parse(process.env.AGENDA_TOKENS ?? "{}");
} catch {
  tokens = {};
}
if (!tokens || typeof tokens !== "object" || Object.keys(tokens).length === 0) {
  console.error("AGENDA_TOKENS ausente ou inválido — defina os tokens por tenant (ver README).");
  process.exit(1);
}
const porta = Number(process.env.PORT || 8787);
const servidor = createAgendaServer({
  tokens,
  logger: (evento) => console.log(JSON.stringify(evento)),
});
servidor.listen(porta, () => {
  console.log(`Agenda Viva API ouvindo na porta ${porta} (atrás de HTTPS em produção).`);
});
