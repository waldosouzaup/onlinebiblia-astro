import { buildChapterText, buildQuote, formatRanges, withLink } from '../../lib/quote.js';

export const MAX_VERSES = 10;
const ascending = (a, b) => a - b;

export function toggleVerse(selected, verse, max = MAX_VERSES) {
  if (selected.includes(verse)) return { selected: selected.filter((v) => v !== verse), limited: false };
  if (selected.length >= max) return { selected, limited: true };
  return { selected: [...selected, verse].sort(ascending), limited: false };
}

export function extendSelection(selected, anchor, target, available, max = MAX_VERSES) {
  const direction = target >= anchor ? 1 : -1;
  const next = new Set(selected);
  let limited = false;
  for (let verse = anchor; ; verse += direction) {
    if (available.has(verse) && !next.has(verse)) {
      if (next.size >= max) {
        limited = true;
        break;
      }
      next.add(verse);
    }
    if (verse === target) break;
  }
  return { selected: [...next].sort(ascending), limited };
}

export function verseFromHash(hash) {
  const match = /^#verse-(\d+)$/.exec(hash);
  return match ? Number(match[1]) : null;
}

export function initSelection({ root, signal, strings }) {
  const container = root.querySelector('[data-verses]');
  const bar = root.querySelector('[data-selection-bar]');
  const label = bar.querySelector('[data-selection-ref]');
  const toastElement = root.querySelector('[data-toast]');
  const lines = new Map(
    [...container.querySelectorAll('.rd-verse:not(.is-omitted)')].map((line) => [Number(line.dataset.verse), line]),
  );
  const meta = { book: root.dataset.book, chapter: root.dataset.chapter, version: root.dataset.version };
  let selected = [];
  let anchor = null;
  let toastTimer = 0;

  const verseData = (verse) => ({ verse, text: lines.get(verse).querySelector('.rd-words').textContent.trim() });
  const link = () => `${location.origin}${location.pathname}#verse-${selected[0]}`;
  const quote = () => buildQuote({ ...meta, verses: selected.map(verseData) });

  function toast(message) {
    clearTimeout(toastTimer);
    toastElement.textContent = message;
    toastElement.hidden = false;
    toastTimer = setTimeout(() => { toastElement.hidden = true; }, 2600);
  }

  async function write(value, success) {
    try {
      await navigator.clipboard.writeText(value);
      toast(success);
    } catch {
      toast(strings.copyFailed);
    }
  }

  function render() {
    lines.forEach((line, verse) => {
      const on = selected.includes(verse);
      line.classList.toggle('is-selected', on);
      line.querySelector('.rd-num').setAttribute('aria-pressed', String(on));
    });
    bar.hidden = selected.length === 0;
    root.toggleAttribute('data-selecting', selected.length > 0);
    if (selected.length) label.textContent = `${meta.book} ${meta.chapter}:${formatRanges(selected)}`;
    const hash = selected.length ? `#verse-${selected[0]}` : '';
    // O estado é do ClientRouter: preservá-lo mantém o "voltar" funcionando.
    history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
  }

  function clear() {
    selected = [];
    anchor = null;
    render();
  }

  async function copy() {
    const current = quote();
    if (current) await write(withLink(current.text, link()), strings.copied);
  }

  async function share() {
    const current = quote();
    if (!current) return;
    const url = link();
    if (navigator.share) {
      try {
        await navigator.share({ title: current.title, text: current.text, url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    const full = withLink(current.text, url);
    const opened = window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(full)}`, '_blank');
    if (opened) {
      opened.opener = null;
      return;
    }
    await write(full, strings.copied);
  }

  function reveal(verse) {
    if (!lines.has(verse)) return;
    selected = [verse];
    anchor = verse;
    render();
    // Alinha como a rolagem nativa para âncoras; o scroll-margin do CSS leva o versículo ao meio da tela.
    requestAnimationFrame(() => lines.get(verse).scrollIntoView({ block: 'start', behavior: 'instant' }));
  }

  // Evita que Shift + clique marque texto.
  container.addEventListener('mousedown', (event) => { if (event.shiftKey) event.preventDefault(); }, { signal });

  container.addEventListener(
    'click',
    (event) => {
      const line = event.target.closest('.rd-verse');
      const verse = Number(line?.dataset.verse);
      if (!lines.has(verse)) return;
      const onNumber = event.target.closest('.rd-num');
      if (!onNumber && !event.shiftKey && window.getSelection()?.isCollapsed === false) return;
      const result =
        event.shiftKey && anchor !== null
          ? extendSelection(selected, anchor, verse, new Set(lines.keys()))
          : toggleVerse(selected, verse);
      selected = result.selected;
      anchor = selected.length ? verse : null;
      if (result.limited) toast(strings.limit(MAX_VERSES));
      render();
    },
    { signal },
  );

  bar.addEventListener(
    'click',
    (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'copy') copy();
      if (action === 'share') share();
      if (action === 'clear') clear();
    },
    { signal },
  );

  root.addEventListener('rd:reveal', (event) => reveal(event.detail), { signal });
  window.addEventListener('hashchange', () => reveal(verseFromHash(location.hash)), { signal });
  signal.addEventListener('abort', () => clearTimeout(toastTimer));

  reveal(verseFromHash(location.hash));

  return {
    count: () => selected.length,
    clear,
    copy,
    share,
    reveal,
    copyChapter: () =>
      write(buildChapterText({ ...meta, verses: [...lines.keys()].map(verseData) }), strings.chapterCopied),
  };
}
