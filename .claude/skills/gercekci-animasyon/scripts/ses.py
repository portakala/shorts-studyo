"""Seslendirme (taslak / piper / elevenlabs / kayit), ağız verisi, ortam, efekt, müzik ve miks."""
import base64, json, os, subprocess, sys, urllib.error, urllib.request, wave
from pathlib import Path
import numpy as np
from ortak import *

SR = 48000
UNLU = {"a": (750, 1250, .95, .1), "e": (530, 1850, .7, .0), "ı": (380, 1400, .4, .1), "i": (290, 2250, .38, .0), "o": (480, 850, .7, .85), "ö": (440, 1500, .6, .85), "u": (320, 760, .38, 1.), "ü": (290, 1750, .36, 1.)}


def wav_oku(p):
    with wave.open(str(p)) as w:
        if w.getsampwidth() != 2: raise Hata(f"{p}: 16 bit WAV bekleniyordu")
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        return x.reshape(-1, w.getnchannels()).mean(1), w.getframerate()


def wav_yaz(p, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1 if x.ndim == 1 else x.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())


def suz(x, al, ust):  # FFT bant süzgeci
    if len(x) < 8: return x
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (f / max(ust, 1)) ** 6) * (1 - 1 / (1 + (f / max(al, 1)) ** 6)); return np.fft.irfft(X, len(x)).astype(np.float32)


