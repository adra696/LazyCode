"""Verificatore: esegue il codice scritto e lo confronta con la soluzione.

Gira identico in due posti: nel browser (dentro Pyodide) e in strumenti/costruisci.py.
Le spiegazioni degli errori di Python si aggiungono in spiega().
"""
import ast, io, math, re, copy, contextlib, traceback, json, difflib

FILE = "<tuo codice>"
MAX_OUT = 3000

def spiega(e, src, ns):
    """Errore di Python -> (riga, spiegazione in italiano)."""
    t, m = type(e).__name__, str(e)
    riga = None
    if isinstance(e, SyntaxError):
        riga, m = e.lineno, e.msg or ""
        testo = (src.splitlines() or [""])[min((riga or 1), len(src.splitlines()) or 1) - 1]
        if t in ("IndentationError", "TabError"):
            if "expected an indented block" in m:
                return riga, "Dopo i due punti serve un blocco rientrato: aggiungi 4 spazi all'inizio di questa riga (tasto ⇥)."
            return riga, "I rientri non tornano: le righe dello stesso blocco devono iniziare tutte con gli stessi spazi."
        if "was never closed" in m:
            return riga, f"Hai aperto {m.split()[0]} e non l'hai mai chiusa."
        if "unmatched" in m or "does not match" in m:
            return riga, "C'è una parentesi chiusa che non corrisponde a quella aperta."
        if "expected ':'" in m:
            return riga, "Mancano i due punti alla fine: for, if, def e while li vogliono sempre."
        if "unterminated string" in m:
            return riga, "Una stringa è rimasta aperta: manca l'apice o la virgoletta finale."
        if "Perhaps you forgot a comma" in m:
            return riga, "Probabilmente manca una virgola tra due elementi."
        if "Maybe you meant '=='" in m or "cannot assign" in m:
            return riga, "Qui = assegna un valore. Per confrontare serve ==; a sinistra di = ci va un nome di variabile."
        if "'else'" in m or re.search(r"\bfor\b.*\bif\b.*\belse\b.*\]", testo):
            return riga, "In una comprehension if/else va prima del for: [a if cond else b for x in lista]. L'if da solo, che filtra, va in fondo."
        return riga, "Python non riesce a leggere questa riga. Controlla parentesi, virgole e due punti qui e nella riga sopra."
    for f in traceback.extract_tb(e.__traceback__):
        if f.filename == FILE:
            riga = f.lineno
    if t == "NameError":
        nome = getattr(e, "name", None) or (re.findall(r"'(\w+)'", m) or ["?"])[0]
        if nome in ("true", "false", "null", "none"):
            return riga, f"In Python si scrive con la maiuscola: {dict(true='True', false='False').get(nome, 'None')}."
        noti = [k for k in ns if not k.startswith("__")] + ["print", "len", "range", "sorted", "list", "sum", "min", "max", "enumerate"]
        vicino = difflib.get_close_matches(nome, noti, 1)
        return riga, f"Il nome {nome} non esiste." + (f" Volevi scrivere {vicino[0]}?" if vicino else " Se è un testo, va tra apici; se è una variabile, creala prima.")
    if t == "AttributeError":
        attr = getattr(e, "name", "") or ""
        if "NoneType" in m:
            return riga, "Stai usando None come se fosse una lista. Succede quando assegni il risultato di .sort(), .append() o .reverse(): modificano la lista e restituiscono None."
        altri = {"push": ".append(x)", "add": ".append(x)", "length": "len(lista)", "size": "len(lista)", "len": "len(lista)",
                 "map": "una comprehension", "filter": "una comprehension con if", "sorted": "sorted(lista), che è una funzione",
                 "indexOf": ".index(x)", "includes": "x in lista", "contains": "x in lista", "slice": "lista[inizio:fine]", "delete": ".remove(x) o .pop(i)"}
        diz = {"append": "d[chiave] = valore", "add": "d[chiave] = valore", "push": "d[chiave] = valore", "insert": "d[chiave] = valore",
               "has_key": "chiave in d", "contains": "chiave in d", "length": "len(d)", "size": "len(d)", "len": "len(d)",
               "remove": "del d[chiave] o d.pop(chiave)", "delete": "del d[chiave] o d.pop(chiave)", "sort": "sorted(d) o sorted(d.items())", "index": "d[chiave]"}
        if isinstance(getattr(e, "obj", None), dict) and attr in diz:
            return riga, f"I dizionari non hanno .{attr}: qui si usa {diz[attr]}."
        if isinstance(getattr(e, "obj", None), list) and attr in altri:
            return riga, f"Le liste Python non hanno .{attr}: qui si usa {altri[attr]}."
        vicino = difflib.get_close_matches(attr, [a for a in dir(getattr(e, "obj", None)) if a[0] != "_"], 1)
        return riga, f".{attr} non esiste su questo oggetto." + (f" Volevi .{vicino[0]}?" if vicino else "")
    if t == "IndexError":
        return riga, "Hai chiesto una posizione che non c'è. Una lista di n elementi va da 0 a n-1; l'ultimo è lista[-1]."
    if t == "ValueError":
        if "not in list" in m or "x not in list" in m:
            return riga, "Quel valore non è nella lista: .remove() e .index() falliscono se non lo trovano."
        if "step cannot be zero" in m:
            return riga, "Il passo di uno slice non può essere 0."
        return riga, "Il tipo è giusto ma il valore no."
    if t == "TypeError":
        if "indices must be integers" in m:
            return riga, "Tra parentesi quadre ci va un numero intero o uno slice, per esempio lista[0] o lista[1:3]."
        if "object is not callable" in m:
            return riga, "Hai messo le tonde dopo qualcosa che non è una funzione. Per leggere un elemento servono le quadre: lista[0]."
        if "is not subscriptable" in m:
            return riga, "Hai usato le quadre su qualcosa che non è una lista. Se è un metodo, servono le tonde: .append(x)."
        if "not iterable" in m:
            return riga, "Stai scorrendo qualcosa che non è una sequenza. Per contare fino a n serve range(n)."
        if "not supported between" in m:
            return riga, "Stai confrontando tipi diversi, per esempio un numero e una stringa."
        if "can only concatenate" in m or "unsupported operand" in m:
            return riga, "Questi due tipi non si possono combinare così. Con + una lista si unisce solo a un'altra lista: lista + [x]."
        if "keyword argument" in m:
            return riga, "Questo argomento con nome non esiste qui. Per ordinare si usano key= e reverse=."
        if ("positional" in m or "argument" in m) and re.match(r"(\w+)\(\)", m) and re.match(r"(\w+)\(\)", m)[1] in re.findall(r"def (\w+)", src):
            return riga, "La tua funzione viene chiamata con un numero di argomenti diverso da quello che hai scritto nel def. Controlla i parametri nel testo."
        if "positional" in m or "argument" in m:
            return riga, "Il numero o il modo degli argomenti non è quello giusto. In sort e sorted, key= e reverse= vanno scritti per nome."
        return riga, "Un'operazione ha ricevuto un tipo che non si aspettava."
    if t == "KeyError":
        return riga, f"La chiave {m} non è nel dizionario. Se può mancare, usa d.get(chiave, valore_di_riserva) oppure controlla prima con in."
    if t == "RuntimeError" and "changed size" in m:
        return riga, "Stai aggiungendo o togliendo chiavi al dizionario mentre lo scorri. Scorri una copia, list(d), o costruiscine uno nuovo."
    if t == "UnboundLocalError":
        return riga, "Usi questa variabile prima di averle dato un valore dentro la funzione."
    if t == "RecursionError":
        return riga, "La funzione continua a richiamare se stessa senza fermarsi."
    if t == "ModuleNotFoundError":
        return riga, "Questo modulo qui non c'è: è disponibile solo la libreria standard."
    if t == "ZeroDivisionError":
        return riga, "Divisione per zero."
    if t == "MemoryError":
        return riga, "Memoria finita: la lista è troppo grande."
    return riga, "Python si è fermato su questa riga."

