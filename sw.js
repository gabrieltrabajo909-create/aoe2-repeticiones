// Primero intenta traer la última versión; sin conexión usa la copia guardada.
// Python (Pyodide) viene del CDN y no cambia: se guarda una vez y se usa siempre desde la caché.
const CACHE = 'aoe2-repeticiones-v3';
const CDN = 'https://cdn.jsdelivr.net/pyodide/';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'index.html', 'worker.js', 'motor.js', 'manifest.webmanifest', 'icon-192.png']))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('aoe2-repeticiones-v') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // "Compartir" desde otra app (WhatsApp, Archivos, Drive…)
  if (e.request.method === 'POST' && url.pathname.endsWith('/compartir')) {
    e.respondWith((async () => {
      const datos = await e.request.formData();
      const archivo = datos.get('repeticion');
      if (archivo && archivo.size) {
        const c = await caches.open('aoe2-repeticiones-compartido');
        await c.put('archivo', new Response(archivo, { headers: { 'X-Nombre': encodeURIComponent(archivo.name || 'compartido.aoe2record') } }));
      }
      return Response.redirect('./?compartido=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  if (e.request.url.startsWith(CDN)) {
    e.respondWith(caches.open('aoe2-repeticiones-pyodide').then(async c => {
      const guardado = await c.match(e.request);
      if (guardado) return guardado;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && url.origin === location.origin) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
