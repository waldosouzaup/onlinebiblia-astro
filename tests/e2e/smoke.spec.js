import { test, expect } from '@playwright/test';

test('o capítulo abre nos dois idiomas', async ({ page }) => {
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('h1')).toContainText('Salmos');
  await page.goto('/en/bible/psalms/23/');
  await expect(page.locator('h1')).toContainText('Psalms');
});

test('a página inicial abre na busca, sem o cartão do devocional', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.home-devotional-card')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Palavra do Dia');
  await expect(page.locator('#book-search-input')).toBeInViewport();
  const gap = await page.evaluate(
    () => document.querySelector('.spotlight-search-bar').getBoundingClientRect().top -
      document.querySelector('.site-header').getBoundingClientRect().bottom,
  );
  expect(gap).toBeGreaterThanOrEqual(16);
  expect(gap).toBeLessThanOrEqual(64);
});
