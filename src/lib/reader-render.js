import { BRAND_PATHS, BRAND_VIEWBOX } from './brand-mark.js';
import { stringsFor } from './reader-strings.js';

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (value) => String(value).replace(/[&<>"]/g, (char) => escapes[char]);

const arrowLeft = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>';
const arrowRight = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>';

function renderBar(model, s) {
  const { prev, next } = model;
  const side = (target, rel, label, icon) =>
    target
      ? `<a href="${esc(target.url)}" rel="${rel}" data-nav="${rel}" data-astro-prefetch="load" aria-label="${esc(`${label}: ${target.label}`)}">${icon}</a>`
      : `<span aria-disabled="true">${icon}</span>`;
  return `
<header class="rd-top" data-chrome="top">
  <div class="rd-top-inner">
    <a class="rd-brand" href="${esc(s.home)}" aria-label="${esc(s.homeLabel)}">
      <svg viewBox="${BRAND_VIEWBOX}" aria-hidden="true">${BRAND_PATHS.map((d) => `<path d="${d}" />`).join('')}</svg>
    </a>
    <a class="rd-version" href="${esc(model.equivalentUrl)}" title="${esc(s.versionSwitch)}">${esc(model.versionLabel)}</a>
    <button type="button" class="rd-aa" data-open-options aria-haspopup="dialog" aria-label="${esc(s.options)}" title="${esc(s.options)}">Aa</button>
  </div>
</header>

<nav class="rd-chapnav" data-chrome="bottom" aria-label="${esc(s.chapterNav)}">
  ${side(prev, 'prev', s.prev, arrowLeft)}
  <button type="button" data-open-picker="chapters" aria-haspopup="dialog" title="${esc(s.openChapters)}">${esc(model.book.name)} ${model.chapter}</button>
  ${side(next, 'next', s.next, arrowRight)}
</nav>`;
}

function renderVerses(verses, s) {
  return verses
    .map((v) =>
      v.text
        ? `<p class="rd-verse" id="verse-${v.verse}" data-verse="${v.verse}">
  <button type="button" class="rd-num" aria-pressed="false" aria-label="${esc(s.verseLabel(v.verse))}">${v.verse}</button>
  <span class="rd-words">${esc(v.text)}</span>
</p>`
        : `<p class="rd-verse is-omitted" id="verse-${v.verse}" data-verse="${v.verse}">
  <span class="rd-num">${v.verse}</span>
  <span class="rd-omitted">${esc(s.omitted)}</span>
</p>`,
    )
    .join('\n');
}

function renderEnd(model, s) {
  const { book, chapter, prev, next } = model;
  const chapters = Array.from({ length: book.chaptersCount }, (_, i) => i + 1);
  const upNext = next
    ? `<a class="rd-next" href="${esc(next.url)}" rel="next" data-nav="next" data-astro-prefetch="load">
    <span class="rd-kicker">${esc(s.upNext)}</span>
    <span class="rd-next-name">${esc(next.label)}</span>
    ${arrowRight}
  </a>`
    : '';
  const previous = prev
    ? `<a class="rd-prev" href="${esc(prev.url)}" rel="prev" data-nav="prev" data-astro-prefetch="load">← ${esc(prev.label)}</a>`
    : '';
  const list =
    book.chaptersCount > 1
      ? `<details class="rd-chapters">
    <summary>${esc(s.allChapters(book.name))}</summary>
    <ol>
${chapters
  .map(
    (number) =>
      `      <li><a href="${esc(`${book.hubUrl}${number}/`)}" data-nav="jump"${number === chapter ? ' aria-current="page"' : ''} aria-label="${esc(`${book.name} ${number}`)}">${number}</a></li>`,
  )
  .join('\n')}
    </ol>
  </details>`
      : '';
  const home = model.lang === 'pt' ? `<li><a href="/">${esc(s.crumbHome)}</a></li>` : '';
  return `
<nav class="rd-end" data-chapter-end aria-label="${esc(s.endLabel)}">
  ${upNext}
  ${previous}
  ${list}
  <a class="rd-hub" href="${esc(book.hubUrl)}">${esc(s.bookPage(book.name))}</a>
  <ol class="rd-crumbs" aria-label="${esc(s.crumbs)}">
    ${home}
    <li><a href="${esc(`${s.base}/`)}">${esc(s.crumbBible)}</a></li>
    <li><a href="${esc(book.hubUrl)}">${esc(book.name)}</a></li>
    <li aria-current="page">${esc(s.chapterWord(chapter))}</li>
  </ol>
</nav>`;
}

function renderSelection(s) {
  return `
<div class="rd-selbar" data-selection-bar role="region" aria-label="${esc(s.selection)}" hidden>
  <p class="rd-selref" data-selection-ref aria-live="polite"></p>
  <button type="button" class="rd-button rd-button-primary" data-action="copy">${esc(s.copy)}</button>
  <button type="button" class="rd-button" data-action="share">${esc(s.share)}</button>
  <button type="button" class="rd-button rd-button-icon" data-action="clear" aria-label="${esc(s.clear)}" title="${esc(s.clear)}">✕</button>
</div>
<p class="rd-toast" data-toast role="status" hidden></p>`;
}

function renderPicker(s) {
  return `
<dialog class="rd-sheet rd-picker" data-sheet="picker" aria-labelledby="rd-picker-title" tabindex="-1">
  <div class="rd-sheet-handle" data-sheet-drag aria-hidden="true"></div>
  <div class="rd-sheet-head" data-sheet-drag>
    <button type="button" class="rd-sheet-back" data-picker-back aria-label="${esc(s.back)}" hidden>${arrowLeft}</button>
    <h2 id="rd-picker-title" data-picker-title>${esc(s.pickerTitle)}</h2>
    <button type="button" class="rd-sheet-close" data-sheet-close aria-label="${esc(s.close)}">✕</button>
  </div>
  <form class="rd-picker-search" data-picker-form>
    <input type="search" data-picker-input aria-label="${esc(s.searchLabel)}" placeholder="${esc(s.searchPlaceholder)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" />
  </form>
  <div class="rd-seg" role="group" aria-label="${esc(s.filterLabel)}" data-picker-filter>
    <button type="button" data-filter="all" aria-pressed="true">${esc(s.all)}</button>
    <button type="button" data-filter="old" aria-pressed="false">${esc(s.old)}</button>
    <button type="button" data-filter="new" aria-pressed="false">${esc(s.new)}</button>
  </div>
  <div class="rd-sheet-body">
    <a class="rd-goto" data-picker-goto href="#" hidden></a>
    <p class="rd-picker-msg" data-picker-msg role="status" hidden></p>
    <ul class="rd-books" data-picker-books></ul>
    <ul class="rd-grid" data-picker-chapters hidden></ul>
  </div>
</dialog>`;
}

function renderOptions(s) {
  return `
<dialog class="rd-sheet rd-options" data-sheet="options" aria-labelledby="rd-options-title" tabindex="-1">
  <div class="rd-sheet-handle" data-sheet-drag aria-hidden="true"></div>
  <div class="rd-sheet-head" data-sheet-drag>
    <h2 id="rd-options-title">${esc(s.optionsTitle)}</h2>
    <button type="button" class="rd-sheet-close" data-sheet-close aria-label="${esc(s.close)}">✕</button>
  </div>
  <div class="rd-sheet-body">
    <p class="rd-label" id="rd-size-label">${esc(s.textSize)}</p>
    <div class="rd-size" role="group" aria-labelledby="rd-size-label">
      <button type="button" class="rd-button" data-size="-1" aria-label="${esc(s.smaller)}">A−</button>
      <output data-size-value aria-live="polite">20</output>
      <button type="button" class="rd-button" data-size="1" aria-label="${esc(s.larger)}">A+</button>
      <button type="button" class="rd-button" data-size="reset">${esc(s.reset)}</button>
    </div>

    <p class="rd-label" id="rd-theme-label">${esc(s.theme)}</p>
    <div class="rd-seg" role="group" aria-labelledby="rd-theme-label">
      <button type="button" data-theme-set="dark" aria-pressed="true">${esc(s.dark)}</button>
      <button type="button" data-theme-set="light" aria-pressed="false">${esc(s.light)}</button>
    </div>

    <button type="button" class="rd-button rd-wide" data-action="copy-chapter">${esc(s.copyChapter)}</button>

    <label class="rd-switch">
      <input type="checkbox" data-shortcuts checked />
      <span>${esc(s.shortcuts)}</span>
    </label>
  </div>
</dialog>`;
}

/** HTML completo do leitor. Usado pelas páginas (servidor) e pela leitura offline (navegador). */
export function renderReader(model) {
  const s = stringsFor(model.lang);
  const { book, chapter } = model;
  const clientData = JSON.stringify({
    books: model.books,
    bookSlug: book.slug,
    chapter,
    base: s.base,
    prev: model.prev,
    next: model.next,
  }).replaceAll('<', '\\u003c');

  return `<div class="rd" data-reader data-lang="${model.lang}" data-book="${esc(book.name)}" data-chapter="${chapter}" data-version="${esc(model.versionLabel)}">
  <a class="rd-skip" href="#rd-text">${esc(s.skip)}</a>
  ${renderBar(model, s)}

  <main class="rd-main" data-swipe-surface>
    <article class="rd-page" data-reader-page>
      <header class="rd-opening">
        <p class="rd-eyebrow">${esc(book.testamentName)} · ${esc(book.group)}</p>
        <h1 class="rd-title">
          <button type="button" class="rd-title-book" data-open-picker="books" aria-haspopup="dialog" title="${esc(s.openBooks)}">${esc(book.name)}</button>
          <button type="button" class="rd-title-num" data-open-picker="chapters" aria-haspopup="dialog" title="${esc(s.openChapters)}">${chapter}</button>
        </h1>
        <button type="button" class="rd-chapters-hint" data-open-picker="chapters" aria-haspopup="dialog">
          <span>${esc(s.chaptersHint)}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </header>

      <div class="rd-text" id="rd-text" data-verses tabindex="-1">
${renderVerses(model.verses, s)}
      </div>
    </article>
    ${renderEnd(model, s)}
  </main>
  ${renderSelection(s)}
  ${renderPicker(s)}
  ${renderOptions(s)}
  <button type="button" class="rd-totop" data-totop aria-label="${esc(s.toTop)}" title="${esc(s.toTop)}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
  </button>
  <script type="application/json" data-reader-data>${clientData}</script>
</div>`;
}
