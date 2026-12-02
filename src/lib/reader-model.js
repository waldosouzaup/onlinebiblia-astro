import { getAllBooks, getChapter, getEnglishChapter, getVerseCounts } from './bible.js';
import { buildReaderModel } from './reader-model-core.js';

const counts = new Map();

// A quantidade de versículos de cada livro não muda: calcula uma vez por idioma.
function verseCounts(lang) {
  return (book) => {
    const key = `${lang}:${book.order}`;
    if (!counts.has(key)) counts.set(key, getVerseCounts(lang, book.order));
    return counts.get(key);
  };
}

export function getReaderModel(lang, bookSlug, chapterNumber) {
  const isEn = lang === 'en';
  const data = isEn ? getEnglishChapter(bookSlug, chapterNumber) : getChapter(bookSlug, chapterNumber, 'nvi');
  if (!data) throw new Error(`Capítulo não encontrado (${lang}): ${bookSlug} ${chapterNumber}`);

  return buildReaderModel({
    lang,
    books: getAllBooks(),
    bookSlug: isEn ? data.book.slugEn : data.book.slug,
    chapter: data.chapter,
    verses: data.verses,
    verseCounts: verseCounts(lang),
  });
}
