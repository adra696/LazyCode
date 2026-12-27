#!/usr/bin/env python3
"""Controlla gli esercizi in esercizi/*.toml e genera i file che l'app legge.

    python3 strumenti/costruisci.py                controlla tutto e scrive sito/esercizi.json
    python3 strumenti/costruisci.py --prova        controlla soltanto
    python3 strumenti/costruisci.py --togli ID     permette di eliminare un esercizio già uscito

Serve solo Python 3.11 o successivo. Se trova un errore non scrive niente ed esce con codice 1.
"""
import argparse, ast, json, pathlib, re, signal, sys, tomllib

QUI = pathlib.Path(__file__).resolve().parent
RADICE = QUI.parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(QUI))
import verifica as V

COMUNI = {"id": str, "parte": int, "livello": int, "argomento": str, "testo": str, "aiuto": str, "soluzione": str}
SOLO_VAR = {"titolo": str, "dati": list, "controlla": list}
SOLO_FUN = {"funzione": str, "chiamate": list}
FACOLTATIVI = {"sul_posto": list, "invariati": list, "richiede": str, "parole": list, "sbagliate": list}
RICHIEDE = {"list comprehension": "ListComp", "dict comprehension": "DictComp"}
errori, avvisi = [], []


class Tempo(Exception):
    pass


def scaduto(*_):
    raise Tempo("ci mette più di 5 secondi")


def prova(req, codice):
    signal.alarm(5)
    try:
        return json.loads(V.verifica(json.dumps({**req, "code": codice})))
    finally:
        signal.alarm(0)


