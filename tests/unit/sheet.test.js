import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldDismiss } from '../../src/scripts/reader/sheet.js';

test('fecha arrastando mais de 40% da altura', () => {
  assert.equal(shouldDismiss(250, 2000, 600), true);
  assert.equal(shouldDismiss(200, 2000, 600), false);
});

test('fecha com movimento rápido, mas não com um toque trêmulo', () => {
  assert.equal(shouldDismiss(60, 200, 600), true);
  assert.equal(shouldDismiss(10, 20, 600), false);
  assert.equal(shouldDismiss(-80, 100, 600), false);
});
