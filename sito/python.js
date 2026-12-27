// Ponte con il worker che esegue Python. Se il codice non finisce, il worker viene chiuso e riaperto.
export const misure = { avvii: 0 };
export let fase = 'avvio'; // avvio | pronto | errore
const LIMITE = 5000;
let w, n = 0, corrente = null, coda = null, avvisa = () => {};

export function avvia(suStato) {
  if (suStato) avvisa = suStato;
  fase = 'avvio'; avvisa('Avvio Python…', 0);
  try { w = new Worker('worker.js', { type: 'module' }); } catch (e) { return rotto(e.message); }
  w.onerror = (e) => rotto(e.message || 'il worker non si è caricato');
  w.onmessage = ({ data: d }) => {
    if (d.t === 'progress') avvisa(d.p < 1 ? `Scarico Python: ${Math.round(d.p * 100)}%. Intanto puoi già scrivere.` : 'Avvio Python…', d.p);
    if (d.t === 'fail') rotto(d.msg);
    if (d.t === 'ready') {
      fase = 'pronto'; misure.avvii++; misure.versione = d.version;
      if (misure.avvii === 1) { misure.avvio = d.ms; misure.bytes = d.bytes; } else misure.riavvio = d.ms;
      avvisa('', null);
      if (coda) { const c = coda; coda = null; invia(c); }
    }
    if ((d.t === 'result' || d.t === 'numpy') && corrente && (d.t === 'numpy' || d.id === corrente.id)) {
      const c = corrente; corrente = null; clearTimeout(c.timer);
      if (d.t === 'result') misure.verifica = d.ms; else if (d.ok) misure.numpy = d.load;
      c.ok(d.t === 'result' ? d.res : d);
    }
  };
}
function rotto(msg) {
  fase = 'errore'; misure.errore = msg; avvisa(`Python non si è caricato: ${msg}`, null);
  for (const c of [corrente, coda]) if (c) { clearTimeout(c.timer); c.ok({ rotto: true }); }
  corrente = coda = null;
}
function invia(c) {
  corrente = c; c.id = ++n;
  if (c.limite) c.timer = setTimeout(() => { corrente = null; w.terminate(); avvia(); c.ok({ infinito: true }); }, LIMITE);
  w.postMessage({ ...c.msg, id: c.id });
}
const chiedi = (msg, limite) => new Promise((ok) => {
  if (corrente || coda) return ok({ occupato: true });
  if (fase === 'errore') avvia();
  const c = { msg, limite, ok };
  if (fase === 'pronto') invia(c); else coda = c;
});
export const esegui = (req) => chiedi({ t: 'run', req }, true);
export const provaNumpy = () => chiedi({ t: 'numpy' }, false);
