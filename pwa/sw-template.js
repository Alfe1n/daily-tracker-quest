const prefix = 'daily-tracker-quest-shell-';
const cacheName = prefix + '__VERSION__';
self.addEventListener('install', event => {
  const urls = __FILES__.map(file => new URL(file, self.registration.scope));
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(urls.map(url => new Request(url, { cache: url.pathname.includes('/assets/') ? 'default' : 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (request.mode === 'navigate') {
      try { return await fetch(request); }
      catch {
        return await cache.match(new URL('index.html', self.registration.scope)) ?? Response.error();
      }
    }
    // The precache contains static files. Their bytes do not depend on Origin,
    // even on hosts that return Vary: Origin on module and stylesheet requests.
    return await cache.match(request, { ignoreVary: true }) ?? fetch(request);
  })());
});
