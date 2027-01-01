#!/usr/bin/env python3
"""animasyon-studyosu'nu Rhubarb ağızlarıyla çalıştırır; beceri dosyaları değişmez.
  python3 deneme/rhubarb/rhubarb_dudak.py montaj deneme/rhubarb b01      (studyo.py ile aynı komutlar)
"""
import json, os, subprocess, sys
from pathlib import Path
BETIK = Path(__file__).resolve().parents[2] / ".claude/skills/animasyon-studyosu/scripts"
sys.path.insert(0, str(BETIK))
import ses, studyo
RHUBARB = os.environ.get("RHUBARB", "/opt/rhubarb/Rhubarb-Lip-Sync-1.14.0-Linux/rhubarb")
# Rhubarb ağız biçimi -> motorun [açıklık, yuvarlaklık] değeri
BICIM = {"A": (0, 0), "B": (.24, 0), "C": (.58, .05), "D": (1, .05), "E": (.6, .6), "F": (.32, 1), "G": (.16, 0), "H": (.45, 0), "X": (0, 0)}


def bicimler(wav):
    on = Path(wav).with_suffix(".rhubarb.json")
    if not on.exists() or on.stat().st_mtime < Path(wav).stat().st_mtime:
        r = subprocess.run([RHUBARB, "-r", "phonetic", "-f", "json", "-q", "-o", str(on), str(wav)], capture_output=True, text=True)
        if r.returncode: raise ses.Hata("Rhubarb hatası: " + r.stderr[-500:])
    return json.loads(on.read_text())["mouthCues"]


def kareler(wav, fps):
    L = bicimler(wav); n = int(L[-1]["end"] * fps) + 1; cik = []; o = y = 0.0
    for i in range(n):
        t = (i + .5) / fps; h = BICIM[next((c["value"] for c in L if c["start"] <= t < c["end"]), "X")]
        k = .8 if h[0] < o else .65  # kapanış hızlı: m, b, p kaybolmasın
        o += (h[0] - o) * k; y += (h[1] - y) * .6; cik.append([round(o, 3), round(y, 3)])
    return cik


def agiz(B, zc):
    A = {}
    for r in zc["replikler"]:
        if r["k"] == "anlatici": continue
        d = A.setdefault(r["k"], [[0, 0] for _ in range(zc["kare"])]); b = round(r["bas"] * B.fps)
        for i, v in enumerate(kareler(B.kok / r["dosya"], B.fps)):
            if 0 <= b + i < len(d): d[b + i] = v
    return A


if __name__ == "__main__":
    ses.agiz = agiz; studyo.main()
