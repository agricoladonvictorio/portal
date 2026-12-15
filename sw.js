// Service worker del Portal del Trabajador (versión GitHub Pages).
// Guarda la app para que abra aunque no haya cobertura. Los datos van siempre al servidor.
const VERSION = 'portal-202612151416';
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/icon-apple-180.png', './icons/fondo-admin.webp', './icons/modelo145.pdf', './icons/inter-latin.woff2'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))
    .then(() => c.add(new Request('./config.js', { cache: 'reload' })).catch(() => {}))).then(() => self.skipWaiting())); // siempre lo último del servidor
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // servidor y librerías: siempre red
  // en el NAS el servidor va en el mismo dominio: sus peticiones nunca se guardan
  if (/^\/(auth|rest|storage|realtime|functions|graphql|pg)\/v\d/.test(url.pathname)) return;
  // config.js (NAS): siempre lo último; sin cobertura, el guardado
  if (url.pathname.endsWith('/config.js')) {
    e.respondWith(caches.open(VERSION).then((c) => fetch(e.request, { cache: 'no-store' }).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => c.match(e.request))));
    return;
  }
  // La app abre al instante desde lo guardado y se actualiza por detrás (la versión nueva se ve al volver a abrir)
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const guardado = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('./index.html') : null);
    // «no-cache»: se pregunta siempre al servidor si hay versión nueva (GitHub deja la página 10 min en la caché del navegador)
    const red = (e.request.mode === 'navigate' ? fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request, { cache: 'no-cache' }))
      .then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (guardado) { e.waitUntil(red.catch(() => {})); return guardado; }
    return red.catch(() => c.match('./index.html'));
  }));
});
