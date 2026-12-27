# Esercizi Python: come modificarla

Per aggiungere o cambiare esercizi si tocca **solo** `esercizi/*.toml`. Il codice dell'app non serve.

## Aggiungere esercizi
1. Leggi due o tre esercizi del capitolo (`esercizi/liste.toml`, `esercizi/dizionari.toml`) per tono e livello.
2. Aggiungi i nuovi **in fondo alla loro parte**, così i numeri di quelli vecchi (1.4, 2.3) non cambiano.
3. `python3 strumenti/costruisci.py`: esegue ogni soluzione, controlla i campi e, solo se è tutto giusto, scrive `sito/esercizi.json` e `sito/verifica.json`. Se segnala errori, correggi e rilancia.
4. Aggiorna il sito (sotto) e di' a chi li ha chiesti quanti esercizi, su cosa e a che livello, con i numeri per trovarli.

Un argomento nuovo è un file nuovo in `esercizi/`: compare da solo nell'app. Copia l'intestazione da `dizionari.toml`.

## Campi di un esercizio
Con variabili (una o più righe):
```toml
[[esercizi]]
id = 'd_get'                 # minuscole, cifre, _ ; unico in tutti i file; non cambiarlo mai: lega i progressi
parte = 1                    # quale [[parti]] del capitolo, da 1
livello = 2                  # da 1 a 6
argomento = 'Lettura'        # uno di quelli in cima al file
titolo = 'Una chiave che può mancare'
testo = 'Metti in `quanti` il valore...'   # `così` diventa codice
dati = ["d = {'a': 1}\nk = 'a'", "d = {}\nk = 'b'"]   # casi di prova; il primo è quello visibile. '' se non serve niente
controlla = ['quanti']       # variabili confrontate alla fine
aiuto = 'Un suggerimento, non la soluzione.'
soluzione = 'quanti = d.get(k, 0)'
```
Con una funzione: al posto di `titolo`, `dati`, `controlla` ci sono `funzione = 'media(valori)'` e `chiamate = ['[2, 4]', '[]']` (gli argomenti di ogni chiamata; la prima è l'esempio visibile).

Facoltativi:
- `sul_posto = ['v']`: va modificato proprio quell'oggetto, non creato uno nuovo.
- `invariati = ['v']`: non deve cambiare. Mettilo anche in `controlla`. Nelle funzioni è già automatico.
- `richiede = 'list comprehension'` oppure `'dict comprehension'`.
- `parole = ['lambda']`: tasti in più sopra la tastiera. Non suggerire il metodo da ricordare.
- `sbagliate = ['...']`: risposte che devono essere bocciate. Utile per gli errori tipici.

TOML: a capo dentro un caso solo con le virgolette doppie (`"a = 1\nb = 2"`). Soluzioni su più righe tra `'''`.

## Scrivere buoni esercizi
- Per chi conosce i concetti e vuole riprendere la sintassi. Ben accetti esempi con misure e dati. Testi in italiano, asciutti, niente gioco.
- Livelli: 1 una sola istruzione base; 2 un metodo o un parametro; 3 comprehension o ciclo semplice; 4 due idee insieme; 5 algoritmo breve; 6 problema in cui il procedimento va trovato.
- Almeno 2 casi (meglio 3), con quelli limite: vuoto, un solo elemento, ripetuti, negativi. Se il testo non copre un caso, non provarlo.
- L'atteso si calcola dalla soluzione: rileggi testo e soluzione insieme, perché lo strumento non può sapere se dicono cose diverse.
- Se il testo ammette più risposte (ordine, pari merito), precisalo.
- Disponibile: tutta la libreria standard. numpy, matplotlib e simili non ancora: richiedono di caricarli in `sito/worker.js`.

## Aggiornare il sito
Questo repository è la fonte unica. Indirizzo pubblico: https://adra696.github.io/LazyCode/ (maiuscole comprese).

Ogni modifica che arriva su `main` fa partire `.github/workflows/pubblica.yml`: ricontrolla tutti gli esercizi e pubblica `sito/` su GitHub Pages. Se un controllo fallisce, il sito resta com'era. Quindi: ramo, `costruisci.py`, commit anche dei file generati in `sito/`, pull request, unione in `main`.

Le modifiche agli esercizi arrivano sul telefono alla prima apertura con rete. I percorsi sono tutti relativi, quindi il sito funziona in una sottocartella; `sw.js` lo rende installabile e utilizzabile offline.

Il repository è pubblico: niente dati personali né note private.

## Se si modifica l'app
- `sito/app.js` schermate, `stato.js` progressi e livelli, `editor.js` editor e tasti, `python.js` e `worker.js` esecuzione, `stile.css` aspetto.
- `strumenti/verifica.py` è il verificatore e le spiegazioni degli errori. Dopo una modifica rilancia `costruisci.py`.
- `esercizi.json` e `verifica.json` sono generati: non modificarli a mano.
- I progressi sono nel localStorage: la forma è descritta in cima a `stato.js`. Non cambiarla senza convertire quella vecchia in `sistema()`.
- Prova: `node strumenti/prova_app.cjs [cartella per gli screenshot]` (circa un minuto, serve Playwright).
- `strumenti/prepara_py.py` ricrea `sito/py/` da una nuova versione di Pyodide; poi cambia `PESANTI` in `sw.js` e i byte in `worker.js`.
