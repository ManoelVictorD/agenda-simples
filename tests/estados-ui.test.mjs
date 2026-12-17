// Estados da UI (A95): carregando/vazio/erro reais e testados.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

describe('estados da UI — carregando, vazio e erro', () => {
  it('carregando: skeleton acessível no HTML, removido no primeiro render', () => {
    const dom = new JSDOM(html);
    const no = dom.window.document.querySelector('#estado-carregando');
    assert.ok(no, 'skeleton de carregando presente antes do script');
    assert.equal(no.getAttribute('role'), 'status');
    assert.equal(no.getAttribute('aria-busy'), 'true');
    assert.match(no.textContent, /Carregando/);
    assert.match(css, /\.estado-carregando/);
    assert.match(css, /prefers-reduced-motion/);
    assert.match(app, /estado-carregando'\)\?\.remove\(\)/);
  });

  it('vazio: dia sem agendamento orienta a próxima ação', () => {
    assert.match(app, /Nenhum agendamento nesta data\. Use/);
    assert.match(app, /Ninguém na lista de espera\./);
  });

  it('erro: formulários anunciam erro com role=alert e recuperação', () => {
    const dom = new JSDOM(html);
    for (const id of ['novo-erro', 'espera-erro', 'importar-erro']) {
      assert.equal(dom.window.document.querySelector(`#${id}`)?.getAttribute('role'), 'alert', id);
    }
  });
});
