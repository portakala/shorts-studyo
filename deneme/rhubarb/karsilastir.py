#!/usr/bin/env python3
"""Aynı sesle iki dudak yöntemini yan yana çizer.
  python3 deneme/rhubarb/karsilastir.py ses.wav "sesin tam metni" cikti.mp4
Sol: mevcut yöntem (ses şiddeti + harf sırası). Sağ: Rhubarb."""
import sys, tempfile, json
from pathlib import Path
import rhubarb_dudak as rd   # ses ve montaj yolunu da ekler
import ses, montaj
ESKI = ses.agiz
kay, metin, cik = Path(sys.argv[1]).resolve(), sys.argv[2], Path(sys.argv[3]).resolve()
fps = 24; x, sr = ses.wav_oku(kay); n = int(len(x) / sr * fps); cik.parent.mkdir(parents=True, exist_ok=True)
kart = json.loads((Path(__file__).parent / "dizi.json").read_text())["karakterler"]["kerem"]["cizim"]
class B: kok = kay.parent
B.fps = fps; zc = {"kare": n, "replikler": [{"k": "kerem", "metin": metin, "bas": 0, "dosya": kay.name}]}
with tempfile.TemporaryDirectory() as t:
    I = []
    for ad, f in (("eski", ESKI), ("yeni", rd.agiz)):
        I.append(dict(id=ad, w=960, h=1080, fps=fps, kare=n, sure=n / fps, mekan={"tip": "depo", "ad": "dukkan", "tohum": "dukkan", "ek": {}}, saat="gunduz", hava="", olcek="yakin", kamera="sabit", tohum="k", agiz=f(B, zc),
                      karakterler=[dict(k="kerem", x=0, yon=1, ifade="notr", kart=kart, tohum=7)], cikti=f"{t}/{ad}.mp4", crf=16))
    print("ortalama açıklık:", *[f"{i['id']} {sum(v[0] for v in i['agiz']['kerem']) / n:.2f}" for i in I])
    montaj.ciz(I, 2)
    yz = "drawtext=font=Inter:fontsize=46:fontcolor=white:borderw=4:x=(w-tw)/2:y=60:text="
    ses.ff("-i", f"{t}/eski.mp4", "-i", f"{t}/yeni.mp4", "-i", kay, "-filter_complex", f"[0:v]{yz}'Mevcut yöntem'[a];[1:v]{yz}'Rhubarb'[b];[a][b]hstack[v]", "-map", "[v]", "-map", "2:a", "-c:v", "libx264", "-crf", 18, "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", "-movflags", "+faststart", cik)
print(cik)
