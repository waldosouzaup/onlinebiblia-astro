# Leitor premium: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um único leitor, em português e inglês, com tipografia de edição, controles que saem do caminho e experiência cuidada no celular e no computador.

**Architecture:** As páginas de capítulo passam a conter só dados e SEO e delegam a um componente `Reader`. O comportamento fica em módulos pequenos de JavaScript puro, ligados a cada página e encerrados por um `AbortController`; a lógica decidível fica em funções puras testadas com `node --test`. Fundações visuais (fontes, cores) mudam primeiro e valem para o site todo.

**Tech Stack:** Astro 5.18 estático com `ClientRouter`, JavaScript ESM, CSS puro, service worker próprio, `node:test`, Playwright (Chromium e WebKit), fontes `@fontsource-variable`.

**Spec:** [docs/superpowers/specs/2026-11-26-leitor-premium-design.md](../specs/2026-11-26-leitor-premium-design.md). Leia a especificação antes de começar.

## Global Constraints

- Trabalhar no ramo `redesign/leitor`. Não enviar ao GitHub sem pedido do usuário.
- Astro continua em `output: 'static'`; endereços atuais não mudam.
- Nenhuma biblioteca nova é enviada ao navegador. Novos pacotes: `@fontsource-variable/literata@5.3.0`, `@fontsource-variable/inter@5.3.0` (compilação) e `@playwright/test@1.65.1` (desenvolvimento).
- SEO das páginas de capítulo não pode regredir: título, descrição, canônico, `hreflang`, JSON-LD, texto do `h1` e links internos.
- Chaves de preferência: `onlinebiblia-theme`, `onlinebiblia-font-size`, `onlinebiblia-shortcuts`.
- Texto bíblico: Literata, 20px (16 a 32), entrelinha 1,7, coluna máxima de 33em.
- Nenhum texto de interface abaixo de 12px no leitor, no cabeçalho e no rodapé.
- Um único corte de layout: celular até 759,98px, computador a partir de 760px.
- Controles com pelo menos 44×44px. Sem rolagem lateral a 320px, inclusive com texto a 32px.
- Movimento: 120ms (toque), 180ms (interface), 320ms (folhas); animar só `transform`, `opacity` e cor; nunca `transition: all`, `ease-in` ou `scale(0)`; `hover` só com `(hover: hover) and (pointer: fine)`; ações pelo teclado são instantâneas.
- Classes CSS novas do leitor usam o prefixo `rd-`. Estados: `is-selected`, `is-omitted`.
- Armazenamento local indisponível não pode quebrar a página. Sem JavaScript, o texto e os links continuam funcionando.
- Todo commit termina com a linha `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Caminhos com colchetes precisam de aspas no shell: `'src/pages/biblia/[livro]/[capitulo].astro'`.

## Estrutura de arquivos

| Arquivo | Responsabilidade | Tarefa |
|---|---|---|
| `playwright.config.js`, `tests/e2e/static-server.js`, `tests/e2e/helpers.js` | Ambiente de teste | 1 |
| `tests/seo/seo-check.js` | Comparação de SEO antes e depois | 1 |
| `src/lib/reader-strings.js` | Textos do leitor em pt e en | 2 |
| `src/lib/reference.js` | Interpretar referências e filtrar livros | 2 |
| `src/lib/quote.js` | Intervalos e textos de cópia | 2 |
| `src/styles/tokens.css`, `src/styles/fonts.css` | Fundações | 3 |
| `src/scripts/reader/preferences.js` | Tema, tamanho e atalhos; painel Aa | 3, 9 |
| `src/components/SiteFooter.astro`, `src/scripts/pwa.js` | Rodapé e avisos em dois idiomas | 4 |
| `src/lib/reader-model.js` | Modelo único de dados do capítulo | 5 |
| `src/components/reader/Reader.astro`, `ReaderBar.astro`, `ChapterEnd.astro` | Marcação do leitor | 5 |
| `src/styles/reader.css` | Estilos do leitor | 5 a 9 |
| `src/scripts/reader/index.js`, `input-mode.js`, `navigation.js`, `chrome.js` | Ciclo de vida, navegação e barras | 6 |
| `src/scripts/reader/selection.js`, `src/components/reader/SelectionBar.astro` | Seleção, cópia e envio | 7 |
| `src/scripts/reader/sheet.js`, `picker.js`, `src/components/reader/BookPicker.astro` | Folhas, janelas e seletor | 8 |
| `src/components/reader/ReadingOptions.astro` | Painel Aa | 9 |
| `src/scripts/reader/gestures.js`, `keyboard.js` | Deslizar e atalhos | 10 |
| `integrations/sw-precache.js`, `public/sw.js` | Offline | 11 |

Em relação à especificação, há três arquivos a mais, para manter cada módulo com um papel só e testável: `reader-model.js`, `navigation.js` e `input-mode.js`.

---

### Task 1: Ambiente de testes e referência de SEO

Precisa vir antes de qualquer mudança visual, porque a referência de SEO é gerada a partir do site atual.

**Files:**
- Create: `playwright.config.js`
- Create: `tests/e2e/static-server.js`
- Create: `tests/e2e/helpers.js`
- Create: `tests/e2e/smoke.spec.js`
- Create: `tests/seo/seo-check.js`
- Modify: `package.json`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `startServer(port: number, root = 'dist'): Promise<http.Server>` em `tests/e2e/static-server.js`.
  - Em `tests/e2e/helpers.js`: `openReader(page, url)`, `ready(page)`, `stubClipboard(page)`, `copied(page): Promise<string|undefined>`, `swipe(page, { from, to, y, duration })`.
  - Comandos `npm test`, `npm run test:e2e`, `npm run seo:baseline`, `npm run test:seo`.

- [x] **Step 1: Instalar o Playwright**

```bash
npm install --save-dev @playwright/test@1.65.1
npx playwright install chromium webkit
```

Se o WebKit pedir bibliotecas do sistema, **não** use `sudo` sem autorização. Anote a mensagem, siga com `--project=desktop --project=celular` e informe ao usuário no fim: o WebKit não conta como aprovado.

- [x] **Step 2: Scripts no `package.json`**

Substituir o bloco `scripts`:

```json
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview",
    "astro": "astro",
    "test": "node --test \"tests/unit/**/*.test.js\"",
    "test:e2e": "astro build && playwright test",
    "seo:baseline": "astro build && node tests/seo/seo-check.js snapshot",
    "test:seo": "astro build && node tests/seo/seo-check.js compare"
  },
```

- [x] **Step 3: Ignorar artefatos de teste**

Acrescentar ao fim de `.gitignore`:

```text

# Testes
test-results/
playwright-report/
tests/seo/baseline.json
```

- [x] **Step 4: Servidor estático de teste**

`tests/e2e/static-server.js` (imita o Netlify: redireciona diretório sem barra e entrega `404.html`; pode ser desligado no teste offline):

```js
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

export function startServer(port, root = 'dist') {
  const base = path.resolve(root);
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let file = path.join(base, decodeURIComponent(url.pathname));
    if (!file.startsWith(base)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const info = await stat(file);
      if (info.isDirectory()) {
        if (!url.pathname.endsWith('/')) {
          res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end();
          return;
        }
        file = path.join(file, 'index.html');
      }
      const body = await readFile(file);
      res
        .writeHead(200, {
          'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
          'Cache-Control': 'no-store',
        })
        .end(body);
    } catch {
      const body = await readFile(path.join(base, '404.html')).catch(() => 'Not found');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(body);
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startServer(Number(process.argv[2] ?? 4399));
}
```

- [x] **Step 5: Configuração do Playwright**

`playwright.config.js`:

```js
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4399',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'node tests/e2e/static-server.js 4399',
    url: 'http://127.0.0.1:4399/',
    reuseExistingServer: false,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
  ],
});
```

- [x] **Step 6: Auxiliares dos testes**

`tests/e2e/helpers.js`:

```js
/** Espera o script do leitor ligar a página atual. */
export async function ready(page) {
  await page.locator('[data-reader][data-ready]').waitFor();
}

export async function openReader(page, url) {
  await page.goto(url);
  await ready(page);
}

/** Troca a área de transferência por uma lista em memória. Chamar antes de `goto`. */
export async function stubClipboard(page) {
  await page.addInitScript(() => {
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text) => void window.__copied.push(text) },
    });
  });
}

export function copied(page) {
  return page.evaluate(() => window.__copied.at(-1));
}

/** Deslize horizontal com eventos de ponteiro do tipo toque (funciona nos dois motores). */
export async function swipe(page, { from, to, y = 450, duration = 200 }) {
  await page.evaluate(
    async ({ from, to, y, duration }) => {
      const target = document.elementFromPoint(from, y) ?? document.body;
      const send = (type, x) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: 7,
            pointerType: 'touch',
            isPrimary: true,
            clientX: x,
            clientY: y,
          }),
        );
      const steps = 8;
      send('pointerdown', from);
      for (let step = 1; step <= steps; step += 1) {
        await new Promise((resolve) => setTimeout(resolve, duration / steps));
        send('pointermove', from + ((to - from) * step) / steps);
      }
      send('pointerup', to);
    },
    { from, to, y, duration },
  );
}
```

- [x] **Step 7: Teste de fumaça**

`tests/e2e/smoke.spec.js`:

```js
import { test, expect } from '@playwright/test';

test('o capítulo abre nos dois idiomas', async ({ page }) => {
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('h1')).toContainText('Salmos');
  await page.goto('/en/bible/psalms/23/');
  await expect(page.locator('h1')).toContainText('Psalms');
});
```

- [x] **Step 8: Rodar o teste de fumaça**

Run: `npm run test:e2e`
Expected: PASS em `desktop`, `celular` e `iphone`.

- [x] **Step 9: Verificador de SEO**

`tests/seo/seo-check.js`:

```js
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
  const html = files.filter((f) => f.endsWith('.html'));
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
```

- [x] **Step 10: Gerar a referência e conferir**

Run: `npm run seo:baseline`
Expected: `Referência salva: 2516 páginas, 2378 capítulos.`

Run: `npm run test:seo`
Expected: `SEO preservado em 2378 capítulos (2516 páginas).`

Se `tests/seo/baseline.json` for perdido depois da Tarefa 5, regenere a partir do commit `9c048a1` em um `git worktree` temporário e copie o arquivo.

- [x] **Step 11: Commit**

```bash
git add package.json package-lock.json .gitignore playwright.config.js tests
git commit -m "test: ambiente de testes e referencia de SEO" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Funções puras (textos, referências e cópias)

**Files:**
- Create: `src/lib/reader-strings.js`
- Create: `src/lib/reference.js`
- Create: `src/lib/quote.js`
- Test: `tests/unit/reference.test.js`
- Test: `tests/unit/quote.test.js`

**Interfaces:**
- Consumes: `src/data/books.json`.
- Produces:
  - `stringsFor(lang: 'pt'|'en')` → objeto de textos (chaves definidas abaixo).
  - Tipo `PickerBook = { slug, name, abbrev?, aliases?, testament: 'old'|'new', verses: number[] }` (`verses.length` é o número de capítulos).
  - `fold(value): string`
  - `findBook(query: string, books: PickerBook[]): PickerBook | null`
  - `parseReference(input: string, books): null | { book, chapter: number, verse: number|null, problem: null | { type: 'chapter'|'verse', max: number } }`
  - `filterBooks(books, query: string, testament: 'all'|'old'|'new' = 'all'): PickerBook[]`
  - `formatRanges(numbers: number[]): string`
  - `buildQuote({ book, chapter, version, verses: {verse,text}[] }): null | { title, text }` (sem link)
  - `withLink(text, url): string`
  - `buildChapterText({ book, chapter, version, verses }): string`

- [x] **Step 1: Testes de referência (vão falhar)**

`tests/unit/reference.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findBook, filterBooks, parseReference } from '../../src/lib/reference.js';

const raw = JSON.parse(
  readFileSync(new URL('../../src/data/books.json', import.meta.url), 'utf8').replace(/^﻿/, ''),
);
const model = (lang) =>
  raw.map((b) => ({
    slug: lang === 'en' ? b.slugEn : b.slug,
    name: lang === 'en' ? b.nameEn : b.name,
    abbrev: lang === 'en' ? undefined : b.abbrev,
    aliases: b.aliases,
    testament: b.testament,
    verses: Array(b.chaptersCount).fill(40),
  }));
const pt = model('pt');
const en = model('en');

const short = (input, books = pt) => {
  const r = parseReference(input, books);
  return r && [r.book.slug, r.chapter, r.verse];
};

test('formatos aceitos em português', () => {
  assert.deepEqual(short('joão 3'), ['joao', 3, null]);
  assert.deepEqual(short('jo 3 16'), ['joao', 3, 16]);
  assert.deepEqual(short('jo 3:16'), ['joao', 3, 16]);
  assert.deepEqual(short('1 jo 2.3'), ['1-joao', 2, 3]);
  assert.deepEqual(short('Cânticos dos Cânticos 2'), ['canticos', 2, null]);
  assert.deepEqual(short('salmos23'), ['salmos', 23, null]);
  assert.deepEqual(short('salm 119:35'), ['salmos', 119, 35]);
  assert.deepEqual(short('genesis 1'), ['genesis', 1, null]);
  assert.deepEqual(short('jo 3:16-18'), ['joao', 3, 16]);
});

test('"jó" é Jó e "jo" é João', () => {
  assert.equal(findBook('jó', pt).slug, 'jo');
  assert.equal(findBook('jo', pt).slug, 'joao');
});

test('formatos aceitos em inglês', () => {
  assert.deepEqual(short('john 3 16', en), ['john', 3, 16]);
  assert.deepEqual(short('1 john 2:3', en), ['1-john', 2, 3]);
  assert.deepEqual(short('ps 23', en), ['psalms', 23, null]);
  assert.deepEqual(short('song of songs 2', en), ['song-of-solomon', 2, null]);
  assert.deepEqual(short('rom 8', en), ['romans', 8, null]);
});

test('sem número ou livro desconhecido não é referência', () => {
  assert.equal(parseReference('romanos', pt), null);
  assert.equal(parseReference('1 samuel', pt), null);
  assert.equal(parseReference('xyz 3', pt), null);
  assert.equal(parseReference('23', pt), null);
  assert.equal(parseReference('', pt), null);
});

test('capítulo ou versículo inexistente informa o limite', () => {
  assert.deepEqual(parseReference('joão 30', pt).problem, { type: 'chapter', max: 21 });
  assert.deepEqual(parseReference('joão 3 99', pt).problem, { type: 'verse', max: 40 });
  assert.deepEqual(parseReference('joão 0', pt).problem, { type: 'chapter', max: 21 });
  assert.equal(parseReference('joão 3 16', pt).problem, null);
});

test('filtro de livros ignora acentos e respeita o testamento', () => {
  assert.ok(filterBooks(pt, 'exodo').some((b) => b.slug === 'exodo'));
  assert.equal(filterBooks(pt, '', 'new').length, 27);
  assert.equal(filterBooks(pt, '', 'old').length, 39);
  assert.deepEqual(filterBooks(pt, 'romanos 8').map((b) => b.slug), ['romanos']);
  assert.equal(filterBooks(pt, 'zzz').length, 0);
});
```

- [x] **Step 2: Testes de cópia (vão falhar)**

`tests/unit/quote.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildChapterText, buildQuote, formatRanges, withLink } from '../../src/lib/quote.js';

const meta = { book: 'Salmos', chapter: 23, version: 'NVI' };

test('intervalos', () => {
  assert.equal(formatRanges([3, 1, 2, 5]), '1–3, 5');
  assert.equal(formatRanges([7]), '7');
  assert.equal(formatRanges([]), '');
});

test('um versículo', () => {
  const quote = buildQuote({ ...meta, verses: [{ verse: 1, text: 'O Senhor é o meu pastor.' }] });
  assert.equal(quote.title, 'Salmos 23:1 (NVI)');
  assert.equal(quote.text, '"O Senhor é o meu pastor."\n— Salmos 23:1 (NVI)');
  assert.equal(withLink(quote.text, 'https://x/#verse-1'), `${quote.text}\nhttps://x/#verse-1`);
});

test('vários versículos, em ordem e numerados', () => {
  const quote = buildQuote({ ...meta, verses: [{ verse: 2, text: 'B' }, { verse: 1, text: 'A' }] });
  assert.equal(quote.text, '"1. A\n2. B"\n— Salmos 23:1–2 (NVI)');
});

test('versículos vazios ficam fora', () => {
  assert.equal(buildQuote({ ...meta, verses: [{ verse: 1, text: '' }] }), null);
  assert.equal(
    buildChapterText({ ...meta, verses: [{ verse: 1, text: 'A' }, { verse: 2, text: '' }, { verse: 3, text: 'C' }] }),
    'Salmos 23 (NVI)\n\n1. A\n3. C',
  );
});
```

- [x] **Step 3: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL com `Cannot find module .../src/lib/reference.js` e `.../quote.js`.

- [x] **Step 4: `src/lib/reference.js`**

```js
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
```

- [x] **Step 5: `src/lib/quote.js`**

```js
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
```

- [x] **Step 6: `src/lib/reader-strings.js`**

```js
const pt = {
  home: '/',
  base: '/biblia',
  homeLabel: 'Online Bíblia — página inicial',
  skip: 'Ir para o texto',
  versionSwitch: 'Ler este capítulo em inglês (NIV)',
  options: 'Opções de leitura',
  optionsTitle: 'Leitura',
  chapterNav: 'Navegar entre capítulos',
  prev: 'Capítulo anterior',
  next: 'Próximo capítulo',
  openChapters: 'Escolher capítulo',
  openBooks: 'Escolher livro',
  verseLabel: (n) => `Versículo ${n}`,
  omitted: 'Versículo não incluído nesta tradução',
  endLabel: 'Fim do capítulo',
  upNext: 'A seguir',
  allChapters: (book) => `Todos os capítulos de ${book}`,
  bookPage: (book) => `Página do livro de ${book}`,
  crumbs: 'Caminho de navegação',
  crumbHome: 'Início',
  crumbBible: 'Bíblia',
  chapterWord: (n) => `Capítulo ${n}`,
  selection: 'Versículos selecionados',
  copy: 'Copiar',
  copied: 'Copiado',
  copyFailed: 'Não foi possível copiar',
  share: 'Compartilhar',
  clear: 'Limpar seleção',
  limit: (n) => `Você pode selecionar no máximo ${n} versículos.`,
  chapterCopied: 'Capítulo copiado',
  close: 'Fechar',
  back: 'Voltar aos livros',
  pickerTitle: 'Livros',
  searchLabel: 'Buscar livro ou referência',
  searchPlaceholder: 'Livro ou referência: jo 3 16',
  filterLabel: 'Filtrar por testamento',
  all: 'Todos',
  old: 'Antigo',
  new: 'Novo',
  noBooks: 'Nenhum livro encontrado',
  goTo: (label) => `Ir para ${label}`,
  chapterLimit: (book, n) => `${book} tem ${n} ${n === 1 ? 'capítulo' : 'capítulos'}`,
  verseLimit: (book, chapter, n) => `${book} ${chapter} tem ${n} versículos`,
  textSize: 'Tamanho do texto',
  smaller: 'Diminuir o texto',
  larger: 'Aumentar o texto',
  reset: 'Restaurar',
  theme: 'Tema',
  dark: 'Escuro',
  light: 'Claro',
  copyChapter: 'Copiar capítulo',
  shortcuts: 'Atalhos de teclado (← → /)',
};

const en = {
  home: '/en/',
  base: '/en/bible',
  homeLabel: 'Online Bible — home',
  skip: 'Skip to the text',
  versionSwitch: 'Read this chapter in Portuguese (NVI)',
  options: 'Reading options',
  optionsTitle: 'Reading',
  chapterNav: 'Navigate between chapters',
  prev: 'Previous chapter',
  next: 'Next chapter',
  openChapters: 'Choose chapter',
  openBooks: 'Choose book',
  verseLabel: (n) => `Verse ${n}`,
  omitted: 'Verse not included in this translation',
  endLabel: 'End of chapter',
  upNext: 'Up next',
  allChapters: (book) => `All chapters of ${book}`,
  bookPage: (book) => `${book} book page`,
  crumbs: 'Breadcrumb',
  crumbHome: 'Home',
  crumbBible: 'Bible',
  chapterWord: (n) => `Chapter ${n}`,
  selection: 'Selected verses',
  copy: 'Copy',
  copied: 'Copied',
  copyFailed: 'Could not copy',
  share: 'Share',
  clear: 'Clear selection',
  limit: (n) => `You can select a maximum of ${n} verses.`,
  chapterCopied: 'Chapter copied',
  close: 'Close',
  back: 'Back to books',
  pickerTitle: 'Books',
  searchLabel: 'Search a book or reference',
  searchPlaceholder: 'Book or reference: john 3 16',
  filterLabel: 'Filter by testament',
  all: 'All',
  old: 'Old',
  new: 'New',
  noBooks: 'No books found',
  goTo: (label) => `Go to ${label}`,
  chapterLimit: (book, n) => `${book} has ${n} ${n === 1 ? 'chapter' : 'chapters'}`,
  verseLimit: (book, chapter, n) => `${book} ${chapter} has ${n} verses`,
  textSize: 'Text size',
  smaller: 'Smaller text',
  larger: 'Larger text',
  reset: 'Reset',
  theme: 'Theme',
  dark: 'Dark',
  light: 'Light',
  copyChapter: 'Copy chapter',
  shortcuts: 'Keyboard shortcuts (← → /)',
};

