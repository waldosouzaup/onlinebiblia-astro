import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildReaderModel, enrichBooks } from '../../src/lib/reader-model-core.js';

const raw = JSON.parse(readFileSync(new URL('../../src/data/books.json', import.meta.url), 'utf8').replace(/^﻿/, ''));
const books = enrichBooks(raw);
const build = (lang, bookSlug, chapter, verses = [{ verse: 1, text: 'x' }]) =>
  buildReaderModel({ lang, books, bookSlug, chapter, verses, verseCounts: (book) => Array(book.chaptersCount).fill(30) });

test('enriquece os livros com nomes em inglês', () => {
  const psalms = books.find((b) => b.slug === 'salmos');
  assert.equal(psalms.groupEn, 'Poetry & Wisdom');
  assert.equal(psalms.testamentNameEn, 'Old Testament');
  assert.equal(books.length, 66);
});

test('vizinhos dentro do livro e atravessando livros', () => {
  assert.deepEqual(build('pt', 'salmos', 23).prev, { label: 'Salmos 22', url: '/biblia/salmos/22/' });
  assert.deepEqual(build('pt', 'salmos', 23).next, { label: 'Salmos 24', url: '/biblia/salmos/24/' });
  assert.deepEqual(build('pt', 'malaquias', 4).next, { label: 'Mateus 1', url: '/biblia/mateus/1/' });
  assert.deepEqual(build('pt', 'mateus', 1).prev, { label: 'Malaquias 4', url: '/biblia/malaquias/4/' });
  assert.deepEqual(build('en', 'john', 1).prev, { label: 'Luke 24', url: '/en/bible/luke/24/' });
});

test('pontas da Bíblia', () => {
  assert.equal(build('pt', 'genesis', 1).prev, null);
  assert.equal(build('en', 'revelation', 22).next, null);
  assert.equal(build('pt', 'judas', 1).next.label, 'Apocalipse 1');
});

test('campos do modelo em cada idioma', () => {
  const pt = build('pt', 'joao', 3);
  assert.equal(pt.versionLabel, 'NVI');
  assert.equal(pt.equivalentUrl, '/en/bible/john/3/');
  assert.equal(pt.book.hubUrl, '/biblia/joao/');
  assert.equal(pt.book.testamentName, 'Novo Testamento');
  assert.equal(pt.books.length, 66);
  assert.equal(pt.books[0].abbrev, 'gn');
  const en = build('en', 'john', 3);
  assert.equal(en.versionLabel, 'NIV');
  assert.equal(en.equivalentUrl, '/biblia/joao/3/');
  assert.equal(en.book.name, 'John');
  assert.equal(en.book.group, 'Gospels');
  assert.equal(en.books[0].abbrev, undefined);
});

test('livro ou capítulo inexistente', () => {
  assert.throws(() => build('pt', 'inexistente', 1), /não encontrado/);
  assert.throws(() => build('pt', 'joao', 22), /não encontrado/);
  assert.throws(() => build('pt', 'joao', 0), /não encontrado/);
});
