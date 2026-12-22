/* CapiFoco: cópia do site guardada no aparelho.
   - página e arquivos do site: tenta a internet por até 2,5 s; sem resposta, abre a cópia guardada (funciona offline)
   - fontes: abrem na hora da cópia e se atualizam por trás
   - dados (Supabase) e o ping nunca passam por aqui */
const CACHE = 'capifoco-v33';
const CORE = ['/', '/supabase.js', '/config.js', '/bridge.js', '/icon.svg', '/manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function put(req, res) {
  if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  const same = u.origin === self.location.origin;
  const fonts = u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com';
  if (!same && !fonts) return;                          // Supabase e o resto: direto na internet
  if (same && (u.pathname === '/ping.txt' || u.pathname === '/sw.js')) return;

  // fontes do Google: cópia na hora, atualiza por trás
  if (fonts) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((r) => put(req, r));
      if (hit) { net.catch(() => {}); return hit; }
      return net;
    }));
    return;
  }
  // página e arquivos do site: internet primeiro (sempre a versão nova);
  // se demorar mais de 2,5 s ou cair, abre a cópia guardada
  const key = req.mode === 'navigate' ? '/' : req;
  e.respondWith((async () => {
    const net = fetch(req).then((r) => put(key, r));
    const timeout = new Promise((res) => setTimeout(res, 2500));
    const first = await Promise.race([net.catch(() => null), timeout]);
    if (first) return first;
    const cached = await caches.match(key);
    if (cached) { net.catch(() => {}); return cached; }
    return net;
  })());
});