export const READER_STRINGS = { pt, en };
export const stringsFor = (lang) => READER_STRINGS[lang === 'en' ? 'en' : 'pt'];
```

- [x] **Step 7: Rodar e ver passar**

Run: `npm test`
Expected: PASS, 10 testes.

- [x] **Step 8: Commit**

```bash
git add src/lib/reader-strings.js src/lib/reference.js src/lib/quote.js tests/unit
git commit -m "feat(leitor): textos, interpretacao de referencias e formatos de copia" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Fundações (fontes, cores, preferências)

Vale para o site inteiro. O leitor antigo continua funcionando, já com a paleta nova.

**Files:**
- Create: `src/styles/tokens.css`
- Create: `src/styles/fonts.css`
- Create: `src/scripts/reader/preferences.js`
- Modify: `src/layouts/BaseLayout.astro`
- Modify: `src/scripts/theme.js`
- Modify: `src/styles/global.css`
- Modify: `public/site.webmanifest`
- Modify: `package.json`
- Test: `tests/unit/preferences.test.js`
- Test: `tests/e2e/foundations.spec.js`

**Interfaces:**
- Consumes: nada.
- Produces, em `src/scripts/reader/preferences.js`:
  - `SIZE = { min: 16, max: 32, initial: 20 }`
  - `KEYS = { theme, size, shortcuts }` (nomes de chave)
  - `THEME_COLORS = { dark: '#12100d', light: '#f8f4eb' }`
  - `clampSize(value): number`
  - `readPrefs(storage?): { theme: 'dark'|'light', size: number, shortcuts: boolean }`
  - `savePref(key: 'theme'|'size'|'shortcuts', value, storage?): void` (atalhos: `'on'`/`'off'`)
  - `applyPrefs(doc: Document, prefs): void`
- Produces: variáveis CSS de `tokens.css`.

- [x] **Step 1: Instalar as fontes**

```bash
npm install @fontsource-variable/literata@5.3.0 @fontsource-variable/inter@5.3.0
```

- [x] **Step 2: Teste de preferências (vai falhar)**

`tests/unit/preferences.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPrefs, clampSize, readPrefs, savePref } from '../../src/scripts/reader/preferences.js';

const memoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
const broken = {
  getItem() { throw new Error('bloqueado'); },
  setItem() { throw new Error('bloqueado'); },
};

test('limites do tamanho do texto', () => {
  assert.equal(clampSize(null), 20);
  assert.equal(clampSize('abc'), 20);
  assert.equal(clampSize(10), 16);
  assert.equal(clampSize('40'), 32);
  assert.equal(clampSize('22.4'), 22);
});

test('padrões e valores salvos', () => {
  assert.deepEqual(readPrefs(memoryStorage()), { theme: 'dark', size: 20, shortcuts: true });
  const saved = memoryStorage({
    'onlinebiblia-theme': 'light',
    'onlinebiblia-font-size': '24',
    'onlinebiblia-shortcuts': 'off',
  });
  assert.deepEqual(readPrefs(saved), { theme: 'light', size: 24, shortcuts: false });
});

test('armazenamento bloqueado não quebra e lembra durante a visita', () => {
  assert.equal(readPrefs(broken).theme, 'dark');
  savePref('theme', 'light', broken);
  assert.equal(readPrefs(broken).theme, 'light');
});

test('aplica tema, tamanho e cor do navegador', () => {
  const meta = { value: '', setAttribute(_, v) { this.value = v; } };
  const style = new Map();
  const doc = {
    documentElement: { dataset: {}, style: { setProperty: (k, v) => style.set(k, v) } },
    querySelector: () => meta,
  };
  applyPrefs(doc, { theme: 'light', size: 24 });
  assert.equal(doc.documentElement.dataset.theme, 'light');
  assert.equal(style.get('--reading-size'), '24px');
  assert.equal(meta.value, '#f8f4eb');
});
```

Run: `npm test`
Expected: FAIL com módulo não encontrado.

- [x] **Step 3: `src/scripts/reader/preferences.js`**

```js
export const SIZE = { min: 16, max: 32, initial: 20 };
export const KEYS = {
  theme: 'onlinebiblia-theme',
  size: 'onlinebiblia-font-size',
  shortcuts: 'onlinebiblia-shortcuts',
};
export const THEME_COLORS = { dark: '#12100d', light: '#f8f4eb' };

/** Valores que o armazenamento recusou: valem só durante a visita. */
const memory = new Map();

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function clampSize(value) {
  const size = Math.round(Number(value));
  if (!Number.isFinite(size) || size <= 0) return SIZE.initial;
  return Math.min(SIZE.max, Math.max(SIZE.min, size));
}

export function readPrefs(storage = defaultStorage()) {
  const get = (key) => {
    if (memory.has(key)) return memory.get(key);
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  return {
    theme: get(KEYS.theme) === 'light' ? 'light' : 'dark',
    size: clampSize(get(KEYS.size)),
    shortcuts: get(KEYS.shortcuts) !== 'off',
  };
}

export function savePref(key, value, storage = defaultStorage()) {
  const name = KEYS[key];
  try {
    storage.setItem(name, String(value));
    memory.delete(name);
  } catch {
    memory.set(name, String(value));
  }
}

export function applyPrefs(doc, prefs) {
  const root = doc.documentElement;
  root.dataset.theme = prefs.theme;
  root.style.setProperty('--reading-size', `${prefs.size}px`);
  doc.querySelector('meta[data-theme-color]')?.setAttribute('content', THEME_COLORS[prefs.theme]);
}
```

Run: `npm test`
Expected: PASS.

- [x] **Step 4: Teste de navegador das fundações (vai falhar)**

`tests/e2e/foundations.spec.js`:

```js
import { test, expect } from '@playwright/test';

const contrast = (locator) =>
  locator.evaluate((element) => {
    const parse = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
    const lum = (c) => {
      const [r, g, b] = parse(c).map((v) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(element);
    const [high, low] = [lum(style.color), lum(style.backgroundColor)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  });

test('fontes são servidas pelo próprio site', async ({ page }) => {
  const external = [];
  page.on('request', (r) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) external.push(r.url());
  });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  expect(external).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check('20px Literata') && document.fonts.check('14px Inter'))).toBe(true);
  await expect(page.locator('link[rel="preload"][as="font"]')).toHaveCount(2);
});

for (const theme of ['dark', 'light']) {
  test(`paleta e botão principal no tema ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('onlinebiblia-theme', value), theme);
    await page.goto('/biblia/salmos/');
    const expected = theme === 'dark' ? 'rgb(18, 16, 13)' : 'rgb(248, 244, 235)';
    await expect(page.locator('body')).toHaveCSS('background-color', expected);
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', theme === 'dark' ? '#12100d' : '#f8f4eb');
    expect(await contrast(page.locator('.primary-read-btn'))).toBeGreaterThanOrEqual(4.5);
  });
}

test('tema claro continua após a troca de página', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('onlinebiblia-theme', 'light'));
  await page.goto('/biblia/salmos/');
  await page.evaluate(() => {
    window.__themes = [];
    new MutationObserver(() => window.__themes.push(document.documentElement.dataset.theme)).observe(
      document.documentElement,
      { attributes: true, attributeFilter: ['data-theme'] },
    );
  });
  await page.locator('.primary-read-btn').click();
  await page.waitForURL('**/biblia/salmos/1/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => window.__themes.includes('dark'))).toBe(false);
});
```

Run: `npm run test:e2e`
Expected: FAIL em `foundations.spec.js`.

- [x] **Step 5: `src/styles/fonts.css`**

```css
@font-face {
  font-family: 'Literata';
  font-style: normal;
  font-weight: 200 900;
  font-display: swap;
  src: url('../../node_modules/@fontsource-variable/literata/files/literata-latin-opsz-normal.woff2') format('woff2');
}

@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url('../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2') format('woff2');
}
```

- [x] **Step 6: `src/styles/tokens.css`**

```css
:root {
  color-scheme: dark;
  --page: #12100d;
  --surface: #1b1814;
  --surface-soft: #221e18;
  --surface-tint: #241e14;
  --ink: #ded7c9;
  --ink-strong: #f5efe3;
  --muted: #a29a8b;
  --line: rgba(240, 230, 210, 0.1);
  --accent: #d6b273;
  --accent-strong: #e8c98f;
  --accent-soft: rgba(214, 178, 115, 0.14);
  --gold: #d6b273;
  --gold-soft: rgba(214, 178, 115, 0.14);
  --on-accent: #12100d;
  --shadow: 0 24px 64px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0, 0, 0, 0.3);

  --ui-font: 'Inter', system-ui, -apple-system, sans-serif;
  --reading-font: 'Literata', Georgia, serif;
  --reading-size: 20px;
  --reading-line-height: 1.7;
  --reading-color: var(--ink);

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;
  --space-9: 96px;
  --radius-control: 8px;
  --radius-sheet: 16px;
  --radius-pill: 999px;

  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --dur-press: 120ms;
  --dur-ui: 180ms;
  --dur-sheet: 320ms;

  font-family: var(--ui-font);
  font-synthesis: style;
  text-rendering: optimizeLegibility;
}

:root[data-theme='light'] {
  color-scheme: light;
  --page: #f8f4eb;
  --surface: #fffcf6;
  --surface-soft: #f1ebdf;
  --surface-tint: #f3ead6;
  --ink: #2b2620;
  --ink-strong: #17130e;
  --muted: #6a6255;
  --line: #e5ddcc;
  --accent: #7d5a17;
  --accent-strong: #5f430f;
  --accent-soft: #f0e4c8;
  --gold: #7d5a17;
  --gold-soft: #f0e4c8;
  --on-accent: #fffcf6;
  --shadow: 0 16px 44px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05);
}
```

- [x] **Step 7: Converter o `global.css`**

Criar o script descartável `leitor-cores.py` na pasta temporária da sessão (fora do projeto) e rodar da raiz do projeto com `python3 -I`:

```python
import pathlib
import re

path = pathlib.Path('src/styles/global.css')
css = path.read_text()

# Os três blocos :root do topo passam para tokens.css.
css = css[css.index('* { box-sizing'):]

css = css.replace('::selection { background: #dce9df; color: #183427; }',
                  '::selection { background: var(--accent-soft); color: var(--ink-strong); }')
css = css.replace('outline: 3px solid #b3cdb9', 'outline: 2px solid var(--accent)')


def mix(variable):
    return lambda m: f'color-mix(in srgb, var({variable}) {round(float(m.group(1)) * 100)}%, transparent)'


css = re.sub(r'rgba\(146,\s*191,\s*160,\s*([\d.]+)\)', mix('--accent'), css)
css = re.sub(r'rgba\((?:18,\s*21,\s*19|24,\s*34,\s*28),\s*([\d.]+)\)', mix('--surface'), css)
css = re.sub(r'rgba\(251,\s*249,\s*245,\s*([\d.]+)\)', mix('--surface'), css)
css = re.sub(
    r'rgba\((?:55,\s*89,\s*69|35,\s*51,\s*42|28,\s*38,\s*32|24,\s*36,\s*28|30,\s*40,\s*34|14,\s*20,\s*17),\s*([\d.]+)\)',
    r'rgba(0, 0, 0, \1)', css)

for selector, old, new in [
    ('.primary-read-btn', '#ffffff', 'var(--on-accent)'),
    ('.copy-pix-button', '#0a0c0b', 'var(--on-accent)'),
    ('.search-reset-btn:hover', '#ffffff', 'var(--on-accent)'),
    ('.pwa-toast', '#ffffff', 'var(--ink-strong)'),
]:
    pattern = re.compile(r'(^' + re.escape(selector) + r'\s*\{[^}]*?)(?<![-\w])color:\s*' + re.escape(old), re.M)
    css, count = pattern.subn(lambda m: m.group(1) + 'color: ' + new, css, count=1)
    assert count == 1, selector

css = re.sub(r"^:root\[data-theme='light'\] \.pwa-toast \{[^}]*\}\n", '', css, flags=re.M)

css += """
/* Escala tipográfica do cabeçalho e do rodapé */
.primary-nav a { font-size: 14px; }
.brand-copy small,
.footer-tagline,
.footer-copy,
.pwa-header-install-text,
.pwa-footer-install-btn,
.pwa-offline-status-btn,
.support-project-btn { font-size: 12px; }
@media (max-width: 780px) {
  .brand-copy strong { font-size: 16px; }
  .brand-copy small { font-size: 12px; }
}
"""
path.write_text(css)
```

Se algum `assert` falhar, abrir a regra citada em `global.css`, ajustar o par seletor/cor do script ao texto real, restaurar com `git checkout src/styles/global.css` e rodar de novo.

Depois conferir que não sobraram verdes:

Run: `grep -nE "#(92bfa0|bde5cb|375945|1e3a2a|e2ede5|eaf1eb|171b18|141f17|121513|0a0c0b|fbf9f5)|rgba\((146, ?191|55, ?89|35, ?51|28, ?38)" src/styles/global.css`
Expected: apenas linhas dentro de regras do leitor antigo (`.picker-`, `.verse-`, `.dock-`), que a Tarefa 5 remove. Qualquer outra linha deve ser trocada por `var(--accent)`, `var(--on-accent)` ou `var(--surface)` conforme o papel.

- [x] **Step 8: `BaseLayout.astro`**

1. No frontmatter, trocar `import '../styles/global.css';` por:

```astro
import '../styles/fonts.css';
import '../styles/tokens.css';
import '../styles/global.css';
import literataUrl from '../../node_modules/@fontsource-variable/literata/files/literata-latin-opsz-normal.woff2?url';
import interUrl from '../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
```

2. Substituir o início do `<head>` (o comentário e o `<script is:inline>` do tema, mais `charset` e `viewport`) por:

```astro
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#12100d" data-theme-color />

    <!-- Tema e tamanho do texto antes da primeira pintura -->
    <script is:inline>
      try {
        const root = document.documentElement;
        const light = localStorage.getItem('onlinebiblia-theme') === 'light';
        const size = Math.round(Number(localStorage.getItem('onlinebiblia-font-size')));
        root.dataset.theme = light ? 'light' : 'dark';
        if (size > 0) root.style.setProperty('--reading-size', Math.min(32, Math.max(16, size)) + 'px');
        if (light) document.querySelector('meta[data-theme-color]').setAttribute('content', '#f8f4eb');
      } catch (_) {}
    </script>
```

3. Apagar as três linhas `<meta name="theme-color" ...>` antigas.
4. Substituir o bloco `<!-- Typography Fonts ... -->` (os três `<link>` do Google) por:

```astro
    <link rel="preload" href={literataUrl} as="font" type="font/woff2" crossorigin="anonymous" />
    <link rel="preload" href={interUrl} as="font" type="font/woff2" crossorigin="anonymous" />
```

- [x] **Step 9: `src/scripts/theme.js`**

Substituir o arquivo inteiro:

```js
import { applyPrefs, readPrefs, savePref } from './reader/preferences.js';

const LABELS = {
  pt: { dark: 'Usar tema claro', light: 'Usar tema escuro' },
  en: { dark: 'Use light theme', light: 'Use dark theme' },
};

function initTheme() {
  const root = document.documentElement;
  const themeButtons = document.querySelectorAll('[data-theme-toggle]');
  const mobileButton = document.querySelector('[data-mobile-menu]');
  const nav = document.querySelector('.primary-nav');

  function sync() {
    const label = LABELS[root.lang === 'en' ? 'en' : 'pt'][root.dataset.theme];
    themeButtons.forEach((button) => {
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
    });
  }

  applyPrefs(document, readPrefs());
  sync();

  themeButtons.forEach((button) => {
    button.onclick = () => {
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      savePref('theme', theme);
      applyPrefs(document, readPrefs());
      sync();
    };
  });

  if (mobileButton && nav) {
    mobileButton.onclick = () => {
      const isOpen = mobileButton.getAttribute('aria-expanded') === 'true';
      mobileButton.setAttribute('aria-expanded', String(!isOpen));
      nav.classList.toggle('is-open', !isOpen);
    };

    nav.querySelectorAll('a').forEach((link) => {
      link.onclick = () => {
        nav.classList.remove('is-open');
        mobileButton.setAttribute('aria-expanded', 'false');
      };
    });
  }
}

// Aplica as preferências no documento novo antes de ele aparecer.
document.addEventListener('astro:before-swap', (event) => applyPrefs(event.newDocument, readPrefs()));
initTheme();
document.addEventListener('astro:page-load', initTheme);
```

- [x] **Step 10: Manifesto**

Em `public/site.webmanifest`, trocar o valor de `background_color` e de `theme_color` para `"#12100d"`.

- [x] **Step 11: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: tudo PASS.

- [x] **Step 12: Commit**

```bash
git add package.json package-lock.json src public/site.webmanifest tests
git commit -m "feat(design): fundacoes com Literata local, paleta de tinta e dourado" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Rodapé e avisos do app em dois idiomas

**Files:**
- Modify: `src/components/SiteFooter.astro`
- Modify: `src/layouts/BaseLayout.astro`
- Modify: `src/scripts/pwa.js`
- Modify: `src/styles/global.css`
- Test: `tests/e2e/footer.spec.js`

**Interfaces:**
- Consumes: `lang` do `BaseLayout`.
- Produces: `<SiteFooter lang={'pt'|'en'} showNav={boolean} />`; `nav.footer-nav` quando `showNav`.

- [x] **Step 1: Teste (vai falhar)**

`tests/e2e/footer.spec.js`:

```js
import { test, expect } from '@playwright/test';

test('rodapé em inglês nas páginas em inglês', async ({ page }) => {
  await page.goto('/en/bible/psalms/23/');
  const footer = page.locator('.site-footer');
  await expect(footer).toContainText('Support the project');
  await expect(footer).toContainText('A quiet place to be with the Word.', { useInnerText: false });
  await expect(footer).not.toContainText('Apoiar');
  await expect(footer.locator('[data-pwa-offline-status]')).not.toContainText('Bíblia');
});

test('rodapé em português e navegação só no leitor', async ({ page }) => {
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('.site-footer')).toContainText('Apoiar o projeto');
  await expect(page.locator('.footer-nav a')).toHaveCount(4);
  await page.goto('/biblia/salmos/');
  await expect(page.locator('.footer-nav')).toHaveCount(0);
});
```

Run: `npm run test:e2e`
Expected: FAIL em `footer.spec.js`.

- [x] **Step 2: Textos no frontmatter do `SiteFooter.astro`**

Substituir o frontmatter vazio (`---` / `---`) por:

```astro
---
const { lang = 'pt', showNav = false } = Astro.props;
const isEn = lang === 'en';
const t = isEn
  ? {
      tagline: 'A quiet place to be with the Word.',
      install: 'Install the app',
      offlineTitle: 'Tap to check or download the whole Bible for offline reading',
      offline: 'Check offline reading',
      support: 'Support the project',
      close: 'Close popup',
      supportTitle: 'Support our project',
      leadBefore: 'This app was created by',
      leadAfter: 'to help people who want to read the Bible online in a simple and accessible way.',
      sublead: 'If this project has helped you, consider supporting it with a small donation.',
      pixLabel: 'Pix key for donations (Brazil)',
      copyTitle: 'Copy the Pix key to the clipboard',
      copy: 'Copy key',
      copied: 'Copied!',
      pasted: '✓ Key copied! Paste it in your banking app.',
      gratitude: 'Thank you so much for your kindness and support! ✨',
      dismiss: 'Close',
      nav: 'Site navigation',
      home: 'Home',
      homeUrl: '/en/',
      concordance: 'Concordance',
    }
  : {
      tagline: 'Um lugar tranquilo para estar com a Palavra.',
      install: 'Instalar App no Celular',
      offlineTitle: 'Toque para verificar ou baixar toda a Bíblia para ler sem internet',
      offline: 'Verificar leitura offline',
      support: 'Apoiar o projeto',
      close: 'Fechar popup',
      supportTitle: 'Apoie Nosso Projeto',
      leadBefore: 'Este aplicativo foi criado por',
      leadAfter: 'para ajudar pessoas que desejam ler a Bíblia online de forma simples e acessível.',
      sublead: 'Se este projeto te ajudou, considere apoiar com uma pequena doação.',
      pixLabel: 'Chave Pix para doação',
      copyTitle: 'Copiar chave Pix para a área de transferência',
      copy: 'Copiar Chave',
      copied: 'Copiado!',
      pasted: '✓ Chave copiada! Cole no aplicativo do seu banco.',
      gratitude: 'Muito obrigado pelo seu carinho e apoio à continuidade deste projeto! ✨',
      dismiss: 'Fechar',
      nav: 'Navegação do site',
      home: 'Início',
      homeUrl: '/',
      concordance: 'Concordância',
    };
---
```

