// Service worker for the installed Orbit app. Online, every launch asks the
// server for the newest page, so updates never need a reinstall or a version
// bump here. Offline, or when the server is slow, the last saved copy opens.
const CACHE = 'orbit-auto-chess';
const PAGE = new URL('./orbit-auto-chess.html', self.location).href;
const SLOW_MS = 4000;

// 'no-cache' still uses the browser's copy when the server says it is unchanged,
// so an unchanged launch does not download the 9 MB page again.
async function refresh() {
  const res = await fetch(PAGE, { cache: 'no-cache' });
  const copy = res.ok ? res.clone() : null; // clone now, before the page reads the body
  const saved = copy ? caches.open(CACHE).then((c) => c.put(PAGE, copy)) : Promise.resolve();
  return { res, saved };
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(refresh().then((r) => r.saved));
});

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  if (new URL(e.request.url).pathname !== new URL(PAGE).pathname) return;
  const live = refresh();
  e.waitUntil(live.then((r) => r.saved).catch(() => {}));
  e.respondWith((async () => {
    const copy = await caches.open(CACHE).then((c) => c.match(PAGE));
    if (!copy) return (await live).res;
    const network = live.then((r) => (r.res.ok ? r.res : copy), () => copy);
    const slow = new Promise((done) => setTimeout(done, SLOW_MS, copy));
    return Promise.race([network, slow]);
  })());
});