def taslak(metin, kart):  # Bağımlılıksız yer tutucu ses: zamanlama ve ağız provası içindir, gerçek seslendirme değildir.
    f0 = float(kart.get("perde", 120)); hiz = float(kart.get("hiz", 1)); r = np.random.default_rng(len(metin)); p = []; faz = 0.0; m = metin.lower().replace("i̇", "i"); n = max(1, len(m))
    for i, h in enumerate(m):
        if h in UNLU:
            a, b, *_ = UNLU[h]; L = int(SR * .105 / hiz); t = np.arange(L) / SR; f = f0 * (1.08 - .2 * i / n + .03 * np.sin(i * 1.7)) * (1.12 if m.rstrip().endswith("?") and i > n * .8 else 1); ph = faz + 2 * np.pi * f * t; x = np.zeros(L)
            for k in range(1, int(3600 / f)):
                q = k * f; x += np.sin(k * ph) * (1 / (1 + ((q - a) / 110) ** 2) + .55 / (1 + ((q - b) / 150) ** 2) + .05 / k)
            faz = ph[-1]; p.append(x * .3 * np.minimum(1, np.minimum(np.arange(L), np.arange(L)[::-1]) / (SR * .014)))
        elif h in "sşzfhçcjkptğgbdvyrlmn":
            L = int(SR * (.075 if h in "sşzfçcj" else .05) / hiz); x = r.normal(0, 1, L) * (.07 if h in "sşzfçcj" else .025 if h in "hkpt" else 0) + (np.sin(2 * np.pi * f0 * np.arange(L) / SR) * .1 if h in "zbdgvyrlmnğj" else 0); p.append(x * np.hanning(L))
        elif h == " ": p.append(np.zeros(int(SR * .045 / hiz)))
        elif h in ".!?…": p.append(np.zeros(int(SR * .28 / hiz)))
        elif h in ",;:—-": p.append(np.zeros(int(SR * .15 / hiz)))
    x = np.concatenate(p or [np.zeros(SR // 4)]).astype(np.float32); x = suz(x, 90, 5200); return x / (np.abs(x).max() + 1e-6) * .6


def piper(metin, kart, cik):
    m = kart.get("piper_model") or os.environ.get("PIPER_MODEL")
    if not m or not Path(m).expanduser().exists(): raise Hata("Piper modeli yok: karakterin ses.piper_model alanına .onnx yolunu yaz (references/ses.md)")
    import importlib.util as iu  # modül adı yeni sürümlerde piper_tts, eskilerde piper
    mod = next((x for x in ("piper_tts", "piper") if iu.find_spec(x) and iu.find_spec(x + ".__main__")), None)
    if not mod: raise Hata("Piper kurulu değil (references/kurulum.md)")
    metin = " ".join(metin.split()) + "\n"; a = [sys.executable, "-m", mod, "-m", str(Path(m).expanduser()), "-f", str(cik), "--length-scale", str(1 / float(kart.get("hiz", 1)))]
    if "konusmaci" in kart: a += ["-s", str(kart["konusmaci"])]
    r = subprocess.run(a, input=metin, text=True, capture_output=True, encoding="utf-8")
    if r.returncode: raise Hata("Piper hatası: " + r.stderr[-600:])


def eleven_iste(yol, govde=None):
    a = os.environ.get("ELEVENLABS_API_KEY")
    if not a: raise Hata("ELEVENLABS_API_KEY ortam değişkeni yok")
    tb = os.environ.get("ELEVEN_TABAN", "https://api.elevenlabs.io")
    if not tb.startswith(("https://api.elevenlabs.io", "http://127.0.0.1:")): raise Hata("Anahtar bu adrese gönderilmez: " + tb)
    q = urllib.request.Request(tb + yol, data=None if govde is None else json.dumps(govde).encode(), headers={"xi-api-key": a, "Content-Type": "application/json"})
    try: return json.load(urllib.request.urlopen(q, timeout=180))
    except urllib.error.HTTPError as e: raise Hata(f"ElevenLabs {e.code}: {e.read()[:300].decode(errors='replace')}")


def eleven(metin, kart, duygu):
    if not kart.get("eleven_id"): raise Hata("karakterin ses.eleven_id alanı boş")
    ay = {"stability": kart.get("kararlilik", .5), "similarity_boost": .8, "style": kart.get("stil", .2), "use_speaker_boost": True, "speed": float(kart.get("hiz", 1))}
    model = kart.get("model", "eleven_multilingual_v2"); d = eleven_iste(f"/v1/text-to-speech/{kart['eleven_id']}/with-timestamps?output_format=mp3_44100_128", {"text": (f"[{duygu}] " if duygu and model == "eleven_v3" else "") + metin, "model_id": model, "voice_settings": ay, "seed": 1234})
    return base64.b64decode(d["audio_base64"]), harf_zamani(d.get("alignment"))


def harf_zamani(h):  # ElevenLabs hizası -> [[harf, bas, son], ...]; [duygu] etiketi ve noktalama atılır
    L, et = [], False
    for c, a, b in zip(*(((h or {}).get(k) or []) for k in ("characters", "character_start_times_seconds", "character_end_times_seconds"))):
        if c == "[": et = True
        elif c == "]": et = False
        elif not et and c.isalnum(): L.append([kucuk(c) if c.isalpha() else "e", round(float(a), 3), round(float(b), 3)])
    return L or None


def kucuk(m): return m.replace("I", "ı").replace("İ", "i").lower()


SESSIZ = {"f": (.16, .2), "v": (.16, .2), "s": (.14, .1), "z": (.14, .1), "ş": (.2, .7), "ç": (.2, .6), "c": (.2, .5), "j": (.2, .6), "y": (.25, .1), "h": (.35, .2), "ğ": (.35, .3)}


def harften_agiz(H, kare, fps, zarf=None):  # her karede o an (ve hemen sonra) söylenen harfin ağzı
    G = [[h, a, H[i + 1][1] if i + 1 < len(H) and H[i + 1][1] - b < .14 else b] for i, (h, a, b) in enumerate(H)]  # harfler arası minik boşlukta ağız kapanmaz
    kap = {min(kare - 1, max(0, round((a + min(b, a + .09)) / 2 * fps - .5))) for h, a, b in G if h in "mbp"}; L = []  # dudak harfi bir kareden kısa olsa da kapanır
    for n in range(kare):
        t = (n + .5) / fps + .02; x = next((h for h, a, b in G if a <= t < b), None)
        if n in kap: q, hiz = (0., .2), 1.
        elif x is None: q, hiz = (0., 0.), .6
        elif x in "mbp": q, hiz = (0., .2), 1.
        elif x in UNLU: q, hiz = (UNLU[x][2] * .9, UNLU[x][3]), .68
        else: q, hiz = SESSIZ.get(x, (.22, .2)), .7
        if zarf is not None:  # açıklık sesin şiddetini izler, sessizlikte kapanır
            g = float(zarf[n]) if n < len(zarf) else 0.; q, hiz = ((0., q[1]), .8) if g < .07 else ((q[0] * (.4 + .75 * g ** .6), q[1]), hiz)
        o = L[-1] if L else (0., 0.); L.append([round(o[i] + (q[i] - o[i]) * hiz, 3) for i in (0, 1)])
    return L


def bekleyen(B):
    kay = oku(B.yol / "ses" / "sesler.json", {}); L = []
    for s, c in B.cekimler():
        for i, r in enumerate(c.get("replikler", [])):
            a = f"{c['id']}_{i}"; o = replik_ozet(B, r); v = kay.get(a)
            if not v or v["ozet"] != o or not (B.kok / v["dosya"]).exists(): L.append((a, r, o))
    return L


def seslendir(B, izin=False):
    motor = B.dizi.get("ses_motoru", "taslak"); kl = B.klas("ses"); kay = oku(kl / "sesler.json", {}); L = bekleyen(B)
    if motor == "elevenlabs" and L and not izin: raise Hata("ElevenLabs kredi harcar: önce 'teklif --asama ses', kullanıcı onayından sonra 'calistir --asama ses --onay KOD'")
    for a, r, o in L:
        hz = None
        k = ses_karti(B, r["k"]); h = kl / f"{a}_{o[:6]}.wav"; g = kl / f"{a}.gecici.wav"
        if motor == "taslak": wav_yaz(h, taslak(r["metin"], k))
        elif motor == "piper": piper(r["metin"], k, g)
        elif motor == "elevenlabs": g = kl / f"{a}.gecici.mp3"; veri, hz = eleven(r["metin"], k, r.get("duygu")); g.write_bytes(veri)
        elif motor == "kayit":
            b = [p for p in B.klas("kayit").iterdir() if p.stem == a]
            if not b: raise Hata(f"Kayıt bekleniyor: {B.ad}/kayit/{a}.wav  ({r['k']}: {r['metin']})")
            g = b[0]
        else: raise Hata(f"ses_motoru geçersiz: {motor}")
        if motor != "taslak":
            kirp = "" if hz else "silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse,"  # harf zamanı varsa baş kırpılmaz, kayma olmasın
            ff("-i", g, "-af", kirp + "loudnorm=I=-18:TP=-2:LRA=9", "-ar", SR, "-ac", 1, "-c:a", "pcm_s16le", h)
            if motor != "kayit": g.unlink(missing_ok=True)
        x, sr = wav_oku(h); kay[a] = {"dosya": h.relative_to(B.kok).as_posix(), "sure": round(len(x) / sr, 3), "ozet": o, "motor": motor, **({"harf": hz} if hz else {})}; yaz(kl / "sesler.json", kay); print(f"  ses {a}: {r['k']} {kay[a]['sure']:.1f} sn")
    return len(L)


def agiz(B, zc):  # kare başına [açıklık, yuvarlaklık]: gerçek ses zarfı + harf sırası
    A = {}
    for r in zc["replikler"]:
        if r["k"] == "anlatici": continue
        if r.get("harf"):
            x, sr = wav_oku(B.kok / r["dosya"]); ad = sr / B.fps; n = int(len(x) / ad) + 3; e = np.array([np.sqrt(np.mean(x[int(i * ad):int((i + 1) * ad)] ** 2)) if int(i * ad) < len(x) else 0 for i in range(n)]); e = np.clip(e / (np.percentile(e, 92) + 1e-6), 0, 1)
            d = A.setdefault(r["k"], [[0, 0]] * zc["kare"]); b = round(r["bas"] * B.fps)
            for i, v in enumerate(harften_agiz(r["harf"], n, B.fps, e)):
                if 0 <= b + i < len(d): d[b + i] = v
            continue
        x, sr = wav_oku(B.kok / r["dosya"]); ad = sr / B.fps; n = int(len(x) / ad) + 1; e = np.array([np.sqrt(np.mean(x[int(i * ad):int((i + 1) * ad)] ** 2) + 1e-12) if int(i * ad) < len(x) else 0 for i in range(n)]); e = np.clip(e / (np.percentile(e, 92) + 1e-6), 0, 1); top = np.cumsum(e) / (e.sum() + 1e-6); m = [h for h in r["metin"].lower().replace("i̇", "i") if h.isalpha()] or ["a"]
        d = A.setdefault(r["k"], [[0, 0]] * zc["kare"]); b = round(r["bas"] * B.fps); once = [0, 0]
        for i in range(n):
            h = m[min(len(m) - 1, int(top[i] * len(m)))]; u = UNLU.get(h); o, y = (u[2], u[3]) if u else (.0, .3) if h in "mbp" else (.24, .3); q = [once[0] * .35 + o * e[i] ** .7 * .65 * 1.35, once[1] * .4 + y * .6]
            if e[i] < .09: q = [once[0] * .25, once[1] * .6]
            once = q
            if 0 <= b + i < len(d): d[b + i] = [round(float(q[0]), 3), round(float(q[1]), 3)]
        d[:] = [list(v) for v in d]
    return A


# ---- kodla üretilen ses tasarımı (telifsiz) ----
def _g(n, s): return np.random.default_rng(s).normal(0, 1, n).astype(np.float32)
def _zarf(n, a, b): t = np.arange(n) / SR; return (np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / b)).astype(np.float32)


def ortam(ad, n, s=1):
    if n <= 0 or ad == "yok": return np.zeros(max(n, 0), np.float32)
    t = np.arange(n) / SR; yav = lambda p, q: (.6 + .25 * np.sin(2 * np.pi * t / p + q) + .15 * np.sin(2 * np.pi * t / (p * .37) + q * 2)).astype(np.float32)
    if ad == "ruzgar": return suz(_g(n, s), 120, 620) * yav(11, 1) * .5
    if ad == "yagmur": return suz(_g(n, s), 900, 9000) * .09 + suz(_g(n, s + 1), 200, 900) * .14
    if ad == "ates":
        x = suz(_g(n, s), 80, 420) * .16; r = np.random.default_rng(s)
        for p in r.integers(0, max(1, n - 3000), int(n / SR * 9)): L = min(2400, n - p); x[p:p + L] += _g(L, int(p)) * _zarf(L, .0004, .007) * r.uniform(.1, .5)
        return x
    if ad == "gece":
        x = suz(_g(n, s), 100, 380) * .1; return x + (np.sin(2 * np.pi * 4250 * t) * np.clip(np.sin(2 * np.pi * 17 * t), 0, 1) * (np.sin(2 * np.pi * t / 1.37) > .2) * .018).astype(np.float32)
    if ad == "ic": return suz(_g(n, s), 50, 190) * .22 + (np.sin(2 * np.pi * 50 * t) * .008).astype(np.float32)
    raise Hata(f"ortam geçersiz: {ad} (ruzgar, yagmur, ates, gece, ic, yok)")


def efekt(ad):
    L = lambda s: int(SR * s)
    if ad == "adim": n = L(.16); return suz(_g(n, 3), 70, 900) * _zarf(n, .003, .035) * .9
    if ad == "gum": n = L(1.6); t = np.arange(n) / SR; return (np.sin(2 * np.pi * (38 * t + 9 * (1 - np.exp(-t * 14)))) * _zarf(n, .002, .42) * .9).astype(np.float32) + suz(_g(n, 4), 40, 1400) * _zarf(n, .001, .09) * .8
    if ad == "kapi": n = L(.7); return suz(_g(n, 5), 90, 1500) * _zarf(n, .001, .06) + .5 * np.sin(2 * np.pi * 92 * np.arange(n) / SR).astype(np.float32) * _zarf(n, .002, .14)
    if ad == "gicirti": n = L(1.3); t = np.arange(n) / SR; f = 310 + 90 * np.sin(2 * np.pi * 1.1 * t) + 30 * np.sin(2 * np.pi * 7 * t); return (np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * t / 1.3) * .09).astype(np.float32)
    if ad == "cam": n = L(.9); t = np.arange(n) / SR; return sum((np.sin(2 * np.pi * f * t + f) * np.exp(-t * (7 + i * 2)) * .14).astype(np.float32) for i, f in enumerate((2310, 3170, 4480, 5930, 7040))) + suz(_g(n, 6), 2500, 11000) * _zarf(n, .001, .05) * .7
    if ad == "hirilti":
        n = L(1.9); t = np.arange(n) / SR; f = 66 + 9 * np.sin(2 * np.pi * 1.3 * t) + suz(_g(n, 7), 2, 18) * 30; ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(k * ph) * (1 / (1 + ((k * 68 - 420) / 190) ** 2) + .35 / (1 + ((k * 68 - 1150) / 260) ** 2)) for k in range(1, 30)); return (x * (.6 + .4 * np.sin(2 * np.pi * 27 * t)) * np.sin(np.pi * t / 1.9) ** .7 * .12).astype(np.float32) + suz(_g(n, 8), 300, 1600) * (np.sin(np.pi * t / 1.9) * .14).astype(np.float32)
    if ad == "kalp": n = L(.9); x = np.zeros(n, np.float32); t = np.arange(L(.3)) / SR; v = (np.sin(2 * np.pi * 52 * t) * np.exp(-t * 17)).astype(np.float32); x[:len(v)] += v; x[L(.28):L(.28) + len(v)] += v * .7; return x
    if ad == "telsiz": n = L(.8); t = np.arange(n) / SR; return suz(_g(n, 9), 900, 3600) * .22 * (np.sin(2 * np.pi * 9 * t) > -.5)
    if ad == "gokgurultusu": n = L(4); return suz(_g(n, 10), 28, 260) * _zarf(n, .12, 1.1) * 3
    if ad == "vuruntu": n = L(.5); return suz(_g(n, 11), 60, 420) * _zarf(n, .001, .07) * 1.6
    if ad == "yukselis": n = L(2.4); t = np.arange(n) / SR; return (suz(_g(n, 12), 400, 5000) * (t / 2.4) ** 2.4 * .5).astype(np.float32)
    raise Hata(f"efekt geçersiz: {ad} (adim gum kapi gicirti cam hirilti kalp telsiz gokgurultusu vuruntu yukselis ya da sesler/ altında dosya)")


