import { stringsFor } from '../../lib/reader-strings.js';
import { initChrome } from './chrome.js';
import { initGestures } from './gestures.js';
import { initKeyboard } from './keyboard.js';
import { initNavigation } from './navigation.js';
import { initPicker } from './picker.js';
import { initOptions } from './preferences.js';
import { initSelection } from './selection.js';
import { initSheets } from './sheet.js';

let mounted = null;

function unmount() {
  mounted?.controller.abort();
  mounted = null;
}

export function mount() {
  const root = document.querySelector('[data-reader]');
  if (!root || mounted?.root === root) return;
  unmount();

  const controller = new AbortController();
  const { signal } = controller;
  const ctx = {
    root,
    signal,
    strings: stringsFor(root.dataset.lang),
    data: JSON.parse(root.querySelector('[data-reader-data]').textContent),
  };
  mounted = { root, controller };

  // CSS usa data-keyboard para tirar as transições de ações feitas pelo teclado.
  document.addEventListener('keydown', () => root.setAttribute('data-keyboard', ''), { capture: true, signal });
  document.addEventListener('pointerdown', () => root.removeAttribute('data-keyboard'), { capture: true, signal });

  ctx.nav = initNavigation(ctx);
  initGestures(ctx);
  ctx.selection = initSelection(ctx);
  ctx.sheets = initSheets(ctx);
  ctx.picker = initPicker(ctx);
  initOptions(ctx);
  initKeyboard(ctx);
  initChrome(ctx);

  root.setAttribute('data-ready', '');
}

document.addEventListener('astro:page-load', mount);
document.addEventListener('astro:before-swap', unmount);
mount();
