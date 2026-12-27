// Progressi: ripasso, livelli, bozze. Nessun accesso alla pagina, solo al localStorage.
// Forma salvata sotto CHIAVE:
//   r     { idEsercizio: { lv, due, src } }   ripasso: gradino, giorno in cui torna, ultima soluzione
//   att   { idEsercizio: { f, sol, h } }      tentativo in corso: verifiche fallite, soluzione vista, aiuto visto
//   draft { idEsercizio: testo }              codice non ancora risolto
//   log   [ { id, e, l, g } ]                 esiti: pulito, medio o fatica; livello; giorno
//   liv   { idCapitolo: { l, p } }            livello 1-6 e punti verso il prossimo
//   cap   idCapitolo                          capitolo scelto
const CHIAVE = 'palestra-python-v1';
export const MAXL = 6, SU = 4, GIU = -2;
const PASSI = [1, 3, 7, 16, 35]; // giorni prima che un esercizio torni

export let CAP = [], TUTTI = [], PER_ID = {};
export let st;
const vuoto = () => ({ r: {}, att: {}, draft: {}, log: [], liv: {}, cap: '' });

export function carica(capitoli) {
  CAP = capitoli;
  for (const c of CAP) c.esercizi.forEach((e) => {
    e.cap = c;
    e.num = `${e.parte + 1}.${c.esercizi.filter((x) => x.parte === e.parte).indexOf(e) + 1}`;
  });
  TUTTI = CAP.flatMap((c) => c.esercizi);
  PER_ID = Object.fromEntries(TUTTI.map((e) => [e.id, e]));
  let letto = {};
  try { letto = JSON.parse(localStorage.getItem(CHIAVE) || '{}'); } catch {}
  st = sistema(letto);
  salva();
}
export function salva() { try { localStorage.setItem(CHIAVE, JSON.stringify(st)); } catch {} }

// Accetta anche i progressi delle prime versioni della demo.
function sistema(v) {
  const s = { ...vuoto(), ...v };
  for (const id in s.done || {}) if (!s.r[id]) s.r[id] = { lv: 1, due: oggi() + 1 };
  delete s.done;
  if (typeof s.liv.l === 'number') s.liv = { liste: s.liv };
  for (const c of CAP) if (!s.liv[c.id]) {
    const b = c.esercizi.filter((e) => (s.r[e.id] || {}).lv);
    s.liv[c.id] = { l: b.length ? Math.round(b.reduce((t, e) => t + e.d, 0) / b.length) : 1, p: 0 };
  }
  if (!CAP.some((c) => c.id === s.cap)) s.cap = CAP[0].id;
  return s;
}

export function oggi() { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); }
export const capitolo = () => CAP.find((c) => c.id === st.cap);
export const daRifare = (e) => !!st.r[e.id] && st.r[e.id].due <= oggi();
export const stato = (e) => { const r = st.r[e.id]; return !r ? '' : r.due <= oggi() ? 'Da rifare' : r.lv >= 2 ? 'Consolidato' : r.lv ? 'Risolto' : 'Da riprendere'; };
export const quando = (id) => { const d = st.r[id].due - oggi(); return d <= 0 ? 'oggi' : d === 1 ? 'domani' : `tra ${d} giorni`; };
export const tentativo = (id) => (st.att[id] = st.att[id] || {});

// Prima quelli da rifare di tutti i capitoli; poi, nel capitolo scelto, il nuovo più vicino al livello
// (a pari distanza il più facile), alternando gli argomenti.
export function prossimo(tranne) {
  const altri = TUTTI.filter((e) => e !== tranne), rif = altri.find(daRifare);
  if (rif) return rif;
  const c = capitolo(), L = st.liv[c.id].l, l = altri.filter((e) => e.cap === c);
  const visto = c.argomenti.map((_, i) => st.log.map((x) => { const e = PER_ID[x.id]; return e && e.cap === c ? e.arg : -1; }).lastIndexOf(i));
  const nuovi = l.filter((e) => !st.r[e.id]).sort((a, b) => Math.abs(a.d - L) - Math.abs(b.d - L) || a.d - b.d || visto[a.arg] - visto[b.arg]);
  return nuovi[0] || [...l].sort((a, b) => st.r[a.id].due - st.r[b.id].due)[0];
}

export function cambiaLivello(id, l) { st.liv[id] = { l: Math.max(1, Math.min(MAXL, l)), p: 0 }; salva(); }

// Pulito (al massimo una verifica fallita, senza aiuto) = +1; fatica (soluzione vista o 3 fallite) = -1.
// A +SU si sale, a GIU si scende. Per salire conta solo un esercizio non sotto il livello.
function valuta(ex, a, fatica) {
  const v = st.liv[ex.cap.id], prima = v.l, esito = fatica ? 'fatica' : (a.f || 0) <= 1 && !a.h ? 'pulito' : 'medio';
  st.log.push({ id: ex.id, e: esito, l: prima, g: oggi() });
  if (st.log.length > 1000) st.log.shift();
  if (esito === 'pulito' && ex.d >= v.l) v.p = Math.max(0, v.p) + 1;
  if (esito === 'fatica' && ex.d <= v.l) v.p = Math.min(0, v.p) - 1;
  if (v.p >= SU && v.l < MAXL) cambiaLivello(ex.cap.id, v.l + 1); else if (v.p <= GIU && v.l > 1) cambiaLivello(ex.cap.id, v.l - 1);
  const ora = st.liv[ex.cap.id].l;
  return ora > prima ? `Sali al livello ${ora}.` : ora < prima ? `Torni al livello ${ora}, per riprendere sicurezza.` : '';
}

export function registra(ex, src) {
  const a = st.att[ex.id] || {}, r = st.r[ex.id], fatica = !!a.sol || a.f >= 3;
  const cambio = !r || r.due <= oggi() ? valuta(ex, a, fatica) : '';
  if (fatica) st.r[ex.id] = { lv: 0, due: oggi() + 1 };
  else if (!r || r.due <= oggi()) { const lv = Math.min(PASSI.length - 1, (r ? r.lv : 0) + 1); st.r[ex.id] = { lv, due: oggi() + PASSI[lv] }; }
  st.r[ex.id].src = src;
  delete st.att[ex.id]; delete st.draft[ex.id];
  salva();
  return { fatica, cambio };
}

export const esporta = () => JSON.stringify(st);
export function importa(testo) {
  const v = JSON.parse(testo);
  if (!v || typeof v !== 'object' || !v.r || typeof v.r !== 'object') throw new Error('non sembra una copia dei progressi');
  st = sistema(v); salva();
}
export function azzera() { st = sistema({}); salva(); }