class Fuori(io.StringIO):
    def write(self, s):
        if self.tell() < MAX_OUT:
            super().write(s[:MAX_OUT])
        return len(s)

def niente_input(*a):
    raise RuntimeError("input() non è disponibile qui: i dati sono già nelle variabili.")

def esegui(src, dati):
    ns = {"__name__": "__main__", "input": niente_input}
    exec(dati, ns)
    originali = dict(ns)
    fuori = Fuori()
    with contextlib.redirect_stdout(fuori):
        exec(compile(src, FILE, "exec"), ns)
    return ns, originali, fuori.getvalue()

def corto(v):
    s = repr(v)
    return s if len(s) < 160 else s[:157] + "..."

def uguali(v, a):
    num = (int, float)
    if type(v) in num and type(a) in num:
        return math.isclose(v, a, rel_tol=1e-9, abs_tol=1e-12)
    if type(v) is not type(a):
        return False
    if isinstance(a, (list, tuple)):
        return len(v) == len(a) and all(uguali(x, y) for x, y in zip(v, a))
    if isinstance(a, dict):
        return v.keys() == a.keys() and all(uguali(v[k], a[k]) for k in a)
    return v == a

def errore(e, src, noti, dove=""):
    riga, testo = spiega(e, src, noti)
    return {"tipo": type(e).__name__, "msg": (e.msg if isinstance(e, SyntaxError) else str(e)), "riga": riga, "testo": testo, "dati": dove}

def solo_esegui(req):
    """Esegue senza verificare: stampa, valore dell'ultima espressione, variabili create."""
    r = json.loads(req)
    src, ns, fuori, ris = r["code"], {"__name__": "__main__", "input": niente_input}, Fuori(), {"prova": True}
    exec(r["dati"], ns)
    prima = {k: repr(v) for k, v in ns.items() if k != "__builtins__"}
    try:
        albero = ast.parse(src, FILE)
        ultima = albero.body.pop() if albero.body and isinstance(albero.body[-1], ast.Expr) else None
        with contextlib.redirect_stdout(fuori):
            exec(compile(albero, FILE, "exec"), ns)
            if ultima:
                v = eval(compile(ast.Expression(ultima.value), FILE, "eval"), ns)
                if v is not None:
                    ris["valore"] = corto(v)
    except BaseException as e:
        ris["errore"] = errore(e, src, ns)
    ris["out"] = fuori.getvalue()
    ris["vars"] = [[k, corto(v)] for k, v in ns.items() if k not in ("__builtins__", "__name__", "input")
                   and not callable(v) and type(v).__name__ != "module" and prima.get(k) != repr(v)]
    return json.dumps(ris)

