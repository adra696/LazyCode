// Editor: una textarea trasparente sopra il codice colorato, più i tasti per i simboli.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PEZZI = /(#.*)|('(?:\\.|[^'\\\n])*'?|"(?:\\.|[^"\\\n])*"?)|\b(for|in|if|else|elif|while|def|return|lambda|not|and|or|is|import|from|as|with|try|except|raise|class|True|False|None|pass|break|continue|del)\b|\b(\d+(?:\.\d+)?)\b/g;
export function colora(t) {
  let o = '', i = 0;
  for (const x of t.matchAll(PEZZI)) { o += esc(t.slice(i, x.index)) + `<span class="${x[1] ? 'c' : x[2] ? 's' : x[3] ? 'k' : 'n'}">${esc(x[0])}</span>`; i = x.index + x[0].length; }
  return o + esc(t.slice(i));
}

const $ = (i) => document.getElementById(i);
let code, storia = [], riga = 0, cambiato = () => {};
const testo = () => code.value;
export const leggi = testo;

function disegna() {
  $('hl').innerHTML = testo().split('\n').map((l, i) => `<div${i + 1 === riga ? ' class="bad"' : ''}>${colora(l) || '&#8203;'}</div>`).join('');
  code.style.height = 'auto'; code.style.height = code.scrollHeight + 'px';
}
export function segna(n) { riga = n; disegna(); }
export function apri(src, parole) {
  storia = []; riga = 0; code.value = src; cursore(src.length);
  $('words').innerHTML = parole.map((x) => `<button type="button" data-w="${esc(x)}">${esc(x.trim())}</button>`).join('');
  $('words').scrollLeft = 0; disegna();
}
const cursore = (p) => { code.selectionStart = code.selectionEnd = p; };
const fatto = () => { riga = 0; disegna(); cambiato(testo()); };
const ricorda = () => { const l = storia[storia.length - 1]; if (!l || l[0] !== testo()) storia.push([testo(), code.selectionStart]); if (storia.length > 200) storia.shift(); };
function metti(txt, indietro = 0) {
  ricorda(); const a = code.selectionStart, v = testo();
  code.value = v.slice(0, a) + txt + v.slice(code.selectionEnd); cursore(a + txt.length - indietro); fatto();
}
const muovi = (d) => cursore(Math.max(0, Math.min(testo().length, (d < 0 ? code.selectionStart : code.selectionEnd) + d)));
const coppia = (o, c) => { const a = code.selectionStart, b = code.selectionEnd; if (b > a) metti(o + testo().slice(a, b) + c); else metti(o + c, 1); };
const sopra = (c) => code.selectionStart === code.selectionEnd && testo()[code.selectionStart] === c;
const annulla = () => { const u = storia.pop(); if (u) { code.value = u[0]; cursore(u[1]); fatto(); } };

const APRE = { '[': ']', '(': ')', '{': '}' };
const NOMI = { '⇥': 'Rientro', '↶': 'Annulla', '←': 'Cursore a sinistra', '→': 'Cursore a destra', '␣': 'Spazio' };
const TASTI = ["[", "]", "(", ")", "{", "}", "'", ":", ",", "=", ".", "_", "+", "-", "*", "/", "<", ">", "%", "⇥", "↶", "←", "→", "⏎"];
function premi(k) {
  if (APRE[k]) return coppia(k, APRE[k]);
  if ('])}'.includes(k)) return sopra(k) ? muovi(1) : metti(k);
  if (k === "'") return sopra("'") ? muovi(1) : coppia("'", "'");
  if (k === '⇥') return metti('    ');
  if (k === '↶') return annulla();
  if (k === '←' || k === '→') return muovi(k === '←' ? -1 : 1);
  if (k === '⏎') return metti('\n' + rientro(testo().slice(0, code.selectionStart)));
  metti(k === ',' ? ', ' : k);
}
const rientro = (prima) => { const r = prima.split('\n').pop(); return r.match(/^ */)[0] + (/:\s*$/.test(r) ? '    ' : ''); };

export function monta(suCambio, suInvio) {
  code = $('code'); cambiato = suCambio;
  code.addEventListener('beforeinput', ricorda);
  code.addEventListener('input', (e) => {
    const a = code.selectionStart; let v = testo();
    // le tastiere dei telefoni trasformano gli apici in virgolette tipografiche
    const f = v.replace(/[‘’‚]/g, "'").replace(/[“”„]/g, '"').replace(/\u00a0/g, ' ');
    if (f !== v) { code.value = v = f; cursore(a); }
    if (v[a - 1] === '\n' && /insert(LineBreak|Paragraph|Text)/.test(e.inputType || '')) {
      const r = rientro(v.slice(0, a - 1));
      if (r) { code.value = v.slice(0, a) + r + v.slice(a); cursore(a + r.length); }
    }
    fatto();
  });
  code.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); suInvio(); }
  });
  $('keys').innerHTML = TASTI.map((k) => `<button type="button" data-k="${esc(k)}" aria-label="${esc(NOMI[k] || (k === '⏎' ? 'A capo' : k))}">${esc(k)}</button>`).join('');
  for (const id of ['keys', 'words']) {
    $(id).addEventListener('mousedown', (e) => e.preventDefault()); // il fuoco resta all'editor, così la tastiera non si chiude
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const s = [code.selectionStart, code.selectionEnd];
      if (document.activeElement !== code) { code.focus({ preventScroll: true }); code.setSelectionRange(...s); }
      if (b.dataset.k) premi(b.dataset.k); else metti(b.dataset.w, b.dataset.w.endsWith('()') ? 1 : 0);
    });
  }
}
