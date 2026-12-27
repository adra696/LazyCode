// Prova l'app in Chromium formato telefono: node strumenti/prova_app.cjs [cartella screenshot]
// Serve solo quando si modifica il codice dell'app; per i soli esercizi basta costruisci.py.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = (() => { for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) try { return require(p); } catch {} throw new Error('manca playwright'); })();
const SITO = path.join(__dirname, '..', 'sito'), FOTO = process.argv[2], K = 'palestra-python-v1', BASE = '/LazyCode/'; // sottocartella, come su GitHub Pages
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png' };
let falliti = 0; const ok = (nome, x, extra = '') => { if (!x) falliti++; console.log(x ? 'ok  ' : 'NO  ', nome, x ? '' : extra); };
(async () => {
  const srv = http.createServer((q, a) => {
    const via = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = path.join(SITO, via.slice(BASE.length - 1).replace(/\/$/, '/index.html'));
    if (!via.startsWith(BASE) || !f.startsWith(SITO) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); }
    a.writeHead(200, { 'Content-Type': TIPI[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
  });
  await new Promise((r) => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}${BASE}`, b = await chromium.launch(), errori = [];
  const nuova = async (st, opz = {}) => {
    const c = await b.newContext({ ...devices['Pixel 7'], permissions: ['clipboard-read', 'clipboard-write'], ...opz });
    if (st) await c.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [K, JSON.stringify(st)]);
    const p = await c.newPage(); p.on('pageerror', (e) => errori.push(e.message));
    await p.goto(url); await p.waitForSelector('#s_titolo:not(:empty)'); return p;
  };
  const pronto = (p) => p.waitForFunction(() => document.getElementById('py').hidden, null, { timeout: 40000 });
  const foto = (p, n, tutto) => FOTO && p.screenshot({ path: path.join(FOTO, n + '.png'), fullPage: !!tutto });
  const vai = async (p, id) => { await p.evaluate((i) => { location.hash = '#e-' + i.replace(/_/g, '-'); }, id); await p.waitForFunction((i) => !document.getElementById('ex').hidden && document.getElementById('pos').textContent, id); };
  const lancia = async (p, src, tasto = '#run') => { await p.fill('#code', src); await p.click(tasto); await p.waitForSelector('#out .box', { timeout: 12000 }); return p.innerText('#out .box'); };
  const st = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), K);
  const caps = JSON.parse(fs.readFileSync(path.join(SITO, 'esercizi.json'))).capitoli;

  const p = await nuova(); await foto(p, 'oggi'); await pronto(p);
  let n = 0, brutti = [];
  for (const c of caps) for (const e of c.esercizi) { await vai(p, e.id); const o = await lancia(p, e.req.solution); if (/^Corretto/.test(o)) n++; else brutti.push(e.id + ': ' + o); }
  ok(`${n} soluzioni accettate nel browser`, !brutti.length, brutti.join('\n'));
  await p.goto(url + '#progressi'); await p.waitForSelector('.arg'); await foto(p, 'progressi', true);
  await p.click('#esporta'); const copia = await p.evaluate(() => navigator.clipboard.readText());
  await p.click('a[href="#esercizi"]'); await foto(p, 'esercizi', true);

  const q = await nuova({ done: { crea: 1 }, liv: { l: 3, p: 2 }, r: { sorted: { lv: 1, due: 0 } }, draft: { key: 'ordinati = ' } }); await pronto(q);
  let s = await st(q); ok('progressi delle versioni precedenti', s.liv.liste.l === 3 && s.r.crea && s.r.sorted.lv === 1 && s.draft.key);
  ok('prima gli esercizi da rifare', /Da rifare/.test(await q.innerText('#s_tipo')));
  await vai(q, 'f_media'); let o = await lancia(q, 'def media(v):\n    print(sum(v))'); ok('print al posto di return', /serve return/.test(o), o);
  await foto(q, 'errore', true);
  o = await lancia(q, 'def media(v):\n    while True:\n        pass'); ok('ciclo infinito fermato', /5 secondi/.test(o), o); await pronto(q);
  await vai(q, 'd_leggi'); o = await lancia(q, "prezzo = listino['pan']"); ok('KeyError spiegato', /La chiave 'pan' non è/.test(o), o);
  o = await lancia(q, 'x = 2\nx * 3', '#try'); ok('Esegui mostra valori', /6/.test(o) && /x = 2/.test(o), o);
  await q.fill('#code', ''); await q.click('#code'); for (const k of ['{', "'"]) await q.click(`[data-k="${k}"]`); await q.keyboard.type('a'); for (const k of ["'", ':']) await q.click(`[data-k="${k}"]`); await q.keyboard.type('1'); await q.click('[data-k="}"]');
  ok('tasti e fuoco', await q.inputValue('#code') === "{'a':1}" && await q.evaluate(() => document.activeElement.id === 'code'), await q.inputValue('#code'));
  await q.goBack(); ok('tasto indietro', await q.isVisible('#ex') || await q.isVisible('#oggi'));
  await q.goto(url + '#progressi'); await q.click('#incolla'); await q.fill('#imp_t', 'xx'); await q.click('#imp_ok'); ok('copia non valida rifiutata', /non è una copia/.test(await q.innerText('#imp_e')));
  await q.fill('#imp_t', copia); await q.click('#imp_ok'); s = await st(q); ok('copia dei progressi ripristinata', Object.keys(s.r).length === n);
  await q.setViewportSize({ width: 360, height: 700 });
  for (const h of ['oggi', 'esercizi', 'progressi', 'e-f-mobile']) { await q.goto(url + '#' + h); ok(`niente scorrimento laterale: ${h}`, await q.evaluate(() => document.documentElement.scrollWidth) <= 360); }

  const f = await nuova(); // livello: quattro puliti salgono, due con fatica scendono
  await pronto(f); await f.click('#s_apri');
  const risolvi = async (fatica) => { const id = await f.evaluate(() => location.hash.slice(3).replace(/-/g, '_')), e = caps.flatMap((c) => c.esercizi).find((x) => x.id === id); if (fatica) { await f.click('#hint'); await f.click('#hint'); } await lancia(f, e.req.solution); await f.click('#nx'); await f.waitForFunction(() => !document.querySelector('#out .box')); };
  for (let i = 0; i < 4; i++) await risolvi(); ok('sale di livello', (await st(f)).liv.liste.l === 2);
  for (let i = 0; i < 2; i++) await risolvi(true); ok('scende di livello', (await st(f)).liv.liste.l === 1);

  await f.evaluate(() => navigator.serviceWorker.ready); await new Promise((r) => setTimeout(r, 500));
  srv.closeAllConnections(); srv.close(); await f.context().setOffline(true);
  const g = await f.context().newPage(); await g.goto(url); await pronto(g); await vai(g, 'crea'); ok('funziona senza rete', /^Corretto/.test(await lancia(g, "spesa = ['pane', 'latte', 'uova']")));
  ok('nessun errore JavaScript', !errori.length, errori.join('\n'));
  await b.close(); console.log(falliti ? `${falliti} prove fallite` : 'Tutto a posto'); process.exit(falliti ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
