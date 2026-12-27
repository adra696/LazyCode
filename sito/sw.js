// Uso senza rete. App ed esercizi: prima la rete, così le modifiche arrivano subito; se manca, la copia salvata.
// Python e font: prima la copia, perché non cambiano. Se si aggiorna py/, cambiare il nome PESANTI.
const APP = 'app', PESANTI = 'py-314.0.8';
const LEGGERI = ['./', 'index.html', 'stile.css', 'app.js', 'stato.js', 'editor.js', 'python.js', 'worker.js', 'esercizi.json', 'verifica.json', 'manifest.webmanifest', 'icone/icona.svg', 'icone/icona-192.png'];
const FISSI = ['py/pyodide.mjs', 'py/pyodide.asm.mjs', 'py/pyodide.asm.wasm', 'py/stdlib.json', 'py/pyodide-lock.json',
  ...['sans-latin-400', 'sans-latin-600', 'mono-latin-400', 'mono-latin-600'].map((f) => `font/ibm-plex-${f}-normal.woff2`)];
const fisso = (u) => /\/(py|font)\//.test(new URL(u).pathname);

self.addEventListener('install', (e) => e.waitUntil(Promise.all([
  caches.open(APP).then((c) => c.addAll(LEGGERI)), caches.open(PESANTI).then((c) => c.addAll(FISSI)),
]).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((k) => Promise.all(k.filter((n) => n !== APP && n !== PESANTI).map((n) => caches.delete(n)))).then(() => self.clients.claim())));

async function primaCopia(req) {
  const c = await caches.open(PESANTI), s = await c.match(req);
  if (s) return s;
  const r = await fetch(req); if (r.ok) c.put(req, r.clone());
  return r;
}
async function primaRete(req) {
  const c = await caches.open(APP), copia = () => c.match(req, { ignoreSearch: true });
  const rete = fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(req, r.clone()); return r; });
  rete.catch(() => {});
  const lenta = new Promise((ok) => setTimeout(ok, 3000)).then(copia); // rete molto lenta: usa la copia
  try { return (await Promise.race([rete, lenta])) || await rete; } catch (e) { const s = await copia(); if (s) return s; throw e; }
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fisso(e.request.url) ? primaCopia(e.request) : primaRete(e.request));
});
