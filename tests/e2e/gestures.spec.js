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

test('um deslize no meio da transição não se perde', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await swipe(page, { from: 300, to: 80 });
  await page.waitForURL('**/salmos/24/');
  // De propósito sem esperar a animação terminar.
  await page.locator('[data-reader][data-ready][data-chapter="24"]').waitFor();
  await swipe(page, { from: 300, to: 80, duration: 80 });
  await page.waitForURL('**/salmos/25/');
});
