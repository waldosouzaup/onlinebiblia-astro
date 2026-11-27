import { test, expect } from '@playwright/test';
import { openReader, ready } from './helpers.js';

// O Chrome sem janela pode emitir um movimento de mouse em (0, 0), que conta como "ponteiro no topo".
const scrollTo = async (page, y) => {
  await page.mouse.move(200, 400);
  await page.evaluate((top) => window.scrollTo(0, top), y);
};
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

test('no computador o ponteiro no topo traz as barras', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'só no computador');
  await openReader(page, '/biblia/salmos/119/');
  await scrollTo(page, 1200);
  await expect(hidden(page)).toHaveCount(1);
  await page.mouse.move(700, 30);
  await expect(hidden(page)).toHaveCount(0);
});
