/**
 * console-check.mjs — verificação A39 (console totalmente silencioso).
 *
 * Abre o site no Chromium headless via CDP (Chrome DevTools Protocol),
 * com o WebSocket embutido do Node, e captura TODA mensagem do console
 * (log, info, warning, error), exceção não tratada e falha de rede —
 * no carregamento E na interação básica: navegar pelas 5 abas, responder
 * um agendamento, criar um novo e entrar na lista de espera.
 * Sai com código 1 e a lista completa se houver qualquer mensagem.
 *
 * Uso:
 *   node scripts/console-check.mjs [url] [timeoutMs]
 *   CHROMIUM_EXECUTABLE=/caminho/do/chrome node scripts/console-check.mjs <url>
 *
 * Sem dependência externa: usa o binário do sistema ou o
 * chromium_headless_shell do cache do Playwright.
 */
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

function encontrarChromium() {
  const candidatos = [];
  if (process.env.CHROMIUM_EXECUTABLE) candidatos.push(process.env.CHROMIUM_EXECUTABLE);
  try {
    const cache = join(homedir(), ".cache", "ms-playwright");
    for (const entrada of readdirSync(cache)) {
      if (entrada.startsWith("chromium_headless_shell-")) {
        candidatos.push(join(cache, entrada, "chrome-headless-shell-linux64", "chrome-headless-shell"));
      }
      if (entrada.startsWith("chromium-")) {
        candidatos.push(join(cache, entrada, "chrome-linux", "chrome"));
      }
    }
  } catch {
    // sem cache — tenta os binários do sistema
  }
  for (const p of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
    candidatos.push(p);
  }
  return candidatos.find((p) => p && existsSync(p)) ?? null;
}

