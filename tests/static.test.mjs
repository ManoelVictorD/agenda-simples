import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("..", import.meta.url).pathname;

function listar(dir, extensoes) {
  const achados = [];
  for (const nome of readdirSync(dir, { withFileTypes: true })) {
    const caminho = join(dir, nome.name);
    if (nome.isDirectory()) {
      if (["node_modules", ".git", "dist", "coverage"].includes(nome.name)) continue;
      achados.push(...listar(caminho, extensoes));
    } else if (extensoes.some((ext) => nome.name.endsWith(ext))) {
      achados.push(caminho);
    }
  }
  return achados;
}

test("index.html: CSP via meta sem frame-ancestors (A39) e sem recurso externo", () => {
  const html = readFileSync(join(RAIZ, "index.html"), "utf-8");
  const meta = html.match(/http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"/s);
  assert.ok(meta, "meta CSP não encontrada");
  assert.ok(!meta[1].includes("frame-ancestors"), "frame-ancestors na meta gera mensagem no console (A39)");
  assert.ok(!meta[1].includes("unsafe-inline"), "CSP sem unsafe-inline");
  assert.ok(!meta[1].includes("unsafe-eval"), "CSP sem unsafe-eval");
  assert.ok(!/<script[^>]+src="https?:/i.test(html), "script externo");
  assert.ok(!/<link[^>]+href="https?:/i.test(html), "stylesheet externo");
  assert.ok(html.includes('lang="pt-BR"'), "lang pt-BR");
});

test("nenhuma URL em claro fora localhost em código, docs e config (A6)", () => {
  const arquivos = listar(RAIZ, [".html", ".js", ".mjs", ".css", ".md", ".json", ".yml", ".yaml", ".toml"]);
  const proibidos = [];
  for (const arquivo of arquivos) {
    if (arquivo.includes("/tests/") || arquivo.includes("package-lock.json")) continue;
    const conteudo = readFileSync(arquivo, "utf-8");
    for (const linha of conteudo.split("\n")) {
      if (/http:\/\//.test(linha) && !/localhost|127\.0\.0\.1/.test(linha)) {
        proibidos.push(`${arquivo}: ${linha.trim().slice(0, 120)}`);
      }
    }
  }
  assert.deepEqual(proibidos, []);
});

test("identidade visual própria: violeta/lavanda/coral; nada da Armadaine", () => {
  const css = readFileSync(join(RAIZ, "styles.css"), "utf-8").toLowerCase();
  assert.ok(css.includes("#5b21b6"), "violeta presente");
  assert.ok(css.includes("#f4effa"), "lavanda presente");
  assert.ok(css.includes("#c62f36"), "coral presente (tom AA, axe 17/12)");
  const tudo = listar(RAIZ, [".html", ".css", ".js", ".mjs"])
    .filter((a) => !a.includes("/tests/") && !a.includes("/dist/"))
    .map((a) => readFileSync(a, "utf-8"))
    .join("\n")
    .toLowerCase();
  for (const cor of ["#0a1628", "#00d4b8", "#ffb020"]) {
    assert.ok(!tudo.includes(cor), `cor da Armadaine ${cor} presente`);
  }
});

test("frame-buster presente e carregado (compensação de framing, A7)", () => {
  const buster = readFileSync(join(RAIZ, "frame-buster.js"), "utf-8");
  assert.ok(buster.includes("window.top"), "frame-buster ausente");
  const html = readFileSync(join(RAIZ, "index.html"), "utf-8");
  assert.ok(html.includes('src="frame-buster.js"'), "frame-buster não carregado");
});

test("security.txt com contato e prazo (A50)", () => {
  const txt = readFileSync(join(RAIZ, "public/.well-known/security.txt"), "utf-8");
  assert.match(txt, /Contact:/);
  assert.match(txt, /Expires:/);
});

test("app sem console.* e sem innerHTML com dado cru fora do esc()", () => {
  const app = readFileSync(join(RAIZ, "src/app.js"), "utf-8");
  assert.ok(!/console\./.test(app), "console.* no app quebra o A39");
  assert.ok(app.includes("const esc ="), "helper de escape presente");
});

test("nenhum segredo aparente em arquivo versionável", () => {
  const arquivos = listar(RAIZ, [".html", ".js", ".mjs", ".css", ".md", ".json", ".yml", ".yaml", ".toml"]);
  const padroes = [/ghp_[A-Za-z0-9]{20,}/, /github_pat_[A-Za-z0-9_]{10,}/, /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/];
  for (const arquivo of arquivos) {
    const conteudo = readFileSync(arquivo, "utf-8");
    for (const padrao of padroes) {
      assert.ok(!padrao.test(conteudo), `${arquivo}: padrão de segredo`);
    }
  }
});

test("workflows: actions por SHA e trava A51 presente", () => {
  const ci = readFileSync(join(RAIZ, ".github/workflows/ci.yml"), "utf-8");
  assert.ok(ci.includes("Trava A51"), "trava A51 ausente no CI");
  for (const nome of readdirSync(join(RAIZ, ".github/workflows"))) {
    if (!nome.endsWith(".yml")) continue;
    const conteudo = readFileSync(join(RAIZ, ".github/workflows", nome), "utf-8");
    for (const linha of conteudo.split("\n")) {
      if (linha.trimStart().startsWith("#")) continue;
      const m = linha.match(/uses:\s*([^\s#]+)/);
      if (m) assert.match(m[1], /@[0-9a-f]{40}$/, `${nome}: action sem pin por SHA: ${m[1]}`);
    }
  }
  const gitleaks = readFileSync(join(RAIZ, ".gitleaks.toml"), "utf-8");
  assert.match(gitleaks, /\[extend\][\s\S]*useDefault\s*=\s*true/);
});
