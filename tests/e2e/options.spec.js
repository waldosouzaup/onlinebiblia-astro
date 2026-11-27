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
