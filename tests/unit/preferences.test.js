import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPrefs, clampSize, readPrefs, savePref } from '../../src/scripts/reader/preferences.js';

const memoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
const broken = {
  getItem() { throw new Error('bloqueado'); },
  setItem() { throw new Error('bloqueado'); },
};

test('limites do tamanho do texto', () => {
  assert.equal(clampSize(null), 20);
  assert.equal(clampSize('abc'), 20);
  assert.equal(clampSize(10), 16);
  assert.equal(clampSize('40'), 32);
  assert.equal(clampSize('22.4'), 22);
});

test('padrões e valores salvos', () => {
  assert.deepEqual(readPrefs(memoryStorage()), { theme: 'dark', size: 20, shortcuts: true });
  const saved = memoryStorage({
    'onlinebiblia-theme': 'light',
    'onlinebiblia-font-size': '24',
    'onlinebiblia-shortcuts': 'off',
  });
  assert.deepEqual(readPrefs(saved), { theme: 'light', size: 24, shortcuts: false });
});

test('armazenamento bloqueado não quebra e lembra durante a visita', () => {
  assert.equal(readPrefs(broken).theme, 'dark');
  savePref('theme', 'light', broken);
  assert.equal(readPrefs(broken).theme, 'light');
});

test('aplica tema, tamanho e cor do navegador', () => {
  const meta = { value: '', setAttribute(_, v) { this.value = v; } };
  const style = new Map();
  const doc = {
    documentElement: { dataset: {}, style: { setProperty: (k, v) => style.set(k, v) } },
    querySelector: () => meta,
  };
  applyPrefs(doc, { theme: 'light', size: 24 });
  assert.equal(doc.documentElement.dataset.theme, 'light');
  assert.equal(style.get('--reading-size'), '24px');
  assert.equal(meta.value, '#f8f4eb');
});
