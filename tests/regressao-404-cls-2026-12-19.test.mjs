// Regressão 2026-12-19: a11y-elevacao.css 404 no Pages (arquivo na raiz,
// fora do dist publicado) e CLS mobile 0,653 com o skeleton em fluxo.
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

describe('regressão 404 e CLS de 2026-12-19', () => {
  it('asset de acessibilidade mora em public e entra no dist', () => {
    assert.ok(existsSync(new URL('../public/a11y-elevacao.css', import.meta.url)));
    assert.ok(!existsSync(new URL('../a11y-elevacao.css', import.meta.url)));
  });
  it('carregando é overlay fixo e as áreas que preenchem reservam altura', () => {
    assert.match(css, /\.estado-carregando \{ position: fixed; inset: 0;/);
    assert.match(css, /\.kpis \{[^}]*min-height: 115px;/);
    assert.match(css, /\.grade-profissionais \{[^}]*min-height: 326px;/);
    assert.match(css, /\.subtitulo \{[^}]*min-height: 22px;/);
  });
});