def muzik(ad, n, s=1):
    if ad == "yok" or n <= 0: return np.zeros(max(n, 0), np.float32)
    T = {"gerilim": (5, [[36, 43, 48, 51], [36, 42, 48, 54], [34, 41, 46, 49], [35, 41, 47, 50]], .5), "huzun": (4.6, [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 55]], .0), "umut": (4.2, [[48, 55, 60, 64], [43, 50, 55, 59], [45, 52, 57, 60], [41, 48, 53, 57]], .0), "aksiyon": (2.4, [[36, 43, 48, 51], [36, 43, 46, 51], [32, 39, 44, 48], [34, 41, 46, 50]], 1.)}
    if ad not in T: raise Hata(f"muzik geçersiz: {ad} (gerilim, huzun, umut, aksiyon, yok)")
    olc, ak, vur = T[ad]; x = np.zeros(n + SR * 8, np.float32); hz = lambda m: 440 * 2 ** ((m - 69) / 12); L = int(olc * SR); r = np.random.default_rng(s)
    for i, p in enumerate(range(0, n, L)):
        A = ak[i % 4]; m = int(L * 1.35); t = np.arange(m) / SR; z = (np.sin(np.pi * np.arange(m) / m) ** .8).astype(np.float32)
        for j, q in enumerate(A):
            f = hz(q)
            for dt in (-.0025, .0025): x[p:p + m] += (sum(np.sin(2 * np.pi * f * (1 + dt) * k * t + j) / k ** 1.9 for k in (1, 2, 3, 4)) * .05).astype(np.float32)[: len(x) - p] * z
        if ad in ("huzun", "umut"):
            for j in range(4):
                if r.random() < .78: q = p + int(L * j / 4); m2 = int(SR * 2.6); t2 = np.arange(m2) / SR; f = hz(A[[3, 2, 3, 1][j]] + 12); x[q:q + m2] += (sum(np.sin(2 * np.pi * f * k * t2) * np.exp(-t2 * (1.3 + k * .8)) / k ** 1.5 for k in (1, 2, 3, 5)) * .075).astype(np.float32)[: len(x) - q]
        if vur:
            for j in range(4 if ad == "aksiyon" else 1): q = p + int(L * j / 4); v = efekt("gum")[: SR] * (.5 if j % 2 == 0 else .3) * vur; x[q:q + len(v)] += v[: len(x) - q]
    return x[:n]


