import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BRAND_PATHS, BRAND_VIEWBOX } from '../../src/lib/brand-mark.js';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('o logo tem as três linhas do livro aberto', () => {
  assert.equal(BRAND_VIEWBOX, '0 0 32 32');
  assert.equal(BRAND_PATHS.length, 3);
});

test('favicon.svg desenha exatamente o logo do site', () => {
  const svg = read('public/favicon.svg');
  for (const d of BRAND_PATHS) assert.ok(svg.includes(`d="${d}"`), `falta o traço ${d}`);
  assert.ok(!svg.includes('Gradient'), 'o desenho antigo (degradê) não pode voltar');
});

test('cabeçalho e leitor usam o mesmo desenho', () => {
  for (const file of ['src/components/SiteHeader.astro', 'src/lib/reader-render.js']) {
    const source = read(file);
    assert.ok(/brand-mark|BRAND_PATHS|brandMark/.test(source), `${file} deve vir da fonte única`);
    assert.ok(!source.includes('M5.5 7.5c4.8'), `${file} não deve ter o desenho copiado`);
  }
});
