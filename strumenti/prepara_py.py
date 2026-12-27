"""Prepara py/ per il link di prova, che non serve .zip e .whl alla pagina.
La libreria standard e numpy diventano JSON {percorso: testo}; i moduli compilati di numpy restano .wasm.
Uso: python3 -I prepara_py.py python_stdlib.zip numpy.whl cartella_py"""
import json, os, sys, zipfile
std, whl, out = sys.argv[1:]
def dump(d, nome):
    p = os.path.join(out, nome)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print(nome, os.path.getsize(p))
z = zipfile.ZipFile(std)
dump({i.filename: z.read(i).decode() for i in z.infolist() if not i.is_dir()}, "stdlib.json")
z, testi, moduli = zipfile.ZipFile(whl), {}, {}
os.makedirs(os.path.join(out, "np"), exist_ok=True)
for i in z.infolist():
    n = i.filename
    if n.endswith(".so"):
        moduli[n] = f"np/{len(moduli)}.wasm"
        with open(os.path.join(out, moduli[n]), "wb") as f:
            f.write(z.read(i))
    elif n.endswith(".py") and "/tests/" not in n or n.endswith("METADATA"):
        testi[n] = z.read(i).decode()
dump({"testi": testi, "moduli": moduli}, "numpy.json")
