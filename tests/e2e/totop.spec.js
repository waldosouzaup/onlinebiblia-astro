import { test, expect } from '@playwright/test';
import { openReader } from './helpers.js';

const button = (page) => page.locator('.rd-totop');
const scrollTo = async (page, y) => {
  await page.mouse.move(200, 400); // evita o "ponteiro no topo" do Chrome sem janela
  await page.evaluate((top) => window.scrollTo(0, top), y);
};
const rect = (page, selector) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().toJSON());

test('fica escondido no topo e aparece depois de ler vários versículos', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/');
  await expect(button(page)).toBeHidden();
  await scrollTo(page, 3000);
  await expect(button(page)).toBeVisible();
  await scrollTo(page, 0);
  await expect(button(page)).toBeHidden();
});

test('capítulo curto não mostra o botão', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await scrollTo(page, 400);
  await expect(button(page)).toBeHidden();
});

test('canto inferior direito, discreto e com área de toque de 44px', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/');
  await scrollTo(page, 3000);
  await expect(button(page)).toBeVisible();
  const box = await rect(page, '.rd-totop');
  const viewport = page.viewportSize();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(viewport.width - box.right).toBeLessThanOrEqual(32);
  expect(viewport.width - box.right).toBeGreaterThanOrEqual(0);
  expect(viewport.height - box.bottom).toBeLessThanOrEqual(110);
  // O círculo visível é menor que a área de toque.
  const circle = await button(page).evaluate((el) => {
    const style = getComputedStyle(el, '::before');
    return { width: parseFloat(style.width), opacity: parseFloat(getComputedStyle(el).opacity) };
  });
  expect(circle.width).toBeLessThan(40);
});

test('não cobre a barra de capítulos nem a barra de seleção', async ({ page }, testInfo) => {
  await openReader(page, '/biblia/salmos/119/');
  await scrollTo(page, 3000);
  await scrollTo(page, 2900); // subir um pouco traz as barras de volta
  await expect(page.locator('[data-reader][data-chrome-hidden]')).toHaveCount(0);
  await expect(button(page)).toBeVisible();
  const overlaps = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  expect(overlaps(await rect(page, '.rd-totop'), await rect(page, '.rd-chapnav'))).toBe(false);
  if (testInfo.project.name !== 'desktop') {
    await page.locator('.rd-verse:not(.is-omitted) .rd-words').nth(25).click({ force: true });
    await expect(page.locator('[data-selection-bar]')).toBeVisible();
    await expect(button(page)).toBeHidden();
  }
});

test('voltar ao topo leva ao início da página', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/');
  await scrollTo(page, 4000);
  await button(page).click();
  await page.waitForFunction(() => window.scrollY === 0);
  await expect(button(page)).toBeHidden();
});

test('pelo teclado: instantâneo e o foco volta ao título', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'teclado físico');
  await openReader(page, '/biblia/salmos/119/');
  await scrollTo(page, 4000);
  await button(page).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.scrollY === 0, null, { timeout: 1500 });
  await expect(page.locator('.rd-title-book')).toBeFocused();
});

for (const [url, label] of [['/biblia/salmos/119/', 'Voltar ao topo'], ['/en/bible/psalms/119/', 'Back to top']]) {
  test(`nome acessível em ${url}`, async ({ page }) => {
    await openReader(page, url);
    await expect(button(page)).toHaveAttribute('aria-label', label);
  });
}