def verifica_funzione(r):
    """Chiama la funzione su più argomenti e la confronta con quella di riferimento."""
    src, f, ris, fuori = r["code"], r["fun"], {"ok": True, "casi": [], "out": ""}, Fuori()
    rif = {}
    exec(r["solution"], rif)
    ns = {"__name__": "__main__", "input": niente_input}
    dove = ""
    try:
        with contextlib.redirect_stdout(fuori):
            exec(compile(src, FILE, "exec"), ns)
            if not callable(ns.get(f)):
                return json.dumps({"ok": False, "out": fuori.getvalue(), "casi": [{"dati": "", "ok": False, "righe": [], "nota": f"Non trovo la funzione {f}. Deve iniziare con def {f}(...):"}]})
            for c in r["cases"]:
                dove = f"{f}({c})"
                mie, sue = eval(f"[{c}]"), eval(f"[{c}]")
                a, v = rif[f](*sue), ns[f](*mie)
                ok, nota = uguali(v, a), ""
                if not ok and v is None:
                    nota = "La funzione restituisce None: " + ("print mostra il valore ma non lo restituisce, serve return." if "print(" in src and "return" not in src else "in questo caso non arriva a nessun return con un valore.")
                elif not ok and type(v) is not type(a) and not (type(v) in (int, float) and type(a) in (int, float)):
                    nota = f"Restituisce {type(v).__name__}, serve {type(a).__name__}."
                elif ok and not uguali(mie, sue):
                    ok, nota = False, "Il risultato è giusto, ma la funzione ha modificato i dati ricevuti. Lavora su una copia."
                ris["casi"].append({"dati": dove, "ok": ok, "nota": nota, "righe": [{"nome": "", "ok": uguali(v, a), "atteso": corto(a), "avuto": corto(v)}]})
                ris["ok"] = ris["ok"] and ok
    except BaseException as e:
        # se una prova precedente è già sbagliata, la spiegazione utile è quella
        if ris["ok"]:
            ris["errore"] = errore(e, src, ns, dove)
        ris["ok"] = False
    ris["out"] = fuori.getvalue()
    return json.dumps(ris)

def verifica(req):
    r = json.loads(req)
    src, nomi = r["code"], r.get("check", [])
    if r.get("fun"):
        return verifica_funzione(r)
    ris = {"ok": True, "casi": [], "out": ""}
    for i, dati in enumerate(r["cases"]):
        atteso, _, _ = esegui(r["solution"], dati)
        ns = {}
        try:
            ns, orig, out = esegui(src, dati)
        except BaseException as e:
            prova = {}
            exec(dati, prova)
            ris.update(ok=False, errore=errore(e, src, prova, dati if i else ""))
            return json.dumps(ris)
        if i == 0:
            ris["out"] = out
        righe, nota = [], ""
        for n in nomi:
            a = atteso[n]
            if n not in ns:
                righe.append({"nome": n, "ok": False, "atteso": corto(a), "avuto": "non esiste"})
                nota = nota or f"Non hai creato la variabile {n}."
                continue
            v = ns[n]
            ok = uguali(v, a)
            if ok and n in r.get("inplace", []) and orig[n] != a:
                ok = False
                nota = nota or "Hai creato un oggetto nuovo. Qui devi modificare quello di partenza."
            if not ok and v is None and re.search(r"\.(sort|append|insert|reverse|remove|extend)\(", src):
                nota = nota or f"{n} vale None: .sort(), .append(), .insert(), .remove() e .reverse() modificano la lista e non restituiscono niente."
            elif not ok and type(v) is not type(a):
                nota = nota or f"{n} è di tipo {type(v).__name__}, serve {type(a).__name__}."
            elif not ok and n in r.get("keep", []):
                nota = nota or f"Hai modificato {n}, che doveva restare com'era."
            righe.append({"nome": n, "ok": ok, "atteso": corto(a), "avuto": corto(v)})
        ok = all(x["ok"] for x in righe)
        ris["casi"].append({"dati": dati, "ok": ok, "righe": righe, "nota": nota})
        ris["ok"] = ris["ok"] and ok
    if ris["ok"] and r.get("need"):
        tipi = {type(n).__name__ for n in ast.walk(ast.parse(src))}
        if r["need"] not in tipi:
            ris["ok"] = False
            ris["manca"] = "Il risultato è giusto. Ora riscrivilo con una " + {"ListComp": "list comprehension", "DictComp": "dict comprehension"}[r["need"]] + ", in una riga sola."
    return json.dumps(ris)
