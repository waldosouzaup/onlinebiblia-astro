import { test, expect } from '@playwright/test';

const PAGES = ['/biblia/1-tessalonicenses/1/', '/biblia/salmos/119/', '/en/bible/matthew/17/'];

for (const [width, height, limit] of [[1440, 900, 400], [390, 844, 340]]) {
  test(`primeiro versículo até ${limit}px em ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const url of ['/biblia/salmos/23/', '/biblia/1-tessalonicenses/1/']) {
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const box = await page.locator('#verse-1').boundingBox();
      expect(box.y, url).toBeLessThanOrEqual(limit);
    }
  });
}

test('sem rolagem lateral a 320px com texto a 32px', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('onlinebiblia-font-size', '32'));
  await page.setViewportSize({ width: 320, height: 640 });
  for (const url of PAGES) {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(320);
  }
});

for (const width of [320, 1440]) {
  test(`controles com pelo menos 44px a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/biblia/salmos/23/');
    await page.locator('.rd-chapters summary').click();
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('[data-reader] :is(a, button, summary), .site-footer :is(a, button)')]
        .filter((el) => !el.matches('.rd-num, .rd-skip') && !el.closest('dialog') && el.checkVisibility())
        .map((el) => ({ name: el.textContent.trim().slice(0, 30) || el.className, ...el.getBoundingClientRect().toJSON() }))
        .filter((r) => r.width < 43.5 || r.height < 43.5)
        .map((r) => `${r.name} ${Math.round(r.width)}×${Math.round(r.height)}`),
    );
    expect(small).toEqual([]);
  });
}

test('tipografia e numeração', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/biblia/salmos/23/');
  const text = page.locator('.rd-text');
  await expect(text).toHaveCSS('font-size', '20px');
  await expect(text).toHaveCSS('line-height', '34px');
  expect(await text.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Literata');
  await expect(page.locator('#verse-1 .rd-num')).toHaveCSS('position', 'absolute');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#verse-1 .rd-num')).not.toHaveCSS('position', 'absolute');
});

test('estrutura nova, sem os controles antigos', async ({ page }) => {
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('.site-header, #back-to-top')).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText(/Salmos\s+23/);
  await expect(page.locator('.rd-next')).toHaveAttribute('href', '/biblia/salmos/24/');
  await expect(page.locator('.rd-chapters a[aria-current="page"]')).toHaveText('23');
  await expect(page.locator('a[data-nav="next"]').first()).toHaveAttribute('data-astro-prefetch', 'load');
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveCount(1);
});

test('pontas da Bíblia desativam a seta sem destino', async ({ page }) => {
  await page.goto('/biblia/genesis/1/');
  await expect(page.locator('.rd-chapnav a[rel="prev"]')).toHaveCount(0);
  await expect(page.locator('.rd-chapnav [aria-disabled="true"]')).toHaveCount(1);
});

test('versículo omitido mostra aviso', async ({ page }) => {
  await page.goto('/en/bible/matthew/17/');
  await expect(page.locator('#verse-21')).toHaveClass(/is-omitted/);
  await expect(page.locator('#verse-21')).toContainText('Verse not included in this translation');
});

test('sem JavaScript o texto e os links funcionam', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/biblia/salmos/23/');
  await expect(page.locator('#verse-1 .rd-words')).toBeVisible();
  await page.locator('.rd-next').click();
  await expect(page).toHaveURL(/\/biblia\/salmos\/24\/$/);
  await context.close();
});

test('o nome do livro recebe o próprio toque, apesar do numeral grande', async ({ page }) => {
  await page.goto('/biblia/salmos/23/');
  await page.evaluate(() => document.fonts.ready);
  const hits = await page.locator('.rd-title-book').evaluate((button) => {
    const box = button.getBoundingClientRect();
    return [0.1, 0.5, 0.9].map((part) => {
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height * part);
      return hit.closest('button')?.className;
    });
  });
  expect(hits).toEqual(['rd-title-book', 'rd-title-book', 'rd-title-book']);
});

for (const [url, label] of [['/biblia/salmos/23/', 'Capítulos'], ['/en/bible/psalms/23/', 'Chapters']]) {
  test(`aviso "${label}" abaixo do numeral abre os capítulos`, async ({ page }) => {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const hint = page.locator('.rd-chapters-hint');
    await expect(hint).toHaveText(label);
    // O h1 continua só com o nome e o número: o SEO depende disso.
    await expect(page.locator('h1')).not.toContainText(label);
    // Fica abaixo do numeral e recebe o próprio toque.
    const { numBottom, hintTop, hit } = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const hint = box('.rd-chapters-hint');
      const target = document.elementFromPoint(hint.x + hint.width / 2, hint.y + hint.height / 2);
      return { numBottom: box('.rd-title-num').bottom, hintTop: hint.top, hit: target.closest('button')?.className };
    });
    expect(hintTop).toBeGreaterThanOrEqual(numBottom - 16);
    expect(hit).toBe('rd-chapters-hint');
    await hint.click();
    await expect(page.locator('[data-sheet="picker"] [data-picker-chapters] a')).toHaveCount(150);
  });
}
