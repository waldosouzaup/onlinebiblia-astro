import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extendSelection, toggleVerse, verseFromHash } from '../../src/scripts/reader/selection.js';

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

test('alterna e mantém em ordem', () => {
  assert.deepEqual(toggleVerse([3], 1).selected, [1, 3]);
  assert.deepEqual(toggleVerse([1, 3], 1).selected, [3]);
});

test('limite de dez', () => {
  const full = range(10);
  assert.deepEqual(toggleVerse(full, 11), { selected: full, limited: true });
  assert.equal(toggleVerse(full, 10).limited, false);
});

test('intervalo nos dois sentidos, pulando omitidos e cortando no limite', () => {
  const available = new Set(range(30).filter((n) => n !== 3));
  assert.deepEqual(extendSelection([1], 1, 5, available).selected, [1, 2, 4, 5]);
  assert.deepEqual(extendSelection([5], 5, 4, available).selected, [4, 5]);
  const cut = extendSelection([1], 1, 30, available);
  assert.equal(cut.selected.length, 10);
  assert.equal(cut.limited, true);
});

test('endereço do versículo', () => {
  assert.equal(verseFromHash('#verse-16'), 16);
  assert.equal(verseFromHash('#rd-text'), null);
  assert.equal(verseFromHash(''), null);
});
