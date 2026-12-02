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

for (const url of ['/', '/biblia/salmos/23/', '/en/bible/psalms/23/', '/en/']) {
  test(`o rodapé não repete o botão de instalar em ${url}`, async ({ page }) => {
    await page.goto(url);
    await expect(page.locator('.site-footer [data-pwa-install]')).toHaveCount(0);
    await expect(page.locator('.site-footer')).not.toContainText(/Instalar App|Install the app/);
    // O botão de verificar a leitura offline continua no rodapé.
    await expect(page.locator('.site-footer [data-pwa-offline-status]')).toHaveCount(1);
  });
}

test('o botão de instalar do topo continua nas páginas com cabeçalho', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'o cabeçalho compacta no celular');
  await page.goto('/');
  await expect(page.locator('.site-header [data-pwa-install]')).toBeVisible();
});
