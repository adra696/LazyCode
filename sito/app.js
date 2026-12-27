// Schermate e collegamenti. Gli esercizi arrivano da esercizi.json (generato: non modificarlo a mano).
import * as S from './stato.js';
import * as E from './editor.js';
import * as P from './python.js';
const { esc, colora } = E;
const $ = (i) => document.getElementById(i);
const md = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const plur = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;
let cur = null, scheda = null, aiuti = 0;

// ---- navigazione: ogni schermata ha il suo #nome, così il tasto indietro del telefono funziona
const via = (e) => '#e-' + e.id.replace(/_/g, '-');
const VISTE = { oggi, esercizi, progressi };
function mostra() {
  const h = location.hash.slice(1), ex = h.startsWith('e-') && S.PER_ID[h.slice(2).replace(/-/g, '_')], nome = ex ? 'ex' : VISTE[h] ? h : 'oggi';
  for (const v of ['oggi', 'esercizi', 'progressi', 'ex']) $(v).hidden = v !== nome;
  document.body.classList.toggle('inex', !!ex);
  document.querySelectorAll('nav a').forEach((a) => (a.hash === '#' + nome ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  cur = null;
  if (ex) apri(ex); else VISTE[nome]();
  scrollTo(0, 0);
}

const riga = (e) => { const s = S.stato(e); return `<a href="${via(e)}"><i>${e.num}</i><span>${esc(e.titolo)}</span><b class="${/^Da/.test(s) ? 'r' : s === 'Consolidato' ? 'v' : ''}">${s}</b></a>`; };
function capitoli() {
  document.querySelectorAll('[data-capitoli]').forEach((d) => { d.innerHTML = S.CAP.map((c) => `<button type="button" data-c="${esc(c.id)}" aria-pressed="${c.id === S.st.cap}">${esc(c.titolo)}</button>`).join(''); });
}

function oggi() {
  capitoli();
  const fatti = S.st.log.filter((x) => x.g === S.oggi()).length, rif = S.TUTTI.filter(S.daRifare), n = S.prossimo(), v = S.st.liv[S.st.cap], c = S.capitolo();
  $('sommario').textContent = fatti ? `Oggi hai risolto ${plur(fatti, 'esercizio', 'esercizi')}.` : 'Scrivi poche righe di codice per volta.';
  scheda = n;
  $('s_tipo').textContent = `${S.daRifare(n) ? 'Da rifare' : S.st.r[n.id] ? 'Ripasso' : S.st.draft[n.id] ? 'In corso' : 'Prossimo'}: ${n.cap.titolo} ${n.num}, livello ${n.d}`;
  $('s_titolo').textContent = n.titolo; $('s_testo').innerHTML = md(n.testo);
  $('s_dato').hidden = !n.dato; $('s_dato').innerHTML = colora(n.dato); $('s_apri').href = via(n);
  const altri = rif.filter((e) => e !== n);
  $('rif').hidden = !altri.length; $('rif_l').innerHTML = altri.map(riga).join('');
  const manca = S.SU - Math.max(0, v.p);
  $('liv').textContent = `${c.titolo}: livello ${v.l} di ${S.MAXL}`;
  $('livd').textContent = v.l === S.MAXL ? 'Sei al livello più alto.' : `Per salire: ancora ${plur(manca, 'esercizio risolto', 'esercizi risolti')} senza aiuto e quasi al primo colpo.`;
  $('giu').disabled = v.l === 1; $('su').disabled = v.l === S.MAXL;
}

function esercizi() {
  capitoli();
  const c = S.capitolo(), n = c.esercizi.find((e) => !S.st.r[e.id]);
  $('c_desc').textContent = c.descrizione;
  $('parti').innerHTML = c.parti.map((p, i) => {
    const l = c.esercizi.filter((e) => e.parte === i), f = l.filter((e) => S.st.r[e.id]).length;
    return `<details ${i === (n ? n.parte : 0) ? 'open' : ''}><summary>${i + 1}. ${esc(p.nome)}<small>${f} di ${l.length}</small></summary><p class="muto">${esc(p.descrizione)}</p><div class="righe">${l.map(riga).join('')}</div></details>`;
  }).join('');
}

function progressi() {
  const sett = S.st.log.filter((x) => x.g > S.oggi() - 7).length;
  $('p_somma').textContent = `Negli ultimi 7 giorni: ${plur(sett, 'esercizio risolto', 'esercizi risolti')}. Un esercizio è consolidato quando lo risolvi senza difficoltà in due giorni diversi.`;
  $('p_cap').innerHTML = S.CAP.map((c) => {
    const ris = (l) => l.filter((e) => S.st.r[e.id]).length, con = (l) => l.filter((e) => (S.st.r[e.id] || {}).lv >= 2).length;
    return `<section><h2>${esc(c.titolo)}</h2><p class="muto">Livello ${+S.st.liv[c.id].l} di ${S.MAXL}. Risolti ${ris(c.esercizi)} su ${c.esercizi.length}, consolidati ${con(c.esercizi)}.</p><div class="args">${c.argomenti.map((a, i) => {
      const l = c.esercizi.filter((e) => e.arg === i), k = con(l), f = ris(l), pc = (x) => (l.length ? x / l.length * 100 : 0);
      return `<div class="arg"><span>${esc(a)}</span><span class="muto">${f} su ${l.length}${k ? `, ${plur(k, 'consolidato', 'consolidati')}` : ''}</span><div><i style="width:${pc(k)}%"></i><i style="width:${pc(f - k)}%"></i></div></div>`;
    }).join('')}</div></section>`;
  }).join('');
  misura();
}

// ---- esercizio
function apri(ex) {
  cur = ex; aiuti = 0;
  $('pos').textContent = `${ex.cap.titolo} ${ex.num}, livello ${ex.d}`;
  $('ttl').textContent = ex.titolo; $('task').innerHTML = md(ex.testo);
  $('given').hidden = !ex.dato; $('given').innerHTML = colora(ex.dato);
  $('hint').textContent = 'Aiuto'; occupato(false); $('out').innerHTML = '';
  E.apri(S.st.draft[ex.id] || '', ex.parole);
  const r = S.st.r[ex.id];
  if (r && r.src && !E.leggi()) $('out').innerHTML = `<details><summary>La tua ultima soluzione</summary><pre>${colora(r.src)}</pre></details>`;
}
function box(cls, titolo, html) { $('out').innerHTML = `<section class="box ${cls}"><h3>${esc(titolo)}</h3>${html}</section>`; $('out').firstChild.scrollIntoView({ block: 'nearest' }); }
const occupato = (si, testo = 'Verifica') => { $('run').disabled = $('try').disabled = si; $('run').textContent = testo; };
const stampa = (o) => (o ? `<p class="muto">Stampato da print:</p><pre>${esc(o)}</pre>` : '');

async function avvia(prova) {
  const ex = cur, code = E.leggi();
  if (!ex) return;
  if (!code.trim()) return box('nope', 'Editor vuoto', '<p>Scrivi il codice e riprova.</p>');
  E.segna(0); $('out').innerHTML = '';
  occupato(true, P.fase === 'pronto' ? 'Un attimo…' : 'Aspetto Python…');
  const r = await P.esegui(prova ? { prova: true, code, dati: ex.req.fun ? '' : ex.req.cases[0] } : { ...ex.req, code });
  if (cur !== ex) return; // nel frattempo si è aperto altro
  occupato(false);
  if (r.occupato) return box('', 'Python è occupato', '<p>Sta finendo la verifica precedente. Riprova tra un attimo.</p>');
  if (r.rotto) return box('nope', 'Python non risponde', '<p>Non si è caricato. Controlla la connessione e tocca di nuovo Verifica.</p>');
  if (r.infinito) return box('nope', 'Fermato dopo 5 secondi', '<p>Il codice non finiva mai. Di solito è un <code>while</code> la cui condizione non cambia, o un <code>for</code> che aggiunge elementi alla lista che sta scorrendo.</p>');
  if (prova) mostraEsecuzione(ex, r); else mostraVerifica(ex, r, code);
}
function mostraErrore(e, out) {
  E.segna(e.riga || 0);
  box('nope', e.riga ? `Errore alla riga ${e.riga}` : 'Errore', `<p>${esc(e.testo)}</p>${e.dati ? `<p>È successo con <code>${esc(e.dati)}</code>.</p>` : ''}<p class="muto">${esc(e.tipo)}: ${esc(e.msg)}</p>${stampa(out)}`);
}
function mostraEsecuzione(ex, r) {
  if (r.errore) return mostraErrore(r.errore, r.out);
  const v = (r.vars || []).map(([k, x]) => `${k} = ${x}`).join('\n'), nulla = !r.out && !r.valore && !v;
  box('', 'Esecuzione', stampa(r.out) + (r.valore ? `<p class="muto">Valore dell’ultima riga:</p><pre>${colora(r.valore)}</pre>` : '') + (v ? `<p class="muto">Variabili:</p><pre>${colora(v)}</pre>` : '')
    + (nulla ? `<p>Nessun errore e niente da mostrare.${ex.req.fun ? ` Per vedere un risultato, chiama la funzione nell’ultima riga: <code>${esc(ex.dato.split('  #')[0])}</code>` : ''}</p>` : ''));
}
function mostraVerifica(ex, r, code) {
  const interno = (r.errore || {}).tipo === 'Errore interno';
  if (!r.ok && !r.manca && !interno) { const a = S.tentativo(ex.id); a.f = (a.f || 0) + 1; S.salva(); }
  if (r.errore) return mostraErrore(r.errore, r.out);
  if (r.manca) return box('nope', 'Manca un passaggio', `<p>${esc(r.manca)}</p>${stampa(r.out)}`);
  const c = r.casi.find((x) => !x.ok), tante = r.casi.length > 1;
  if (c) {
    const confronto = (x) => `<div class="cmp"><span>${esc(x.nome ? x.nome + ', atteso' : 'Atteso')}</span><code>${esc(x.atteso)}</code><span>${esc(x.nome ? x.nome + ', tuo' : 'Tuo')}</span><code>${esc(x.avuto)}</code></div>`;
    const passati = r.casi.filter((x) => x.ok).length;
    return box('nope', 'Non corretto', `${c.nota ? `<p>${esc(c.nota)}</p>` : ''}${c.dati && (c !== r.casi[0] || ex.req.fun) ? `<p>Con <code>${esc(c.dati)}</code></p>` : ''}${c.righe.filter((x) => !x.ok).map(confronto).join('')}${passati ? `<p class="muto">Prove superate: ${passati} su ${r.casi.length}.</p>` : ''}${stampa(r.out)}`);
  }
  const { fatica, cambio } = S.registra(ex, code), dopo = S.prossimo(ex), sol = ex.req.solution.trim(), nudo = (s) => s.replace(/[\s"']/g, '');
  box('si', 'Corretto', `<p>${tante ? `${r.casi.length} prove su ${r.casi.length} superate. ` : ''}${fatica ? 'Ha richiesto aiuto o più tentativi: torna' : 'Torna'} ${S.quando(ex.id)}.</p>${cambio ? `<p class="forte">${cambio}</p>` : ''}${nudo(code) === nudo(sol) ? '' : `<p class="muto">Soluzione di riferimento:</p><pre>${colora(sol)}</pre>`}${stampa(r.out)}<div class="act"><a class="primo" id="nx" href="${via(dopo)}">Prossimo: ${dopo.num}</a><button type="button" id="basta">Basta così</button></div>`);
  $('basta').onclick = () => { location.hash = '#oggi'; };
}
function aiuto() {
  if (!cur) return;
  const a = S.tentativo(cur.id);
  if (aiuti++ === 0) { a.h = 1; box('', 'Aiuto', `<p>${md(cur.aiuto)}</p>`); $('hint').textContent = 'Soluzione'; }
  else { a.sol = 1; box('', 'Soluzione', `<pre>${colora(cur.req.solution.trim())}</pre><p>Riscrivila tu nell’editor. Questo esercizio tornerà domani.</p>`); }
  S.salva();
}

// ---- misure, copia, azzeramento
const s1 = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
const elenco = () => { const m = P.misure; return [
  ['Python', m.versione || (m.errore ? 'non caricato' : 'in avvio')], ['Primo avvio', m.avvio ? s1(m.avvio) : '–'],
  ['Scaricato dalla rete', m.avvio ? (m.bytes ? (m.bytes / 1e6).toFixed(1).replace('.', ',') + ' MB' : 'niente, era già salvato') : '–'],
  ['Ultima verifica', m.verifica ? Math.max(1, Math.round(m.verifica)) + ' ms' : '–'], ['Riavvio dopo un blocco', m.riavvio ? s1(m.riavvio) : '–'], ['numpy', m.numpy ? m.numpy + ' ms' : '–']]; };
function misura() { $('mis').innerHTML = elenco().map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join(''); }
async function copia(testo, dove, fatto) {
  try { await navigator.clipboard.writeText(testo); dove.textContent = fatto; } catch { dove.textContent = testo; }
}
function collega() {
  $('run').onclick = () => avvia(false); $('try').onclick = () => avvia(true); $('hint').onclick = aiuto;
  $('back').onclick = () => { if (history.length > 1 && daDentro) history.back(); else location.hash = '#oggi'; };
  $('giu').onclick = () => { S.cambiaLivello(S.st.cap, S.st.liv[S.st.cap].l - 1); oggi(); };
  $('su').onclick = () => { S.cambiaLivello(S.st.cap, S.st.liv[S.st.cap].l + 1); oggi(); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (b) { S.st.cap = b.dataset.c; S.salva(); if ($('oggi').hidden) esercizi(); else oggi(); }
  });
  $('esporta').onclick = () => copia(S.esporta(), $('imp_e'), 'Copiati. Incollali dove ti servono.');
  $('incolla').onclick = () => { $('imp').hidden = !$('imp').hidden; };
  $('imp_ok').onclick = () => {
    try { S.importa($('imp_t').value.trim()); $('imp_t').value = ''; $('imp').hidden = true; progressi(); $('imp_e').textContent = 'Progressi ripristinati.'; }
    catch { $('imp_e').textContent = 'Il testo incollato non è una copia valida dei progressi. Non ho cambiato niente.'; }
  };
  $('np').onclick = async () => {
    $('np').disabled = true; $('np_e').textContent = 'Carico numpy…';
    const r = await P.provaNumpy(); $('np').disabled = false; misura();
    $('np_e').textContent = r.ok ? `numpy ${r.out.split(' ')[0]} funziona: caricato in ${r.load} ms.` : r.occupato ? 'Python è occupato, riprova.' : 'numpy non si è caricato. ' + (r.msg || '');
  };
  $('copia_m').onclick = () => copia(elenco().map((r) => r.join(': ')).join('\n') + '\n' + navigator.userAgent, $('np_e'), 'Copiate. Incollale nella chat.');
  let sicuro = false;
  $('azzera').onclick = () => { $('azzera').textContent = sicuro ? 'Azzera i progressi' : 'Tocca ancora per cancellare tutto'; if (sicuro) { S.azzera(); progressi(); } sicuro = !sicuro; };
}
let daDentro = false;
addEventListener('hashchange', () => { daDentro = true; mostra(); });

// ---- uso offline: solo dove il sito è pubblicato con sw.js (non nella demo su claude.ai)
async function offline() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    $('inst').hidden = false;
    await navigator.serviceWorker.ready;
    const p = navigator.storage && navigator.storage.persist && await navigator.storage.persist();
    $('inst_s').textContent = `Pronta per l’uso senza rete.${p ? ' Il browser si impegna a non cancellare i dati.' : ''}`;
  } catch {}
}

try {
  const r = await fetch('esercizi.json'); if (!r.ok) throw new Error('errore ' + r.status);
  S.carica((await r.json()).capitoli);
  E.monta((t) => { if (cur) { S.st.draft[cur.id] = t; S.salva(); } }, () => avvia(false));
  collega(); mostra();
  P.avvia((testo, p) => { $('py').hidden = !testo; $('py_t').textContent = testo; $('py_b').style.width = (p || 0) * 100 + '%'; if (!$('progressi').hidden) misura(); });
  offline();
} catch (e) {
  $('oggi').hidden = false; $('sommario').textContent = 'Gli esercizi non si sono caricati. Ricarica la pagina. ' + e.message; $('scheda').hidden = true;
}
