// Service Worker for Online Bíblia (PWA & Offline First)
const CACHE_NAME = 'onlinebiblia-core-v3';
// Preenchidos na compilação por integrations/sw-precache.js
const BUILD_ASSETS = /*__BUILD_ASSETS__*/[];
// Páginas de livros (66 em português e 66 em inglês)
const BUILD_PAGES = /*__BUILD_PAGES__*/[];

// Páginas que montam o leitor offline para capítulos que não estão guardados
const SHELLS = { pt: '/offline-pt/', en: '/offline-en/' };
const DATA_CACHE_NAME = 'onlinebiblia-data-v1';

// Core Application Shell
const CORE_ASSETS = [
  '/',
  '/en/',
  '/biblia/',
  '/en/bible/',
  '/concordancia/',
  '/offline-pt/',
  '/offline-en/',
  '/site.webmanifest',
  '/favicon.svg?v=2',
  '/icon-192.png?v=2',
  '/icon-512.png?v=2'
];

// Full Bible & App Data Files (Offline capability for all 66 books and 1,189 chapters)
const BIBLE_DATA_ASSETS = [
  '/data/bible-pt.json',
  '/data/bible-en.json',
  '/data/concordance.json',
  '/data/devotional.json'
];

// Helper to pre-cache an array of URLs safely
async function precacheList(cacheName, urls) {
  const cache = await caches.open(cacheName);
  const promises = urls.map(async (url) => {
    try {
      const response = await fetch(url, { cache: 'reload' });
      if (response && response.ok) {
        await cache.put(url, response);
      }
    } catch (err) {
      console.warn('[SW] Falha ao pré-carregar item:', url, err);
    }
  });
  return Promise.all(promises);
}

// Install Event: Cache core shell and all Bible data immediately
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // 1. Cache core shell
      await precacheList(CACHE_NAME, [...CORE_ASSETS, ...BUILD_PAGES, ...BUILD_ASSETS]);

      // 2. Cache complete Bible database for full offline reading
      await precacheList(DATA_CACHE_NAME, BIBLE_DATA_ASSETS);

      // Notify any active clients that the Bible is cached
      const clients = await self.clients.matchAll({ includeUncontrolled: true });
      clients.forEach((client) => {
        client.postMessage({
          type: 'BIBLE_DOWNLOAD_COMPLETE',
          message: 'Bíblia completa armazenada para leitura offline!'
        });
      });

      return self.skipWaiting();
    })()
  );
});

// Activate Event: Clear outdated caches and take control
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const activeCaches = [CACHE_NAME, DATA_CACHE_NAME];
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (!activeCaches.includes(key)) {
            console.log('[SW] Removendo cache obsoleto:', key);
            return caches.delete(key);
          }
        })
      );
      return self.clients.claim();
    })()
  );
});

const SLOW_NETWORK_MS = 3500;
const CHAPTER_PATH = /^\/(biblia|en\/bible)\/[^/]+\/\d+\/?$/;

const isPage = (request, url) =>
  request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');

// Sem rede: página guardada, senão o leitor offline (capítulos), senão o início.
async function offlineResponse(request, url) {
  const cached = await caches.match(request);
  if (cached) return cached;

  if (CHAPTER_PATH.test(url.pathname)) {
    const shell = await caches.match(url.pathname.startsWith('/en/') ? SHELLS.en : SHELLS.pt);
    if (shell) return shell;
  }
  if (request.mode === 'navigate') {
    return (
      (await caches.match('/')) ||
      new Response('Modo Offline — Abra o aplicativo conectado para sincronizar.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      })
    );
  }
  return Response.error();
}

// Páginas: rede primeiro, para nunca mostrar uma versão antiga com internet.
// A tela offline só aparece quando a busca falha de fato.
async function settlePage(request, url, network) {
  let timer;
  const slow = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), SLOW_NETWORK_MS);
  });
  try {
    const first = await Promise.race([network, slow]);
    if (first) return first;
    // Rede lenta: usa a cópia, se houver; sem cópia, continua esperando.
    return (await caches.match(request)) || (await network);
  } catch (_) {
    return offlineResponse(request, url);
  } finally {
    clearTimeout(timer);
  }
}

// Fetch Event
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Ignore non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Only handle same-origin requests beyond this point
  if (url.origin !== self.location.origin) {
    return;
  }

  // 1. Páginas HTML: tanto a navegação completa quanto a troca de página feita pelo app
  if (isPage(request, url)) {
    const network = fetch(request).then(async (response) => {
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      // Redirecionamentos e erros do servidor seguem como vieram.
      return response;
    });
    event.waitUntil(network.catch(() => {}));
    event.respondWith(settlePage(request, url, network));
    return;
  }

  // 2. Bible Data JSON Files (Cache First with Stale-While-Revalidate)
  if (url.pathname.startsWith('/data/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(DATA_CACHE_NAME);
        const cached = await cache.match(request);

        // Fetch fresh copy in background to update cache
        const fetchPromise = fetch(request)
          .then((networkRes) => {
            if (networkRes && networkRes.status === 200) {
              cache.put(request, networkRes.clone());
            }
            return networkRes;
          })
          .catch(() => null);

        // If we have cached Bible data, return immediately for instant offline speed
        if (cached) {
          return cached;
        }

        const networkRes = await fetchPromise;
        if (networkRes) return networkRes;

        return new Response(JSON.stringify({ error: 'Dados offline indisponíveis' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' }
        });
      })()
    );
    return;
  }

  // 3. Static Assets (CSS, JS, SVG, Images, Webmanifest)
  // Stale-While-Revalidate: serve cached immediately, update in background
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(() => null);

      if (cached) {
        return cached;
      }

      const networkRes = await fetchPromise;
      if (networkRes) {
        return networkRes;
      }

      return new Response('', { status: 404 });
    })()
  );
});

// Listen for messages from web pages (e.g. manual offline sync, status check)
self.addEventListener('message', async (event) => {
  const data = event.data;
  if (!data || !data.type) return;

  if (data.type === 'CHECK_OFFLINE_READY') {
    const dataCache = await caches.open(DATA_CACHE_NAME);
    const hasPt = await dataCache.match('/data/bible-pt.json');
    const hasEn = await dataCache.match('/data/bible-en.json');
    event.source?.postMessage({
      type: 'OFFLINE_READY_STATUS',
      isReady: Boolean(hasPt && hasEn),
      hasPt: Boolean(hasPt),
      hasEn: Boolean(hasEn)
    });
  }

  if (data.type === 'FORCE_DOWNLOAD_ALL') {
    await precacheList(CACHE_NAME, [...CORE_ASSETS, ...BUILD_PAGES, ...BUILD_ASSETS]);
    await precacheList(DATA_CACHE_NAME, BIBLE_DATA_ASSETS);
    event.source?.postMessage({
      type: 'FORCE_DOWNLOAD_SUCCESS',
      message: 'Todos os arquivos da Bíblia foram baixados com sucesso para uso offline!'
    });
  }
});