def esercizio(e, cap, err):
    fun = "funzione" in e
    servono = COMUNI | (SOLO_FUN if fun else SOLO_VAR)
    for k, t in servono.items():
        if k not in e:
            err(f"manca il campo {k}")
        elif not isinstance(e[k], t) or (t in (str, list) and not e[k]):
            err(f"{k} deve essere un {t.__name__} non vuoto")
    for k in e.keys() - servono.keys() - FACOLTATIVI.keys():
        err(f"campo sconosciuto o fuori posto: {k}")
    if errori:
        return None
    if not re.fullmatch(r"[a-z][a-z0-9_]*", e["id"]):
        err("id: solo minuscole, cifre e _")
    if not 1 <= e["livello"] <= 6:
        err("livello va da 1 a 6")
    if not 1 <= e["parte"] <= len(cap["parti"]):
        err(f"parte va da 1 a {len(cap['parti'])}")
    if e["argomento"] not in cap["argomenti"]:
        err(f"argomento {e['argomento']!r} non è nell'elenco argomenti del capitolo")
    if e.get("richiede") and e["richiede"] not in RICHIEDE:
        err(f"richiede può essere: {', '.join(RICHIEDE)}")
    casi = e["chiamate"] if fun else e["dati"]
    if len(casi) < 2 and casi != [""]:
        err("servono almeno 2 casi, altrimenti basta scrivere il risultato a mano")
    if fun:
        m = re.fullmatch(r"(\w+)\((.*)\)", e["funzione"])
        if not m:
            err("funzione va scritta come nome(parametro, parametro)")
        nome, titolo = m[1], e["funzione"]
        nomi = [nome] + [p.strip() for p in m[2].split(",") if p.strip()]
    else:
        nome, titolo = None, e["titolo"]
        nomi = list(dict.fromkeys(e["controlla"] + re.findall(r"^(\w+)\s*=", casi[0], re.M)))
    for c in casi:
        try:
            ast.parse(f"f({c})" if fun else c)
        except SyntaxError as x:
            err(f"un caso non è Python valido ({x.msg}): {c!r}." + (" Per andare a capo in TOML servono le virgolette doppie, non gli apici" if "\\n" in c else ""))
    if errori:
        return None

    req = {"cases": casi, "solution": e["soluzione"], "check": e.get("controlla", []), "inplace": e.get("sul_posto", []),
           "keep": e.get("invariati", []), "need": RICHIEDE.get(e.get("richiede")), "fun": nome}
    try:
        r = prova(req, e["soluzione"])
    except BaseException as x:
        return err(f"la soluzione non gira: {type(x).__name__}: {x}")
    if not r["ok"]:
        return err(f"la soluzione non supera le sue prove: {json.dumps(r, ensure_ascii=False)[:400]}")
    attesi = [json.dumps([x["atteso"] for x in c["righe"]]) for c in r["casi"]]
    if len(casi) > 1 and len(set(attesi)) == 1:
        err("tutti i casi danno lo stesso risultato: aggiungine uno diverso")
    for s in e.get("sbagliate", []):
        try:
            if prova(req, s)["ok"]:
                err(f"una risposta in sbagliate viene accettata: {s!r}")
        except Tempo:
            pass
    if errori:
        return None

    cicli = [] if e["parte"] == 1 and not re.search(r"\bfor\b", e["soluzione"]) else ["x", "for ", "in ", "if ", "else"]
    parole = (["def ", "return "] if fun else []) + nomi + cicli + [p + " " for p in e.get("parole", [])] + ["print()"]
    esempio = f"{nome}({casi[0]})  # {r['casi'][0]['righe'][0]['atteso']}" if fun else casi[0]
    return {"id": e["id"], "parte": e["parte"] - 1, "d": e["livello"], "arg": cap["argomenti"].index(e["argomento"]), "titolo": titolo,
            "testo": e["testo"].strip(), "dato": esempio, "aiuto": e["aiuto"].strip(), "parole": list(dict.fromkeys(parole)), "req": req}


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--prova", action="store_true")
    a.add_argument("--togli", action="append", default=[])
    a = a.parse_args()
    signal.signal(signal.SIGALRM, scaduto)
    capitoli, visti, tutti = [], {}, []
    for f in sorted((RADICE / "esercizi").glob("*.toml")):
        try:
            cap = tomllib.loads(f.read_text(encoding="utf-8"))
        except tomllib.TOMLDecodeError as x:
            tutti.append(f"{f.name}: TOML non valido: {x}")
            continue
        mancano = [k for k in ("titolo", "ordine", "descrizione", "argomenti", "parti", "esercizi") if not cap.get(k)]
        if mancano:
            tutti.append(f"{f.name}: mancano {', '.join(mancano)}")
            continue
        fuori, ultima = [], 0
        for n, e in enumerate(cap["esercizi"], 1):
            errori.clear()
            chi = f"{f.name}: {e.get('id', f'esercizio numero {n}')}"
            try:
                x = esercizio(e, cap, errori.append)
            except Exception as ecc:  # un campo malformato non deve fermare il controllo degli altri
                x = errori.append(f"{type(ecc).__name__}: {ecc}")
            if e.get("id") in visti:
                errori.append(f"id già usato in {visti[e['id']]}")
            visti[e.get("id")] = f.name
            if isinstance(e.get("parte"), int):
                if e["parte"] < ultima:
                    errori.append("gli esercizi vanno raggruppati per parte, in ordine")
                ultima = max(ultima, e["parte"])
            tutti += [f"{chi}: {m}" for m in errori]
            if x:
                fuori.append(x)
        for i, arg in enumerate(cap["argomenti"]):
            if not any(x["arg"] == i for x in fuori):
                avvisi.append(f"{f.name}: nessun esercizio per l'argomento {arg}")
        capitoli.append({"id": f.stem, "titolo": cap["titolo"], "ordine": cap["ordine"], "descrizione": cap["descrizione"],
                         "argomenti": cap["argomenti"], "parti": cap["parti"], "esercizi": fuori})
    dest = RADICE / "sito" / "esercizi.json"
    vecchi = {e["id"] for c in json.loads(dest.read_text(encoding="utf-8"))["capitoli"] for e in c["esercizi"]} if dest.exists() else set()
    for i in sorted(vecchi - visti.keys() - set(a.togli)):
        tutti.append(f"{i}: era già uscito e ora manca. Cambiare o togliere un id fa perdere i progressi; se è voluto, usa --togli {i}")
    if tutti:
        print("NIENTE È STATO SCRITTO. Da correggere:\n- " + "\n- ".join(tutti))
        sys.exit(1)
    capitoli.sort(key=lambda c: c["ordine"])
    for c in capitoli:
        liv = [sum(e["d"] == l for e in c["esercizi"]) for l in range(1, 7)]
        print(f"{c['titolo']}: {len(c['esercizi'])} esercizi, per livello 1-6: {liv}")
    for m in avvisi:
        print("avviso:", m)
    nuovi = visti.keys() - vecchi
    print(f"Tutte le soluzioni superano le prove. Nuovi: {', '.join(sorted(nuovi)) or 'nessuno'}")
    if not a.prova:
        scrivi = lambda n, d: (RADICE / "sito" / n).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
        scrivi("esercizi.json", {"capitoli": capitoli})
        scrivi("verifica.json", {"codice": (QUI / "verifica.py").read_text(encoding="utf-8")})
        print("Scritti sito/esercizi.json e sito/verifica.json")


main()
