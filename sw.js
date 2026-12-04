// Fonctionnement sans connexion : tous les fichiers du jeu sont gardés sur le téléphone.
// À CHAQUE MODIFICATION du jeu : augmenter VERSION, et ajouter tout nouveau fichier à FICHIERS.

const VERSION = 1;
const CACHE = `grimpette-v${VERSION}`;

const FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/jeu.css',
  'fonts/poppins-bold.woff',
  'fonts/poppins-medium.woff',
  'icons/favicon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'js/app.js',
  'js/jeu.js',
  'js/dessin.js',
  'js/murs.js',
  'js/hasard.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((noms) => Promise.all(noms.filter((n) => n.startsWith('grimpette-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const garde = await cache.match(req, { ignoreSearch: true });
      if (garde) return garde;
      try {
        return await fetch(req);
      } catch (e) {
        if (req.mode === 'navigate') {
          const accueil = await cache.match('index.html');
          if (accueil) return accueil;
        }
        throw e;
      }
    }),
  );
});