def telsiz_sesi(x):  # dar bant, hafif bozulma ve cızırtı
    y = np.tanh(suz(x, 420, 2700) * 5) * .32; return (y + suz(_g(len(x), 9), 900, 4200) * .012).astype(np.float32)


def adim_anlari(k, kart, sure, toh=0):  # motor/hareket.js adimPlani + konumX ile aynı hesap: tabanın yere bastığı anlar
    x, x2 = float(k.get("x", 0)), float(k["x2"]); o = kart.get("boy", 178) / 178; yol = abs(x2 - x) / o; b = float(k.get("bas", 0)); s = float(k.get("son", sure)); T = max(.01, s - b)
    if abs(x2 - x) < 12: return []
    v = yol / max(.1, s - b); h = kart.get("tur") == "hasta"; kos = v > 210; ileri = (1 if x2 > x else -1) * k.get("yon", 1); yum = bool(k.get("yumusak")); kalk = yum or b > 0; dur = yum or s < sure - .02
    A = min(.55 / T, .4) if b > 0 else 0; C = min(.6 / T, .4) if s < sure - .02 else 0; w = 1 / (1 - A / 2 - C / 2)
    if ileri < 0: kalk, dur = dur, kalk
    sik = lambda a, lo, hi: max(lo, min(hi, a)); a = sik(.4 * v, 84, 124) if kos else sik(24 + .2 * v, 24, 46) if h else sik(33 + .27 * v, 27, 70) * (.72 if ileri < 0 else 1); kay = 0
    if kalk and dur: a = yol / max(1, int(np.ceil(yol / a - .1)))
    elif dur: kay = np.ceil(yol / a + 3) * a - yol
    elif not kalk: kay = (3 + (toh % 7) / 3.5) * a
    son = yol + kay if dur else 1e9; L = []; once = None
    for n in range(int(min(sure, s + .1) * 200)):
        t = n / 200; u = sik((t - b) / T, 0, 1); q = u * u * (3 - 2 * u) if yum else w * u * u / (2 * A) if u < A else 1 - w * (1 - u) ** 2 / (2 * C) if C and u > 1 - C else w * (u - A / 2); S = kay + (q if ileri > 0 else 1 - q) * yol
        i = int(S // a) if kos else 10 ** 6 if dur and S >= son - .05 * a else int(np.floor(S / a + .5))
        if once is not None and i != once: L.append((round(t, 3), kos))
        once = i
    return L


def miks(B, z, cik):
    N = round(z["toplam"] * SR); ses, fx, or_, mz = (np.zeros(N + SR, np.float32) for _ in range(4)); C = {c["id"]: (s, c) for s, c in B.cekimler()}; on = {}; sah = []
    def koy(h, x, t, g=1.):
        a = int(t * SR)
        if a < 0: x = x[-a:]; a = 0
        m = min(len(x), len(h) - a)
        if m > 0: h[a:a + m] += x[:m] * g
    for q in z["cekimler"]:
        s, c = C[q["id"]]
        if not sah or sah[-1][0] is not s: sah.append([s, q["bas"], 0])
        sah[-1][2] = q["bas"] + q["sure"]
        for n, r in enumerate(q["replikler"]):
            x, sr = wav_oku(B.kok / r["dosya"])
            if c["replikler"][n].get("filtre") == "telsiz": x = telsiz_sesi(x)
            koy(ses, x, q["bas"] + r["bas"], 1.0)
        for e in c.get("sesler", []):
            a = e["ad"]
            if "." in a:
                if a not in on: p = B.kok / "sesler" / a; g = B.klas("ses") / "ek.gecici.wav"; ff("-i", p, "-ar", SR, "-ac", 1, "-c:a", "pcm_s16le", g); on[a] = wav_oku(g)[0]; g.unlink()
            elif a not in on: on[a] = efekt(a)
            koy(fx, on[a], q["bas"] + float(e.get("an", 0)), float(e.get("guc", .7)))
        if B.motoru(c) == "yerel" and c.get("olcek", "orta") not in ("yakin", "cok_yakin"):
            for k in c.get("karakterler", []): # yürüyüşle eş zamanlı ayak sesi
                if k.get("x2") is None: continue
                for an, kos in adim_anlari(k, B.kart(k["k"])["cizim"], q["sure"], tohum(k["k"])): koy(fx, on.setdefault("adim", efekt("adim")), q["bas"] + an, .42 if kos else .26)
    for i, (s, a, b) in enumerate(sah):
        for j, o in enumerate(s.get("ortam", ["ic"] if B.dizi["mekanlar"][s["mekan"]]["tip"] in ("ev", "depo") else ["ruzgar"])):
            n = int((b - a + .8) * SR); x = ortam(o, n, i * 7 + j + 1); f = int(.4 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); koy(or_, x, a - .4, .5)
        if s.get("muzik", "yok") != "yok":
            n = int((b - a + 1.2) * SR); x = muzik(s["muzik"], n, i + 1) if "." not in s["muzik"] else None
            if x is None: g = B.klas("ses") / "mz.gecici.wav"; ff("-stream_loop", -1, "-i", B.kok / "sesler" / s["muzik"], "-t", n / SR, "-ar", SR, "-ac", 1, "-c:a", "pcm_s16le", g); x = wav_oku(g)[0].copy(); g.unlink()
            f = min(len(x) // 3, int(1.2 * SR)); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); koy(mz, x, a, float(s.get("muzik_guc", .55)))
    bl = 480; e = np.sqrt(np.add.reduceat(ses ** 2, np.arange(0, len(ses), bl)) / bl); kn = (e > .012).astype(np.float32); cek = np.ones(61) / 61; kn = np.convolve(kn, cek, "same").clip(0, 1); kn = np.minimum(1, kn * 2); duck = np.repeat(1 - .62 * kn, bl)[: len(ses)]
    top = ses * 1.15 + fx * .55 + (or_ + mz) * duck; top = top[:N]; d = int(.018 * SR); gen = (or_ * .5 + mz)[:N] * duck[:N] * .22; yan = np.zeros(N, np.float32); yan[d:] = gen[:-d] if d < N else 0
    st = np.stack([top + yan, top - yan], 1); st /= max(1.0, np.abs(st).max() / .97); g = Path(cik).with_suffix(".ham.wav"); wav_yaz(g, st)
    o = ff("-i", g, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-", sessiz=False); j = json.loads(o[o.rindex("{"):o.rindex("}") + 1])
    ff("-i", g, "-af", f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true", "-ar", SR, "-c:a", "pcm_s16le", cik); g.unlink()
