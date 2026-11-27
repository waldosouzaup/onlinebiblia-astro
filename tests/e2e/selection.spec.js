import { test, expect } from '@playwright/test';
import { copied, openReader, ready, stubClipboard } from './helpers.js';

const bar = (page) => page.locator('[data-selection-bar]');
const words = (page, n) => page.locator(`#verse-${n} .rd-words`);

test.beforeEach(async ({ page }) => stubClipboard(page));

test('tocar no texto seleciona e tocar de novo limpa', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 1).click();
  await expect(page.locator('#verse-1')).toHaveClass(/is-selected/);
  await expect(page.locator('#verse-1 .rd-num')).toHaveAttribute('aria-pressed', 'true');
  await expect(bar(page)).toContainText('Salmos 23:1');
  expect(page.url()).toMatch(/#verse-1$/);
  await words(page, 1).click();
  await expect(bar(page)).toBeHidden();
  expect(page.url()).not.toContain('#');
});

test('copia no formato atual, com o link uma vez', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 2).click();
  await words(page, 1).click();
  await bar(page).locator('[data-action="copy"]').click();
  const value = await copied(page);
  expect(value).toContain('"1. ');
  expect(value).toContain('— Salmos 23:1–2 (NVI)\n');
  expect(value.split('/biblia/salmos/23/#verse-1').length).toBe(2);
});

test('compartilhar envia o link separado do texto', async ({ page }) => {
  await page.addInitScript(() => {
    window.__shared = [];
    navigator.share = async (data) => void window.__shared.push(data);
  });
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 1).click();
  await bar(page).locator('[data-action="share"]').click();
  const data = await page.evaluate(() => window.__shared[0]);
  expect(data.url).toMatch(/\/biblia\/salmos\/23\/#verse-1$/);
  expect(data.text).not.toContain('http');
});

test('limite de dez com aviso', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/');
  // dispatchEvent evita que a barra de seleção, no celular, intercepte o toque.
  for (let n = 1; n <= 11; n += 1) await page.locator(`#verse-${n} .rd-num`).dispatchEvent('click');
  await expect(page.locator('[data-toast]')).toContainText('no máximo 10');
  await expect(page.locator('.rd-verse.is-selected')).toHaveCount(10);
});

test('Shift + clique seleciona o intervalo', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'só no computador');
  await openReader(page, '/biblia/salmos/23/');
  await words(page, 1).click();
  await words(page, 4).click({ modifiers: ['Shift'] });
  await expect(bar(page)).toContainText('Salmos 23:1–4');
});

test('chegar por um link destaca e centraliza o versículo', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/#verse-100');
  await expect(page.locator('#verse-100')).toHaveClass(/is-selected/);
  await expect(page.locator('#verse-100')).toBeInViewport();
  const { top, height } = await page.locator('#verse-100').evaluate((el) => ({ top: el.getBoundingClientRect().top, height: innerHeight }));
  expect(top).toBeGreaterThan(height * 0.15);
  expect(top).toBeLessThan(height * 0.75);
});

test('versículo omitido não é selecionável', async ({ page }) => {
  await openReader(page, '/en/bible/matthew/17/');
  await page.locator('#verse-21').click();
  await expect(bar(page)).toBeHidden();
});

test('alternar entre os idiomas não mistura versão nem duplica ações', async ({ page }) => {
  await openReader(page, '/biblia/romanos/8/');
  for (const url of ['**/en/bible/romans/8/', '**/biblia/romanos/8/', '**/en/bible/romans/8/']) {
    await page.locator('.rd-version').click();
    await page.waitForURL(url);
    await ready(page);
  }
  await words(page, 1).click();
  await expect(page.locator('.rd-verse.is-selected')).toHaveCount(1);
  await bar(page).locator('[data-action="copy"]').click();
  expect(await copied(page)).toContain('— Romans 8:1 (NIV)');
  await expect(page.locator('[data-toast]')).toHaveText('Copied');
});

test('voltar no navegador continua funcionando após selecionar', async ({ page }) => {
  await openReader(page, '/biblia/salmos/23/');
  await page.locator('.rd-chapnav a[rel="next"]').click();
  await page.waitForURL('**/salmos/24/');
  await ready(page);
  await words(page, 1).click();
  await page.goBack();
  await expect(page.locator('h1')).toHaveText(/Salmos\s+23/);
});

test('a rolagem nativa do navegador pousa no mesmo lugar', async ({ page }) => {
  await openReader(page, '/biblia/salmos/119/#verse-100');
  // Quando a página demora, o navegador rola até a âncora depois do leitor.
  const position = () =>
    page.locator('#verse-100').evaluate((el) => el.getBoundingClientRect().top / innerHeight);
  await page.evaluate(() => document.getElementById('verse-100').scrollIntoView({ behavior: 'instant' }));
  expect(await position()).toBeGreaterThan(0.3);
  expect(await position()).toBeLessThan(0.5);
});
