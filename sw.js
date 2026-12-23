/* Service worker: la pagina si apre anche senza rete. Le chiamate a GitHub non passano di qui. */
const CACHE = 'salute-663d36ce61';
const FILE = ['./', './index.html', './manifest.webmanifest', './icona-180.png', './icona-192.png', './icona-512.png'];
// se manca anche un solo file l'installazione fallisce: resta il service worker di prima con la sua copia
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // la risposta vale solo quando e' arrivata TUTTA: fetch() finisce alle intestazioni, e con la rete
  // debole la pagina (1,7 MB) arriverebbe dopo minuti o tagliata a meta'
  const rete = fetch(e.request).then(async r => {
    if (!r.ok) return r;
    const intera = new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') || 'text/html' } });
    await (await caches.open(CACHE)).put(e.request, intera.clone());
    return intera;
  });
  e.waitUntil(rete.then(() => {}, () => {}));
  e.respondWith((async () => {
    const salvata = (await caches.match(e.request)) || (e.request.mode === 'navigate' ? await caches.match('./index.html') : null);
    if (!salvata) return rete;
    const tempo = new Promise(ok => setTimeout(() => ok(null), 3000));
    try { const r = await Promise.race([rete, tempo]); if (r && r.ok) return r; } catch (x) { /* senza rete */ }
    return salvata;
  })());
});
