import { test, expect } from '@playwright/test';

const PAGES = ['/', '/biblia/', '/en/', '/en/bible/'];

for (const url of PAGES) {
  test(`"Ver capítulos" é um botão em destaque em ${url}`, async ({ page }, testInfo) => {
    await page.goto(url);
    const link = page.locator('.book-chapters-link').first();
    await expect(link).toBeVisible();
    // Contorno visível e texto legível (12px ou mais), não mais um link solto.
    await expect(link).toHaveCSS('border-top-width', '1px');
    expect(parseFloat(await link.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12);
    const box = await link.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(testInfo.project.name === 'desktop' ? 32 : 44);
  });
}

for (const theme of ['dark', 'light']) {
  test(`contraste de "Ver capítulos" no tema ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('onlinebiblia-theme', value), theme);
    await page.goto('/');
    const ratio = await page.locator('.book-chapters-link').first().evaluate((element) => {
      const parse = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
      const lum = (c) => {
        const [r, g, b] = parse(c).map((v) => ((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4))(v / 255));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const style = getComputedStyle(element);
      const [high, low] = [lum(style.color), lum(style.backgroundColor)].sort((a, b) => b - a);
      return (high + 0.05) / (low + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
}

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`as ações do bloco cabem a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const url of ['/', '/en/']) {
      await page.goto(url);
      const overflowing = await page.evaluate(() =>
        [...document.querySelectorAll('.book-card-actions')].filter((row) => {
          const inner = row.getBoundingClientRect();
          return [...row.children].some((child) => child.getBoundingClientRect().right > inner.right + 0.5) ||
            row.scrollWidth > row.clientWidth;
        }).length);
      expect(overflowing, url).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(width);
    }
  });
}

test('"Ver capítulos" leva à página do livro sem abrir o capítulo 1', async ({ page }) => {
  await page.goto('/');
  await page.locator('.book-chapters-link').first().click();
  await expect(page).toHaveURL(/\/biblia\/genesis\/$/);
});
