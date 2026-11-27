import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextChrome } from '../../src/scripts/reader/chrome.js';

const walk = (positions) => positions.reduce((state, y) => nextChrome(state, y), { hidden: false, anchor: 0 });

test('some ao descer depois do topo e volta ao subir', () => {
  assert.equal(walk([50]).hidden, false);
  assert.equal(walk([200]).hidden, true);
  assert.equal(walk([400, 380]).hidden, false);
});

test('tremor pequeno não muda o estado', () => {
  assert.equal(walk([400, 395]).hidden, true);
  assert.equal(walk([400, 300, 306]).hidden, false);
});

test('passos pequenos se acumulam', () => {
  assert.equal(walk([400, 397, 394, 391]).hidden, false);
});

test('no topo sempre visível', () => {
  assert.equal(walk([400, 96]).hidden, false);
});
