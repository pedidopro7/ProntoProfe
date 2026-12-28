#!/usr/bin/env python3
"""Recomprime as imagens de PDFs SEM PERDA (mesmos pixels). Uso: otimizar-pdf.py [--amostra N] <pasta>...
- imagens Flate: cinza real vira 1 canal e o PNG é recomprimido (oxipng); pixels conferidos um a um;
- JPEG: jpegtran (Huffman otimizado/progressivo), coeficientes idênticos.
Só substitui se a página renderizada a 150 dpi for idêntica e o arquivo ficar menor."""
import sys, os, glob, io, subprocess, random, functools, hashlib
from multiprocessing import Pool
import numpy as np, pikepdf, oxipng
from pikepdf import Name
CH = {"/DeviceRGB": 3, "/DeviceGray": 1}
_cache = {}

def png_idat(a):
    """array HxWxC → (dados IDAT, canais): filtros PNG equivalem ao Predictor 15 do PDF"""
    if a.shape[2] == 3 and (a[..., 0] == a[..., 1]).all() and (a[..., 1] == a[..., 2]).all(): a = a[..., :1]
    c = a.shape[2]
    kind = oxipng.ColorType.rgb() if c == 3 else oxipng.ColorType.grayscale()
    png = oxipng.RawImage(a.tobytes(), a.shape[1], a.shape[0], color_type=kind).create_optimized_png(
        level=4, bit_depth_reduction=False, color_type_reduction=False, palette_reduction=False, grayscale_reduction=False, interlace=oxipng.Interlacing.Off)
    i, out = 8, b""
    while i < len(png):
        n = int.from_bytes(png[i:i + 4], "big")
        if png[i + 4:i + 8] == b"IDAT": out += png[i + 8:i + 8 + n]
        i += 12 + n
    return out, c

def image(o):
    f = str(o.get("/Filter")); raw = o.read_raw_bytes()
    if f == "/DCTDecode":
        new = subprocess.run(["jpegtran", "-copy", "none", "-optimize", "-progressive"], input=raw, capture_output=True, check=True).stdout
        if len(new) < len(raw): o.write(new, filter=Name.DCTDecode)
        return
    cs = str(o.get("/ColorSpace"))
    if f != "/FlateDecode" or int(o.get("/BitsPerComponent", 0)) != 8 or cs not in CH or "/Decode" in o or "/Mask" in o: return
    w, h = int(o.Width), int(o.Height); data = o.read_bytes()
    if len(data) != w * h * CH[cs]: return
    k = hashlib.sha1(data + cs.encode() + str(w).encode()).digest()
    if k not in _cache: _cache[k] = png_idat(np.frombuffer(data, np.uint8).reshape(h, w, CH[cs]))
    new, c = _cache[k]
    if len(new) >= len(raw): return
    o.write(new, filter=Name.FlateDecode, decode_parms=pikepdf.Dictionary(Predictor=15, Colors=c, BitsPerComponent=8, Columns=w))
    o.ColorSpace = Name.DeviceGray if c == 1 else Name.DeviceRGB
    chk = np.frombuffer(o.read_bytes(), np.uint8).reshape(h, w, c)
    if c < CH[cs]: chk = np.repeat(chk, CH[cs], axis=2)
    if chk.tobytes() != data: raise ValueError("pixels diferentes")

def render(f): return hashlib.sha1(subprocess.run(["pdftoppm", "-r", "150", f], capture_output=True, check=True).stdout).digest()

def one(f, keep=False):
    a, t = os.path.getsize(f), f + ".tmp"
    try:
        with pikepdf.open(f) as pdf:
            for o in pdf.objects:
                if isinstance(o, pikepdf.Stream) and o.get("/Subtype") == "/Image": image(o)
            pdf.save(t, object_stream_mode=pikepdf.ObjectStreamMode.generate, compress_streams=True, deterministic_id=True)
        b = os.path.getsize(t)
        if b >= a: return a, a, None
        if render(f) != render(t): return a, a, f"{f}: render diferente"
        if not keep: os.replace(t, f)
        return a, b, None
    except Exception as e: return a, a, f"{f}: {e!r}"
    finally:
        if os.path.exists(t): os.remove(t)

if __name__ == "__main__":
    n = 0; args = sys.argv[1:]
    if args[0] == "--amostra": n = int(args[1]); args = args[2:]
    bad = 0
    with Pool(4) as pool:
        for d in args:
            files = sorted(glob.glob(os.path.join(d, "*.pdf")))
            if n: random.seed(1); files = random.sample(files, n)
            r = pool.map(functools.partial(one, keep=bool(n)), files, chunksize=4)
            err = [x[2] for x in r if x[2]]; bad += len(err)
            print(f"{d}: {len(r)} PDFs, {sum(x[0] for x in r)/1e6:.1f} → {sum(x[1] for x in r)/1e6:.1f} MB; {len(err)} problema(s)", *err[:5], sep="\n - " if err else " ", flush=True)
    sys.exit(bool(bad))
