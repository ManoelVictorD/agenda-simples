// Regressão AUD-09 de 2026-12-23: o ZAP DAST reprovou nos HEADs
// 812feb3 e e3dd6c6 com FAIL-NEW 0 e um único WARN-NEW, a regra
// 10031 (User Controllable HTML Element Attribute, informacional),
// em 8 instâncias dos parâmetros professionalId, serviceId e
// startMin. Falso positivo provado: os valores apontados são as
// opções fixas dos select no HTML estático, geradas pelo spider a
// partir do formulário, e nenhum código lê ou reflete a query
// string. A correção registra o IGNORE justificado em
// .zap/rules.tsv sem afrouxar o fail_action, e o gate HIGH passa
// a rodar também quando o scan reprova.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('ZAP 10031 falso positivo (AUD-09, 2026-12-23)', () => {
  it('regra 10031 está IGNORE justificado e fail_action segue true', () => {
    assert.match(ler('.zap/rules.tsv'), /^10031\tIGNORE\t\(falso positivo provado/m);
    const zap = ler('.github/workflows/zap.yml');
    assert.match(zap, /fail_action: true/);
    assert.match(zap, /if: \$\{\{ !cancelled\(\) \}\}/);
  });

  it('nenhum código lê ou reflete a query string', () => {
    for (const arquivo of ['index.html', 'src/app.js', 'frame-buster.js']) {
      assert.doesNotMatch(
        ler(arquivo),
        /location\.search|URLSearchParams|location\.hash|document\.URL/,
        arquivo,
      );
    }
  });

  it('valores apontados pelo ZAP são opções fixas do HTML estático', () => {
    const html = ler('index.html');
    for (const valor of ['prof-ana', 'prof-bruno', 'svc-retorno', '510']) {
      assert.ok(html.includes(`value="${valor}"`), valor);
    }
  });
});
