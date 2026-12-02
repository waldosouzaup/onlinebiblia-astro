import { stringsFor } from './reader-strings.js';

// Grupos de livros em inglês (books.json só tem em português)
const ENGLISH_GROUPS = {
  'Pentateuco': 'Pentateuch',
  'Históricos': 'Historical Books',
  'Poéticos e Sapienciais': 'Poetry & Wisdom',
  'Profetas Maiores': 'Major Prophets',
  'Profetas Menores': 'Minor Prophets',
  'Evangelhos': 'Gospels',
  'Histórico': 'History',
  'Cartas Paulinas': 'Pauline Epistles',
  'Cartas Gerais': 'General Epistles',
  'Profético': 'Apocalyptic / Prophecy',
};

export function enrichBooks(meta) {
  return meta.map((book) => ({
    ...book,
    testamentNameEn: book.testament === 'old' ? 'Old Testament' : 'New Testament',
    groupEn: ENGLISH_GROUPS[book.group] || book.group,
  }));
}

/**
 * Monta o modelo do leitor. Roda no servidor (páginas) e no navegador (leitura offline),
 * então as duas versões saem iguais por construção.
 * `verseCounts(book)` devolve a quantidade de versículos de cada capítulo do livro.
 */
export function buildReaderModel({ lang, books, bookSlug, chapter, verses, verseCounts }) {
  const isEn = lang === 'en';
  const base = stringsFor(lang).base;
  const slugOf = (book) => (isEn ? book.slugEn : book.slug);
  const nameOf = (book) => (isEn ? book.nameEn : book.name);

  const index = books.findIndex((book) => slugOf(book) === bookSlug);
  const number = Number(chapter);
  const book = books[index];
  if (!book || !Number.isInteger(number) || number < 1 || number > book.chaptersCount) {
    throw new Error(`Capítulo não encontrado (${lang}): ${bookSlug} ${chapter}`);
  }

  const neighbor = (offset) => {
    let i = index;
    let target = number + offset;
    if (target < 1) {
      i -= 1;
      if (i < 0) return null;
      target = books[i].chaptersCount;
    } else if (target > book.chaptersCount) {
      i += 1;
      if (i >= books.length) return null;
      target = 1;
    }
    const other = books[i];
    return { label: `${nameOf(other)} ${target}`, url: `${base}/${slugOf(other)}/${target}/` };
  };

  return {
    lang,
    book: {
      slug: slugOf(book),
      name: nameOf(book),
      testamentName: isEn ? book.testamentNameEn : book.testamentName,
      group: isEn ? book.groupEn : book.group,
      chaptersCount: book.chaptersCount,
      hubUrl: `${base}/${slugOf(book)}/`,
    },
    chapter: number,
    verses,
    prev: neighbor(-1),
    next: neighbor(1),
    versionLabel: isEn ? 'NIV' : 'NVI',
    equivalentUrl: isEn ? `/biblia/${book.slug}/${number}/` : `/en/bible/${book.slugEn}/${number}/`,
    books: books.map((item) => ({
      slug: slugOf(item),
      name: nameOf(item),
      abbrev: isEn ? undefined : item.abbrev,
      aliases: item.aliases,
      testament: item.testament,
      verses: verseCounts(item),
    })),
  };
}