- [x] **Step 3: Usar os textos na marcação**

Em `SiteFooter.astro`, trocar cada texto fixo pela chave correspondente. O nome que está dentro de `<strong>` e a chave Pix não mudam.

| Texto ou atributo atual | Novo |
|---|---|
| `Um lugar tranquilo para estar com a Palavra.` | `{t.tagline}` |
| `Instalar App no Celular` | `{t.install}` |
| `title="Toque para verificar ou baixar toda a Bíblia para ler sem internet"` | `title={t.offlineTitle}` |
| `Bíblia Pronta para Ler Offline` | `{t.offline}` |
| `<span>Apoiar o projeto</span>` | `<span>{t.support}</span>` |
| `aria-label="Fechar popup"` | `aria-label={t.close}` |
| `Apoie Nosso Projeto` | `{t.supportTitle}` |
| `Este aplicativo foi criado por` | `{t.leadBefore}` |
| `para ajudar pessoas que desejam ler a Bíblia online de forma simples e acessível.` | `{t.leadAfter}` |
| `Se este projeto te ajudou, considere apoiar com uma pequena doação.` | `{t.sublead}` |
| `Chave Pix para doação` | `{t.pixLabel}` |
| `title="Copiar chave Pix para a área de transferência"` | `title={t.copyTitle}` |
| `<span id="copy-pix-text">Copiar Chave</span>` | `<span id="copy-pix-text">{t.copy}</span>` |
| `✓ Chave copiada! Cole no aplicativo do seu banco.` | `{t.pasted}` |
| `Muito obrigado pelo seu carinho e apoio à continuidade deste projeto! ✨` | `{t.gratitude}` |
| `Fechar` (botão `#dismiss-support-modal`) | `{t.dismiss}` |

No `<dialog id="support-modal" ...>`, acrescentar `data-copy={t.copy} data-copied={t.copied}`.

Antes de `<span class="footer-copy">`, inserir:

```astro
    {showNav && (
      <nav class="footer-nav" aria-label={t.nav}>
        <a href={t.homeUrl}>{t.home}</a>
        <a href="/biblia/">Bíblia (PT)</a>
        <a href="/en/bible/">Bible (EN)</a>
        <a href="/concordancia/">{t.concordance}</a>
      </nav>
    )}
```

No `<script>` do rodapé, trocar as duas ocorrências de `copyText.textContent = 'Copiar Chave'` por `copyText.textContent = modal.dataset.copy` e `copyText.textContent = 'Copiado!'` por `copyText.textContent = modal.dataset.copied`.

- [x] **Step 4: Passar as propriedades no `BaseLayout.astro`**

Trocar `<SiteFooter />` por:

```astro
    <SiteFooter lang={lang === 'en' ? 'en' : 'pt'} showNav={isReadingPage} />
```

- [x] **Step 5: Estilo da navegação do rodapé**

Acrescentar ao fim de `global.css`:

```css
.footer-nav {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 var(--space-4);
  font-size: 14px;
}
.footer-nav a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  color: var(--muted);
}
@media (hover: hover) and (pointer: fine) {
  .footer-nav a:hover { color: var(--accent-strong); }
}
```

- [x] **Step 6: Textos do `pwa.js`**

Inserir logo após `let isOfflineReady = false;`:

```js
const PWA_STRINGS = {
  pt: {
    syncing: 'Baixando Bíblia para leitura offline...',
    downloaded: '✓ Bíblia completa baixada! Pronta para uso sem internet.',
    ready: 'Bíblia 100% pronta para ler offline',
    readyTitle: 'Todos os 66 livros e 1.189 capítulos estão salvos no aparelho',
    missing: 'Toque para baixar a Bíblia offline',
    missingTitle: 'Clique para baixar todos os livros e ler sem internet',
    installing: '📲 Instalando a Online Bíblia...',
    alreadyInstalled: '✓ A Bíblia já está instalada no seu aparelho!',
    online: '✓ Conexão com a internet restabelecida.',
    offline: '📡 Modo Offline ativado. Você pode continuar lendo todos os 66 livros da Bíblia sem internet.',
    installed: '🎉 Online Bíblia instalada com sucesso! A Bíblia completa está pronta para você ler offline.',
    updating: 'Nova versão disponível. Atualizando em segundo plano...',
    close: 'Fechar',
    iosTitle: 'Instalar no iPhone / iPad',
    iosLead: 'Tenha a Bíblia Sagrada completa na tela inicial do seu aparelho para ler mesmo sem conexão de internet:',
    iosStep1: 'Toque no botão de <strong>Compartilhar</strong> do Safari',
    iosStep1End: '(na barra inferior do navegador).',
    iosStep2: 'Role as opções e selecione <strong>Adicionar à Tela de Início</strong> (ícone com um sinal <strong>+</strong>).',
    iosStep3: 'Toque em <strong>Adicionar</strong> no canto superior direito.',
    iosDone: 'Pronto! O ícone da Online Bíblia será criado e funcionará sem internet!',
    ok: 'Entendi',
  },
  en: {
    syncing: 'Downloading the Bible for offline reading...',
    downloaded: '✓ The whole Bible is downloaded and ready to read offline.',
    ready: 'The Bible is ready to read offline',
    readyTitle: 'All 66 books and 1,189 chapters are saved on this device',
    missing: 'Tap to download the Bible for offline use',
    missingTitle: 'Download every book and read without internet',
    installing: '📲 Installing Online Bible...',
    alreadyInstalled: '✓ The Bible is already installed on your device!',
    online: '✓ You are back online.',
    offline: '📡 You are offline. You can keep reading all 66 books of the Bible.',
    installed: '🎉 Online Bible installed. The whole Bible is ready to read offline.',
    updating: 'A new version is available. Updating in the background...',
    close: 'Close',
    iosTitle: 'Install on iPhone / iPad',
    iosLead: 'Keep the whole Bible on your home screen and read it even without internet:',
    iosStep1: 'Tap the <strong>Share</strong> button in Safari',
    iosStep1End: '(in the bottom bar of the browser).',
    iosStep2: 'Scroll the options and choose <strong>Add to Home Screen</strong> (the <strong>+</strong> icon).',
    iosStep3: 'Tap <strong>Add</strong> in the top right corner.',
    iosDone: 'Done! The Online Bible icon will be created and will work offline.',
    ok: 'Got it',
  },
};

const currentLang = () => (document.documentElement.lang === 'en' ? 'en' : 'pt');
const text = () => PWA_STRINGS[currentLang()];
```

Depois substituir, no mesmo arquivo:

| Trecho atual | Novo |
|---|---|
| `b.textContent = 'Baixando Bíblia para leitura offline...';` | `b.textContent = text().syncing;` |
| `showPwaToast('✓ Bíblia completa baixada! Pronta para uso sem internet.');` | `showPwaToast(text().downloaded);` |
| `badge.innerHTML = '<span class="pwa-dot-green"></span> <span>Bíblia 100% pronta para ler offline</span>';` | ``badge.innerHTML = `<span class="pwa-dot-green"></span> <span>${text().ready}</span>`;`` |
| `badge.setAttribute('title', 'Todos os 66 livros e 1.189 capítulos estão salvos no aparelho');` | `badge.setAttribute('title', text().readyTitle);` |
| `badge.innerHTML = '<span class="pwa-dot-amber"></span> <span>Toque para baixar a Bíblia offline</span>';` | ``badge.innerHTML = `<span class="pwa-dot-amber"></span> <span>${text().missing}</span>`;`` |
| `badge.setAttribute('title', 'Clique para baixar todos os livros e ler sem internet');` | `badge.setAttribute('title', text().missingTitle);` |
| `showPwaToast('📲 Instalando a Online Bíblia...');` | `showPwaToast(text().installing);` |
| `showPwaToast('✓ A Bíblia já está instalada no seu aparelho!');` | `showPwaToast(text().alreadyInstalled);` |
| `showPwaToast('✓ Conexão com a internet restabelecida.', 3000);` | `showPwaToast(text().online, 3000);` |
| `showPwaToast('📡 Modo Offline ativado. ...', 6000);` | `showPwaToast(text().offline, 6000);` |
| `showPwaToast('🎉 Online Bíblia instalada com sucesso! ...');` | `showPwaToast(text().installed);` |
| `showPwaToast('Nova versão disponível. Atualizando em segundo plano...');` | `showPwaToast(text().updating);` |

Em `showIosInstallModal`, trocar as duas primeiras linhas do corpo e a de `modal.id` por:

```js
  const id = `ios-install-dialog-${currentLang()}`;
  let modal = document.getElementById(id);
  if (!modal) {
    const t = text();
    modal = document.createElement('dialog');
    modal.id = id;
```

E no HTML do modal usar: `aria-label="${t.close}"`, `<h3>${t.iosTitle}</h3>`, `<p class="modal-lead">${t.iosLead}</p>`, `<li>${t.iosStep1} <span class="ios-share-glyph" ...>…SVG atual…</span> ${t.iosStep1End}</li>`, `<li>${t.iosStep2}</li>`, `<li>${t.iosStep3}</li>`, `<p class="modal-gratitude">${t.iosDone}</p>`, botão `${t.ok}`.

- [x] **Step 7: Verificar**

Run: `npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: PASS.

- [x] **Step 8: Commit**

```bash
git add src tests
git commit -m "feat(i18n): rodape e avisos do app em ingles nas paginas em ingles" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Leitor estático (marcação, estilos e troca das páginas)

Entrega a página de leitura completa sem JavaScript: texto, barras, abertura, fim do capítulo. As funções antigas (seleção, seletor, painel) voltam nas Tarefas 6 a 10; isso é esperado dentro do ramo.

**Files:**
- Modify: `src/lib/bible.js`
- Create: `src/lib/reader-model.js`
- Create: `src/components/reader/Reader.astro`
- Create: `src/components/reader/ReaderBar.astro`
- Create: `src/components/reader/ChapterEnd.astro`
- Create: `src/styles/reader.css`
- Modify: `src/pages/biblia/[livro]/[capitulo].astro` (substituição completa)
- Modify: `src/pages/en/bible/[book]/[chapter].astro` (substituição completa)
- Modify: `src/layouts/BaseLayout.astro`
- Modify: `src/styles/global.css`
- Delete: `src/components/BookChapterPickerModal.astro`, `src/scripts/reader.js`
- Test: `tests/e2e/reader.spec.js`

**Interfaces:**
- Consumes: `stringsFor` (Tarefa 2), variáveis de `tokens.css` (Tarefa 3).
- Produces:
  - `getVerseCounts(lang, order): number[]` em `bible.js`.
  - `getReaderModel(lang: 'pt'|'en', bookSlug, chapter)` → `{ lang, book: { slug, name, testamentName, group, chaptersCount, hubUrl }, chapter, verses: {verse,text}[], prev: {label,url}|null, next: {label,url}|null, versionLabel, equivalentUrl, books: PickerBook[] }`.
  - `<Reader model={model} />`.
  - Contrato de marcação usado pelos scripts:

| Seletor | Elemento |
|---|---|
| `[data-reader]` | Raiz, com `data-lang`, `data-book`, `data-chapter`, `data-version` |
| `script[data-reader-data]` | JSON `{ books, bookSlug, chapter, base, prev, next }` |
| `[data-swipe-surface]` | `<main>` |
| `[data-reader-page]` | `<article>` do capítulo |
| `[data-verses]` | Contêiner dos versículos |
| `.rd-verse[data-verse]`, `.rd-num`, `.rd-words` | Versículo, número e texto |
| `[data-chrome="top"]`, `[data-chrome="bottom"]` | Barras |
| `a[data-nav="prev|next|jump"]` | Links de capítulo |
| `[data-open-picker="books|chapters"]` | Abrem o seletor |
| `[data-open-options]` | Abre o painel Aa |
| `[data-chapter-end]` | Fim do capítulo |

- [x] **Step 1: Teste (vai falhar)**

`tests/e2e/reader.spec.js`:

```js
import { test, expect } from '@playwright/test';

const PAGES = ['/biblia/1-tessalonicenses/1/', '/biblia/salmos/119/', '/en/bible/matthew/17/'];

for (const [width, height, limit] of [[1440, 900, 400], [390, 844, 340]]) {
  test(`primeiro versículo até ${limit}px em ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const url of ['/biblia/salmos/23/', '/biblia/1-tessalonicenses/1/']) {
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const box = await page.locator('#verse-1').boundingBox();
      expect(box.y, url).toBeLessThanOrEqual(limit);
    }
  });
}

test('sem rolagem lateral a 320px com texto a 32px', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('onlinebiblia-font-size', '32'));
  await page.setViewportSize({ width: 320, height: 640 });
  for (const url of PAGES) {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(320);
  }
});