const url = process.argv[2] ?? "http://127.0.0.1:43211/";
const timeoutMs = Number(process.argv[3] || 45000);
const ehLocal = (() => {
  try {
    const h = new URL(url).hostname;
    return h === "127.0.0.1" || h === "localhost";
  } catch {
    return false;
  }
})();
// Portas únicas por execução: nunca colidir com outro builder nem com
// um resto de execução anterior. Só valem para URL local.
const portaServidor = String(43200 + Math.floor(Math.random() * 90));
const portaDebug = 9400 + Math.floor(Math.random() * 90);
const urlEfetiva = new URL(url);
if (ehLocal) urlEfetiva.port = portaServidor;
const urlFinal = urlEfetiva.toString();
const executavel = encontrarChromium();
if (!executavel) {
  console.error("FALHOU: nenhum binário Chromium/Chrome encontrado. Defina CHROMIUM_EXECUTABLE.");
  process.exit(2);
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let servidor = null;
async function garantirServidor() {
  if (!ehLocal) return; // URL remota: nada a subir localmente
  // O servidor sempre sobe nesta execução, na porta única — nunca reusa
  // um servidor alheio que esteja ouvindo na porta padrão.
  servidor = spawn(process.execPath, ["scripts/serve.mjs", portaServidor], {
    cwd: new URL("..", import.meta.url).pathname,
    stdio: "ignore",
  });
  for (let i = 0; i < 30; i++) {
    try {
      const resposta = await fetch(urlFinal, { signal: AbortSignal.timeout(1000) });
      if (resposta.ok) return;
    } catch {
      await esperar(500);
    }
  }
  throw new Error("servidor local não subiu");
}

const achados = [];
const vistos = new Set();
function registrar(origem, texto) {
  const chave = `${origem}|${texto}`;
  if (vistos.has(chave)) return;
  vistos.add(chave);
  achados.push(`[${origem}] ${texto}`);
}

let chrome = null;
let ws = null;
let codigoSaida = 0;
try {
  await garantirServidor();
  chrome = spawn(executavel, [
    "--headless",
    "--disable-gpu",
    "--no-sandbox",
    `--remote-debugging-port=${portaDebug}`,
    "--remote-debugging-address=127.0.0.1",
    urlFinal,
  ], { stdio: "ignore" });

  let alvo = null;
  for (let i = 0; i < 60; i++) {
    try {
      const lista = await (await fetch(`http://127.0.0.1:${portaDebug}/json/list`, { signal: AbortSignal.timeout(1000) })).json();
      alvo = lista.find((t) => t.type === "page");
      if (alvo) break;
    } catch {
      await esperar(500);
    }
  }
  if (!alvo) throw new Error("não foi possível obter o alvo CDP do Chromium");
  if (!alvo.url.startsWith(urlFinal.replace(/\/$/, ""))) {
    throw new Error(`alvo CDP inesperado: ${alvo.url} (esperado ${urlFinal})`);
  }

  ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error("WebSocket CDP falhou"));
    setTimeout(() => reject(new Error("timeout ao conectar no CDP")), 10000);
  });

  let proximoId = 1;
  const pendentes = new Map();
  ws.onmessage = (evento) => {
    const msg = JSON.parse(evento.data);
    if (msg.id && pendentes.has(msg.id)) {
      pendentes.get(msg.id)(msg);
      pendentes.delete(msg.id);
      return;
    }
    if (msg.method === "Runtime.consoleAPICalled") {
      const texto = msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(" ");
      registrar(`console.${msg.params.type}`, texto);
    }
    if (msg.method === "Runtime.exceptionThrown") {
      registrar("exception", msg.params.exceptionDetails?.text ?? JSON.stringify(msg.params.exceptionDetails?.exception?.description ?? msg.params));
    }
    if (msg.method === "Log.entryAdded") {
      const entrada = msg.params.entry;
      if (entrada.level === "error" || entrada.level === "warning") {
        registrar(`log.${entrada.level}`, `${entrada.source}: ${entrada.text} ${entrada.url ?? ""}`);
      }
    }
    if (msg.method === "Network.loadingFailed") {
      registrar("network", `falha ao carregar: ${msg.params.errorText}`);
    }
  };

  function enviar(metodo, params = {}) {
    const id = proximoId++;
    return new Promise((resolve, reject) => {
      pendentes.set(id, (msg) => (msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)));
      ws.send(JSON.stringify({ id, method: metodo, params }));
      setTimeout(() => reject(new Error(`timeout CDP em ${metodo}`)), 15000);
    });
  }
  async function avaliar(expressao) {
    const r = await enviar("Runtime.evaluate", { expression: expressao, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`exceção ao avaliar: ${JSON.stringify(r.exceptionDetails)}`);
    return r.result?.value;
  }

  await enviar("Runtime.enable");
  await enviar("Page.enable");
  await enviar("Log.enable");
  await enviar("Network.enable");

  // O app renderizou? (a grade de profissionais é montada por JS)
  let cartoes = 0;
  for (let i = 0; i < Math.max(1, Math.floor(timeoutMs / 500)); i++) {
    cartoes = await avaliar("document.querySelectorAll('#lista-agendamentos .cartao').length");
    if (cartoes >= 8) break;
    await esperar(500);
  }
  if (cartoes < 8) throw new Error(`agenda incompleta no DOM: ${cartoes} cartões`);
  const titulo = await avaliar("document.querySelector('h1').textContent");
  if (!titulo) throw new Error("h1 vazio");

  // Interação básica: navegar pelas 6 abas.
  await avaliar(`(async () => { [...document.querySelectorAll('.aba')].forEach(b => b.click()); await new Promise(r => setTimeout(r, 300)); return 'abas ok'; })()`);
  // Confirmar um agendamento na agenda.
  await avaliar(`document.querySelector('[data-aba="agenda"]').click(); document.querySelector('[data-acao="confirmar"]').click(); 'confirmar ok'`);
  // Criar um agendamento novo pelo formulário.
  await avaliar(`document.querySelector('[data-aba="novo"]').click();
    document.querySelector('#form-novo input[name=client]').value = 'Cliente do Teste';
    document.querySelector('#form-novo input[name=phone]').value = '11987650009';
    document.querySelector('#form-novo').requestSubmit(); 'novo ok'`);
  await esperar(300);
  const sucesso = await avaliar("!document.querySelector('#novo-sucesso').hidden");
  if (!sucesso) throw new Error("agendamento novo não confirmou sucesso");
  // Entrar na lista de espera.
  await avaliar(`document.querySelector('[data-aba="espera"]').click();
    document.querySelector('#form-espera input[name=client]').value = 'Espera do Teste';
    document.querySelector('#form-espera input[name=phone]').value = '11987650008';
    document.querySelector('#form-espera').requestSubmit(); 'espera ok'`);
  await esperar(300);
  const naEspera = await avaliar("document.querySelector('#lista-espera').textContent.includes('Espera do Teste')");
  if (!naEspera) throw new Error("cliente não entrou na lista de espera");
  await avaliar(`document.querySelector('[data-aba="indicadores"]').click(); 'indicadores ok'`);
  const barras = await avaliar("document.querySelectorAll('.dia-barra').length");
  if (barras !== 7) throw new Error(`gráfico da semana incompleto: ${barras} dias`);
  await esperar(500);
} catch (erro) {
  console.error(`console-check: ${erro.message}`);
  if (achados.length === 0) codigoSaida = 2;
} finally {
  try {
    if (ws) ws.close();
  } catch {
    // fechar o socket é melhor esforço
  }
  if (chrome) chrome.kill();
  if (servidor) servidor.kill();
}

if (achados.length > 0) {
  console.error(`CONSOLE NÃO SILENCIOSO (${achados.length} ${achados.length === 1 ? "mensagem" : "mensagens"}):`);
  for (const achado of achados) console.error(`- ${JSON.stringify(achado)}`);
  codigoSaida = 1;
} else if (codigoSaida === 0) {
  console.log(`console silencioso: 0 mensagens (carregamento + 6 abas + confirmar + novo agendamento + lista de espera + indicadores)`);
}
process.exit(codigoSaida);
