// Guarda o aplicativo no aparelho para abrir sem internet.
// As cifras ficam em outro lugar (src/lib/offline.js); aqui são só os arquivos do app.
const CACHE = 'louvor-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('louvor-') && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    e.respondWith(page(request));
    return;
  }
  e.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request)));
});

// Com internet, sempre a versão mais nova; sem sinal (ou muito lento), a guardada.
async function page(request) {
  const saved = await caches.match('./', { cacheName: CACHE, ignoreVary: true });
  if (!saved) return fetch(request);
  try {
    const res = await Promise.race([fetch(request), new Promise((_, no) => setTimeout(() => no(new Error('lento')), 4000))]);
    return res.ok ? res : saved;
  } catch {
    return saved;
  }
}