for (const width of [320, 1440]) {
  test(`controles com pelo menos 44px a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/biblia/salmos/23/');
    await page.locator('.rd-chapters summary').click();
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('[data-reader] :is(a, button, summary), .site-footer :is(a, button)')]
        .filter((el) => !el.matches('.rd-num, .rd-skip') && !el.closest('dialog') && el.checkVisibility())
        .map((el) => ({ name: el.textContent.trim().slice(0, 30) || el.className, ...el.getBoundingClientRect().toJSON() }))
        .filter((r) => r.width < 43.5 || r.height < 43.5)
        .map((r) => `${r.name} ${Math.round(r.width)}×${Math.round(r.height)}`),
    );
    expect(small).toEqual([]);
  });
}

test('tipografia e numeração', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/biblia/salmos/23/');
  const text = page.locator('.rd-text');
  await expect(text).toHaveCSS('font-size', '20px');
  await expect(text).toHaveCSS('line-height', '34px');
  expect(await text.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Literata');
  await expect(page.locator('#verse-1 .rd-num')).toHaveCSS('position', 'absolute');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#verse-1 .rd-num')).not.toHaveCSS('position', 'absolute');
});

test('estrutura nova, sem os controles antigos', async ({ page }) => {
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('.site-header, #back-to-top')).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText(/Salmos\s+23/);
  await expect(page.locator('.rd-next')).toHaveAttribute('href', '/biblia/salmos/24/');
  await expect(page.locator('.rd-chapters a[aria-current="page"]')).toHaveText('23');
  await expect(page.locator('a[data-nav="next"]').first()).toHaveAttribute('data-astro-prefetch', 'load');
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveCount(1);
});

test('pontas da Bíblia desativam a seta sem destino', async ({ page }) => {
  await page.goto('/biblia/genesis/1/');
  await expect(page.locator('.rd-chapnav a[rel="prev"]')).toHaveCount(0);
  await expect(page.locator('.rd-chapnav [aria-disabled="true"]')).toHaveCount(1);
});

test('versículo omitido mostra aviso', async ({ page }) => {
  await page.goto('/en/bible/matthew/17/');
  await expect(page.locator('#verse-21')).toHaveClass(/is-omitted/);
  await expect(page.locator('#verse-21')).toContainText('Verse not included in this translation');
});

test('sem JavaScript o texto e os links funcionam', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('#verse-1 .rd-words')).toBeVisible();
  await page.locator('.rd-next').click();
  await expect(page).toHaveURL(/\/biblia\/salmos\/24\/$/);
  await context.close();
});
```

Run: `npm run test:e2e`
Expected: FAIL em `reader.spec.js`.

- [x] **Step 2: Contagem de versículos em `bible.js`**

Acrescentar depois de `getAvailableVersions`:

```js
// Quantidade de versículos de cada capítulo (usada pelo seletor para validar referências)
export function getVerseCounts(lang, order) {
  const source = lang === 'en' ? enNivRaw : versions.nvi.data;
  return source[order - 1].chapters.map((chapter) =>
    Array.isArray(chapter) ? chapter.length : chapter.verses.length,
  );
}
```

- [x] **Step 3: `src/lib/reader-model.js`**

```js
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
```

- [x] **Step 4: `src/components/reader/ReaderBar.astro`**

```astro
---
import { stringsFor } from '../../lib/reader-strings.js';

const { model } = Astro.props;
const s = stringsFor(model.lang);
const { prev, next } = model;
---

<header class="rd-top" data-chrome="top">
  <div class="rd-top-inner">
    <a class="rd-brand" href={s.home} aria-label={s.homeLabel}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M5.5 7.5c4.8-1.6 8.3-.8 10.5 1.6v17c-2.2-2.4-5.7-3.2-10.5-1.6v-17Z" />
        <path d="M26.5 7.5C21.7 5.9 18.2 6.7 16 9.1v17c2.2-2.4 5.7-3.2 10.5-1.6v-17Z" />
      </svg>
    </a>
    <a class="rd-version" href={model.equivalentUrl} title={s.versionSwitch}>{model.versionLabel}</a>
    <button type="button" class="rd-aa" data-open-options aria-haspopup="dialog" aria-label={s.options} title={s.options}>Aa</button>
  </div>
</header>

<nav class="rd-chapnav" data-chrome="bottom" aria-label={s.chapterNav}>
  {prev ? (
    <a href={prev.url} rel="prev" data-nav="prev" data-astro-prefetch="load" aria-label={`${s.prev}: ${prev.label}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
    </a>
  ) : (
    <span aria-disabled="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></span>
  )}
  <button type="button" data-open-picker="chapters" aria-haspopup="dialog" title={s.openChapters}>
    {model.book.name} {model.chapter}
  </button>
  {next ? (
    <a href={next.url} rel="next" data-nav="next" data-astro-prefetch="load" aria-label={`${s.next}: ${next.label}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
    </a>
  ) : (
    <span aria-disabled="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></span>
  )}
</nav>
```

- [x] **Step 5: `src/components/reader/ChapterEnd.astro`**

```astro
---
import { stringsFor } from '../../lib/reader-strings.js';

const { model } = Astro.props;
const s = stringsFor(model.lang);
const { book, chapter, prev, next } = model;
const chapters = Array.from({ length: book.chaptersCount }, (_, i) => i + 1);
---

<nav class="rd-end" data-chapter-end aria-label={s.endLabel}>
  {next && (
    <a class="rd-next" href={next.url} rel="next" data-nav="next" data-astro-prefetch="load">
      <span class="rd-kicker">{s.upNext}</span>
      <span class="rd-next-name">{next.label}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
    </a>
  )}
  {prev && (
    <a class="rd-prev" href={prev.url} rel="prev" data-nav="prev" data-astro-prefetch="load">← {prev.label}</a>
  )}

  {book.chaptersCount > 1 && (
    <details class="rd-chapters">
      <summary>{s.allChapters(book.name)}</summary>
      <ol>
        {chapters.map((number) => (
          <li>
            <a
              href={`${book.hubUrl}${number}/`}
              data-nav="jump"
              aria-current={number === chapter ? 'page' : undefined}
              aria-label={`${book.name} ${number}`}
            >{number}</a>
          </li>
        ))}
      </ol>
    </details>
  )}
  <a class="rd-hub" href={book.hubUrl}>{s.bookPage(book.name)}</a>

  <ol class="rd-crumbs" aria-label={s.crumbs}>
    {model.lang === 'pt' && <li><a href="/">{s.crumbHome}</a></li>}
    <li><a href={`${s.base}/`}>{s.crumbBible}</a></li>
    <li><a href={book.hubUrl}>{book.name}</a></li>
    <li aria-current="page">{s.chapterWord(chapter)}</li>
  </ol>
</nav>
```

- [x] **Step 6: `src/components/reader/Reader.astro`**

```astro
---
import '../../styles/reader.css';
import ReaderBar from './ReaderBar.astro';
import ChapterEnd from './ChapterEnd.astro';
import { stringsFor } from '../../lib/reader-strings.js';

const { model } = Astro.props;
const s = stringsFor(model.lang);
const { book, chapter, verses } = model;

const clientData = JSON.stringify({
  books: model.books,
  bookSlug: book.slug,
  chapter,
  base: s.base,
  prev: model.prev,
  next: model.next,
}).replaceAll('<', '\\u003c');
---

<div class="rd" data-reader data-lang={model.lang} data-book={book.name} data-chapter={chapter} data-version={model.versionLabel}>
  <a class="rd-skip" href="#rd-text">{s.skip}</a>
  <ReaderBar model={model} />

  <main class="rd-main" data-swipe-surface>
    <article class="rd-page" data-reader-page>
      <header class="rd-opening">
        <p class="rd-eyebrow">{book.testamentName} · {book.group}</p>
        <h1 class="rd-title">
          <button type="button" class="rd-title-book" data-open-picker="books" aria-haspopup="dialog" title={s.openBooks}>{book.name}</button>
          <button type="button" class="rd-title-num" data-open-picker="chapters" aria-haspopup="dialog" title={s.openChapters}>{chapter}</button>
        </h1>
      </header>

      <div class="rd-text" id="rd-text" data-verses tabindex="-1">
        {verses.map((v) =>
          v.text ? (
            <p class="rd-verse" id={`verse-${v.verse}`} data-verse={v.verse}>
              <button type="button" class="rd-num" aria-pressed="false" aria-label={s.verseLabel(v.verse)}>{v.verse}</button>
              <span class="rd-words">{v.text}</span>
            </p>
          ) : (
            <p class="rd-verse is-omitted" id={`verse-${v.verse}`} data-verse={v.verse}>
              <span class="rd-num">{v.verse}</span>
              <span class="rd-omitted">{s.omitted}</span>
            </p>
          ),
        )}
      </div>
    </article>

    <ChapterEnd model={model} />
  </main>

  <script is:inline type="application/json" data-reader-data set:html={clientData}></script>
</div>
```

- [x] **Step 7: `src/styles/reader.css` (base)**

```css
/* ===== Base ===== */
html:has([data-reader]) {
  scroll-behavior: auto;
  scroll-padding-block: 80px;
  /* Também no <html>, que recebe os toques durante a transição entre capítulos. */
  touch-action: pan-y pinch-zoom;
}
.rd {
  --rd-top: 56px;
  --rd-safe-top: env(safe-area-inset-top, 0px);
  --rd-safe-bottom: env(safe-area-inset-bottom, 0px);
}
.rd [hidden] { display: none !important; }
.rd :is(a, button, summary) {
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
.rd :is(button, summary) { cursor: pointer; }
.rd :is(.rd-top, .rd-chapnav, .rd-title, summary) {
  -webkit-user-select: none;
  user-select: none;
}
.rd button { color: inherit; }
.rd :is(button, .rd-version, .rd-chapnav a, .rd-next, .rd-chapters li a, .rd-grid a, .rd-goto) { transition: transform var(--dur-press) var(--ease-out); }
.rd :is(button, .rd-version, .rd-chapnav a, .rd-next, .rd-chapters li a, .rd-grid a, .rd-goto):active { transform: scale(0.97); }

.rd-skip {
  position: fixed;
  left: var(--space-4);
  top: -80px;
  z-index: 60;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-control);
  background: var(--accent);
  color: var(--on-accent);
  font-size: 14px;
  font-weight: 600;
}
.rd-skip:focus { top: calc(var(--space-2) + var(--rd-safe-top)); }

/* ===== Barras ===== */
.rd-top {
  position: fixed;
  inset: 0 0 auto;
  z-index: 30;
  padding-top: var(--rd-safe-top);
  background: color-mix(in srgb, var(--page) 94%, transparent);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.rd-top-inner {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: var(--rd-top);
  max-width: 1040px;
  margin-inline: auto;
  padding-inline: max(var(--space-2), env(safe-area-inset-left)) max(var(--space-2), env(safe-area-inset-right));
}
.rd-brand,
.rd-version,
.rd-aa,
.rd-chapnav > * {
  display: inline-grid;
  place-items: center;
  min-width: 44px;
  min-height: 44px;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
}
.rd-brand { margin-right: auto; color: var(--gold); }
.rd-brand svg { width: 28px; height: 28px; }
.rd-version { color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: 0.08em; }
.rd-aa { font-family: var(--reading-font); font-size: 18px; }

.rd-chapnav {
  position: fixed;
  inset: auto 0 0;
  z-index: 31;
  display: grid;
  grid-template-columns: 56px 1fr 56px;
  align-items: center;
  padding: var(--space-2) max(var(--space-2), env(safe-area-inset-right)) calc(var(--space-2) + var(--rd-safe-bottom)) max(var(--space-2), env(safe-area-inset-left));
  border-top: 1px solid var(--line);
  background: color-mix(in srgb, var(--page) 94%, transparent);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.rd-chapnav button {
  color: var(--ink-strong);
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.rd-chapnav [aria-disabled='true'] { opacity: 0.3; }

/* ===== Página ===== */
.rd-main {
  min-height: 100dvh;
  padding: calc(var(--rd-top) + var(--rd-safe-top) + var(--space-4)) max(var(--space-5), env(safe-area-inset-right)) var(--space-6) max(var(--space-5), env(safe-area-inset-left));
  overflow-x: clip;
  touch-action: pan-y pinch-zoom;
}
.rd-page,
.rd-end {
  max-width: calc(var(--reading-size) * 33);
  margin-inline: auto;
}
.rd-opening { margin-bottom: var(--space-5); text-align: center; }
.rd-eyebrow {
  margin: 0 0 var(--space-3);
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.rd-title {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0;
  color: var(--ink-strong);
  font-family: var(--reading-font);
  font-weight: 400;
  letter-spacing: -0.02em;
}
.rd-title button {
  min-width: 44px;
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  font: inherit;
  letter-spacing: inherit;
}
.rd-title .rd-title-book { font-size: clamp(32px, 6.5vw, 48px); line-height: 1.15; overflow-wrap: anywhere; }
.rd-title .rd-title-num { font-size: clamp(88px, 18vw, 152px); font-variant-numeric: lining-nums; line-height: 0.9; }

.rd-text {
  color: var(--reading-color);
  font-family: var(--reading-font);
  font-size: var(--reading-size);
  line-height: var(--reading-line-height);
  font-optical-sizing: auto;
}
.rd-text:focus { outline: none; }
.rd-verse {
  position: relative;
  margin: 0 -0.25em 0.5em;
  padding: 0 0.25em;
  border-radius: var(--radius-control);
  overflow-wrap: break-word;
}
.rd-text .rd-num {
  padding: 0 0.4em 0 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-family: var(--ui-font);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  vertical-align: 0.6em;
}
.rd-omitted { color: var(--muted); font-family: var(--ui-font); font-size: 14px; }

/* ===== Fim do capítulo ===== */
.rd-end {
  display: grid;
  justify-items: start;
  gap: var(--space-2);
  margin-top: var(--space-7);
  padding-top: var(--space-6);
  border-top: 1px solid var(--line);
  font-size: 14px;
}
.rd-next {
  display: grid;
  grid-template-columns: 1fr auto;
  justify-self: stretch;
  align-items: center;
  gap: var(--space-1) var(--space-4);
  padding: var(--space-5) var(--space-4);
  border-radius: var(--radius-sheet);
  background: var(--surface);
}
.rd-kicker { color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; }
.rd-next-name { grid-column: 1; color: var(--ink-strong); font-family: var(--reading-font); font-size: 24px; }
.rd-next svg { grid-column: 2; grid-row: 1 / span 2; color: var(--gold); width: 24px; height: 24px; }
.rd-prev,
.rd-hub,
.rd-chapters summary {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--muted);
}
.rd-chapters { justify-self: stretch; }
.rd-chapters summary::after { content: '⌄'; margin-left: var(--space-2); }
.rd-chapters[open] summary::after { content: '⌃'; }
.rd-chapters summary { list-style: none; }
.rd-chapters summary::-webkit-details-marker { display: none; }
.rd-chapters ol {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
  gap: var(--space-1);
  margin: var(--space-2) 0;
  padding: 0;
  list-style: none;
}
.rd-chapters li a {
  display: grid;
  place-items: center;
  min-height: 44px;
  border-radius: var(--radius-control);
  background: var(--surface);
  font-variant-numeric: tabular-nums;
}
.rd-chapters li a[aria-current='page'] { background: var(--accent); color: var(--on-accent); font-weight: 600; }
.rd-crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-2);
  margin: var(--space-5) 0 0;
  padding: 0;
  color: var(--muted);
  font-size: 12px;
  list-style: none;
}
.rd-crumbs li { display: inline-flex; align-items: center; min-height: 44px; }
.rd-crumbs li + li::before { content: '/'; margin-right: var(--space-2); }
.rd-crumbs a { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; }

/* ===== Rodapé nas páginas de leitura ===== */
body:has([data-reader]) .site-footer { padding-bottom: calc(88px + env(safe-area-inset-bottom, 0px)); }
body:has([data-reader]) .site-footer :is(a, button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
}
body:has([data-reader]) .site-footer [hidden] { display: none; }

@media (hover: hover) and (pointer: fine) {
  .rd :is(.rd-brand, .rd-version, .rd-aa, .rd-chapnav a, .rd-chapnav button, .rd-title button):hover { background: var(--surface-soft); }
  .rd :is(.rd-prev, .rd-hub, .rd-chapters summary, .rd-crumbs a):hover { color: var(--accent-strong); }
  .rd .rd-next:hover { background: var(--surface-soft); }
}

/* ===== Computador ===== */
@media (min-width: 760px) {
  .rd { --rd-top: 64px; }
  .rd-chapnav {
    inset: calc(var(--rd-safe-top) + 10px) auto auto 50%;
    grid-template-columns: 44px minmax(180px, auto) 44px;
    translate: -50% 0;
    padding: 0;
    border: 0;
    background: transparent;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .rd-main {
    padding-top: calc(var(--rd-top) + var(--rd-safe-top) + var(--space-6));
    padding-inline: 72px;
  }
  .rd-opening { margin-bottom: var(--space-6); }
  .rd-text .rd-num {
    position: absolute;
    top: 0;
    right: 100%;
    display: flex;
    align-items: center;
    height: calc(var(--reading-size) * 1.7);
    padding: 0 var(--space-3) 0 var(--space-2);
  }
  body:has([data-reader]) .site-footer { padding-bottom: var(--space-6); }
}
```

- [x] **Step 8: Substituir a página em português**

Conteúdo completo de `src/pages/biblia/[livro]/[capitulo].astro`. O frontmatter de SEO é o atual, sem mudanças de texto:

```astro
---
import BaseLayout from '../../../layouts/BaseLayout.astro';
import Reader from '../../../components/reader/Reader.astro';
import { getAllChapterPaths } from '../../../lib/bible.js';
import { getReaderModel } from '../../../lib/reader-model.js';

export async function getStaticPaths() {
  return getAllChapterPaths();
}

const { bookSlug, chapter } = Astro.props;
const model = getReaderModel('pt', bookSlug, chapter);
const { book, verses } = model;

// Generate excerpt for SEO description
const excerpt = verses.slice(0, 2).map((v) => `${v.verse}. ${v.text}`).join(' ');
const seoDescription = `Leia ${book.name} ${chapter} na Bíblia Sagrada (NVI): "${excerpt.slice(0, 150)}..." Leitura completa versículo por versículo com conforto visual.`;

const siteUrl = 'https://onlinebiblia.com';
const pageUrl = `${siteUrl}/biblia/${book.slug}/${chapter}/`;
const bookUrl = `${siteUrl}/biblia/${book.slug}/`;

const breadcrumbSchema = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Início',
      item: `${siteUrl}/`,
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: 'Bíblia',
      item: `${siteUrl}/biblia/`,
    },
    {
      '@type': 'ListItem',
      position: 3,
      name: book.name,
      item: bookUrl,
    },
    {
      '@type': 'ListItem',
      position: 4,
      name: `Capítulo ${chapter}`,
      item: pageUrl,
    },
  ],
};

const chapterSchema = {
  '@context': 'https://schema.org',
  '@type': 'Chapter',
  name: `${book.name} ${chapter}`,
  headline: `${book.name} ${chapter} — Bíblia Sagrada (NVI)`,
  description: seoDescription,
  url: pageUrl,
  inLanguage: 'pt-BR',
  position: chapter,
  pageStart: chapter,
  pageEnd: chapter,
  isPartOf: {
    '@type': 'Book',
    name: `Livro de ${book.name}`,
    url: bookUrl,
    inLanguage: 'pt-BR',
    isPartOf: {
      '@type': 'Book',
      name: 'Bíblia Sagrada (Nova Versão Internacional - NVI)',
      url: `${siteUrl}/biblia/`,
    },
  },
};
---

<BaseLayout
  title={`${book.name} ${chapter} — Bíblia Sagrada NVI | Online Bíblia`}
  description={seoDescription}
  page="biblia"
  isReadingPage={true}
  equivalentUrl={model.equivalentUrl}
  schema={[breadcrumbSchema, chapterSchema]}
>
  <Reader model={model} />
</BaseLayout>
```

- [x] **Step 9: Substituir a página em inglês**

Conteúdo completo de `src/pages/en/bible/[book]/[chapter].astro`:

```astro
---
import BaseLayout from "../../../../layouts/BaseLayout.astro";
import Reader from "../../../../components/reader/Reader.astro";
import { getAllEnglishChapterPaths } from "../../../../lib/bible.js";
import { getReaderModel } from "../../../../lib/reader-model.js";

export async function getStaticPaths() {
  return getAllEnglishChapterPaths();
}

const { bookSlug, chapter } = Astro.props;
const model = getReaderModel("en", bookSlug, chapter);
const { book, verses } = model;

// Generate excerpt for SEO description
const excerpt = verses
  .slice(0, 2)
  .map((v) => `${v.verse}. ${v.text}`)
  .join(" ");
const seoDescription = `Read ${book.name} ${chapter} in the Holy Bible (NIV): "${excerpt.slice(0, 150)}..." Clean, lightweight chapter reader with verse-by-verse navigation.`;

const siteUrl = "https://onlinebiblia.com";
const pageUrl = `${siteUrl}/en/bible/${book.slug}/${chapter}/`;
const bookUrl = `${siteUrl}/en/bible/${book.slug}/`;

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Bible",
      item: `${siteUrl}/en/bible/`,
    },
    {
      "@type": "ListItem",
      position: 2,
      name: book.name,
      item: bookUrl,
    },
    {
      "@type": "ListItem",
      position: 3,
      name: `Chapter ${chapter}`,
      item: pageUrl,
    },
  ],
};

const chapterSchema = {
  "@context": "https://schema.org",
  "@type": "Chapter",
  name: `${book.name} ${chapter}`,
  headline: `${book.name} ${chapter} — Holy Bible (NIV)`,
  description: seoDescription,
  url: pageUrl,
  inLanguage: "en",
  position: chapter,
  pageStart: chapter,
  pageEnd: chapter,
  isPartOf: {
    "@type": "Book",
    name: `Book of ${book.name}`,
    url: bookUrl,
    inLanguage: "en",
    isPartOf: {
      "@type": "Book",
      name: "Holy Bible (New International Version - NIV)",
      url: `${siteUrl}/en/bible/`,
    },
  },
};
---

<BaseLayout
  title={`${book.name} ${chapter} — Holy Bible (NIV) | Online Bible`}
  description={seoDescription}
  page="bible-en"
  isReadingPage={true}
  equivalentUrl={model.equivalentUrl}
  schema={[breadcrumbSchema, chapterSchema]}
>
  <Reader model={model} />
</BaseLayout>
```

- [x] **Step 10: `BaseLayout.astro`**

Envolver o botão "voltar ao topo" em uma condição e tirar a classe de leitura do `body`:

```astro
  <body data-page={page}>
    <slot />
    <SiteFooter lang={lang === 'en' ? 'en' : 'pt'} showNav={isReadingPage} />

    <!-- Back to Top floating button -->
    {!isReadingPage && (
      <button
        id="back-to-top"
        type="button"
        class="back-to-top-btn"
        aria-label={lang === 'en' ? 'Back to top' : 'Voltar ao topo da página'}
        title={lang === 'en' ? 'Back to top' : 'Voltar ao topo'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 19V5M5 12l7-7 7 7"/>
        </svg>
      </button>
    )}
```

- [x] **Step 11: Remover os arquivos antigos**

```bash
git rm src/components/BookChapterPickerModal.astro src/scripts/reader.js
```

- [x] **Step 12: Podar o CSS do leitor antigo**

Criar o script descartável `podar-css.py` na pasta temporária da sessão e rodar da raiz do projeto com `python3 -I`:

```python
import pathlib
import re

DEAD = set('''
action-bar-buttons action-btn book-index book-picker-card book-picker-modal bottom-chapters-strip
bottom-nav-grid btn-text chapter-bottom-nav chapter-count chapter-header chapter-indicator chapter-main-num
chapter-main-num-btn chapter-main-title chapter-meta-line chapter-nav-bar chapter-nav-btn chapter-picker-pill
chapter-picker-wrapper chapter-reading-card chapter-select chapter-title-btn chapter-title-chevron clear-btn
copy-btn demo-notice desktop-only disabled dock-btn dock-focus-btn dock-scale dock-symbol focus-exit-close
focus-exit-dot focus-exit-pill font-controls icon-text-btn is-current is-focus-mode is-highlighted meta-tag
nav-card nav-card-dir nav-card-title nav-select nav-select-book nav-select-chapter picker-back-btn
picker-book-btn picker-book-meta picker-books-grid picker-chap-bookname picker-chap-header picker-chapter-btn
picker-chapters-grid picker-close-btn picker-empty-state picker-header picker-header-icon picker-search-bar
picker-search-clear picker-search-input picker-stage picker-tab picker-tabs picker-title-group pill-divider
quick-nav-controls reader-extra-controls reader-floating-dock reader-sticky-toolbar reading-content
reading-page reading-status search-empty search-form search-icon search-result search-results
search-results-title select-wrapper selected-verse-count selected-verse-label selection-backdrop
selection-panel share-btn strip-label strip-pill strip-pills toolbar-nav-arrow toolbar-theme-toggle
verse-action-bar verse-line verse-number verse-selection-info verse-text verse-toast version-badge-chip
version-chevron version-label bible-filter-bar bible-index-hero bible-stats-card chapter-navigation
field-group field-hint field-row filter-chip hero hero-copy hero-quick-links hero-subtitle
lang-switch-banner lang-switch-chip lang-switch-link loading-card mobile-open-panel-btn panel-close-btn
panel-divider panel-heading panel-icon quick-book-search quick-links-label reader-layout reading-card
reading-card-top reading-column reading-empty reading-footer reading-footer-mark reading-toolbar
search-field side-arrow side-link side-link-icon stat-divider stat-item testament-filter text-button
verse-select-button version-badge version-button version-switch is-reading-mode
'''.split())

path = pathlib.Path('src/styles/global.css')
css = path.read_text()


def blocks(text):
    """Divide em pares (prelúdio, corpo). O último par tem corpo None."""
    result, i, start = [], 0, 0
    while i < len(text):
        if text.startswith('/*', i):
            i = text.index('*/', i + 2) + 2
            continue
        if text[i] in '"\'':
            i = text.index(text[i], i + 1) + 1
            continue
        if text[i] == '{':
            depth, j = 1, i + 1
            while depth:
                if text.startswith('/*', j):
                    j = text.index('*/', j + 2) + 2
                    continue
                if text[j] in '"\'':
                    j = text.index(text[j], j + 1) + 1
                    continue
                depth += (text[j] == '{') - (text[j] == '}')
                j += 1
            result.append((text[start:i], text[i + 1:j - 1]))
            i = start = j
            continue
        i += 1
    result.append((text[start:], None))
    return result


def split_selectors(selector):
    parts, depth, current = [], 0, ''
    for char in selector:
        depth += (char == '(') - (char == ')')
        if char == ',' and depth == 0:
            parts.append(current)
            current = ''
        else:
            current += char
    parts.append(current)
    return parts


def is_dead(selector):
    bare = re.sub(r':not\([^)]*\)', '', selector)
    return any(name in DEAD for name in re.findall(r'\.([A-Za-z_][\w-]*)', bare))


def prune(text):
    out = []
    for prelude, body in blocks(text):
        if body is None:
            out.append(prelude)
            continue
        lead, selector = re.match(r'((?:\s|/\*.*?\*/)*)(.*)', prelude, re.S).groups()
        if selector.startswith(('@media', '@supports')):
            inner = prune(body)
            if '{' in re.sub(r'/\*.*?\*/', '', inner, flags=re.S):
                out.append(f'{lead}{selector}{{{inner}}}')
            else:
                out.append(lead)
        elif selector.startswith('@'):
            out.append(f'{lead}{selector}{{{body}}}')
        else:
            parts = split_selectors(selector)
            keep = [p for p in parts if not is_dead(p)]
            if len(keep) == len(parts):
                out.append(f'{lead}{selector}{{{body}}}')
            elif keep:
                joined = ',\n'.join(p.strip() for p in keep)
                out.append(f'{lead}{joined} {{{body}}}')
            else:
                out.append(lead)
    return ''.join(out)


css = prune(css)
previous = None
while previous != css:
    previous = css
    css = re.sub(r'/\*(?:(?!\*/).)*\*/\s*(?=/\*|\Z)', '', css, flags=re.S)
css = re.sub(r'\n{3,}', '\n\n', css)

# O corte global de transições não vale no leitor, que mantém as de opacidade.
old = '*, *::before, *::after { scroll-behavior: auto !important;'
assert old in css
css = css.replace(old, 'body:not(:has([data-reader])) *, body:not(:has([data-reader])) *::before, body:not(:has([data-reader])) *::after { scroll-behavior: auto !important;')
path.write_text(css)
print(len(css.splitlines()), 'linhas')
```

Run: `python3 -I <pasta-temporaria>/podar-css.py`
Expected: cerca de 1.650 linhas (eram 3.575).

Conferir que nenhum arquivo ainda usa uma classe removida:

Run: `grep -rnE "reading-page|chapter-reading-card|verse-line|picker-book|reader-floating-dock|focus-mode" src`
Expected: nenhuma saída.

- [x] **Step 13: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: tudo PASS e `SEO preservado em 2378 capítulos (2516 páginas).`

Se o teste do primeiro versículo falhar, reduzir `--space-*` de `.rd-opening` e `.rd-main`, nunca o tamanho do texto bíblico.

- [x] **Step 14: Commit**

```bash
git add -A src tests
git commit -m "feat(leitor): leitor unico em edicao para portugues e ingles" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Ciclo de vida, barras e troca de capítulo

**Files:**
- Create: `src/scripts/reader/input-mode.js`
- Create: `src/scripts/reader/navigation.js`
- Create: `src/scripts/reader/chrome.js`
- Create: `src/scripts/reader/index.js`
- Modify: `src/components/reader/Reader.astro`
- Modify: `src/styles/reader.css`
- Test: `tests/unit/chrome.test.js`
- Test: `tests/e2e/navigation.spec.js`

**Interfaces:**
- Consumes: contrato de marcação (Tarefa 5), `stringsFor`.
- Produces:
  - `isKeyboard(): boolean` (`input-mode.js`).
  - `initNavigation(ctx)` → `{ go(url, mode = 'jump'): void, step(direction: 'prev'|'next', mode = direction): boolean }`. `mode`: `'prev'|'next'|'jump'|'instant'`. Quando o destino é a própria página, dispara `rd:reveal` (CustomEvent na raiz, `detail` = número do versículo ou `null`).
  - `nextChrome(state: {hidden, anchor}, y, {floor = 96, threshold = 8}?)`; `initChrome(ctx)`.
  - `ctx = { root, signal, strings, data, nav }`. Os `init*` seguintes recebem esse objeto e são registrados em `mount()`.
  - Atributos na raiz: `data-ready`, `data-chrome-hidden`, `data-keyboard`.

- [x] **Step 1: Teste das barras (vai falhar)**

`tests/unit/chrome.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextChrome } from '../../src/scripts/reader/chrome.js';

const walk = (positions) => positions.reduce((state, y) => nextChrome(state, y), { hidden: false, anchor: 0 });

test('some ao descer depois do topo e volta ao subir', () => {
  assert.equal(walk([50]).hidden, false);
  assert.equal(walk([200]).hidden, true);
  assert.equal(walk([400, 380]).hidden, false);
});

test('tremor pequeno não muda o estado', () => {
  assert.equal(walk([400, 395]).hidden, true);
  assert.equal(walk([400, 300, 306]).hidden, false);
});

test('passos pequenos se acumulam', () => {
  assert.equal(walk([400, 397, 394, 391]).hidden, false);
});

test('no topo sempre visível', () => {
  assert.equal(walk([400, 96]).hidden, false);
});
```

`tests/e2e/navigation.spec.js`:

```js
import { test, expect } from '@playwright/test';
import { openReader, ready } from './helpers.js';

const scrollTo = (page, y) => page.evaluate((top) => window.scrollTo(0, top), y);
const hidden = (page) => page.locator('[data-reader][data-chrome-hidden]');

test('barras somem ao descer, voltam ao subir e no fim', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/');
  await scrollTo(page, 1200);
  await expect(hidden(page)).toHaveCount(1);
  await expect(page.locator('.rd-top')).not.toBeInViewport();
  await scrollTo(page, 900);
  await expect(hidden(page)).toHaveCount(0);
  await scrollTo(page, 2000);
  await expect(hidden(page)).toHaveCount(1);
  await page.locator('[data-chapter-end]').scrollIntoViewIfNeeded();
  await expect(hidden(page)).toHaveCount(0);
});

test('barras voltam quando recebem o foco do teclado', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'iphone', 'o Safari não alcança links com Tab');
  await openReader(page, '/biblia/salmos/119/');
  await scrollTo(page, 1200);
  await expect(hidden(page)).toHaveCount(1);
  await page.locator('.rd-brand').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.rd-version')).toBeInViewport();
});

