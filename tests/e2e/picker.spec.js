import { test, expect } from '@playwright/test';
import { openReader, ready } from './helpers.js';

const picker = (page) => page.locator('[data-sheet="picker"]');
const input = (page) => page.locator('[data-picker-input]');

async function search(page, value) {
  await page.locator('.rd-title-book').click();
  await input(page).fill(value);
}

test('o nome abre os livros e o numeral abre os capítulos', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await expect(page.locator('[data-picker-books] button')).toHaveCount(66);
  await expect(page.locator('[data-picker-books] [aria-current="true"]')).toHaveText('Salmos');
  await page.locator('[data-sheet="picker"] [data-sheet-close]').click();
  await expect(picker(page)).toBeHidden();
  await page.locator('.rd-title-num').click();
  await expect(page.locator('[data-picker-chapters] a')).toHaveCount(150);
  await page.locator('[data-picker-back]').click();
  await expect(page.locator('[data-picker-books]')).toBeVisible();
});

test('escolher livro e capítulo navega', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-chapnav button').click();
  await page.locator('[data-picker-back]').click();
  await page.locator('[data-picker-books] button', { hasText: /^Romanos$/ }).click();
  await page.locator('[data-picker-chapters] a', { hasText: /^8$/ }).click();
  await page.waitForURL('**/biblia/romanos/8/');
});

test('filtro por testamento', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await page.locator('[data-filter="new"]').click();
  await expect(page.locator('[data-picker-books] button')).toHaveCount(27);
  await expect(page.locator('[data-filter="new"]')).toHaveAttribute('aria-pressed', 'true');
});

for (const [from, value, to] of [
  ['/biblia/salmos/23/', 'jo 3 16', /\/biblia\/joao\/3\/#verse-16$/],
  ['/biblia/salmos/23/', 'jó 3', /\/biblia\/jo\/3\/$/],
  ['/biblia/salmos/23/', 'cânticos dos cânticos 2', /\/biblia\/canticos\/2\/$/],
  ['/en/bible/psalms/23/', 'john 3:16', /\/en\/bible\/john\/3\/#verse-16$/],
]) {
  test(`referência "${value}"`, async ({ page }) => {
    await openReader(page, from);
    await search(page, value);
    await input(page).press('Enter');
    await page.waitForURL(to);
  });
}

test('o resultado "Ir para" pode ser tocado e marca o versículo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await search(page, 'jo 3 16');
  await expect(page.locator('[data-picker-goto]')).toHaveText('Ir para João 3:16');
  await page.locator('[data-picker-goto]').click();
  await page.waitForURL('**/joao/3/#verse-16');
  await ready(page);
  await expect(page.locator('#verse-16')).toHaveClass(/is-selected/);
});

test('referência no capítulo atual só destaca o versículo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await search(page, 'sl 23 4');
  await input(page).press('Enter');
  await expect(picker(page)).toBeHidden();
  await expect(page.locator('#verse-4')).toHaveClass(/is-selected/);
});

test('capítulo inexistente informa o limite', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await search(page, 'joão 30');
  await expect(page.locator('[data-picker-msg]')).toHaveText('João tem 21 capítulos');
  await expect(page.locator('[data-picker-goto]')).toBeHidden();
});

test('depois de alternar idiomas o endereço continua certo', async ({ page }) => {
  await openReader(page, '/biblia/romanos/1/');
  for (const url of ['**/en/bible/romans/1/', '**/biblia/romanos/1/']) {
    await page.locator('.rd-version').click();
    await page.waitForURL(url);
    await ready(page);
  }
  await search(page, 'romanos 8');
  await input(page).press('Enter');
  await page.waitForURL(/\/biblia\/romanos\/8\/$/);
});

test('o teclado só abre sozinho no computador', async ({ page }, testInfo) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  if (testInfo.project.name === 'desktop') await expect(input(page)).toBeFocused();
  else await expect(input(page)).not.toBeFocused();
  await expect(input(page)).toHaveCSS('font-size', '16px');
});

test('Esc fecha e devolve o foco', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').focus();
  await page.keyboard.press('Enter');
  await expect(picker(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker(page)).toBeHidden();
  await expect(page.locator('.rd-title-book')).toBeFocused();
});

test('tocar fora fecha', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await page.waitForTimeout(400);
  await page.mouse.click(10, 10);
  await expect(picker(page)).toBeHidden();
});

test('no celular a folha fecha arrastando', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'só no celular');
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await page.waitForTimeout(400);
  await page.locator('[data-sheet="picker"] .rd-sheet-handle').evaluate(async (handle) => {
    const box = handle.getBoundingClientRect();
    const send = (type, y) =>
      handle.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 3, pointerType: 'touch', clientX: box.x + 20, clientY: y }));
    send('pointerdown', box.y + 5);
    for (let step = 1; step <= 5; step += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      send('pointermove', box.y + 5 + step * 60);
    }
    send('pointerup', box.y + 305);
  });
  await expect(picker(page)).toBeHidden();
});

test('capítulos do seletor respondem ao pressionar', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'basta o mouse');
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-num').click();
  const chapter = page.locator('[data-picker-chapters] a').first();
  await page.waitForTimeout(400);
  await chapter.hover();
  await page.mouse.down();
  await expect(chapter).toHaveCSS('transform', 'matrix(0.97, 0, 0, 0.97, 0, 0)');
});

test('um segundo dedo não rouba o arraste da folha', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'só no celular');
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-title-book').click();
  await page.waitForTimeout(400);
  const transform = await page.locator('[data-sheet="picker"] .rd-sheet-handle').evaluate((handle) => {
    const y = handle.getBoundingClientRect().y + 5;
    const send = (type, pointerId, clientY) =>
      handle.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, pointerType: 'touch', clientX: 100, clientY }));
    send('pointerdown', 3, y);
    send('pointermove', 3, y + 40);
    send('pointerdown', 4, y + 200);
    send('pointermove', 3, y + 60);
    return handle.closest('dialog').style.transform;
  });
  expect(transform).toBe('translateY(60px)');
});
