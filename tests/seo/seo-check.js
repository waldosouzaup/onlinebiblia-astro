import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const mode = process.argv[2];
const dist = path.resolve('dist');
const baselinePath = path.resolve('tests/seo/baseline.json');
const CHAPTER = /^(biblia|en\/bible)\/[^/]+\/\d+\/index\.html$/;

const first = (html, pattern) => html.match(pattern)?.[1] ?? '';
const all = (html, pattern, map = (m) => m[1]) => [...html.matchAll(pattern)].map(map);

function extract(html) {
  const heading = first(html, /<h1[^>]*>([\s\S]*?)<\/h1>/);
  return {
    title: first(html, /<title>([\s\S]*?)<\/title>/),
    description: first(html, /<meta name="description" content="([^"]*)"/),
    canonical: first(html, /<link rel="canonical" href="([^"]*)"/),
    hreflang: all(html, /<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g, (m) => `${m[1]} ${m[2]}`).join('|'),
    schema: all(html, /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g).join('|'),
    h1: heading
      .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    links: [...new Set(all(html, /<a\b[^>]*?\shref="(\/[^"]*)"/g))].sort(),
  };
}

async function collect() {
  const files = (await readdir(dist, { recursive: true })).map((f) => f.replaceAll('\\', '/'));
  // As páginas de leitura offline não são indexáveis: ficam fora da contagem.
  const html = files.filter((f) => f.endsWith('.html') && !f.startsWith('offline'));
  const chapters = {};
  for (const file of html.filter((f) => CHAPTER.test(f)).sort()) {
    chapters[file] = extract(await readFile(path.join(dist, file), 'utf8'));
  }
  return { pages: html.length, chapters };
}

const current = await collect();

if (mode === 'snapshot') {
  await writeFile(baselinePath, JSON.stringify(current));
  console.log(`Referência salva: ${current.pages} páginas, ${Object.keys(current.chapters).length} capítulos.`);
} else if (mode === 'compare') {
  const baseline = JSON.parse(await readFile(baselinePath, 'utf8'));
  const problems = [];
  if (current.pages !== baseline.pages) problems.push(`páginas: ${baseline.pages} → ${current.pages}`);
  for (const [file, before] of Object.entries(baseline.chapters)) {
    const after = current.chapters[file];
    if (!after) {
      problems.push(`${file}: página sumiu`);
      continue;
    }
    for (const field of ['title', 'description', 'canonical', 'hreflang', 'schema', 'h1']) {
      if (before[field] !== after[field]) {
        problems.push(`${file}: ${field} mudou\n  antes:  ${before[field].slice(0, 160)}\n  depois: ${after[field].slice(0, 160)}`);
      }
    }
    const links = new Set(after.links);
    // Os links de busca do cabeçalho antigo (#busca) saem junto com o cabeçalho.
    const missing = before.links.filter((link) => !links.has(link) && !link.endsWith('#busca'));
    if (missing.length) problems.push(`${file}: links ausentes ${missing.slice(0, 6).join(' ')}`);
  }
  if (problems.length) {
    console.error(problems.slice(0, 20).join('\n'));
    console.error(`\n${problems.length} diferença(s) de SEO.`);
    process.exit(1);
  }
  console.log(`SEO preservado em ${Object.keys(baseline.chapters).length} capítulos (${current.pages} páginas).`);
} else {
  console.error('Uso: node tests/seo/seo-check.js snapshot|compare');
  process.exit(2);
}