test('troca por clique anima na direção; pelo teclado é instantânea', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-chapnav a[rel="next"]').click();
  await page.waitForURL('**/salmos/24/');
  await expect(page.locator('html')).toHaveAttribute('data-rd-nav', 'next');
  await ready(page);
  await page.locator('.rd-chapnav a[rel="prev"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForURL('**/salmos/23/');
  await expect(page.locator('html')).toHaveAttribute('data-rd-nav', 'instant');
});

test('o leitor religa depois de ir e voltar pela navegação interna', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-hub').click();
  await page.waitForURL('**/biblia/salmos/');
  await page.locator('.primary-read-btn').click();
  await page.waitForURL('**/salmos/1/');
  await ready(page);
});
```

Run: `npm test && npm run test:e2e`
Expected: FAIL (módulo ausente; `data-ready` nunca aparece).

- [x] **Step 2: `src/scripts/reader/input-mode.js`**

```js
/** Sabe se a última interação veio do teclado (ações pelo teclado não animam). */
let keyboard = false;

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', () => { keyboard = true; }, true);
  document.addEventListener('pointerdown', () => { keyboard = false; }, true);
}

export const isKeyboard = () => keyboard;
```

- [x] **Step 3: `src/scripts/reader/navigation.js`**

```js
import { navigate } from 'astro:transitions/client';
import { isKeyboard } from './input-mode.js';

// O modo da transição é gravado no documento novo, onde o CSS o lê.
document.addEventListener('astro:before-swap', (event) => {
  const fromLink = event.sourceElement?.closest?.('[data-nav]')?.dataset.nav;
  const mode = event.info?.rdNav ?? (fromLink && (isKeyboard() ? 'instant' : fromLink));
  event.newDocument.documentElement.dataset.rdNav = mode || 'jump';
});

export function initNavigation(ctx) {
  const go = (url, mode = 'jump') => {
    const target = new URL(url, location.href);
    if (target.pathname === location.pathname) {
      const verse = Number(/^#verse-(\d+)$/.exec(target.hash)?.[1]) || null;
      ctx.root.dispatchEvent(new CustomEvent('rd:reveal', { detail: verse }));
      return;
    }
    navigate(target.pathname + target.hash, { info: { rdNav: isKeyboard() ? 'instant' : mode } });
  };

  return {
    go,
    step(direction, mode = direction) {
      const target = ctx.data[direction];
      if (!target) return false;
      go(target.url, mode);
      return true;
    },
  };
}
```

- [x] **Step 4: `src/scripts/reader/chrome.js`**

```js
export function nextChrome(state, y, { floor = 96, threshold = 8 } = {}) {
  if (y <= floor) return { hidden: false, anchor: y };
  const delta = y - state.anchor;
  if (delta > threshold) return { hidden: true, anchor: y };
  if (delta < -threshold) return { hidden: false, anchor: y };
  return state;
}

export function initChrome({ root, signal }) {
  let state = { hidden: false, anchor: window.scrollY };
  let atEnd = false;
  let pointerAtTop = false;
  let frame = 0;

  const apply = () => root.toggleAttribute('data-chrome-hidden', state.hidden && !atEnd && !pointerAtTop);

  window.addEventListener(
    'scroll',
    () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        state = nextChrome(state, window.scrollY);
        apply();
      });
    },
    { passive: true, signal },
  );

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const near = event.clientY <= 80;
      if (near === pointerAtTop) return;
      pointerAtTop = near;
      if (near) state = { hidden: false, anchor: window.scrollY };
      apply();
    },
    { passive: true, signal },
  );

  const observer = new IntersectionObserver(([entry]) => {
    atEnd = entry.isIntersecting || entry.boundingClientRect.top < 0;
    apply();
  });
  observer.observe(root.querySelector('[data-chapter-end]'));
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  });
}
```

- [x] **Step 5: `src/scripts/reader/index.js`**

```js
import { stringsFor } from '../../lib/reader-strings.js';
import { initChrome } from './chrome.js';
import { initNavigation } from './navigation.js';

let mounted = null;

function unmount() {
  mounted?.controller.abort();
  mounted = null;
}

function mount() {
  const root = document.querySelector('[data-reader]');
  if (!root || mounted?.root === root) return;
  unmount();

  const controller = new AbortController();
  const { signal } = controller;
  const ctx = {
    root,
    signal,
    strings: stringsFor(root.dataset.lang),
    data: JSON.parse(root.querySelector('[data-reader-data]').textContent),
  };
  mounted = { root, controller };

  // CSS usa data-keyboard para tirar as transições de ações feitas pelo teclado.
  document.addEventListener('keydown', () => root.setAttribute('data-keyboard', ''), { capture: true, signal });
  document.addEventListener('pointerdown', () => root.removeAttribute('data-keyboard'), { capture: true, signal });

  ctx.nav = initNavigation(ctx);
  initChrome(ctx);

  root.setAttribute('data-ready', '');
}

document.addEventListener('astro:before-swap', unmount);
document.addEventListener('astro:page-load', mount);
mount();
```

- [x] **Step 6: Carregar o script em `Reader.astro`**

Acrescentar depois do `</div>` final do componente:

```astro
<script>
  import '../../scripts/reader/index.js';
</script>
```

- [x] **Step 7: Estilos das barras e da transição**

Acrescentar ao fim de `reader.css`:

```css
/* ===== Barras que saem do caminho ===== */
.rd-top,
.rd .rd-chapnav { transition: transform var(--dur-ui) var(--ease-out), opacity var(--dur-ui) var(--ease-out); }
.rd[data-chrome-hidden] .rd-top:not(:has(:focus-visible)) { transform: translateY(-100%); }
.rd[data-chrome-hidden] .rd-chapnav:not(:has(:focus-visible)) { transform: translateY(110%); }
.rd:has(dialog[open]) :is(.rd-top, .rd-chapnav) { transform: none !important; }
@media (min-width: 760px) {
  .rd[data-chrome-hidden] .rd-chapnav:not(:has(:focus-visible)) { transform: translateY(calc(-100% - 24px)); }
}
.rd[data-keyboard],
.rd[data-keyboard] * ,
.rd[data-keyboard] *::backdrop { transition-duration: 0s !important; }

/* ===== Troca de capítulo ===== */
.rd-top { view-transition-name: rd-top; }
.rd-chapnav { view-transition-name: rd-chapnav; }
::view-transition-group(rd-top),
::view-transition-group(rd-chapnav) { animation: none; }
::view-transition-old(rd-top),
::view-transition-old(rd-chapnav) { display: none; }
::view-transition-new(rd-top),
::view-transition-new(rd-chapnav) { animation: none; }

::view-transition-old(root) { animation: rd-fade-out 90ms var(--ease-out) both; mix-blend-mode: normal; }
::view-transition-new(root) { animation: rd-fade-in var(--dur-ui) var(--ease-out) both; mix-blend-mode: normal; }
:root[data-rd-nav='next']::view-transition-old(root) { animation-name: rd-out-left; }
:root[data-rd-nav='next']::view-transition-new(root) { animation-name: rd-in-right; }
:root[data-rd-nav='prev']::view-transition-old(root) { animation-name: rd-out-right; }
:root[data-rd-nav='prev']::view-transition-new(root) { animation-name: rd-in-left; }
:root[data-rd-nav='instant']::view-transition-old(root) { display: none; }
:root[data-rd-nav='instant']::view-transition-new(root) { animation: none; }

@keyframes rd-fade-out { to { opacity: 0; } }
@keyframes rd-fade-in { from { opacity: 0; } }
@keyframes rd-out-left { to { opacity: 0; translate: -12px 0; } }
@keyframes rd-out-right { to { opacity: 0; translate: 12px 0; } }
@keyframes rd-in-right { from { opacity: 0; translate: 12px 0; } }
@keyframes rd-in-left { from { opacity: 0; translate: -12px 0; } }

/* ===== Movimento reduzido: só opacidade ===== */
@media (prefers-reduced-motion: reduce) {
  .rd[data-chrome-hidden] :is(.rd-top, .rd-chapnav):not(:has(:focus-visible)) {
    opacity: 0;
    pointer-events: none;
    transform: none;
  }
  .rd :is(button, .rd-version, .rd-chapnav a, .rd-next, .rd-chapters li a, .rd-grid a, .rd-goto):active { transform: none; }
  :root[data-rd-nav]:not([data-rd-nav='instant'])::view-transition-old(root) { animation-name: rd-fade-out; }
  :root[data-rd-nav]:not([data-rd-nav='instant'])::view-transition-new(root) { animation-name: rd-fade-in; }
}
```

Como a regra `.rd :is(button, …)` da base define `transition: transform` para os botões, e `.rd .rd-chapnav` é um `nav`, não há conflito entre as duas.

- [x] **Step 8: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add src tests
git commit -m "feat(leitor): barras que recuam e transicao entre capitulos" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Seleção, cópia e envio de versículos

**Files:**
- Create: `src/components/reader/SelectionBar.astro`
- Create: `src/scripts/reader/selection.js`
- Modify: `src/components/reader/Reader.astro`
- Modify: `src/scripts/reader/index.js`
- Modify: `src/styles/reader.css`
- Test: `tests/unit/selection.test.js`
- Test: `tests/e2e/selection.spec.js`

**Interfaces:**
- Consumes: `formatRanges`, `buildQuote`, `withLink`, `buildChapterText` (Tarefa 2); `ctx` (Tarefa 6); evento `rd:reveal`.
- Produces:
  - `MAX_VERSES = 10`
  - `toggleVerse(selected: number[], verse, max?) → { selected, limited }`
  - `extendSelection(selected, anchor, target, available: Set<number>, max?) → { selected, limited }`
  - `verseFromHash(hash): number|null`
  - `initSelection(ctx)` → `{ count(): number, clear(), copy(): Promise, share(): Promise, reveal(verse), copyChapter(): Promise }`, guardado em `ctx.selection`.
  - Atributo `data-selecting` na raiz.

- [x] **Step 1: Teste unitário (vai falhar)**

`tests/unit/selection.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extendSelection, toggleVerse, verseFromHash } from '../../src/scripts/reader/selection.js';

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

test('alterna e mantém em ordem', () => {
  assert.deepEqual(toggleVerse([3], 1).selected, [1, 3]);
  assert.deepEqual(toggleVerse([1, 3], 1).selected, [3]);
});

test('limite de dez', () => {
  const full = range(10);
  assert.deepEqual(toggleVerse(full, 11), { selected: full, limited: true });
  assert.equal(toggleVerse(full, 10).limited, false);
});

test('intervalo nos dois sentidos, pulando omitidos e cortando no limite', () => {
  const available = new Set(range(30).filter((n) => n !== 3));
  assert.deepEqual(extendSelection([1], 1, 5, available).selected, [1, 2, 4, 5]);
  assert.deepEqual(extendSelection([5], 5, 4, available).selected, [4, 5]);
  const cut = extendSelection([1], 1, 30, available);
  assert.equal(cut.selected.length, 10);
  assert.equal(cut.limited, true);
});

test('endereço do versículo', () => {
  assert.equal(verseFromHash('#verse-16'), 16);
  assert.equal(verseFromHash('#rd-text'), null);
  assert.equal(verseFromHash(''), null);
});
```

- [x] **Step 2: Teste de navegador (vai falhar)**

`tests/e2e/selection.spec.js`:

```js
import { test, expect } from '@playwright/test';
import { copied, openReader, ready, stubClipboard } from './helpers.js';

const bar = (page) => page.locator('[data-selection-bar]');
const words = (page, n) => page.locator(`#verse-${n} .rd-words`);

test.beforeEach(async ({ page }) => stubClipboard(page));

test('tocar no texto seleciona e tocar de novo limpa', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 1).click();
  await expect(page.locator('#verse-1')).toHaveClass(/is-selected/);
  await expect(page.locator('#verse-1 .rd-num')).toHaveAttribute('aria-pressed', 'true');
  await expect(bar(page)).toContainText('Salmos 23:1');
  expect(page.url()).toMatch(/#verse-1$/);
  await words(page, 1).click();
  await expect(bar(page)).toBeHidden();
  expect(page.url()).not.toContain('#');
});

test('copia no formato atual, com o link uma vez', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 2).click();
  await words(page, 1).click();
  await bar(page).locator('[data-action="copy"]').click();
  const value = await copied(page);
  expect(value).toContain('"1. ');
  expect(value).toContain('— Salmos 23:1–2 (NVI)\n');
  expect(value.split('/biblia/salmos/23/#verse-1').length).toBe(2);
});

test('compartilhar envia o link separado do texto', async ({ page }) => {
  await page.addInitScript(() => {
    window.__shared = [];
    navigator.share = async (data) => void window.__shared.push(data);
  });
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 1).click();
  await bar(page).locator('[data-action="share"]').click();
  const data = await page.evaluate(() => window.__shared[0]);
  expect(data.url).toMatch(/\/biblia\/salmos\/23\/#verse-1$/);
  expect(data.text).not.toContain('http');
});

test('limite de dez com aviso', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/');
  // dispatchEvent evita que a barra de seleção, no celular, intercepte o toque.
  for (let n = 1; n <= 11; n += 1) await page.locator(`#verse-${n} .rd-num`).dispatchEvent('click');
  await expect(page.locator('[data-toast]')).toContainText('no máximo 10');
  await expect(page.locator('.rd-verse.is-selected')).toHaveCount(10);
});

test('Shift + clique seleciona o intervalo', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'só no computador');
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 1).click();
  await words(page, 4).click({ modifiers: ['Shift'] });
  await expect(bar(page)).toContainText('Salmos 23:1–4');
});

test('chegar por um link destaca e centraliza o versículo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/#verse-100');
  await expect(page.locator('#verse-100')).toHaveClass(/is-selected/);
  await expect(page.locator('#verse-100')).toBeInViewport();
  const { top, height } = await page.locator('#verse-100').evaluate((el) => ({ top: el.getBoundingClientRect().top, height: innerHeight }));
  expect(top).toBeGreaterThan(height * 0.15);
  expect(top).toBeLessThan(height * 0.75);
});

test('versículo omitido não é selecionável', async ({ page }) => {
  await openReader(page, '/en/bible/matthew/17/');
  await page.locator('#verse-21').click();
  await expect(bar(page)).toBeHidden();
});

test('alternar entre os idiomas não mistura versão nem duplica ações', async ({ page }) => {
  await openReader(page, '/biblia/romanos/8/');
  for (const url of ['**/en/bible/romans/8/', '**/biblia/romanos/8/', '**/en/bible/romans/8/']) {
    await page.locator('.rd-version').click();
    await page.waitForURL(url);
    await ready(page);
  }
  await words(page, 1).click();
  await expect(page.locator('.rd-verse.is-selected')).toHaveCount(1);
  await bar(page).locator('[data-action="copy"]').click();
  expect(await copied(page)).toContain('— Romans 8:1 (NIV)');
  await expect(page.locator('[data-toast]')).toHaveText('Copied');
});

test('voltar no navegador continua funcionando após selecionar', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-chapnav a[rel="next"]').click();
  await page.waitForURL('**/salmos/24/');
  await ready(page);
  await words(page, 1).click();
  await page.goBack();
  await expect(page.locator('h1')).toHaveText(/Salmos\s+23/);
});
```

Run: `npm test && npm run test:e2e`
Expected: FAIL.

- [x] **Step 3: `src/scripts/reader/selection.js`**

```js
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
```

- [x] **Step 4: `src/components/reader/SelectionBar.astro`**

```astro
---
import { stringsFor } from '../../lib/reader-strings.js';

const { lang } = Astro.props;
const s = stringsFor(lang);
---

<div class="rd-selbar" data-selection-bar role="region" aria-label={s.selection} hidden>
  <p class="rd-selref" data-selection-ref aria-live="polite"></p>
  <button type="button" class="rd-button rd-button-primary" data-action="copy">{s.copy}</button>
  <button type="button" class="rd-button" data-action="share">{s.share}</button>
  <button type="button" class="rd-button rd-button-icon" data-action="clear" aria-label={s.clear} title={s.clear}>✕</button>
</div>
<p class="rd-toast" data-toast role="status" hidden></p>
```

- [x] **Step 5: Ligar no leitor**

Em `Reader.astro`: importar `import SelectionBar from './SelectionBar.astro';` e colocar `<SelectionBar lang={model.lang} />` logo depois de `</main>`.

Em `index.js`: importar `import { initSelection } from './selection.js';` e, antes de `initChrome(ctx);`, acrescentar:

```js
  ctx.selection = initSelection(ctx);
