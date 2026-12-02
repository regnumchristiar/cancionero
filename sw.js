'use strict';
const cacheName = 'rc-cancionero-pilar-v1';
const archivos = ['./', 'index.html', 'estilo.css', 'regnum-christi.png', 'escudo-180.png',
  'escudo-192.png', 'escudo-512.png', 'escudo-adaptable.png', 'app.webmanifest', 'instalar.js',
  'app.js', 'tema.js', 'catalogo.js', 'mmrc.js', 'comunidad.js', 'tono.js', 'pdf.js', 'lectura.js',
  'respaldo.js', 'publicar.js', 'ensayo.js', 'dia.js'];
const urls = new Set(archivos.map(p => new URL(p, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(archivos)));
});
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !urls.has(event.request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const respuesta = await fetch(event.request);
      if (respuesta.ok) await cache.put(event.request, respuesta.clone());
      return respuesta;
    } catch (error) {
      const copia = await cache.match(event.request);
      if (copia) return copia;
      throw error;
    }
  })());
});
