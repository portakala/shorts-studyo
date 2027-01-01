#!/usr/bin/env python3
"""İki dudak yöntemini kelime zamanları bilinen kayıtla ölçer:  olc.py ses.(wav|mp4) words.json
Referans: her kelimenin gerçek başlangıç/bitişi içinde harfler eşit dağıtılır (yaklaşıktır)."""
import json, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import rhubarb_dudak as rd, ses
from ses import UNLU
kay, W = sys.argv[1], json.load(open(sys.argv[2])); fps = 24; C, c = [], []
for w in W:
    c.append(w)
    if w["w"][-1] in ".!?": C.append(c); c = []
if c: C.append(c)
ESKI = ses.agiz; norm = lambda m: [h for h in m.lower().replace("i̇", "i") if h.isalpha()]
with tempfile.TemporaryDirectory() as t:
    class B: kok = Path(t)
    B.fps = fps
    def bir(a):
        i, c = a; b, s = c[0]["s"], c[-1]["e"] + .25; f = Path(t) / f"{i}.wav"; ses.ff("-ss", b, "-t", s - b, "-i", kay, "-vn", "-ac", 1, "-ar", 48000, "-c:a", "pcm_s16le", f); n = int((s - b) * fps)
        zc = {"kare": n, "replikler": [{"k": "x", "metin": " ".join(w["w"] for w in c), "bas": 0, "dosya": f.name}]}
        ref, kap, sus = np.zeros(n), np.zeros(n, bool), np.ones(n, bool)
        for w in c:
            H = norm(w["w"]); d = (w["e"] - w["s"]) / max(1, len(H))
            for j, h in enumerate(H):
                x = w["s"] - b + j * d; q = slice(int(round(x * fps)), max(int(round(x * fps)) + 1, int(round((x + d) * fps)))); sus[q] = False
                ref[q] = UNLU[h][2] if h in UNLU else .2; kap[q] = h in "mbp"; 
                if h in "mbp": ref[q] = 0
        return ref, kap, sus, [np.array([v[0] for v in f2(B, zc)["x"]]) for f2 in (ESKI, rd.agiz)]
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(bir, enumerate(C)))
ref, kap, sus = (np.concatenate([r[i] for r in R]) for i in range(3))
for k, ad in enumerate(("mevcut", "rhubarb")):
    v = np.concatenate([r[3][k] for r in R]); yum = lambda m: np.mean(v[m] < .15)
    print(f"{ad:8} uyum(korelasyon) {np.corrcoef(v[~sus], ref[~sus])[0, 1]:.2f} | m/b/p'de kapalı %{100 * yum(kap):.0f} | konuşurken kapalı %{100 * yum(~sus):.0f} | a'da ortalama açıklık {v[(ref > .9)].mean():.2f} | sessizlikte açık %{100 - 100 * yum(sus):.0f}")
print(len(C), "cümle,", len(ref), "kare")