```

- [x] **Step 6: Estilos**

Acrescentar a `reader.css`:

```css
/* ===== Botões ===== */
.rd .rd-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-width: 44px;
  min-height: 44px;
  padding: 0 var(--space-4);
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  background: transparent;
  font-size: 14px;
  font-weight: 600;
}
.rd .rd-button-primary { border-color: transparent; background: var(--accent); color: var(--on-accent); }
.rd .rd-button-icon { padding: 0; }
.rd .rd-button:disabled { opacity: 0.35; cursor: default; }

/* ===== Seleção ===== */
.rd-verse:not(.is-omitted) { cursor: pointer; transition: background-color var(--dur-press) var(--ease-out); }
/* 80px é o scroll-padding da página: o versículo alvo pousa a 40% da altura. */
.rd-verse { scroll-margin-block-start: calc(40vh - 80px); }
.rd-verse.is-selected { background: var(--accent-soft); }
.rd-text .rd-verse.is-selected .rd-num { color: var(--gold); }

.rd-selbar {
  position: fixed;
  inset: auto 0 0;
  z-index: 32;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-3) calc(var(--space-3) + var(--rd-safe-bottom));
  border-top: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow);
  transition: opacity var(--dur-ui) var(--ease-out), transform var(--dur-ui) var(--ease-out);
}
.rd-selref { flex: 1 1 100%; margin: 0; color: var(--ink-strong); font-size: 14px; font-weight: 600; text-align: center; }
.rd-selbar .rd-button:not(.rd-button-icon) { flex: 1; }
@starting-style { .rd-selbar { opacity: 0; transform: translateY(8px); } }
.rd[data-selecting] .rd-chapnav { visibility: hidden; }

.rd-toast {
  position: fixed;
  bottom: calc(150px + var(--rd-safe-bottom));
  left: 50%;
  z-index: 40;
  width: max-content;
  max-width: calc(100% - 32px);
  margin: 0;
  padding: var(--space-2) var(--space-4);
  translate: -50% 0;
  border-radius: var(--radius-pill);
  background: var(--ink-strong);
  color: var(--page);
  font-size: 14px;
  text-align: center;
}

@media (hover: hover) and (pointer: fine) {
  .rd .rd-verse:not(.is-omitted, .is-selected):hover { background: var(--surface); }
  .rd .rd-button:not(.rd-button-primary, :disabled):hover { background: var(--surface-soft); }
}

@media (min-width: 760px) {
  .rd-selbar {
    inset: auto auto var(--space-5) 50%;
    flex-wrap: nowrap;
    width: max-content;
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-5);
    translate: -50% 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-pill);
  }
  .rd-selref { flex: 0 0 auto; margin-right: var(--space-3); }
  .rd-selbar .rd-button { border-radius: var(--radius-pill); }
  .rd[data-selecting] .rd-chapnav { visibility: visible; }
  .rd-toast { bottom: 100px; }
}

@media (prefers-reduced-motion: reduce) {
  @starting-style { .rd-selbar { transform: none; } }
}
```

- [x] **Step 7: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: PASS.

- [x] **Step 8: Commit**

```bash
git add src tests
git commit -m "feat(leitor): selecao de versiculos, copia e compartilhamento" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Folhas, janelas e seletor de livro e capítulo

**Files:**
- Create: `src/scripts/reader/sheet.js`
- Create: `src/scripts/reader/picker.js`
- Create: `src/components/reader/BookPicker.astro`
- Modify: `src/components/reader/Reader.astro`
- Modify: `src/scripts/reader/index.js`
- Modify: `src/styles/reader.css`
- Test: `tests/unit/sheet.test.js`
- Test: `tests/e2e/picker.spec.js`

**Interfaces:**
- Consumes: `filterBooks`, `parseReference` (Tarefa 2); `isKeyboard`, `ctx.nav` (Tarefa 6).
- Produces:
  - `shouldDismiss(distance, elapsedMs, height): boolean`
  - `initSheets(ctx)` → `{ open(dialog, opener?), close(dialog, { instant }?) }`, guardado em `ctx.sheets`. Qualquer `dialog.rd-sheet[data-sheet]` dentro da raiz ganha fechar por botão `[data-sheet-close]`, toque fora, `Esc` e arraste em `[data-sheet-drag]`.
  - `referencePath(base, reference): string`
  - `initPicker(ctx)` → `{ open(stage: 'books'|'chapters', opener?, { search }?) }`, guardado em `ctx.picker`.

- [x] **Step 1: Testes (vão falhar)**

`tests/unit/sheet.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldDismiss } from '../../src/scripts/reader/sheet.js';

test('fecha arrastando mais de 40% da altura', () => {
  assert.equal(shouldDismiss(250, 2000, 600), true);
  assert.equal(shouldDismiss(200, 2000, 600), false);
});

test('fecha com movimento rápido, mas não com um toque trêmulo', () => {
  assert.equal(shouldDismiss(60, 200, 600), true);
  assert.equal(shouldDismiss(10, 20, 600), false);
  assert.equal(shouldDismiss(-80, 100, 600), false);
});
```

`tests/e2e/picker.spec.js`:

```js
import { test, expect } from '@playwright/test';
import { openReader, ready } from './helpers.js';

const picker = (page) => page.locator('[data-sheet="picker"]');
const input = (page) => page.locator('[data-picker-input]');

async function search(page, value) {
  await page.locator('.rd-title-book').click();
  await input(page).fill(value);
}

test('o nome abre os livros e o numeral abre os capítulos', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await expect(page.locator('[data-picker-books] button')).toHaveCount(66);
  await expect(page.locator('[data-picker-books] [aria-current="true"]')).toHaveText('Salmos');
  await page.locator('[data-sheet="picker"] [data-sheet-close]').click();
  await expect(picker(page)).toBeHidden();
  await page.locator('.rd-title-num').click();
  await expect(page.locator('[data-picker-chapters] a')).toHaveCount(150);
  await page.locator('[data-picker-back]').click();
  await expect(page.locator('[data-picker-books]')).toBeVisible();
});

test('escolher livro e capítulo navega', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-chapnav button').click();
  await page.locator('[data-picker-back]').click();
  await page.locator('[data-picker-books] button', { hasText: /^Romanos$/ }).click();
  await page.locator('[data-picker-chapters] a', { hasText: /^8$/ }).click();
  await page.waitForURL('**/biblia/romanos/8/');
});

test('filtro por testamento', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await page.locator('[data-filter="new"]').click();
  await expect(page.locator('[data-picker-books] button')).toHaveCount(27);
  await expect(page.locator('[data-filter="new"]')).toHaveAttribute('aria-pressed', 'true');
});

for (const [from, value, to] of [
  ['/biblia/salmos/23/', 'jo 3 16', /\/biblia\/joao\/3\/#verse-16$/],
  ['/biblia/salmos/23/', 'jó 3', /\/biblia\/jo\/3\/$/],
  ['/biblia/salmos/23/', 'cânticos dos cânticos 2', /\/biblia\/canticos\/2\/$/],
  ['/en/bible/psalms/23/', 'john 3:16', /\/en\/bible\/john\/3\/#verse-16$/],
]) {
  test(`referência "${value}"`, async ({ page }) => {
    await openReader(page, from);
    await search(page, value);
    await input(page).press('Enter');
    await page.waitForURL(to);
  });
}

test('o resultado "Ir para" pode ser tocado e marca o versículo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await search(page, 'jo 3 16');
  await expect(page.locator('[data-picker-goto]')).toHaveText('Ir para João 3:16');
  await page.locator('[data-picker-goto]').click();
  await page.waitForURL('**/joao/3/#verse-16');
  await ready(page);
  await expect(page.locator('#verse-16')).toHaveClass(/is-selected/);
});

test('referência no capítulo atual só destaca o versículo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await search(page, 'sl 23 4');
  await input(page).press('Enter');
  await expect(picker(page)).toBeHidden();
  await expect(page.locator('#verse-4')).toHaveClass(/is-selected/);
});

test('capítulo inexistente informa o limite', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await search(page, 'joão 30');
  await expect(page.locator('[data-picker-msg]')).toHaveText('João tem 21 capítulos');
  await expect(page.locator('[data-picker-goto]')).toBeHidden();
});

test('depois de alternar idiomas o endereço continua certo', async ({ page }) => {
  await openReader(page, '/biblia/romanos/1/');
  for (const url of ['**/en/bible/romans/1/', '**/biblia/romanos/1/']) {
    await page.locator('.rd-version').click();
    await page.waitForURL(url);
    await ready(page);
  }
  await search(page, 'romanos 8');
  await input(page).press('Enter');
  await page.waitForURL(/\/biblia\/romanos\/8\/$/);
});

test('o teclado só abre sozinho no computador', async ({ page }, testInfo) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  if (testInfo.project.name === 'desktop') await expect(input(page)).toBeFocused();
  else await expect(input(page)).not.toBeFocused();
  await expect(input(page)).toHaveCSS('font-size', '16px');
});

test('Esc fecha e devolve o foco', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').focus();
  await page.keyboard.press('Enter');
  await expect(picker(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker(page)).toBeHidden();
  await expect(page.locator('.rd-title-book')).toBeFocused();
});

test('tocar fora fecha', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await page.waitForTimeout(400);
  await page.mouse.click(10, 10);
  await expect(picker(page)).toBeHidden();
});

test('no celular a folha fecha arrastando', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'só no celular');
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await page.waitForTimeout(400);
  await page.locator('[data-sheet="picker"] .rd-sheet-handle').evaluate(async (handle) => {
    const box = handle.getBoundingClientRect();
    const send = (type, y) =>
      handle.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 3, pointerType: 'touch', clientX: box.x + 20, clientY: y }));
    send('pointerdown', box.y + 5);
    for (let step = 1; step <= 5; step += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      send('pointermove', box.y + 5 + step * 60);
    }
    send('pointerup', box.y + 305);
  });
  await expect(picker(page)).toBeHidden();
});
```

Run: `npm test && npm run test:e2e`
Expected: FAIL.

- [x] **Step 2: `src/scripts/reader/sheet.js`**

```js
import { isKeyboard } from './input-mode.js';

export const EXIT_MS = 200;

export function shouldDismiss(distance, elapsed, height) {
  if (distance <= 0) return false;
  if (distance > height * 0.4) return true;
  // O mínimo evita que um toque trêmulo conte como arraste rápido.
  return distance >= 24 && distance / Math.max(elapsed, 1) > 0.11;
}

export function initSheets({ root, signal }) {
  const compact = window.matchMedia('(max-width: 759.98px)');
  const openers = new Map();
  const timers = new Map();

  function open(dialog, opener = document.activeElement) {
    clearTimeout(timers.get(dialog));
    openers.set(dialog, opener);
    if (!dialog.open) dialog.showModal();
    dialog.getBoundingClientRect(); // fixa o estado inicial antes da transição
    dialog.dataset.state = 'open';
    dialog.focus({ preventScroll: true });
  }

  function close(dialog, { instant = false } = {}) {
    if (!dialog.open) return;
    clearTimeout(timers.get(dialog));
    dialog.dataset.state = 'closed';
    const finish = () => {
      dialog.close();
      openers.get(dialog)?.focus?.({ preventScroll: true });
    };
    if (instant || isKeyboard()) finish();
    else timers.set(dialog, setTimeout(finish, EXIT_MS));
  }

  for (const dialog of root.querySelectorAll('dialog[data-sheet]')) {
    let drag = null;

    dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(dialog); }, { signal });

    dialog.addEventListener(
      'click',
      (event) => {
        if (event.target.closest('[data-sheet-close]')) return close(dialog);
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        const outside =
          event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
        if (outside) close(dialog);
      },
      { signal },
    );

    dialog.addEventListener(
      'pointerdown',
      (event) => {
        const handle = event.target.closest('[data-sheet-drag]');
        // Um segundo dedo não assume um arraste em andamento.
        if (drag || !compact.matches || !handle || event.target.closest('button, a, input')) return;
        drag = { id: event.pointerId, y: event.clientY, time: event.timeStamp, distance: 0 };
        try { handle.setPointerCapture(event.pointerId); } catch { /* ponteiro sintético */ }
        dialog.setAttribute('data-dragging', '');
      },
      { signal },
    );

    dialog.addEventListener(
      'pointermove',
      (event) => {
        if (drag?.id !== event.pointerId) return;
        drag.distance = Math.max(0, event.clientY - drag.y);
        dialog.style.transform = `translateY(${drag.distance}px)`;
      },
      { signal },
    );

    const release = (event) => {
      if (drag?.id !== event.pointerId) return;
      const { distance, time } = drag;
      drag = null;
      dialog.removeAttribute('data-dragging');
      const dismiss = event.type === 'pointerup' && shouldDismiss(distance, event.timeStamp - time, dialog.offsetHeight);
      dialog.style.transform = '';
      if (dismiss) close(dialog);
    };
    dialog.addEventListener('pointerup', release, { signal });
    dialog.addEventListener('pointercancel', release, { signal });
  }

  signal.addEventListener('abort', () => timers.forEach(clearTimeout));

  return { open, close };
}
```

- [x] **Step 3: `src/scripts/reader/picker.js`**

```js
import { filterBooks, parseReference } from '../../lib/reference.js';

export function referencePath(base, { book, chapter, verse }) {
  return `${base}/${book.slug}/${chapter}/${verse ? `#verse-${verse}` : ''}`;
}

export function initPicker({ root, signal, strings, data, sheets, nav }) {
  const dialog = root.querySelector('[data-sheet="picker"]');
  const find = (selector) => dialog.querySelector(selector);
  const form = find('[data-picker-form]');
  const input = find('[data-picker-input]');
  const title = find('[data-picker-title]');
  const back = find('[data-picker-back]');
  const filter = find('[data-picker-filter]');
  const booksList = find('[data-picker-books]');
  const chapterList = find('[data-picker-chapters]');
  const goto = find('[data-picker-goto]');
  const message = find('[data-picker-msg]');
  const desktop = window.matchMedia('(min-width: 760px)');
  const current = data.books.find((book) => book.slug === data.bookSlug);
  let testament = 'all';
  let stage = 'books';
  let chosen = current;

  const item = (child) => {
    const li = document.createElement('li');
    li.append(child);
    return li;
  };

  function renderBooks(books) {
    booksList.replaceChildren(
      ...books.map((book) => {
        const button = document.createElement('button');
        button.type = 'button';
        // Não usar data-book: a raiz do leitor já tem esse atributo.
        button.dataset.pickerBook = book.slug;
        button.textContent = book.name;
        if (book === current) button.setAttribute('aria-current', 'true');
        return item(button);
      }),
    );
  }

  function renderChapters(book) {
    chapterList.replaceChildren(
      ...book.verses.map((_, index) => {
        const chapter = index + 1;
        const anchor = document.createElement('a');
        anchor.href = referencePath(data.base, { book, chapter });
        anchor.textContent = String(chapter);
        anchor.setAttribute('aria-label', `${book.name} ${chapter}`);
        if (book === current && chapter === data.chapter) anchor.setAttribute('aria-current', 'page');
        return item(anchor);
      }),
    );
  }

  function show(next, book = chosen) {
    stage = next;
    chosen = book;
    const onChapters = stage === 'chapters';
    title.textContent = onChapters ? book.name : strings.pickerTitle;
    back.hidden = !onChapters;
    filter.hidden = onChapters;
    booksList.hidden = onChapters;
    chapterList.hidden = !onChapters;
    if (onChapters) {
      goto.hidden = true;
      message.hidden = true;
      renderChapters(book);
    } else {
      update();
    }
    dialog.querySelector('.rd-sheet-body').scrollTop = 0;
  }

  function update() {
    const reference = parseReference(input.value, data.books);
    const books = filterBooks(data.books, input.value, reference ? 'all' : testament);
    renderBooks(books);

    const valid = reference && !reference.problem;
    goto.hidden = !valid;
    if (valid) {
      const verse = reference.verse ? `:${reference.verse}` : '';
      goto.textContent = strings.goTo(`${reference.book.name} ${reference.chapter}${verse}`);
      goto.href = referencePath(data.base, reference);
    }

    let note = '';
    if (reference?.problem) {
      const { type, max } = reference.problem;
      note =
        type === 'chapter'
          ? strings.chapterLimit(reference.book.name, max)
          : strings.verseLimit(reference.book.name, reference.chapter, max);
    } else if (!books.length) {
      note = strings.noBooks;
    }
    message.textContent = note;
    message.hidden = !note;
  }

  function travel(url) {
    sheets.close(dialog, { instant: true });
    nav.go(url, 'jump');
  }

  function open(nextStage, opener, { search = false } = {}) {
    input.value = '';
    testament = 'all';
    for (const button of filter.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === 'all'));
    }
    show(nextStage, current);
    sheets.open(dialog, opener);
    if (search || desktop.matches) input.focus({ preventScroll: true });
    if (nextStage === 'chapters') {
      chapterList.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } else {
      booksList.querySelector('[aria-current]')?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }

  root.addEventListener(
    'click',
    (event) => {
      const trigger = event.target.closest('[data-open-picker]');
      if (trigger) open(trigger.dataset.openPicker, trigger);
    },
    { signal },
  );

  dialog.addEventListener(
    'click',
    (event) => {
      const bookButton = event.target.closest('[data-picker-book]');
      if (bookButton) {
        show('chapters', data.books.find((book) => book.slug === bookButton.dataset.pickerBook));
        return;
      }
      const filterButton = event.target.closest('[data-filter]');
      if (filterButton) {
        testament = filterButton.dataset.filter;
        for (const button of filter.querySelectorAll('button')) {
          button.setAttribute('aria-pressed', String(button === filterButton));
        }
        update();
        return;
      }
      const anchor = event.target.closest('a[href]');
      // Cliques com modificador continuam abrindo nova aba.
      if (anchor && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
        event.preventDefault();
        travel(anchor.href);
      }
    },
    { signal },
  );

  back.addEventListener('click', () => show('books'), { signal });

  input.addEventListener(
    'input',
    () => {
      if (stage !== 'books') show('books');
      else update();
    },
    { signal },
  );

  form.addEventListener(
    'submit',
    (event) => {
      event.preventDefault();
      const reference = parseReference(input.value, data.books);
      if (reference) {
        if (!reference.problem) travel(referencePath(data.base, reference));
        return;
      }
      const [first] = filterBooks(data.books, input.value, testament);
      if (first && input.value.trim()) show('chapters', first);
    },
    { signal },
  );

  return { open };
}
```

- [x] **Step 4: `src/components/reader/BookPicker.astro`**

```astro
---
import { stringsFor } from '../../lib/reader-strings.js';

const { lang } = Astro.props;
const s = stringsFor(lang);
---

<dialog class="rd-sheet rd-picker" data-sheet="picker" aria-labelledby="rd-picker-title" tabindex="-1">
  <div class="rd-sheet-handle" data-sheet-drag aria-hidden="true"></div>
  <div class="rd-sheet-head" data-sheet-drag>
    <button type="button" class="rd-sheet-back" data-picker-back aria-label={s.back} hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
    </button>
    <h2 id="rd-picker-title" data-picker-title>{s.pickerTitle}</h2>
    <button type="button" class="rd-sheet-close" data-sheet-close aria-label={s.close}>✕</button>
  </div>
  <form class="rd-picker-search" data-picker-form>
    <input
      type="search"
      data-picker-input
      aria-label={s.searchLabel}
      placeholder={s.searchPlaceholder}
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      enterkeyhint="go"
    />
  </form>
  <div class="rd-seg" role="group" aria-label={s.filterLabel} data-picker-filter>
    <button type="button" data-filter="all" aria-pressed="true">{s.all}</button>
    <button type="button" data-filter="old" aria-pressed="false">{s.old}</button>
    <button type="button" data-filter="new" aria-pressed="false">{s.new}</button>
  </div>
  <div class="rd-sheet-body">
    <a class="rd-goto" data-picker-goto href="#" hidden></a>
    <p class="rd-picker-msg" data-picker-msg role="status" hidden></p>
    <ul class="rd-books" data-picker-books></ul>
    <ul class="rd-grid" data-picker-chapters hidden></ul>
  </div>
</dialog>
```

- [x] **Step 5: Ligar no leitor**

Em `Reader.astro`: `import BookPicker from './BookPicker.astro';` e `<BookPicker lang={model.lang} />` depois de `<SelectionBar … />`.

Em `index.js`: importar `initSheets` de `./sheet.js` e `initPicker` de `./picker.js` e, depois de `ctx.selection = …`:

```js
  ctx.sheets = initSheets(ctx);
  ctx.picker = initPicker(ctx);
```

- [x] **Step 6: Estilos**

Acrescentar a `reader.css`:

