import { readdir, readFile, writeFile } from 'node:fs/promises';

const MARKER = '/*__BUILD_ASSETS__*/[]';
const PAGES_MARKER = '/*__BUILD_PAGES__*/[]';

export function precacheable(files) {
  return files
    .filter((file) => /\.(css|js|woff2)$/.test(file))
    .sort()
    .map((file) => `/_astro/${file}`);
}

export function injectAssets(source, assets) {
  if (!source.includes(MARKER)) throw new Error('sw.js sem o marcador de arquivos da compilação');
  return source.replace(MARKER, JSON.stringify(assets));
}

/** Páginas de livros (uma por livro e idioma), que precisam abrir sem conexão. */
export function precachePages(files) {
  return files
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /^(biblia|en\/bible)\/[^/]+\/index\.html$/.test(file))
    .map((file) => `/${file.replace(/index\.html$/, '')}`)
    .sort();
}

export function injectPages(source, pages) {
  if (!source.includes(PAGES_MARKER)) throw new Error('sw.js sem o marcador de páginas da compilação');
  return source.replace(PAGES_MARKER, JSON.stringify(pages));
}

/** Grava em dist/sw.js os estilos, scripts e fontes que precisam existir sem conexão. */
export default function swPrecache() {
  return {
    name: 'sw-precache',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const assets = precacheable(await readdir(new URL('_astro/', dir)));
        const pages = precachePages(await readdir(dir, { recursive: true }));
        const worker = new URL('sw.js', dir);
        const source = injectPages(injectAssets(await readFile(worker, 'utf8'), assets), pages);
        await writeFile(worker, source);
        logger.info(`${assets.length} arquivos e ${pages.length} páginas para uso offline`);
      },
    },
  };
}
