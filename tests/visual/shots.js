import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { startServer } from '../e2e/static-server.js';

const OUT = 'test-results/shots';
const server = await startServer(4402);
const browser = await chromium.launch();
await mkdir(OUT, { recursive: true });

const pages = {
  home: '/',
  biblia: '/biblia/',
  livro: '/biblia/salmos/',
  capitulo: '/biblia/salmos/23/',
  versiculo: '/biblia/salmos/119/#verse-100',
  concordancia: '/concordancia/',
  english: '/en/bible/matthew/17/',
  erro: '/404.html',
};

for (const theme of ['dark', 'light']) {
  for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, celular: { width: 390, height: 844 } })) {
    const context = await browser.newContext({ viewport, hasTouch: size === 'celular', serviceWorkers: 'block' });
    await context.addInitScript((value) => localStorage.setItem('onlinebiblia-theme', value), theme);
    const page = await context.newPage();
    for (const [name, url] of Object.entries(pages)) {
      await page.goto(`http://127.0.0.1:4402${url}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${size}-${theme}-${name}.png` });
    }
    await page.goto('http://127.0.0.1:4402/biblia/salmos/23/');
    await page.locator('[data-reader][data-ready]').waitFor();
    for (const [name, selector] of [['seletor', '.rd-title-book'], ['painel', '.rd-aa']]) {
      await page.locator(selector).click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${size}-${theme}-${name}.png` });
      await page.keyboard.press('Escape');
    }
    await context.close();
  }
}

await browser.close();
server.close();
console.log(`Capturas em ${OUT}`);
