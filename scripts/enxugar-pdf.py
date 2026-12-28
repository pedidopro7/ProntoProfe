#!/usr/bin/env python3
"""Remove de PDFs de 1 página as imagens/fontes herdadas que a página não usa. Uso: enxugar-pdf.py <pasta> [<pasta>...]
Compara a página renderizada antes e depois; só substitui o arquivo se for idêntica."""
import sys, os, glob, subprocess
from multiprocessing import Pool
import pikepdf
KINDS = {"Do": "/XObject", "Tf": "/Font", "gs": "/ExtGState", "sh": "/Shading"}

def prune(holder, res, seen):
    used = {}
    for operands, op in pikepdf.parse_content_stream(holder):
        k = KINDS.get(str(op))
        if k: used.setdefault(k, set()).add(str(operands[0]))
        if str(op) in ("scn", "SCN") and operands and isinstance(operands[-1], pikepdf.Name): used.setdefault("/Pattern", set()).add(str(operands[-1]))
    return used

def walk(pdf, holder, res, seen):
    used = prune(holder, res, seen)
    new = pikepdf.Dictionary()
    for k, v in res.items():
        if k in ("/XObject", "/Font", "/ExtGState", "/Shading", "/Pattern"):
            sub = pikepdf.Dictionary({n: o for n, o in v.items() if n in used.get(k, ())})
            for n, o in list(sub.items()):
                form = isinstance(o, pikepdf.Stream) and (o.get("/Subtype") == "/Form" or o.get("/PatternType") == 1)
                if form and "/Resources" in o and o.objgen not in seen:
                    seen.add(o.objgen); o.Resources = walk(pdf, o, o.Resources, seen)
                elif form and "/Resources" not in o: raise ValueError("formulário sem recursos próprios")
                m = o.get("/SMask") if isinstance(o, pikepdf.Dictionary) else None
                if isinstance(m, pikepdf.Dictionary) and "/G" in m and "/Resources" in m.G and m.G.objgen not in seen:
                    seen.add(m.G.objgen); m.G.Resources = walk(pdf, m.G, m.G.Resources, seen)
            if len(sub): new[k] = sub
        else: new[k] = v
    return new

def render(f): return subprocess.run(["pdftoppm", "-r", "60", f], capture_output=True, check=True).stdout

def one(f):
    a = os.path.getsize(f); t = f + ".tmp"
    try:
        with pikepdf.open(f) as pdf:
            assert len(pdf.pages) == 1
            p = pdf.pages[0]; p.obj.Resources = walk(pdf, p, p.obj.Resources, set())
            pdf.save(t, object_stream_mode=pikepdf.ObjectStreamMode.generate, compress_streams=True, deterministic_id=True)
        if render(f) != render(t): os.remove(t); return (f, a, a, "render diferente")
        b = os.path.getsize(t); os.replace(t, f); return (f, a, b, None)
    except Exception as e:
        if os.path.exists(t): os.remove(t)
        return (f, a, a, repr(e))

if __name__ == "__main__":
    files = [f for d in sys.argv[1:] for f in sorted(glob.glob(os.path.join(d, "*.pdf")))]
    with Pool(4) as pool: r = pool.map(one, files, chunksize=4)
    err = [x for x in r if x[3]]
    print(f"{len(r)} PDFs: {sum(x[1] for x in r)/1e6:.0f} MB → {sum(x[2] for x in r)/1e6:.0f} MB; maior {max(x[2] for x in r)/1e6:.2f} MB; {len(err)} não enxugado(s)")
    for x in err[:10]: print(" -", x[0], x[3])
    sys.exit(bool(err))
