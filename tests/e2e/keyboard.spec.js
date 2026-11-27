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
