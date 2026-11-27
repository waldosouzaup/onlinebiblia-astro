import { test, expect } from '@playwright/test';

const contrast = (locator) =>
  locator.evaluate((element) => {
    const parse = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
    const lum = (c) => {
      const [r, g, b] = parse(c).map((v) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(element);
    const [high, low] = [lum(style.color), lum(style.backgroundColor)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  });

test('fontes são servidas pelo próprio site', async ({ page }) => {
  const external = [];
  page.on('request', (r) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) external.push(r.url());
  });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  expect(external).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check('20px Literata') && document.fonts.check('14px Inter'))).toBe(true);
  await expect(page.locator('link[rel="preload"][as="font"]')).toHaveCount(2);
});

for (const theme of ['dark', 'light']) {
  test(`paleta e botão principal no tema ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('onlinebiblia-theme', value), theme);
    await page.goto('/biblia/salmos/');
    const expected = theme === 'dark' ? 'rgb(18, 16, 13)' : 'rgb(248, 244, 235)';
    await expect(page.locator('body')).toHaveCSS('background-color', expected);
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', theme === 'dark' ? '#12100d' : '#f8f4eb');
    expect(await contrast(page.locator('.primary-read-btn'))).toBeGreaterThanOrEqual(4.5);
  });
}

test('tema claro continua após a troca de página', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('onlinebiblia-theme', 'light'));
  await page.goto('/biblia/salmos/');
  await page.evaluate(() => {
    window.__themes = [];
    new MutationObserver(() => window.__themes.push(document.documentElement.dataset.theme)).observe(
      document.documentElement,
      { attributes: true, attributeFilter: ['data-theme'] },
    );
  });
  await page.locator('.primary-read-btn').click();
  await page.waitForURL('**/biblia/salmos/1/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => window.__themes.includes('dark'))).toBe(false);
});

for (const theme of ['dark', 'light']) {
  for (const [url, selector] of [['/404.html', '.error-btn.primary'], ['/en/', '.portal-cta-btn.primary']]) {
    test(`botão preenchido legível em ${url} no tema ${theme}`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('onlinebiblia-theme', value), theme);
      await page.goto(url);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      expect(await contrast(page.locator(selector))).toBeGreaterThanOrEqual(4.5);
    });
  }
}
