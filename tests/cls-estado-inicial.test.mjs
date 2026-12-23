// Regressão AUD-04 de 2026-12-23: CLS de 0,549 a 0,584 nas larguras
// de 1024 e 1280 px porque topo, indicadores, grade e lista só eram
// preenchidos pelo JavaScript depois da pintura. Correção na causa:
// estado inicial de demonstração pré-renderizado no HTML e conteúdo
// presente sem JavaScript.
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('CLS do estado inicial (AUD-04, 2026-12-23)', () => {
  it('index.html pré-renderiza topo, indicadores, grade e lista do dia', () => {
    const html = ler('index.html');
    assert.match(html, /id="subtitulo-dia">9 horário\(s\) no dia/);
    assert.match(html, /id="nome-negocio">Clínica Vitta/);
    assert.match(html, /class="kpi"/);
    assert.match(html, /Dra\. Ana Ribeiro/);
    assert.match(html, /Mariana Lopes/);
    assert.match(html, /class="cartao"/);
  });

  it('nenhum telefone fictício pré-renderizado parece cartão (ZAP 10062)', () => {
    // O ZAP reprova número de 13 dígitos válido por Luhn como PII.
    const luhn = (n) => [...n].reverse().reduce((soma, ch, i) => {
      let d = Number(ch);
      if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
      return soma + d;
    }, 0) % 10 === 0;
    const sequencias = ler('index.html').match(/\d{13,19}/g) ?? [];
    assert.deepEqual(sequencias.filter(luhn), []);
  });

  it('carregando continua sobreposição fixa fora do fluxo', () => {
    assert.match(ler('styles.css'), /\.estado-carregando \{ position: fixed; inset: 0;/);
    assert.match(ler('index.html'), /id="estado-carregando"/);
  });

  it('sem JavaScript o conteúdo aparece e a sobreposição some', () => {
    const html = ler('index.html');
    assert.ok(html.includes('<noscript><link rel="stylesheet" href="sem-js.css"></noscript>'));
    assert.ok(existsSync(new URL('../sem-js.css', import.meta.url)));
    assert.ok(existsSync(new URL('../public/sem-js.css', import.meta.url)));
    assert.match(ler('sem-js.css'), /\.estado-carregando \{ display: none; \}/);
    assert.equal(ler('public/sem-js.css'), ler('sem-js.css'));
    assert.match(ler('scripts/build.mjs'), /"sem-js\.css"/);
  });
});
