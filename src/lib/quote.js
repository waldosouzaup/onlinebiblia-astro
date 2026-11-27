export function formatRanges(numbers) {
  const ranges = [];
  for (const number of [...numbers].sort((a, b) => a - b)) {
    const last = ranges.at(-1);
    if (last && number === last[1] + 1) last[1] = number;
    else ranges.push([number, number]);
  }
  return ranges.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ');
}

const withText = (verses) => verses.filter((v) => v.text).sort((a, b) => a.verse - b.verse);
const numbered = (verses) => verses.map((v) => `${v.verse}. ${v.text}`).join('\n');

export function buildQuote({ book, chapter, version, verses }) {
  const list = withText(verses);
  if (!list.length) return null;
  const title = `${book} ${chapter}:${formatRanges(list.map((v) => v.verse))} (${version})`;
  const body = list.length === 1 ? list[0].text : numbered(list);
  return { title, text: `"${body}"\n— ${title}` };
}

export const withLink = (text, url) => `${text}\n${url}`;

export function buildChapterText({ book, chapter, version, verses }) {
  return `${book} ${chapter} (${version})\n\n${numbered(withText(verses))}`;
}
