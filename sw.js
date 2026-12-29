// Offline support: the app shell and libraries are cached on the device.
const CACHE = 'kfs-v12';
const SHELL = ['./', './index.html', './manifest.json', './icon.png', './icon-192.png'];
const FA = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/';
const LIBS = [
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap',
  FA + 'css/all.min.css', FA + 'webfonts/fa-solid-900.woff2'
];
const HOSTS = ['cdn.tailwindcss.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(
    SHELL.map((u) => c.add(u)).concat(LIBS.map((u) =>
      fetch(u, { mode: u.includes('tailwindcss') ? 'no-cors' : 'cors' }).then((r) => c.put(u, r))))
  )).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kfs-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  if (!own && !HOSTS.includes(url.hostname)) return; // patient data is never cached here

  const fromNet = () => fetch(req).then((res) => {
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
  const cached = () => caches.match(req, { ignoreSearch: own }).then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));

  // App files: newest first, cache when offline. Libraries: cache first.
  e.respondWith(own
    ? fromNet().catch(() => cached().then((r) => r || Response.error()))
    : cached().then((r) => r || fromNet()));
});
