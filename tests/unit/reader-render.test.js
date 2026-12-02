import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildReaderModel, enrichBooks } from '../../src/lib/reader-model-core.js';
import { renderReader } from '../../src/lib/reader-render.js';

const raw = JSON.parse(readFileSync(new URL('../../src/data/books.json', import.meta.url), 'utf8').replace(/^﻿/, ''));
const books = enrichBooks(raw);
const render = (lang, bookSlug, chapter, verses) =>
  renderReader(buildReaderModel({ lang, books, bookSlug, chapter, verses, verseCounts: (b) => Array(b.chaptersCount).fill(5) }));

const VERSES = [{ verse: 1, text: 'Um <b>"texto"</b> & mais' }, { verse: 2, text: '' }, { verse: 3, text: 'Três' }];

test('texto e atributos são escapados', () => {
  const html = render('pt', 'salmos', 23, VERSES);
  assert.ok(html.includes('Um &lt;b&gt;&quot;texto&quot;&lt;/b&gt; &amp; mais'));
  assert.ok(!html.includes('<b>'));
});

test('estrutura do capítulo em português', () => {
  const html = render('pt', 'salmos', 23, VERSES);
  assert.match(html, /<div class="rd" data-reader data-lang="pt" data-book="Salmos" data-chapter="23" data-version="NVI">/);
  assert.match(html, /<h1 class="rd-title">\s*<button[^>]*>Salmos<\/button>\s*<button[^>]*>23<\/button>\s*<\/h1>/);
  assert.equal((html.match(/class="rd-verse/g) ?? []).length, 3);
  assert.match(html, /id="verse-2"[^>]*>\s*<span class="rd-num">2<\/span>\s*<span class="rd-omitted">Versículo não incluído nesta tradução/);
  assert.match(html, /href="\/biblia\/salmos\/24\/" rel="next"/);
  assert.match(html, /Capítulos/);
});

test('estrutura em inglês e pontas da Bíblia', () => {
  const html = render('en', 'genesis', 1, VERSES);
  assert.match(html, /data-lang="en" data-book="Genesis" data-chapter="1" data-version="NIV"/);
  assert.ok(!html.includes('rel="prev"'));
  assert.match(html, /<span aria-disabled="true">/);
  assert.match(html, /Verse not included in this translation/);
  assert.ok(!html.includes('crumbHome') && !html.includes('>Início<'));
});

test('dados do cliente em JSON seguro', () => {
  const html = render('pt', 'salmos', 23, VERSES);
  const json = /<script[^>]*data-reader-data[^>]*>(.*?)<\/script>/s.exec(html)[1];
  assert.ok(!json.includes('<'));
  const data = JSON.parse(json);
  assert.equal(data.bookSlug, 'salmos');
  assert.equal(data.base, '/biblia');
  assert.equal(data.books.length, 66);
  assert.equal(data.next.url, '/biblia/salmos/24/');
});
