/* Service worker: guarda la app en el dispositivo para que funcione sin conexión. */

const CACHE = 'mis-finanzas-v4';

const ARCHIVOS = [
  './',
  './index.html',
  './app.css',
  './manifest.webmanifest',
  './iconos/icono-192.png',
  './iconos/icono-512.png',
  './iconos/icono-maskable-512.png',
  './src/00-util.js',
  './src/05-clave.js',
  './src/10-store.js',
  './src/20-charts.js',
  './src/30-ui.js',
  './src/35-captura.js',
  './src/40-movimientos.js',
  './src/50-deudas.js',
  './src/60-resumen.js',
  './src/70-reportes.js',
  './src/80-extras.js',
  './src/90-ajustes.js',
  './src/93-sync.js',
  './src/95-app.js'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ARCHIVOS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(
    caches.keys().then(function (nombres) {
      return Promise.all(nombres.map(function (n) {
        return n === CACHE ? null : caches.delete(n);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (ev) {
  const peticion = ev.request;
  if (peticion.method !== 'GET') return;

  /* La sincronizacion con el celular nunca se guarda en la cache:
     la PC siempre debe recibir los datos mas recientes. */
  if (peticion.url.indexOf('/api/') > -1) return;

  /* El service worker nunca se sirve desde la caché: así llega la versión nueva. */
  if (peticion.url.indexOf('sw.js') > -1) {
    ev.respondWith(fetch(peticion));
    return;
  }

  /* Navegación: primero la red (para tener la última versión) y si no hay internet, la copia guardada. */
  if (peticion.mode === 'navigate') {
    ev.respondWith(
      fetch(peticion).then(function (resp) {
        const copia = resp.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copia); });
        return resp;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
      })
    );
    return;
  }

  /* Código y estilos: primero la red, para que la versión nueva llegue de una,
     y si no hay internet, la copia guardada. */
  if (/\.(js|css)(\?|$)/.test(peticion.url)) {
    ev.respondWith(
      fetch(peticion).then(function (resp) {
        if (resp && resp.status === 200) {
          const copia = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(peticion, copia); });
        }
        return resp;
      }).catch(function () {
        return caches.match(peticion);
      })
    );
    return;
  }

  /* Resto de archivos: primero la copia guardada, y de paso se actualiza. */
  ev.respondWith(
    caches.match(peticion).then(function (guardada) {
      const red = fetch(peticion).then(function (resp) {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copia = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(peticion, copia); });
        }
        return resp;
      }).catch(function () { return guardada; });
      return guardada || red;
    })
  );
});
