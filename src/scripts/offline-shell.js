import booksJson from '../data/books.json';
import { buildReaderModel, enrichBooks } from '../lib/reader-model-core.js';
import { renderReader } from '../lib/reader-render.js';
import { stringsFor } from '../lib/reader-strings.js';
import { mount } from './reader/index.js';

// Leitura offline: o service worker entrega esta página para qualquer capítulo que não
// esteja guardado, e o leitor é montado aqui, com o mesmo código que gera as páginas online.
const BOOKS = enrichBooks(booksJson);
const sources = new Map();

function parsePath(pathname) {
  const match = /^\/(en\/bible|biblia)\/([^/]+)\/(\d+)\/?$/.exec(pathname);
  if (!match) return null;
  return { lang: match[1] === 'biblia' ? 'pt' : 'en', slug: decodeURIComponent(match[2]), chapter: Number(match[3]) };
}

function loadBible(lang) {
  if (!sources.has(lang)) {
    const request = fetch(lang === 'en' ? '/data/bible-en.json' : '/data/bible-pt.json').then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });
    request.catch(() => sources.delete(lang));
    sources.set(lang, request);
  }
  return sources.get(lang);
}

async function render() {
  const host = document.querySelector('[data-offline-shell]');
  if (!host || host.dataset.rendered) return;
  host.dataset.rendered = 'true';

  try {
    const target = parsePath(location.pathname);
    if (!target) throw new Error('endereço sem capítulo');
    const { lang, slug, chapter } = target;
    const bible = await loadBible(lang);
    const book = BOOKS.find((item) => (lang === 'en' ? item.slugEn : item.slug) === slug);
    const raw = book && bible.books[book.order - 1]?.chapters?.[chapter - 1];
    if (!raw) throw new Error('capítulo não encontrado');

    const model = buildReaderModel({
      lang,
      books: BOOKS,
      bookSlug: slug,
      chapter,
      verses: raw.verses.map((v) => ({ verse: v.verse, text: String(v.text ?? '').trim() })),
      verseCounts: (item) => bible.books[item.order - 1].chapters.map((c) => c.verses.length),
    });
    host.innerHTML = renderReader(model);
    document.title = stringsFor(lang).pageTitle(model.book.name, model.chapter);
    mount();
  } catch (error) {
    console.warn('[Offline] Não foi possível montar o capítulo:', error);
    host.querySelector('[data-offline-error]')?.removeAttribute('hidden');
  }
}

document.addEventListener('astro:page-load', render);
render();