```css
/* ===== Folhas (celular) ===== */
html:has(dialog[data-sheet][open]) { overflow: hidden; }
.rd-sheet {
  position: fixed;
  inset: auto 0 0;
  width: 100%;
  max-width: 100%;
  max-height: 85dvh;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  background: var(--surface);
  box-shadow: var(--shadow);
  color: var(--ink);
  font-family: var(--ui-font);
  overscroll-behavior: contain;
  transform: translateY(100%);
  transition: transform 200ms var(--ease-drawer), opacity 200ms var(--ease-out);
}
.rd-sheet[open] { display: flex; flex-direction: column; }
.rd-sheet[data-state='open'] { transform: none; transition-duration: var(--dur-sheet); }
.rd-sheet[data-dragging] { transition: none; }
.rd-sheet:focus { outline: none; }
.rd-sheet::backdrop { background: rgba(0, 0, 0, 0.5); opacity: 0; transition: opacity 200ms var(--ease-out); }
.rd-sheet[data-state='open']::backdrop { opacity: 1; }
.rd-sheet-handle { display: grid; flex: none; place-items: center; height: 20px; touch-action: none; }
.rd-sheet-handle::after { content: ''; width: 36px; height: 4px; border-radius: var(--radius-pill); background: var(--muted); opacity: 0.5; }
.rd-sheet-head {
  display: grid;
  flex: none;
  grid-template-columns: 44px 1fr 44px;
  align-items: center;
  padding: 0 var(--space-2);
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
}
.rd-sheet-head h2 { grid-column: 2; grid-row: 1; margin: 0; color: var(--ink-strong); font-size: 16px; text-align: center; }
.rd-sheet-head button {
  display: grid;
  grid-row: 1;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--muted);
  font-size: 18px;
}
.rd-sheet-back { grid-column: 1; }
.rd-sheet-close { grid-column: 3; }
.rd-sheet-body {
  flex: 1;
  min-height: 0;
  padding: 0 var(--space-4) calc(var(--space-4) + env(safe-area-inset-bottom, 0px));
  overflow-y: auto;
  overscroll-behavior: contain;
}

/* ===== Seletor ===== */
.rd-picker { height: 85dvh; }
.rd-picker-search { flex: none; margin: 0; padding: var(--space-2) var(--space-4); }
.rd-picker-search input {
  width: 100%;
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 1px solid var(--line);
  border-radius: var(--radius-control);
  background: var(--page);
  color: var(--ink);
  font-size: 16px;
}
.rd-seg {
  display: grid;
  flex: none;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: var(--space-1);
  margin: 0 var(--space-4) var(--space-3);
  padding: var(--space-1);
  border-radius: var(--radius-sheet);
  background: var(--page);
}
.rd .rd-seg button {
  min-height: 44px;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
}
.rd .rd-seg button[aria-pressed='true'] { background: var(--surface-soft); color: var(--ink-strong); }
.rd-books,
.rd-grid { display: grid; gap: var(--space-1); margin: 0; padding: 0; list-style: none; }
.rd-books { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
.rd-grid { grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); }
.rd .rd-books button {
  width: 100%;
  min-height: 48px;
  padding: 0 var(--space-3);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  font-size: 14px;
  text-align: left;
}
.rd-grid a {
  display: grid;
  place-items: center;
  min-height: 48px;
  border-radius: var(--radius-control);
  background: var(--page);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}
.rd .rd-books button[aria-current] { background: var(--accent-soft); color: var(--gold); font-weight: 600; }
.rd .rd-grid a[aria-current] { background: var(--accent); color: var(--on-accent); font-weight: 600; }
.rd-goto {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  margin-bottom: var(--space-3);
  border-radius: var(--radius-control);
  background: var(--accent);
  color: var(--on-accent);
  font-size: 16px;
  font-weight: 600;
}
.rd-picker-msg { margin: var(--space-2) 0 var(--space-4); color: var(--muted); font-size: 14px; text-align: center; }

@media (hover: hover) and (pointer: fine) {
  .rd .rd-books button:not([aria-current]):hover,
  .rd .rd-grid a:not([aria-current]):hover { background: var(--surface-soft); }
  .rd .rd-sheet-head button:hover { background: var(--surface-soft); }
}

/* ===== Janela (computador) ===== */
@media (min-width: 760px) {
  .rd-sheet {
    inset: 0;
    width: min(640px, calc(100% - 64px));
    height: fit-content;
    max-height: min(720px, 85dvh);
    margin: auto;
    border-radius: var(--radius-sheet);
    opacity: 0;
    transform: scale(0.97);
    transition-duration: var(--dur-ui);
    transition-timing-function: var(--ease-out);
  }
  .rd-sheet[data-state='open'] { opacity: 1; transform: none; transition-duration: var(--dur-ui); }
  .rd-picker { height: min(720px, 85dvh); }
  .rd-sheet-handle { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .rd-sheet { opacity: 0; transform: none; }
  .rd-sheet[data-state='open'] { opacity: 1; }
}
```

- [x] **Step 7: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: PASS.

- [x] **Step 8: Commit**

```bash
git add src tests
git commit -m "feat(leitor): seletor com busca por referencia em folha e janela" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Painel Aa

**Files:**
- Create: `src/components/reader/ReadingOptions.astro`
- Modify: `src/scripts/reader/preferences.js`
- Modify: `src/components/reader/Reader.astro`
- Modify: `src/scripts/reader/index.js`
- Modify: `src/styles/reader.css`
- Test: `tests/e2e/options.spec.js`

**Interfaces:**
- Consumes: `ctx.sheets` (Tarefa 8), `ctx.selection.copyChapter` (Tarefa 7), funções de `preferences.js` (Tarefa 3).
- Produces: `initOptions(ctx): void` em `preferences.js`; chave `onlinebiblia-shortcuts` gravada como `'on'` ou `'off'`.

- [x] **Step 1: Teste (vai falhar)**

`tests/e2e/options.spec.js`:

```js
import { test, expect } from '@playwright/test';
import { copied, openReader, ready, stubClipboard } from './helpers.js';

const panel = (page) => page.locator('[data-sheet="options"]');
const open = (page) => page.locator('.rd-aa').click();

test('tamanho do texto muda na hora, persiste e restaura', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await open(page);
  await panel(page).locator('[data-size="1"]').click();
  await panel(page).locator('[data-size="1"]').click();
  await expect(page.locator('.rd-text')).toHaveCSS('font-size', '22px');
  await expect(panel(page).locator('[data-size-value]')).toHaveText('22');
  await panel(page).locator('[data-sheet-close]').click();
  await page.locator('.rd-chapnav a[rel="next"]').click();
  await page.waitForURL('**/salmos/24/');
  await expect(page.locator('.rd-text')).toHaveCSS('font-size', '22px');
  await page.reload();
  await ready(page);
  await expect(page.locator('.rd-text')).toHaveCSS('font-size', '22px');
  await open(page);
  await panel(page).locator('[data-size="reset"]').click();
  await expect(page.locator('.rd-text')).toHaveCSS('font-size', '20px');
});

test('os limites desativam os botões', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('onlinebiblia-font-size', '16'));
  await openReader(page, '/biblia/salmos/23/');
  await open(page);
  await expect(panel(page).locator('[data-size="-1"]')).toBeDisabled();
  await expect(panel(page).locator('[data-size="1"]')).toBeEnabled();
});

test('tema', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await open(page);
  await panel(page).locator('[data-theme-set="light"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[data-theme-color]')).toHaveAttribute('content', '#f8f4eb');
  await expect(panel(page).locator('[data-theme-set="light"]')).toHaveAttribute('aria-pressed', 'true');
  await panel(page).locator('[data-sheet-close]').click();
  await page.locator('.rd-chapnav a[rel="next"]').click();
  await page.waitForURL('**/salmos/24/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('copiar capítulo', async ({ page }) => {
  await stubClipboard(page);
  await openReader(page, '/biblia/salmos/23/');
  await open(page);
  await panel(page).locator('[data-action="copy-chapter"]').click();
  await expect(panel(page)).toBeHidden();
  expect(await copied(page)).toMatch(/^Salmos 23 \(NVI\)\n\n1\. /);
  await expect(page.locator('[data-toast]')).toHaveText('Capítulo copiado');
});

test('atalhos aparecem só no computador', async ({ page }, testInfo) => {
  await openReader(page, '/biblia/salmos/23/');
  await open(page);
  const toggle = panel(page).locator('[data-shortcuts]');
  if (testInfo.project.name === 'desktop') {
    await toggle.uncheck();
    expect(await page.evaluate(() => localStorage.getItem('onlinebiblia-shortcuts'))).toBe('off');
  } else {
    await expect(toggle).toBeHidden();
  }
});

test('funciona com o armazenamento bloqueado', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const blocked = () => { throw new DOMException('bloqueado', 'SecurityError'); };
    Storage.prototype.getItem = blocked;
    Storage.prototype.setItem = blocked;
  });
  await openReader(page, '/biblia/salmos/23/');
  await open(page);
  await panel(page).locator('[data-size="1"]').click();
  await expect(page.locator('.rd-text')).toHaveCSS('font-size', '21px');
  expect(errors).toEqual([]);
});
```

Run: `npm run test:e2e`
Expected: FAIL em `options.spec.js`.

- [x] **Step 2: `initOptions` em `preferences.js`**

Acrescentar ao fim do arquivo:

```js
export function initOptions({ root, signal, sheets, selection }) {
  const dialog = root.querySelector('[data-sheet="options"]');
  const output = dialog.querySelector('[data-size-value]');
  const shortcuts = dialog.querySelector('[data-shortcuts]');

  function sync() {
    const prefs = readPrefs();
    output.textContent = String(prefs.size);
    dialog.querySelector('[data-size="-1"]').disabled = prefs.size <= SIZE.min;
    dialog.querySelector('[data-size="1"]').disabled = prefs.size >= SIZE.max;
    for (const button of dialog.querySelectorAll('[data-theme-set]')) {
      button.setAttribute('aria-pressed', String(button.dataset.themeSet === prefs.theme));
    }
    shortcuts.checked = prefs.shortcuts;
  }

  function update(key, value) {
    savePref(key, value);
    applyPrefs(document, readPrefs());
    sync();
  }

  root.addEventListener(
    'click',
    (event) => {
      const opener = event.target.closest('[data-open-options]');
      if (!opener) return;
      sync();
      sheets.open(dialog, opener);
    },
    { signal },
  );

  dialog.addEventListener(
    'click',
    (event) => {
      const size = event.target.closest('[data-size]')?.dataset.size;
      if (size) {
        update('size', size === 'reset' ? SIZE.initial : clampSize(readPrefs().size + Number(size)));
      }
      const theme = event.target.closest('[data-theme-set]')?.dataset.themeSet;
      if (theme) update('theme', theme);
      if (event.target.closest('[data-action="copy-chapter"]')) {
        sheets.close(dialog, { instant: true });
        selection.copyChapter();
      }
    },
    { signal },
  );

  shortcuts.addEventListener('change', () => update('shortcuts', shortcuts.checked ? 'on' : 'off'), { signal });
}
```

- [x] **Step 3: `src/components/reader/ReadingOptions.astro`**

```astro
---
import { stringsFor } from '../../lib/reader-strings.js';

const { lang } = Astro.props;
const s = stringsFor(lang);
---

<dialog class="rd-sheet rd-options" data-sheet="options" aria-labelledby="rd-options-title" tabindex="-1">
  <div class="rd-sheet-handle" data-sheet-drag aria-hidden="true"></div>
  <div class="rd-sheet-head" data-sheet-drag>
    <h2 id="rd-options-title">{s.optionsTitle}</h2>
    <button type="button" class="rd-sheet-close" data-sheet-close aria-label={s.close}>✕</button>
  </div>
  <div class="rd-sheet-body">
    <p class="rd-label" id="rd-size-label">{s.textSize}</p>
    <div class="rd-size" role="group" aria-labelledby="rd-size-label">
      <button type="button" class="rd-button" data-size="-1" aria-label={s.smaller}>A−</button>
      <output data-size-value aria-live="polite">20</output>
      <button type="button" class="rd-button" data-size="1" aria-label={s.larger}>A+</button>
      <button type="button" class="rd-button" data-size="reset">{s.reset}</button>
    </div>

    <p class="rd-label" id="rd-theme-label">{s.theme}</p>
    <div class="rd-seg" role="group" aria-labelledby="rd-theme-label">
      <button type="button" data-theme-set="dark" aria-pressed="true">{s.dark}</button>
      <button type="button" data-theme-set="light" aria-pressed="false">{s.light}</button>
    </div>

    <button type="button" class="rd-button rd-wide" data-action="copy-chapter">{s.copyChapter}</button>

    <label class="rd-switch">
      <input type="checkbox" data-shortcuts checked />
      <span>{s.shortcuts}</span>
    </label>
  </div>
</dialog>
```

- [x] **Step 4: Ligar no leitor**

Em `Reader.astro`: `import ReadingOptions from './ReadingOptions.astro';` e `<ReadingOptions lang={model.lang} />` depois de `<BookPicker … />`.

Em `index.js`: `import { initOptions } from './preferences.js';` e, depois de `ctx.picker = initPicker(ctx);`:

```js
  initOptions(ctx);
