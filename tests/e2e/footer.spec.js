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
