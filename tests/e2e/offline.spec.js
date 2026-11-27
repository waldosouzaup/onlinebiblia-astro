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
