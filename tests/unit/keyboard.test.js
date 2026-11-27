import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortcutFor } from '../../src/scripts/reader/keyboard.js';

const press = (key, mods = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, ...mods });
const idle = { typing: false, dialogOpen: false, hasSelection: false, textSelected: false, shortcuts: true };
const run = (key, mods, state) => shortcutFor(press(key, mods), { ...idle, ...state });

test('atalhos básicos', () => {
  assert.equal(run('ArrowLeft'), 'prev');
  assert.equal(run('ArrowRight'), 'next');
  assert.equal(run('/'), 'search');
  assert.equal(run('/', { shiftKey: true }), 'search');
  assert.equal(run('k', { ctrlKey: true }), 'search');
  assert.equal(run('K', { metaKey: true }), 'search');
});

test('não atrapalha o navegador nem campos', () => {
  assert.equal(run('ArrowLeft', { altKey: true }), null);
  assert.equal(run('ArrowLeft', { shiftKey: true }), null);
  assert.equal(run('ArrowRight', { repeat: true }), null);
  assert.equal(run('ArrowRight', {}, { typing: true }), null);
  assert.equal(run('/', {}, { typing: true }), null);
  assert.equal(run('ArrowRight', {}, { dialogOpen: true }), null);
  assert.equal(run('c', { ctrlKey: true }), null);
  assert.equal(run('r', { ctrlKey: true }), null);
});

test('copiar e limpar dependem da seleção', () => {
  assert.equal(run('c', { ctrlKey: true }, { hasSelection: true }), 'copy');
  assert.equal(run('c', { ctrlKey: true }, { hasSelection: true, textSelected: true }), null);
  assert.equal(run('Escape', {}, { hasSelection: true }), 'clear');
  assert.equal(run('Escape'), null);
});

test('interruptor desliga setas e barra, mas não Ctrl+K nem Esc', () => {
  const off = { shortcuts: false };
  assert.equal(run('ArrowRight', {}, off), null);
  assert.equal(run('/', {}, off), null);
  assert.equal(run('k', { ctrlKey: true }, off), 'search');
  assert.equal(run('Escape', {}, { ...off, hasSelection: true }), 'clear');
});
