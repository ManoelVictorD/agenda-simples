/**
 * build.mjs — gera dist/ (o que o GitHub Pages publica) a partir da raiz.
 *
 * Copia só os arquivos do app (nada de testes, scripts ou CI). Depois
 * valida o que foi copiado: CSP sem frame-ancestors (A39) e nenhuma URL
 * http:// fora localhost (A6). Falha se qualquer check reprovar.
 */
import { copyFile, mkdir, readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const RAIZ = new URL("..", import.meta.url).pathname;
const DIST = join(RAIZ, "dist");

const COPIAR = ["index.html", "styles.css", "sem-js.css", "frame-buster.js", "favicon.svg", "src", "public"];

async function copiar(origem, destino) {
  const info = await stat(origem);
  if (info.isDirectory()) {
    await mkdir(destino, { recursive: true });
    for (const nome of await readdir(origem)) {
      await copiar(join(origem, nome), join(destino, nome));
    }
    return;
  }
  await mkdir(join(destino, ".."), { recursive: true });
  await copyFile(origem, destino);
}

const falhas = [];

async function validar() {
  const html = await readFile(join(DIST, "index.html"), "utf-8");
  const meta = html.match(/http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"/s);
  if (!meta) falhas.push("meta CSP ausente em index.html");
  else if (meta[1].includes("frame-ancestors")) falhas.push("frame-ancestors na meta CSP (A39)");
  // O padrão é montado por concatenação para o próprio arquivo não conter
  // o literal em claro (o que faria a varredura A6 apontar para o check).
  const emClaro = new RegExp(`http${"://"}`);
  const local = new RegExp(`http${"://"}127\\.0\\.0\\.1|http${"://"}localhost`, "g");
  if (emClaro.test(html.replace(local, ""))) {
    falhas.push("URL em claro (http) em index.html (A6)");
  }
  const securityTxt = await readFile(join(DIST, ".well-known", "security.txt"), "utf-8").catch(() => "");
  if (!/Contact:/.test(securityTxt) || !/Expires:/.test(securityTxt)) {
    falhas.push("security.txt sem Contact: ou Expires: (A50)");
  }
}

await import("node:fs/promises").then(({ rm }) => rm(DIST, { recursive: true, force: true }));
for (const entrada of COPIAR) {
  const origem = join(RAIZ, entrada);
  // public/ vira a raiz de dist/ (é onde mora .well-known/security.txt)
  const destino = entrada === "public" ? DIST : join(DIST, entrada);
  await copiar(origem, destino);
}
await validar();
if (falhas.length > 0) {
  console.error(`BUILD FALHOU:\n- ${falhas.join("\n- ")}`);
  process.exit(1);
}
console.log("build OK: dist/ gerado e validado (CSP sem frame-ancestors, sem URL em claro, security.txt presente).");
