import { test } from 'node:test';
import assert from 'node:assert/strict';
import { injectAssets, precacheable } from '../../integrations/sw-precache.js';

test('guarda estilos, scripts e fontes', () => {
  assert.deepEqual(precacheable(['b.js', 'a.css', 'f.woff2', 'x.png', 'm.js.map']), [
    '/_astro/a.css',
    '/_astro/b.js',
    '/_astro/f.woff2',
  ]);
});

test('preenche o marcador e reclama se ele sumir', () => {
  assert.equal(injectAssets('const A = /*__BUILD_ASSETS__*/[];', ['/_astro/a.css']), 'const A = ["/_astro/a.css"];');
  assert.throws(() => injectAssets('const A = [];', []), /marcador/);
});

import { injectPages, precachePages } from '../../integrations/sw-precache.js';

test('guarda só as páginas de livros, não os capítulos', () => {
  assert.deepEqual(
    precachePages(['biblia/salmos/index.html', 'biblia/salmos/23/index.html', 'en/bible/psalms/index.html', 'biblia/index.html', 'index.html', 'biblia\\joao\\index.html']),
    ['/biblia/joao/', '/biblia/salmos/', '/en/bible/psalms/'],
  );
});

test('preenche o marcador de páginas e reclama se ele sumir', () => {
  assert.equal(injectPages('const P = /*__BUILD_PAGES__*/[];', ['/biblia/salmos/']), 'const P = ["/biblia/salmos/"];');
  assert.throws(() => injectPages('const P = [];', []), /marcador/);
});