```

- [x] **Step 5: Estilos**

Acrescentar a `reader.css`:

```css
/* ===== Painel Aa ===== */
.rd-label { margin: var(--space-3) 0 var(--space-2); color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.rd-size { display: grid; grid-template-columns: 1fr 56px 1fr auto; align-items: center; gap: var(--space-2); }
.rd-size output { color: var(--ink-strong); font-size: 18px; font-variant-numeric: tabular-nums; text-align: center; }
.rd-options .rd-seg { margin: 0; }
.rd .rd-wide { width: 100%; margin-top: var(--space-5); }
.rd-switch { display: none; align-items: center; gap: var(--space-3); min-height: 44px; margin-top: var(--space-2); font-size: 14px; cursor: pointer; }
.rd-switch input { width: 20px; height: 20px; accent-color: var(--accent); }

@media (min-width: 760px) {
  .rd-switch { display: flex; }
  .rd-sheet.rd-options {
    inset: calc(var(--rd-top) + var(--space-1)) max(var(--space-4), calc((100% - 1040px) / 2 + var(--space-2))) auto auto;
    width: 320px;
    max-height: calc(100dvh - var(--rd-top) - var(--space-5));
    margin: 0;
    transform-origin: top right;
  }
  .rd-sheet.rd-options::backdrop { background: transparent; }
}
```

- [x] **Step 6: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: PASS.

- [x] **Step 7: Commit**

```bash
git add src tests
git commit -m "feat(leitor): painel de leitura com tamanho, tema e copia do capitulo" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Deslizar entre capítulos e atalhos de teclado

**Files:**
- Create: `src/scripts/reader/gestures.js`
- Create: `src/scripts/reader/keyboard.js`
- Modify: `src/scripts/reader/index.js`
- Test: `tests/unit/gestures.test.js`
- Test: `tests/unit/keyboard.test.js`
- Test: `tests/e2e/gestures.spec.js`
- Test: `tests/e2e/keyboard.spec.js`

**Interfaces:**
- Consumes: `ctx.nav.step`, `ctx.picker.open`, `ctx.selection` (`count`, `copy`, `clear`), `readPrefs().shortcuts`.
- Produces:
  - `classifyMove(dx, dy): 'pending'|'swipe'|'scroll'`, `shouldCommit(dx, elapsedMs, width): boolean`, `startsAtEdge(x, width): boolean`, `initGestures(ctx)`.
  - `shortcutFor(event, { typing, dialogOpen, hasSelection, textSelected, shortcuts }): 'prev'|'next'|'search'|'copy'|'clear'|null`, `initKeyboard(ctx)`.

- [x] **Step 1: Testes unitários (vão falhar)**

`tests/unit/gestures.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyMove, shouldCommit, startsAtEdge } from '../../src/scripts/reader/gestures.js';

test('só vira deslize depois de 10px e quando é claramente horizontal', () => {
  assert.equal(classifyMove(5, 0), 'pending');
  assert.equal(classifyMove(-30, 10), 'swipe');
  assert.equal(classifyMove(20, 18), 'scroll');
  assert.equal(classifyMove(0, 40), 'scroll');
});

test('confirma por distância ou velocidade', () => {
  assert.equal(shouldCommit(-130, 900, 390), true);
  assert.equal(shouldCommit(-100, 900, 390), false);
  assert.equal(shouldCommit(60, 100, 390), true);
  assert.equal(shouldCommit(30, 20, 390), false);
});

test('bordas reservadas ao sistema', () => {
  assert.equal(startsAtEdge(10, 390), true);
  assert.equal(startsAtEdge(380, 390), true);
  assert.equal(startsAtEdge(200, 390), false);
});
```

`tests/unit/keyboard.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortcutFor } from '../../src/scripts/reader/keyboard.js';

const press = (key, mods = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, ...mods });
const idle = { typing: false, dialogOpen: false, hasSelection: false, textSelected: false, shortcuts: true };
const run = (key, mods, state) => shortcutFor(press(key, mods), { ...idle, ...state });

test('atalhos básicos', () => {
  assert.equal(run('ArrowLeft'), 'prev');
  assert.equal(run('ArrowRight'), 'next');
  assert.equal(run('/'), 'search');
  assert.equal(run('/', { shiftKey: true }), 'search');
  assert.equal(run('k', { ctrlKey: true }), 'search');
  assert.equal(run('K', { metaKey: true }), 'search');
});

test('não atrapalha o navegador nem campos', () => {
  assert.equal(run('ArrowLeft', { altKey: true }), null);
  assert.equal(run('ArrowLeft', { shiftKey: true }), null);
  assert.equal(run('ArrowRight', { repeat: true }), null);
  assert.equal(run('ArrowRight', {}, { typing: true }), null);
  assert.equal(run('/', {}, { typing: true }), null);
  assert.equal(run('ArrowRight', {}, { dialogOpen: true }), null);
  assert.equal(run('c', { ctrlKey: true }), null);
  assert.equal(run('r', { ctrlKey: true }), null);
});

test('copiar e limpar dependem da seleção', () => {
  assert.equal(run('c', { ctrlKey: true }, { hasSelection: true }), 'copy');
  assert.equal(run('c', { ctrlKey: true }, { hasSelection: true, textSelected: true }), null);
  assert.equal(run('Escape', {}, { hasSelection: true }), 'clear');
  assert.equal(run('Escape'), null);
});

test('interruptor desliga setas e barra, mas não Ctrl+K nem Esc', () => {
  const off = { shortcuts: false };
  assert.equal(run('ArrowRight', {}, off), null);
  assert.equal(run('/', {}, off), null);
  assert.equal(run('k', { ctrlKey: true }, off), 'search');
  assert.equal(run('Escape', {}, { ...off, hasSelection: true }), 'clear');
});
```

- [x] **Step 2: Testes de navegador (vão falhar)**

`tests/e2e/gestures.spec.js`:

```js
import { test, expect } from '@playwright/test';
import { openReader, ready, swipe } from './helpers.js';

test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name === 'desktop', 'só no celular'));

const stays = async (page, url) => {
  await page.waitForTimeout(400);
  expect(page.url()).toContain(url);
};

test('deslizar para a esquerda vai ao próximo e para a direita volta', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await swipe(page, { from: 300, to: 80 });
  await page.waitForURL('**/salmos/24/');
  await ready(page);
  await swipe(page, { from: 80, to: 300 });
  await page.waitForURL('**/salmos/23/');
});

test('movimento curto e lento volta ao lugar', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await swipe(page, { from: 250, to: 200, duration: 500 });
  await stays(page, '/salmos/23/');
  await expect(page.locator('[data-reader-page]')).toHaveCSS('transform', 'none');
});

test('não dispara a partir das bordas', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await swipe(page, { from: 10, to: 320 });
  await stays(page, '/salmos/23/');
});

test('não dispara com folha aberta nem com texto marcado', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.evaluate(() => getSelection().selectAllChildren(document.querySelector('#verse-1 .rd-words')));
  await swipe(page, { from: 300, to: 60 });
  await stays(page, '/salmos/23/');
  await page.evaluate(() => getSelection().removeAllRanges());
  await page.locator('.rd-aa').click();
  await swipe(page, { from: 300, to: 60, y: 100 });
  await stays(page, '/salmos/23/');
});

test('no começo da Bíblia há resistência e nada acontece', async ({ page }) => {
  await openReader(page, '/biblia/genesis/1/');
  await swipe(page, { from: 60, to: 340 });
  await stays(page, '/genesis/1/');
  await expect(page.locator('[data-reader-page]')).toHaveCSS('transform', 'none');
});

test('deslizar não seleciona versículo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await swipe(page, { from: 250, to: 200, duration: 500 });
  await expect(page.locator('.rd-verse.is-selected')).toHaveCount(0);
});

test('com movimento reduzido ainda troca de capítulo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openReader(page, '/biblia/salmos/23/');
  await swipe(page, { from: 300, to: 80 });
  await page.waitForURL('**/salmos/24/');
});
```

`tests/e2e/keyboard.spec.js`:

```js
import { test, expect } from '@playwright/test';
import { copied, openReader, ready, stubClipboard } from './helpers.js';

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'só no computador');
  await stubClipboard(page);
});

test('setas trocam de capítulo sem animação', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.keyboard.press('ArrowRight');
  await page.waitForURL('**/salmos/24/');
  await expect(page.locator('html')).toHaveAttribute('data-rd-nav', 'instant');
  await ready(page);
  await page.keyboard.press('ArrowLeft');
  await page.waitForURL('**/salmos/23/');
});

for (const key of ['/', 'Control+k']) {
  test(`${key} abre a busca e Enter leva à referência`, async ({ page }) => {
    await openReader(page, '/biblia/salmos/23/');
    await page.keyboard.press(key);
    await expect(page.locator('[data-picker-input]')).toBeFocused();
    await expect(page.locator('[data-picker-input]')).toHaveValue('');
    await page.keyboard.type('sl 24');
    await page.keyboard.press('Enter');
    await page.waitForURL('**/salmos/24/');
  });
}

test('Ctrl+C copia a seleção e Esc limpa', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('#verse-1 .rd-words').click();
  await page.keyboard.press('Control+c');
  expect(await copied(page)).toContain('— Salmos 23:1 (NVI)');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-selection-bar]')).toBeHidden();
});

test('atalhos desligados não trocam de capítulo', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('onlinebiblia-shortcuts', 'off'));
  await openReader(page, '/biblia/salmos/23/');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  expect(page.url()).toContain('/salmos/23/');
});

test('setas dentro da busca não trocam de capítulo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.keyboard.press('/');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  expect(page.url()).toContain('/salmos/23/');
});
```

Run: `npm test && npm run test:e2e`
Expected: FAIL.

- [x] **Step 3: `src/scripts/reader/gestures.js`**

```js
export const SWIPE = { edge: 24, slop: 10, ratio: 1.5, distance: 0.3, minimum: 40, velocity: 0.4, hold: 500 };

export function classifyMove(dx, dy) {
  if (Math.hypot(dx, dy) < SWIPE.slop) return 'pending';
  return Math.abs(dx) >= Math.abs(dy) * SWIPE.ratio ? 'swipe' : 'scroll';
}

export function shouldCommit(dx, elapsed, width) {
  const distance = Math.abs(dx);
  if (distance > width * SWIPE.distance) return true;
  return distance >= SWIPE.minimum && distance / Math.max(elapsed, 1) > SWIPE.velocity;
}

export const startsAtEdge = (x, width) => x < SWIPE.edge || x > width - SWIPE.edge;

export function initGestures({ root, signal, data, nav }) {
  const surface = root.querySelector('[data-swipe-surface]');
  const page = root.querySelector('[data-reader-page]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointers = new Set();
  const textSelected = () => window.getSelection()?.isCollapsed === false;
  let drag = null;
  let swiped = false;

  function settle() {
    drag = null;
    page.style.transition = reduced.matches
      ? ''
      : 'transform var(--dur-ui) var(--ease-out), opacity var(--dur-ui) var(--ease-out)';
    page.style.transform = '';
    page.style.opacity = '';
  }

  window.addEventListener('pointerdown', () => { swiped = false; }, { capture: true, signal });

  window.addEventListener(
    'pointerdown',
    (event) => {
      // Durante a transição entre capítulos o toque cai no <html>: o deslize continua valendo.
      const onPage = surface.contains(event.target) || event.target === document.documentElement;
      if (event.pointerType !== 'touch' || !onPage) return;
      pointers.add(event.pointerId);
      if (pointers.size > 1) return settle(); // pinça de zoom
      if (startsAtEdge(event.clientX, window.innerWidth) || textSelected()) return;
      if (root.querySelector('dialog[open]') || event.target.closest('input, summary')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, state: 'pending' };
    },
    { signal },
  );

  window.addEventListener(
    'pointermove',
    (event) => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      if (drag.state === 'pending') {
        drag.state = classifyMove(dx, event.clientY - drag.y);
        // Quem segura antes de mover está marcando texto.
        const held = event.timeStamp - drag.time > SWIPE.hold;
        if (drag.state === 'scroll' || (drag.state === 'swipe' && (held || textSelected()))) drag = null;
        if (drag?.state !== 'swipe') return;
      }
      if (reduced.matches) return;
      const offset = dx * (data[dx < 0 ? 'next' : 'prev'] ? 0.9 : 0.25);
      page.style.transition = 'none';
      page.style.transform = `translateX(${offset}px)`;
      page.style.opacity = String(1 - Math.min(Math.abs(offset) / window.innerWidth, 0.5) * 0.6);
    },
    { signal },
  );

  window.addEventListener(
    'pointerup',
    (event) => {
      pointers.delete(event.pointerId);
      if (drag?.id !== event.pointerId) return;
      if (drag.state !== 'swipe') { drag = null; return; }
      swiped = true;
      const dx = event.clientX - drag.x;
      const direction = dx < 0 ? 'next' : 'prev';
      const commit = data[direction] && shouldCommit(dx, event.timeStamp - drag.time, window.innerWidth);
      drag = null;
      if (commit) nav.step(direction);
      else settle();
    },
    { signal },
  );

  window.addEventListener(
    'pointercancel',
    (event) => {
      pointers.delete(event.pointerId);
      if (drag?.id === event.pointerId) settle();
    },
    { signal },
  );

  // O clique que sobra de um deslize não pode selecionar o versículo.
  root.addEventListener(
    'click',
    (event) => {
      if (!swiped) return;
      swiped = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal },
  );
}
```

- [x] **Step 4: `src/scripts/reader/keyboard.js`**

```js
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
```

- [x] **Step 5: Ligar no leitor**

`src/scripts/reader/index.js` completo:

```js
import { stringsFor } from '../../lib/reader-strings.js';
import { initChrome } from './chrome.js';
import { initGestures } from './gestures.js';
import { initKeyboard } from './keyboard.js';
import { initNavigation } from './navigation.js';
import { initPicker } from './picker.js';
import { initOptions } from './preferences.js';
import { initSelection } from './selection.js';
import { initSheets } from './sheet.js';

let mounted = null;

function unmount() {
  mounted?.controller.abort();
  mounted = null;
}

function mount() {
  const root = document.querySelector('[data-reader]');
  if (!root || mounted?.root === root) return;
  unmount();

  const controller = new AbortController();
  const { signal } = controller;
  const ctx = {
    root,
    signal,
    strings: stringsFor(root.dataset.lang),
    data: JSON.parse(root.querySelector('[data-reader-data]').textContent),
  };
  mounted = { root, controller };

  // CSS usa data-keyboard para tirar as transições de ações feitas pelo teclado.
  document.addEventListener('keydown', () => root.setAttribute('data-keyboard', ''), { capture: true, signal });
  document.addEventListener('pointerdown', () => root.removeAttribute('data-keyboard'), { capture: true, signal });

  ctx.nav = initNavigation(ctx);
  initGestures(ctx);
  ctx.selection = initSelection(ctx);
  ctx.sheets = initSheets(ctx);
  ctx.picker = initPicker(ctx);
  initOptions(ctx);
  initKeyboard(ctx);
  initChrome(ctx);

  root.setAttribute('data-ready', '');
}

document.addEventListener('astro:page-load', mount);
document.addEventListener('astro:before-swap', unmount);
mount();
```

- [x] **Step 6: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: PASS.

- [x] **Step 7: Commit**

```bash
git add src tests
git commit -m "feat(leitor): deslizar entre capitulos e atalhos de teclado" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Correções do app offline

**Files:**
- Create: `integrations/sw-precache.js`
- Modify: `astro.config.mjs`
- Modify: `public/sw.js`
- Modify: `src/scripts/pwa.js`
- Test: `tests/unit/sw-precache.test.js`
- Test: `tests/e2e/offline.spec.js`

**Interfaces:**
- Consumes: `startServer(port)` (Tarefa 1).
- Produces: `precacheable(files: string[]): string[]`, `injectAssets(source: string, assets: string[]): string`, integração padrão `swPrecache()`; cache `onlinebiblia-core-v2`.

- [x] **Step 1: Testes (vão falhar)**

`tests/unit/sw-precache.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { injectAssets, precacheable } from '../../integrations/sw-precache.js';

test('guarda estilos, scripts e fontes', () => {
  assert.deepEqual(precacheable(['b.js', 'a.css', 'f.woff2', 'x.png', 'm.js.map']), [
    '/_astro/a.css',
    '/_astro/b.js',
    '/_astro/f.woff2',
  ]);
});

test('preenche o marcador e reclama se ele sumir', () => {
  assert.equal(injectAssets('const A = /*__BUILD_ASSETS__*/[];', ['/_astro/a.css']), 'const A = ["/_astro/a.css"];');
  assert.throws(() => injectAssets('const A = [];', []), /marcador/);
});
```

`tests/e2e/offline.spec.js`:

```js
import { test, expect } from '@playwright/test';
import { startServer } from './static-server.js';

test.use({ serviceWorkers: 'allow' });
test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop', 'basta um motor'));

const PORT = 4401;
const BASE = `http://127.0.0.1:${PORT}`;

async function install(page) {
  await page.goto(`${BASE}/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
}

const stop = (server) =>
  new Promise((resolve) => {
    server.closeAllConnections();
    server.close(resolve);
  });

test('redirecionamento e 404 com internet não viram "Leitura Offline"', async ({ page }) => {
  const server = await startServer(PORT);
  try {
    await install(page);
    await page.goto(`${BASE}/biblia/salmos/23`);
    await expect(page).toHaveURL(`${BASE}/biblia/salmos/23/`);
    await expect(page.locator('h1')).toHaveText(/Salmos\s+23/);
    const response = await page.goto(`${BASE}/nao-existe/`);
    expect(response.status()).toBe(404);
    await expect(page.locator('body')).not.toContainText('Leitura Offline');
  } finally {
    await stop(server);
  }
});

test('sem conexão, home e capítulo visitado mantêm estilo e fontes', async ({ page }) => {
  const server = await startServer(PORT);
  try {
    await install(page);
    await page.goto(`${BASE}/biblia/salmos/23/`);
    await page.locator('[data-reader][data-ready]').waitFor();
  } finally {
    await stop(server);
  }
  await page.reload();
  await expect(page.locator('.rd-top')).toHaveCSS('position', 'fixed');
  await page.locator('[data-reader][data-ready]').waitFor();
  expect(await page.evaluate(async () => (await document.fonts.load('20px Literata')).length)).toBeGreaterThan(0);
  await page.goto(`${BASE}/`);
  await expect(page.locator('.site-header')).toHaveCSS('position', 'sticky');
});
```

Run: `npm test && npm run test:e2e`
Expected: FAIL.

- [x] **Step 2: `integrations/sw-precache.js`**

```js
import { readdir, readFile, writeFile } from 'node:fs/promises';

const MARKER = '/*__BUILD_ASSETS__*/[]';

export function precacheable(files) {
  return files
    .filter((file) => /\.(css|js|woff2)$/.test(file))
    .sort()
    .map((file) => `/_astro/${file}`);
}

export function injectAssets(source, assets) {
  if (!source.includes(MARKER)) throw new Error('sw.js sem o marcador de arquivos da compilação');
  return source.replace(MARKER, JSON.stringify(assets));
}

/** Grava em dist/sw.js os estilos, scripts e fontes que precisam existir sem conexão. */
export default function swPrecache() {
  return {
    name: 'sw-precache',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const assets = precacheable(await readdir(new URL('_astro/', dir)));
        const worker = new URL('sw.js', dir);
        await writeFile(worker, injectAssets(await readFile(worker, 'utf8'), assets));
        logger.info(`${assets.length} arquivos para uso offline`);
      },
    },
  };
}
```

Em `astro.config.mjs`: `import swPrecache from './integrations/sw-precache.js';` e acrescentar `swPrecache(),` ao fim da lista `integrations`.

- [x] **Step 3: `public/sw.js`**

1. Trocar `const CACHE_NAME = 'onlinebiblia-core-v1';` por:

```js
const CACHE_NAME = 'onlinebiblia-core-v2';
// Preenchido na compilação por integrations/sw-precache.js
const BUILD_ASSETS = /*__BUILD_ASSETS__*/[];
```

2. No evento `install` e no bloco `FORCE_DOWNLOAD_ALL`, trocar `precacheList(CACHE_NAME, CORE_ASSETS)` por `precacheList(CACHE_NAME, [...CORE_ASSETS, ...BUILD_ASSETS])`.
3. Apagar o bloco `// Handle Google Fonts` inteiro (o site não usa mais).
4. Substituir o bloco `// 1. HTML Page Navigations` inteiro (o `if (request.mode === 'navigate') { ... }`) por:

```js
  // 1. HTML Page Navigations
  if (request.mode === 'navigate') {
    const network = fetch(request).then(async (response) => {
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      // Redirecionamentos e erros do servidor seguem como vieram.
      return response;
    });
    event.waitUntil(network.catch(() => {}));
    event.respondWith(handleNavigation(request, network));
    return;
  }
```

5. Acrescentar antes de `// Fetch Event`:

```js
const SLOW_NETWORK_MS = 3500;

// A página offline só aparece quando a busca falha de fato.
async function handleNavigation(request, network) {
  let timer;
  const slow = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), SLOW_NETWORK_MS);
  });
  try {
    const first = await Promise.race([network, slow]);
    if (first) return first;
    // Rede lenta: usa a cópia, se houver; sem cópia, continua esperando.
    return (await caches.match(request)) || (await network);
  } catch (_) {
    return (
      (await caches.match(request)) ||
      (await caches.match('/offline.html')) ||
      (await caches.match('/')) ||
      new Response('Modo Offline — Abra o aplicativo conectado para sincronizar.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      })
    );
  } finally {
    clearTimeout(timer);
  }
}
```

- [x] **Step 4: Nome do cache em `pwa.js`**

Trocar `caches.open('onlinebiblia-core-v1')` por `caches.open('onlinebiblia-core-v2')`.

Run: `grep -rn "onlinebiblia-core-v1" src public`
Expected: nenhuma saída.

- [x] **Step 5: Verificar**

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`
Expected: PASS, e a compilação informa `N arquivos para uso offline` com N maior que zero.

- [x] **Step 6: Commit**

```bash
git add integrations astro.config.mjs public/sw.js src/scripts/pwa.js tests
git commit -m "fix(offline): nao confundir erro com falta de rede e guardar estilos e fontes" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Verificação final

**Files:**
- Create: `tests/visual/shots.js`
- Create: `docs/teste-no-celular.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: tudo o que veio antes.
- Produces: relatório ao usuário com os critérios de aceite da especificação.

- [x] **Step 1: Capturas de todas as telas**

`tests/visual/shots.js`:

```js
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { startServer } from '../e2e/static-server.js';

const OUT = 'test-results/shots';
const server = await startServer(4402);
const browser = await chromium.launch();
await mkdir(OUT, { recursive: true });

const pages = {
  home: '/',
  biblia: '/biblia/',
  livro: '/biblia/salmos/',
  capitulo: '/biblia/salmos/23/',
  versiculo: '/biblia/salmos/119/#verse-100',
  concordancia: '/concordancia/',
  english: '/en/bible/matthew/17/',
  erro: '/404.html',
};

for (const theme of ['dark', 'light']) {
  for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, celular: { width: 390, height: 844 } })) {
    const context = await browser.newContext({ viewport, hasTouch: size === 'celular', serviceWorkers: 'block' });
    await context.addInitScript((value) => localStorage.setItem('onlinebiblia-theme', value), theme);
    const page = await context.newPage();
    for (const [name, url] of Object.entries(pages)) {
      await page.goto(`http://127.0.0.1:4402${url}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${size}-${theme}-${name}.png` });
    }
    await page.goto('http://127.0.0.1:4402/biblia/salmos/23/');
    await page.locator('[data-reader][data-ready]').waitFor();
    for (const [name, selector] of [['seletor', '.rd-title-book'], ['painel', '.rd-aa']]) {
      await page.locator(selector).click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${size}-${theme}-${name}.png` });
      await page.keyboard.press('Escape');
    }
    await context.close();
  }
}

await browser.close();
server.close();
console.log(`Capturas em ${OUT}`);
```

Run: `npm run build && node tests/visual/shots.js`

Abrir **cada** imagem e conferir: texto ilegível, sobreposição, corte, verde remanescente, controle fora do lugar, alinhamento. Corrigir o que aparecer, repetir as capturas e anotar o que foi corrigido.

- [x] **Step 2: Revisão de movimento**

Ler `skills/review-animations/SKILL.md` e `STANDARDS.md` do repositório de referência (clonado na pasta temporária da sessão; se não existir, clonar `https://github.com/emilkowalski/skills` em um diretório novo e vazio, só para leitura) e revisar `reader.css`, `sheet.js` e `gestures.js` contra esses critérios.

Run: `grep -nE "transition: ?all|ease-in[^-]|scale\(0\)" src/styles/reader.css`
Expected: nenhuma saída.

- [x] **Step 3: Roteiro de teste no celular**

`docs/teste-no-celular.md`:

```markdown
# Teste no celular

Testes automáticos não substituem um aparelho real. Faça no iPhone (Safari) e, se puder, no Android (Chrome). Abra um capítulo longo, como Salmos 119.

| # | Faça | O esperado |
|---|---|---|
| 1 | Role para baixo e depois um pouco para cima | As barras somem e voltam, sem tremer |
| 2 | Deslize para a esquerda no meio da tela | Vai ao próximo capítulo acompanhando o dedo |
| 3 | Deslize a partir da borda esquerda | O navegador volta; o site não interfere |
| 4 | Segure sobre uma palavra e arraste | Marca texto, sem trocar de capítulo |
| 5 | Toque em um versículo | Destaque e barra com Copiar e Compartilhar |
| 6 | Toque em Compartilhar | Abre o painel do aparelho, com o link uma vez |
| 7 | Toque no número do capítulo e arraste a folha para baixo | A folha acompanha o dedo e fecha |
| 8 | Abra o seletor e toque no campo | O teclado abre sem aproximar a tela; "jo 3 16" funciona |
| 9 | Abra o Aa e aumente o texto ao máximo | Nada passa das laterais |
| 10 | Gire o aparelho | Nada fica atrás do recorte da tela |
| 11 | Instale na tela inicial e abra | As barras não ficam atrás da barra de status nem da barra de gestos |
| 12 | Ative o modo avião e reabra um capítulo já visitado | Abre com a mesma aparência |
| 13 | Dê zoom com dois dedos | O zoom funciona e não troca de capítulo |
```

- [x] **Step 4: README**

Acrescentar ao `README.md` a seção:

```markdown
## Testes

| Comando | O que faz |
|---|---|
| `npm test` | Testes das funções puras (`node --test`) |
| `npm run test:e2e` | Compila e testa no navegador com Playwright |
| `npm run test:seo` | Compara o SEO dos capítulos com `tests/seo/baseline.json` |
| `npm run seo:baseline` | Gera essa referência a partir do estado atual |

Antes do primeiro `test:e2e`: `npx playwright install chromium webkit`. Para o aparelho real, siga [docs/teste-no-celular.md](docs/teste-no-celular.md).
```

- [x] **Step 5: Rodada completa**

Usar a habilidade `superpowers:verification-before-completion`.

Run: `npm test && npm run test:e2e && node tests/seo/seo-check.js compare`

Conferir cada linha da seção 14 da especificação e registrar o resultado real, incluindo o que não pôde ser verificado (por exemplo, WebKit sem dependências do sistema ou aparelho físico).

- [x] **Step 6: Commit**

```bash
git add tests/visual docs/teste-no-celular.md README.md src
git commit -m "docs: roteiro de teste no celular e instrucoes de testes" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

- [x] **Step 7: Entregar**

Informar ao usuário o resultado dos critérios, mostrar onde ficam as capturas e pedir o teste no aparelho. Para integrar o ramo, usar `superpowers:finishing-a-development-branch`. Não enviar ao GitHub sem pedido.

---

## Desvios na execução

| Onde | O que mudou | Motivo |
|---|---|---|
| Etapa 1 | A referência de SEO conta 2.517 páginas | Inclui `public/offline.html` |
| Etapa 8 | O nome do livro fica acima do numeral (`z-index`) | O desenho do numeral encobria o toque |
| Etapa 8 | Os botões do seletor usam `data-picker-book` | `data-book` já existia na raiz do leitor |
| Etapa 8 | O versículo alvo pousa a 40% da altura, por `scroll-margin` | A rolagem nativa para a âncora podia vir depois da do leitor |
| Etapa 10 | O deslize vale mesmo se começar durante a transição | O toque caía no `<html>` e se perdia |
| Etapa 10 | Os testes esperam fontes e transição e posicionam o ponteiro | Eliminar falhas que não eram do produto |
| Etapa 12 | Corrigido o contraste de botões no 404 e em `/en/` | Achado na medição de contraste |
| Etapa 12 | Resposta ao toque nos capítulos e proteção contra segundo dedo | Revisão de movimento |

