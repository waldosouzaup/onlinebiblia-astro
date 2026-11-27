import { readPrefs } from './preferences.js';

export function shortcutFor(event, { typing, dialogOpen, hasSelection, textSelected, shortcuts }) {
  const { key, ctrlKey, metaKey, altKey, shiftKey, repeat } = event;
  if (dialogOpen || altKey) return null;
  if (ctrlKey || metaKey) {
    if (shiftKey) return null;
    const letter = key.toLowerCase();
    if (letter === 'k') return 'search';
    if (letter === 'c' && hasSelection && !textSelected && !typing) return 'copy';
    return null;
  }
  if (key === 'Escape') return hasSelection ? 'clear' : null;
  if (typing || !shortcuts) return null;
  if (key === '/') return 'search';
  if (shiftKey || repeat) return null;
  if (key === 'ArrowLeft') return 'prev';
  if (key === 'ArrowRight') return 'next';
  return null;
}

export function initKeyboard({ signal, nav, picker, selection }) {
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented) return;
      const action = shortcutFor(event, {
        typing: Boolean(event.target.closest?.('input, textarea, select, [contenteditable="true"]')),
        dialogOpen: Boolean(document.querySelector('dialog[open]')),
        hasSelection: selection.count() > 0,
        textSelected: window.getSelection()?.isCollapsed === false,
        shortcuts: readPrefs().shortcuts,
      });
      if (!action) return;
      event.preventDefault();
      if (action === 'prev' || action === 'next') nav.step(action, 'instant');
      if (action === 'search') picker.open('books', document.activeElement, { search: true });
      if (action === 'copy') selection.copy();
      if (action === 'clear') selection.clear();
    },
    { signal },
  );
}
