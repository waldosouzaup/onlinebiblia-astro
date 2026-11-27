import { getAllBooks, getChapter, getEnglishChapter, getVerseCounts } from './bible.js';
import { stringsFor } from './reader-strings.js';

const bookLists = new Map();

function pickerBooks(lang) {
  if (!bookLists.has(lang)) {
    const isEn = lang === 'en';
    bookLists.set(
      lang,
      getAllBooks().map((book) => ({
        slug: isEn ? book.slugEn : book.slug,
        name: isEn ? book.nameEn : book.name,
        abbrev: isEn ? undefined : book.abbrev,
        aliases: book.aliases,
        testament: book.testament,
        verses: getVerseCounts(lang, book.order),
      })),
    );
  }
  return bookLists.get(lang);
}

export function getReaderModel(lang, bookSlug, chapterNumber) {
  const isEn = lang === 'en';
  const data = isEn ? getEnglishChapter(bookSlug, chapterNumber) : getChapter(bookSlug, chapterNumber, 'nvi');
  if (!data) throw new Error(`Capítulo não encontrado (${lang}): ${bookSlug} ${chapterNumber}`);

  const { book } = data;
  const slug = isEn ? book.slugEn : book.slug;
  const neighbor = (item) => item && { label: `${item.bookName} ${item.chapter}`, url: item.url };

  return {
    lang,
    book: {
      slug,
      name: isEn ? book.nameEn : book.name,
      testamentName: isEn ? book.testamentNameEn : book.testamentName,
      group: isEn ? book.groupEn : book.group,
      chaptersCount: book.chaptersCount,
      hubUrl: `${stringsFor(lang).base}/${slug}/`,
    },
    chapter: data.chapter,
    verses: data.verses,
    prev: neighbor(data.prevChapter),
    next: neighbor(data.nextChapter),
    versionLabel: data.versionLabel,
    equivalentUrl: data.equivalentUrl,
    books: pickerBooks(lang),
  };
}
