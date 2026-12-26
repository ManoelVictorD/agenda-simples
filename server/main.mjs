/**
 * main.mjs — entrada da API. Tokens por tenant vêm de variável de
 * ambiente (baseline B5: segredo nunca no código):
 *   AGENDA_TOKENS='{"clinica-vitta":"<token>"}' PORT=8787 node server/main.mjs
 * Sem AGENDA_TOKENS o servidor não sobe — falhar fechado (A30).
 */
import { createAgendaServer, TOKEN_MINIMO } from "./api.mjs";

let tokens = {};
try {
  tokens = JSON.parse(process.env.AGENDA_TOKENS ?? "{}");
} catch {
  console.error("AGENDA_TOKENS não é JSON válido: nenhum tenant será aceito até corrigir.");
  tokens = {};
}
if (!tokens || typeof tokens !== "object" || Array.isArray(tokens) || Object.keys(tokens).length === 0) {
  console.error("AGENDA_TOKENS ausente ou inválido — defina os tokens por tenant (ver README).");
  process.exit(1);
}
for (const [tenant, token] of Object.entries(tokens)) {
  if (typeof token !== "string" || token.length < TOKEN_MINIMO) {
    console.error(`Token do tenant ${tenant} inválido: precisa ser texto com pelo menos ${TOKEN_MINIMO} caracteres.`);
    process.exit(1);
  }
}
const porta = Number(process.env.PORT || 8787);
const servidor = createAgendaServer({
  tokens,
  seedDemo: process.env.AGENDA_SEED_DEMO === "1",
  logger: (evento) => console.log(JSON.stringify(evento)),
});
const host = process.env.HOST || "127.0.0.1";
servidor.listen(porta, host, () => {
  console.log(`Agenda Viva API ouvindo na porta ${porta} (atrás de HTTPS em produção).`);
});
