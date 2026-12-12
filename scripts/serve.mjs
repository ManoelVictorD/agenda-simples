/**
 * serve.mjs — servidor estático mínimo (só para desenvolvimento local e
 * para o console-check). Serve dist/ (ou a raiz, se dist/ não existir)
 * em 127.0.0.1, sem log de dados e sem nada além de arquivos estáticos.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { existsSync } from "node:fs";

const RAIZ = new URL("..", import.meta.url).pathname;
const BASE = existsSync(join(RAIZ, "dist", "index.html")) ? join(RAIZ, "dist") : RAIZ;
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const porta = Number(process.argv[2] || 4173);
const servidor = createServer(async (req, res) => {
  try {
    const caminho = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    if (caminho.includes("..")) {
      res.writeHead(400);
      res.end("bad request");
      return;
    }
    const arquivo = join(BASE, caminho === "/" ? "index.html" : caminho);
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
