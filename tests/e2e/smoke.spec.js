import { test, expect } from '@playwright/test';

test('o capítulo abre nos dois idiomas', async ({ page }) => {
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('h1')).toContainText('Salmos');
  await page.goto('/en/bible/psalms/23/');
  await expect(page.locator('h1')).toContainText('Psalms');
});
