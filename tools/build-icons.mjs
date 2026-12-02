// Gera o favicon e os ícones do app a partir do logo do site (src/lib/brand-mark.js).
// Uso: npm run icons
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { BRAND_PATHS, BRAND_VIEWBOX } from '../src/lib/brand-mark.js';

const BACKGROUND = '#12100d'; // --page (tema escuro)
const STROKE = '#e8c98f'; // --accent-strong (tema escuro)

/** `scale` ajusta o tamanho do livro no quadrado; `radius` arredonda o fundo (favicon). */
function iconSvg({ scale, radius = 0, strokeWidth = 1.7 }) {
  const paths = BRAND_PATHS.map((d) => `<path d="${d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BRAND_VIEWBOX}">
  <rect width="32" height="32" rx="${radius}" fill="${BACKGROUND}"/>
  <g fill="none" stroke="${STROKE}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" transform="translate(16 16) scale(${scale}) translate(-16 -16.5)">${paths}</g>
</svg>
`;
}

// Favicon: livro maior e traço mais grosso, para continuar legível em 16px.
const favicon = iconSvg({ scale: 1.15, radius: 7, strokeWidth: 2.1 });
// Ícones do app: traço igual ao do site. O "maskable" deixa margem para o recorte do Android.
const regular = iconSvg({ scale: 1 });
const maskable = iconSvg({ scale: 0.82 });

await writeFile(new URL('../public/favicon.svg', import.meta.url), favicon);

const browser = await chromium.launch();
const page = await browser.newPage();

async function png(svg, size, file, { transparent = false } = {}) {
  await page.setViewportSize({ width: size, height: size });
  const data = Buffer.from(svg).toString('base64');
  await page.setContent(`<body style="margin:0;background:transparent"><img width="${size}" height="${size}" style="display:block" src="data:image/svg+xml;base64,${data}"></body>`);
  const buffer = await page.screenshot({ omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
  await writeFile(new URL(`../public/${file}`, import.meta.url), buffer);
  return buffer;
}

await png(regular, 192, 'icon-192.png');
await png(regular, 512, 'icon-512.png');
await png(maskable, 192, 'icon-maskable-192.png');
await png(maskable, 512, 'icon-maskable-512.png');
await png(regular, 180, 'apple-touch-icon.png');
const small = await png(favicon, 32, 'favicon-32.png', { transparent: true });
await browser.close();

// favicon.ico: um único ícone de 32px, em PNG (aceito pelos navegadores atuais).
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2); // tipo: ícone
ico.writeUInt16LE(1, 4); // quantidade de imagens
ico[6] = 32;
ico[7] = 32;
ico.writeUInt16LE(1, 10); // planos
ico.writeUInt16LE(32, 12); // bits por pixel
ico.writeUInt32LE(small.length, 14);
ico.writeUInt32LE(22, 18); // começo da imagem
await writeFile(new URL('../public/favicon.ico', import.meta.url), Buffer.concat([ico, small]));

console.log('Ícones gerados em public/.');
