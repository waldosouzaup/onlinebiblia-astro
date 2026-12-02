import { test, expect } from '@playwright/test';

const pathsOf = (svgText) => [...svgText.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]).sort();

test('favicon, cabeçalho e leitor desenham o mesmo logo', async ({ page, request }) => {
  await page.goto('/');
  const header = await page.locator('.brand-mark svg').evaluate((svg) => svg.outerHTML);
  const favicon = await (await request.get('/favicon.svg')).text();
  expect(pathsOf(favicon)).toEqual(pathsOf(header));
  await page.goto('/biblia/salmos/23/');
  const reader = await page.locator('.rd-brand svg').evaluate((svg) => svg.outerHTML);
  expect(pathsOf(reader)).toEqual(pathsOf(header));
});

test('ícones do navegador e do app existem, com os tamanhos certos', async ({ page, request }) => {
  await page.goto('/');
  const links = await page.locator('link[rel~="icon"], link[rel="apple-touch-icon"]').evaluateAll((els) =>
    els.map((el) => ({ rel: el.rel, href: el.getAttribute('href'), sizes: el.getAttribute('sizes'), type: el.type })),
  );
  expect(links.some((l) => l.type === 'image/svg+xml')).toBe(true);
  expect(links.some((l) => l.rel === 'apple-touch-icon' && l.sizes === '180x180')).toBe(true);
  expect(links.some((l) => l.rel === 'icon' && l.sizes === '32x32')).toBe(true);

  const manifest = await (await request.get('/site.webmanifest')).json();
  const sources = [...links.map((l) => l.href), ...manifest.icons.map((i) => i.src), ...manifest.shortcuts.flatMap((s) => s.icons.map((i) => i.src))];
  for (const src of new Set(sources)) {
    expect((await request.get(src)).status(), src).toBe(200);
  }
  // Tamanho real de cada PNG declarado.
  const pngs = [...links, ...manifest.icons].filter((i) => (i.href ?? i.src).includes('.png'));
  for (const icon of pngs) {
    const src = icon.href ?? icon.src;
    const [width, height] = (icon.sizes ?? '').split('x').map(Number);
    const real = await page.evaluate(
      (url) => new Promise((resolve) => { const img = new Image(); img.onload = () => resolve([img.naturalWidth, img.naturalHeight]); img.src = url; }),
      src,
    );
    expect(real, src).toEqual([width, height]);
  }
  // O ícone "maskable" é um arquivo próprio, com margem de segurança.
  const maskable = manifest.icons.filter((i) => i.purpose === 'maskable').map((i) => i.src);
  const any = manifest.icons.filter((i) => i.purpose === 'any').map((i) => i.src);
  expect(maskable.length).toBe(2);
  expect(maskable.some((src) => any.includes(src))).toBe(false);
  expect((await request.get('/favicon.ico')).status()).toBe(200);
});

test('fundo e cor do app seguem o tema escuro do site', async ({ request }) => {
  const manifest = await (await request.get('/site.webmanifest')).json();
  expect(manifest.background_color).toBe('#12100d');
  expect(manifest.theme_color).toBe('#12100d');
});
