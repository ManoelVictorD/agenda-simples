/**
 * serve.mjs — servidor estático mínimo (só para desenvolvimento local e
 * para o console-check). Serve SOMENTE os arquivos da demonstração
 * (allowlist), em 127.0.0.1: nunca o repositório inteiro — .git/, server/,
 * testes e dotfiles ficam fora, mesmo sem dist/ gerado.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { existsSync } from "node:fs";

const RAIZ = new URL("..", import.meta.url).pathname;
const TEM_DIST = existsSync(join(RAIZ, "dist", "index.html"));
const BASE = TEM_DIST ? join(RAIZ, "dist") : RAIZ;
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};
// Allowlist da demo (mesma lista do build). Sem dist/, "public/" é a raiz
// lógica do .well-known.
const ARQUIVOS = new Set(["index.html", "styles.css", "a11y-elevacao.css", "frame-buster.js", "favicon.svg"]);
function permitido(relativo) {
  const partes = relativo.split("/");
  if (partes.some((parte) => parte.startsWith(".") && parte !== ".well-known")) return false;
  if (ARQUIVOS.has(relativo)) return true;
  if (relativo.startsWith("src/") && (relativo.endsWith(".js") || relativo.endsWith(".mjs"))) return true;
  if (relativo === ".well-known/security.txt") return true;
  return false;
}

const porta = Number(process.argv[2] || 4173);
const servidor = createServer(async (req, res) => {
  try {
    const caminho = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const relativo = normalize(caminho === "/" ? "index.html" : caminho.replace(/^\/+/, ""))
      .split("\\").join("/");
    if (relativo.startsWith("..") || !permitido(relativo)) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    // Sem dist/, public/ e a raiz logica (build copia public/ para a
    // raiz de dist/): security.txt e a11y-elevacao.css moram la.
    const arquivo = !TEM_DIST && (relativo === ".well-known/security.txt" || relativo === "a11y-elevacao.css")
      ? join(BASE, "public", relativo)
      : join(BASE, relativo);
    const conteudo = await readFile(arquivo);
    res.writeHead(200, { "content-type": TIPOS[extname(arquivo)] ?? "application/octet-stream" });
    res.end(conteudo);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});

servidor.listen(porta, "127.0.0.1", () => {
  console.log(`agenda-simples em http://127.0.0.1:${porta}/`);
});
