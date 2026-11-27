const SEPARATORS = /[\s.\-]+/g;
const REFERENCE = /^\s*(.*?[^\d\s:,])[\s.]*?(\d+)(?:(?:\s*[:.,]\s*|\s+)(\d+)(?:\s*[-–]\s*\d+)?)?\s*$/;

/** Nomes usados no dia a dia que não estão em books.json. Valor: slug do livro. */
const EXTRA_ALIASES = {
  canticosdoscanticos: 'canticos',
  cantares: 'canticos',
  cantaresdesalomao: 'canticos',
  salmo: 'salmos',
  psalm: 'psalms',
  ps: 'psalms',
  songofsongs: 'song-of-solomon',
  revelations: 'revelation',
  gen: 'genesis',
  mt: 'matthew',
  mk: 'mark',
  lk: 'luke',
  jn: 'john',
  jhn: 'john',
};

const exact = (value) => String(value).normalize('NFC').toLowerCase().replace(SEPARATORS, '');

export const fold = (value) =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(SEPARATORS, '');

const names = (book) => [book.name, book.abbrev].filter(Boolean);
const searchable = (book) => [
  ...names(book),
  book.slug,
  ...(book.aliases ?? []).filter((alias) => !/^\d+$/.test(alias)),
];

export function findBook(query, books) {
  const withAccents = exact(query);
  const folded = fold(query);
  if (!folded) return null;

  // Primeiro com acento ("jó" × "jo"), depois sem.
  const match =
    books.find((book) => names(book).some((value) => exact(value) === withAccents)) ??
    books.find((book) => searchable(book).some((value) => fold(value) === folded)) ??
    books.find((book) => book.slug === EXTRA_ALIASES[folded]);
  if (match) return match;

  if (folded.length < 2) return null;
  const prefixed = books.filter((book) => fold(book.name).startsWith(folded));
  return prefixed.length === 1 ? prefixed[0] : null;
}

export function parseReference(input, books) {
  const match = REFERENCE.exec(String(input));
  if (!match) return null;
  const book = findBook(match[1], books);
  if (!book) return null;

  const chapter = Number(match[2]);
  const verse = match[3] === undefined ? null : Number(match[3]);
  const chapters = book.verses.length;
  let problem = null;
  if (chapter < 1 || chapter > chapters) {
    problem = { type: 'chapter', max: chapters };
  } else if (verse !== null && (verse < 1 || verse > book.verses[chapter - 1])) {
    problem = { type: 'verse', max: book.verses[chapter - 1] };
  }
  return { book, chapter, verse, problem };
}

export function filterBooks(books, query, testament = 'all') {
  const part = REFERENCE.exec(String(query))?.[1] ?? String(query);
  const folded = fold(part);
  return books.filter((book) => {
    if (testament !== 'all' && book.testament !== testament) return false;
    if (!folded) return true;
    const direct = [...names(book), book.slug].some((value) => fold(value).includes(folded));
    return direct || findBook(part, [book]) !== null;
  });
}
