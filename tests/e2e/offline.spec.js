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

// ---------------------------------------------------------------------------
// A leitura offline precisa ser igual à online.
// ---------------------------------------------------------------------------

const SAMPLE = [
  '/biblia/salmos/119/',
  '/biblia/genesis/1/',
  '/biblia/apocalipse/22/',
  '/biblia/judas/1/',
  '/biblia/1-joao/2/',
  '/en/bible/matthew/17/',
  '/en/bible/psalms/23/',
  '/en/bible/jude/1/',
];

/** Mostra onde dois HTML começam a diferir, em vez de despejar as duas páginas. */
function describeDifference(online, offline) {
  let i = 0;
  while (i < online.length && online[i] === offline[i]) i += 1;
  const around = (text) => text.slice(Math.max(0, i - 80), i + 160);
  return `na posição ${i}\n online: ${around(online)}\noffline: ${around(offline)}`;
}

/** HTML do leitor sem o que só existe depois de ligado (estado de interação). */
const snapshot = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-reader]').cloneNode(true);
    for (const attribute of ['data-ready', 'data-keyboard', 'data-chrome-hidden', 'style']) root.removeAttribute(attribute);
    // O Astro marca os scripts que já executou; não faz parte do conteúdo.
    root.querySelectorAll('[data-astro-exec]').forEach((element) => element.removeAttribute('data-astro-exec'));
    return {
      html: root.outerHTML.replace(/\s+/g, ' ').trim(),
      title: document.title,
      lang: document.documentElement.lang,
      // O selo "pronta para ler offline" muda de propósito conforme o estado do aparelho.
      footer: (() => {
        const clone = document.querySelector('.site-footer').cloneNode(true);
        clone.querySelector('[data-pwa-offline-status]')?.remove();
        return clone.textContent.replace(/\s+/g, ' ').trim();
      })(),
    };
  });

async function waitForOfflineData(page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => {
    const data = await caches.open('onlinebiblia-data-v1');
    return Boolean((await data.match('/data/bible-pt.json')) && (await data.match('/data/bible-en.json')));
  }, null, { timeout: 30000 });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
}

test('sem conexão, capítulos nunca visitados ficam idênticos aos da versão online', async ({ browser, page }) => {
  test.setTimeout(120000);
  // Referência: as páginas reais, sem service worker.
  const reference = await browser.newContext({ serviceWorkers: 'block' });
  const online = await reference.newPage();
  const expected = {};
  const pictures = {};
  const server = await startServer(PORT);
  try {
    for (const url of SAMPLE) {
      await online.goto(`${BASE}${url}`);
      await online.locator('[data-reader][data-ready]').waitFor();
      expected[url] = await snapshot(online);
      await online.evaluate(() => document.fonts.ready);
      pictures[url] = await online.screenshot();
    }
    await reference.close();
    // Nenhum desses capítulos é aberto antes de ficar sem conexão.
    await install(page);
    await waitForOfflineData(page);
  } finally {
    await stop(server);
  }

  for (const url of SAMPLE) {
    await page.goto(`${BASE}${url}`);
    await page.locator('[data-reader][data-ready]').waitFor();
    await expect(page.locator('[data-offline-shell]'), url).toHaveCount(1);
    const actual = await snapshot(page);
    expect(actual.title, `${url} título`).toBe(expected[url].title);
    expect(actual.lang, `${url} idioma`).toBe(expected[url].lang);
    expect(actual.footer, `${url} rodapé`).toBe(expected[url].footer);
    const same = actual.html === expected[url].html;
    expect(same, same ? '' : `${url} leitor\n${describeDifference(expected[url].html, actual.html)}`).toBe(true);
    // E a primeira tela é igual, pixel a pixel: mesmo texto, fontes e cores.
    await page.evaluate(() => document.fonts.ready);
    const picture = await page.screenshot();
    expect(picture.equals(pictures[url]), `${url}: a primeira tela offline difere da online`).toBe(true);
  }
});

test('sem conexão, o app continua navegando e as páginas de livro abrem', async ({ page }) => {
  test.setTimeout(120000);
  const server = await startServer(PORT);
  try {
    await install(page);
    await waitForOfflineData(page);
  } finally {
    await stop(server);
  }

  await page.goto(`${BASE}/biblia/salmos/23/`);
  await page.locator('[data-reader][data-ready]').waitFor();
  await page.evaluate(() => { window.__mesmaPagina = true; });
  await page.locator('.rd-chapnav a[rel="next"]').click();
  await page.waitForURL('**/salmos/24/');
  await page.locator('[data-reader][data-ready][data-chapter="24"]').waitFor();
  // Sem recarregar a página: a troca foi feita pelo próprio app, como online.
  expect(await page.evaluate(() => window.__mesmaPagina)).toBe(true);
  await expect(page.locator('h1')).toHaveText(/Salmos\s+24/);

  await page.locator('.rd-title-num').click();
  await page.locator('[data-picker-chapters] a', { hasText: /^120$/ }).click();
  await page.waitForURL('**/salmos/120/');
  await expect(page.locator('.rd-text .rd-verse').first()).toBeVisible();

  for (const [url, heading] of [['/biblia/salmos/', 'Salmos'], ['/en/bible/psalms/', 'Psalms'], ['/biblia/', 'Antigo Testamento'], ['/en/', 'Old Testament']]) {
    await page.goto(`${BASE}${url}`);
    await expect(page.locator('main'), url).toContainText(heading);
    await expect(page.locator('main')).toHaveCSS('display', /block|flex|grid/);
  }
});

test('sem conexão e sem dados baixados, avisa em vez de mostrar página quebrada', async ({ page }) => {
  const server = await startServer(PORT);
  try {
    await install(page);
    await page.evaluate(async () => { await caches.delete('onlinebiblia-data-v1'); });
  } finally {
    await stop(server);
  }
  await page.goto(`${BASE}/biblia/salmos/45/`);
  await expect(page.locator('[data-offline-error]')).toBeVisible();
});

test('página que mudou na publicação nova aparece na navegação interna', async ({ page }) => {
  test.setTimeout(60000);
  let suffix = '';
  const server = await startServer(PORT, 'dist', {
    rewrite: (pathname, body) =>
      pathname === '/biblia/salmos/24/' ? Buffer.from(body.toString().replace('A seguir', `A seguir${suffix}`)) : body,
  });
  try {
    await install(page);
    await page.goto(`${BASE}/biblia/salmos/23/`);
    await page.locator('[data-reader][data-ready]').waitFor();
    await page.locator('.rd-chapnav a[rel="next"]').click();
    await page.waitForURL('**/salmos/24/');
    await page.locator('[data-reader][data-ready][data-chapter="24"]').waitFor();
    await expect(page.locator('.rd-kicker')).toHaveText('A seguir');

    await page.locator('.rd-chapnav a[rel="prev"]').click();
    await page.waitForURL('**/salmos/23/');
    suffix = ' (nova versão)';
    await page.locator('[data-reader][data-ready][data-chapter="23"]').waitFor();
    await page.locator('.rd-chapnav a[rel="next"]').click();
    await page.waitForURL('**/salmos/24/');
    await expect(page.locator('.rd-kicker')).toHaveText('A seguir (nova versão)');
  } finally {
    await stop(server);
  }
});
