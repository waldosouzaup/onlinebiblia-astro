import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyMove, shouldCommit, startsAtEdge } from '../../src/scripts/reader/gestures.js';

test('só vira deslize depois de 10px e quando é claramente horizontal', () => {
  assert.equal(classifyMove(5, 0), 'pending');
  assert.equal(classifyMove(-30, 10), 'swipe');
  assert.equal(classifyMove(20, 18), 'scroll');
  assert.equal(classifyMove(0, 40), 'scroll');
});

test('confirma por distância ou velocidade', () => {
  assert.equal(shouldCommit(-130, 900, 390), true);
  assert.equal(shouldCommit(-100, 900, 390), false);
  assert.equal(shouldCommit(60, 100, 390), true);
  assert.equal(shouldCommit(30, 20, 390), false);
});

test('bordas reservadas ao sistema', () => {
  assert.equal(startsAtEdge(10, 390), true);
  assert.equal(startsAtEdge(380, 390), true);
  assert.equal(startsAtEdge(200, 390), false);
});
