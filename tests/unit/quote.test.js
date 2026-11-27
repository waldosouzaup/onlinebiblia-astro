import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildChapterText, buildQuote, formatRanges, withLink } from '../../src/lib/quote.js';

const meta = { book: 'Salmos', chapter: 23, version: 'NVI' };

test('intervalos', () => {
  assert.equal(formatRanges([3, 1, 2, 5]), '1–3, 5');
  assert.equal(formatRanges([7]), '7');
  assert.equal(formatRanges([]), '');
});

test('um versículo', () => {
  const quote = buildQuote({ ...meta, verses: [{ verse: 1, text: 'O Senhor é o meu pastor.' }] });
  assert.equal(quote.title, 'Salmos 23:1 (NVI)');
  assert.equal(quote.text, '"O Senhor é o meu pastor."\n— Salmos 23:1 (NVI)');
  assert.equal(withLink(quote.text, 'https://x/#verse-1'), `${quote.text}\nhttps://x/#verse-1`);
});

test('vários versículos, em ordem e numerados', () => {
  const quote = buildQuote({ ...meta, verses: [{ verse: 2, text: 'B' }, { verse: 1, text: 'A' }] });
  assert.equal(quote.text, '"1. A\n2. B"\n— Salmos 23:1–2 (NVI)');
});

test('versículos vazios ficam fora', () => {
  assert.equal(buildQuote({ ...meta, verses: [{ verse: 1, text: '' }] }), null);
  assert.equal(
    buildChapterText({ ...meta, verses: [{ verse: 1, text: 'A' }, { verse: 2, text: '' }, { verse: 3, text: 'C' }] }),
    'Salmos 23 (NVI)\n\n1. A\n3. C',
  );
});
