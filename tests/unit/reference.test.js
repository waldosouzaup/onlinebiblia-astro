import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findBook, filterBooks, parseReference } from '../../src/lib/reference.js';

const raw = JSON.parse(
  readFileSync(new URL('../../src/data/books.json', import.meta.url), 'utf8').replace(/^﻿/, ''),
);
const model = (lang) =>
  raw.map((b) => ({
    slug: lang === 'en' ? b.slugEn : b.slug,
    name: lang === 'en' ? b.nameEn : b.name,
    abbrev: lang === 'en' ? undefined : b.abbrev,
    aliases: b.aliases,
    testament: b.testament,
    verses: Array(b.chaptersCount).fill(40),
  }));
const pt = model('pt');
const en = model('en');

const short = (input, books = pt) => {
  const r = parseReference(input, books);
  return r && [r.book.slug, r.chapter, r.verse];
};

test('formatos aceitos em português', () => {
  assert.deepEqual(short('joão 3'), ['joao', 3, null]);
  assert.deepEqual(short('jo 3 16'), ['joao', 3, 16]);
  assert.deepEqual(short('jo 3:16'), ['joao', 3, 16]);
  assert.deepEqual(short('1 jo 2.3'), ['1-joao', 2, 3]);
  assert.deepEqual(short('Cânticos dos Cânticos 2'), ['canticos', 2, null]);
  assert.deepEqual(short('salmos23'), ['salmos', 23, null]);
  assert.deepEqual(short('salm 119:35'), ['salmos', 119, 35]);
  assert.deepEqual(short('genesis 1'), ['genesis', 1, null]);
  assert.deepEqual(short('jo 3:16-18'), ['joao', 3, 16]);
});

test('"jó" é Jó e "jo" é João', () => {
  assert.equal(findBook('jó', pt).slug, 'jo');
  assert.equal(findBook('jo', pt).slug, 'joao');
});

test('formatos aceitos em inglês', () => {
  assert.deepEqual(short('john 3 16', en), ['john', 3, 16]);
  assert.deepEqual(short('1 john 2:3', en), ['1-john', 2, 3]);
  assert.deepEqual(short('ps 23', en), ['psalms', 23, null]);
  assert.deepEqual(short('song of songs 2', en), ['song-of-solomon', 2, null]);
  assert.deepEqual(short('rom 8', en), ['romans', 8, null]);
});

test('sem número ou livro desconhecido não é referência', () => {
  assert.equal(parseReference('romanos', pt), null);
  assert.equal(parseReference('1 samuel', pt), null);
  assert.equal(parseReference('xyz 3', pt), null);
  assert.equal(parseReference('23', pt), null);
  assert.equal(parseReference('', pt), null);
});

test('capítulo ou versículo inexistente informa o limite', () => {
  assert.deepEqual(parseReference('joão 30', pt).problem, { type: 'chapter', max: 21 });
  assert.deepEqual(parseReference('joão 3 99', pt).problem, { type: 'verse', max: 40 });
  assert.deepEqual(parseReference('joão 0', pt).problem, { type: 'chapter', max: 21 });
  assert.equal(parseReference('joão 3 16', pt).problem, null);
});

test('filtro de livros ignora acentos e respeita o testamento', () => {
  assert.ok(filterBooks(pt, 'exodo').some((b) => b.slug === 'exodo'));
  assert.equal(filterBooks(pt, '', 'new').length, 27);
  assert.equal(filterBooks(pt, '', 'old').length, 39);
  assert.deepEqual(filterBooks(pt, 'romanos 8').map((b) => b.slug), ['romanos']);
  assert.equal(filterBooks(pt, 'zzz').length, 0);
});
