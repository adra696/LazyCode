// Python vero (Pyodide) in un Web Worker: se il codice va in ciclo infinito,
// la pagina chiude il worker e ne apre un altro senza bloccarsi.
const BYTES = 9597892 + 9960579; // pyodide.asm.wasm + stdlib.json, decompressi
let py, verifica, soloEsegui, got = 0;
const post = (m) => self.postMessage(m);
const qui = (f) => new URL('./py/' + f, self.location.href).href;

// Il link di prova non serve file .zip, quindi la libreria standard arriva come testo
// (stdlib.json) e qui si ricompone lo zip non compresso che Pyodide si aspetta.
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
const crc32 = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0, dl = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = enc.encode(name), b = enc.encode(text), c = crc32(b);
    const testa = (len, sig, at) => { const v = new DataView(new ArrayBuffer(len)); v.setUint32(0, sig, true); v.setUint16(at, 20, true); v.setUint16(at + 8, 0x5021, true); v.setUint32(at + 10, c, true); v.setUint32(at + 14, b.length, true); v.setUint32(at + 18, b.length, true); v.setUint16(at + 22, n.length, true); return v; };
    const l = testa(30, 0x04034b50, 4), d = testa(46, 0x02014b50, 6);
    d.setUint16(4, 20, true); d.setUint32(42, off, true);
    parts.push(l, n, b); dir.push(d, n); off += 30 + n.length + b.length; dl += 46 + n.length;
  }
  const k = dir.length / 2, e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, k, true); e.setUint16(10, k, true); e.setUint32(12, dl, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...dir, e]);
}

// conta i byte ricevuti per mostrare un avanzamento reale
const realFetch = self.fetch.bind(self);
const conta = (r) => new Response(r.body.pipeThrough(new TransformStream({
  transform(c, k) { got += c.byteLength; post({ t: 'progress', p: Math.min(1, got / BYTES) }); k.enqueue(c); },
})), { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } });
const prendi = async (f) => { const r = await realFetch(qui(f)); if (!r.ok) throw new Error(f + ': errore ' + r.status); return r; };
self.fetch = async (u, o) => {
  const s = String(u.url || u);
  if (s.endsWith('python_stdlib.zip')) return new Response(zip(await conta(await prendi('stdlib.json')).json()));
  if (s.endsWith('pyodide.asm.wasm')) return conta(await prendi('pyodide.asm.wasm'));
  return realFetch(u, o);
};

const ready = (async () => {
  const t0 = performance.now();
  const { loadPyodide } = await import('./py/pyodide.mjs');
  py = await loadPyodide({ indexURL: qui('') });
  const { codice } = await (await realFetch(new URL('./verifica.json', self.location.href))).json();
  py.runPython(codice);
  verifica = py.globals.get('verifica'); soloEsegui = py.globals.get('solo_esegui');
  const net = performance.getEntriesByType('resource');
  post({
    t: 'ready', ms: Math.round(performance.now() - t0),
    bytes: net.reduce((s, e) => s + (e.transferSize || 0), 0),
    version: py.runPython('import sys; sys.version.split()[0]'),
  });
})().catch((e) => post({ t: 'fail', msg: String((e && e.message) || e) }));

self.onmessage = async ({ data }) => {
  await ready;
  if (!py) return;
  const t0 = performance.now();
  if (data.t === 'run') {
    let res;
    try { res = JSON.parse((data.req.prova ? soloEsegui : verifica)(JSON.stringify(data.req))); }
    catch (e) { res = { ok: false, errore: { tipo: 'Errore interno', msg: String(e.message || e).slice(-300), testo: 'Il verificatore si è rotto: non è colpa del tuo codice.' } }; }
    post({ t: 'result', id: data.id, res, ms: performance.now() - t0 });
  }
  if (data.t === 'numpy') {
    try {
      const { testi, moduli } = await (await prendi('numpy.json')).json();
      const base = py.runPython('import site; site.getsitepackages()[0]') + '/';
      const scrivi = (n, d) => { py.FS.mkdirTree((base + n).replace(/\/[^/]*$/, '')); py.FS.writeFile(base + n, d); };
      for (const [n, d] of Object.entries(testi)) scrivi(n, d);
      await Promise.all(Object.entries(moduli).map(async ([n, f]) => scrivi(n, new Uint8Array(await (await prendi(f)).arrayBuffer()))));
      py.runPython('import importlib; importlib.invalidate_caches(); import numpy');
      const t1 = performance.now();
      const out = py.runPython(`
import numpy as np
a = np.random.default_rng(0).random((300, 300))
np.__version__ + " " + str((a @ a).shape)
`);
      post({ t: 'numpy', ok: true, load: Math.round(t1 - t0), run: Math.round(performance.now() - t1), out });
    } catch (e) { post({ t: 'numpy', ok: false, msg: String(e.message || e).slice(-200) }); }
  }
};
