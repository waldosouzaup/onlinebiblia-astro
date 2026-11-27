import { readdir, readFile, writeFile } from 'node:fs/promises';

const MARKER = '/*__BUILD_ASSETS__*/[]';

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

/** Grava em dist/sw.js os estilos, scripts e fontes que precisam existir sem conexão. */
export default function swPrecache() {
  return {
    name: 'sw-precache',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const assets = precacheable(await readdir(new URL('_astro/', dir)));
        const worker = new URL('sw.js', dir);
        await writeFile(worker, injectAssets(await readFile(worker, 'utf8'), assets));
        logger.info(`${assets.length} arquivos para uso offline`);
      },
    },
  };
}
