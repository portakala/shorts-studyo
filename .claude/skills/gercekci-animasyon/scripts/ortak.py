"""Ortak yardımcılar: proje dosyaları, doğrulama, zamanlama. Yalnız standart kitaplık."""
import hashlib, json, os, re, shutil, subprocess, sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
BOYUT = {"16:9": {"720p": (1280, 720), "1080p": (1920, 1080)}, "9:16": {"720p": (720, 1280), "1080p": (1080, 1920)}}
OLCEK = ["cok_genis", "genis", "boy", "orta", "gogus", "yakin", "cok_yakin"]
KAMERA = ["sabit", "it", "cek", "kaydir_sag", "kaydir_sol", "yuksel", "alcal", "hizli_it", "egik", "el", "takip", "sarsinti"]
MEKAN = ["sehir", "orman", "kamp", "otoyol", "ev", "depo"]
SAAT = ["safak", "gunduz", "gunbatimi", "gece"]
GECIS = ["kes", "erit", "karart"]
MOTOR = ["yerel", "resim", "video", "gelen"]
ELDE = ["fener", "levye", "tufek", "telsiz", "fotograf", "konserve"]
ERIT = 0.5


class Hata(Exception):
    pass


def oku(p, yok=None):
    p = Path(p)
    if not p.exists():
        if yok is not None:
            return yok
        raise Hata(f"Dosya yok: {p}")
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise Hata(f"{p} geçerli JSON değil: satır {e.lineno}, {e.msg}")


def yaz(p, v):
    p = Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    g = p.with_name(p.name + ".gecici")
    g.write_text(json.dumps(v, ensure_ascii=False, indent=1), encoding="utf-8"); os.replace(g, p)


def ozet(*v):
    return hashlib.sha256(json.dumps(v, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def tohum(s):
    return int(ozet(s)[:6], 16) % 97


def motor_sozluk(ad):  # poz/ifade adlarını tek kaynaktan, motordan okur
    s = (KOK / "motor" / "karakter.js").read_text(encoding="utf-8")
    b = s[s.index(f"const {ad} = {{"):]; b = b[:b.index("\n};")]
    return re.findall(r"(?:^|[{,])\s*(\w+): \{", b, re.M)


def ff(*a, cwd=None, sessiz=True):
    exe = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if not exe:
        raise Hata("ffmpeg bulunamadı (references/kurulum.md)")
    r = subprocess.run([exe, "-hide_banner", *(["-v", "error"] if sessiz else []), "-y", *map(str, a)], cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        raise Hata("ffmpeg hatası:\n" + r.stderr[-1800:])
    return r.stderr


def sonda(p):
    exe = os.environ.get("FFPROBE") or shutil.which("ffprobe")
    if not exe:
        raise Hata("ffprobe bulunamadı")
    r = subprocess.run([exe, "-v", "error", "-show_streams", "-show_format", "-of", "json", str(p)], capture_output=True, text=True)
    if r.returncode:
        raise Hata(f"Okunamayan medya: {p}")
    return json.loads(r.stdout)


def sure(p):
    return float(sonda(p)["format"]["duration"])


class Bolum:
    """Bir dizi klasörü + bir bölüm."""

    def __init__(self, kok, no):
        self.kok = Path(kok).resolve(); self.dizi = oku(self.kok / "dizi.json"); self.ad = no
        self.yol = self.kok / no; self.b = oku(self.yol / "bolum.json")
        self.oran = self.b.get("oran") or self.dizi.get("oran", "16:9"); self.fps = int(self.dizi.get("fps", 24))
        self.coz = self.dizi.get("cozunurluk", "1080p")

    def oran_sec(self, o):
        if o:
            if o not in BOYUT: raise Hata("oran 16:9 ya da 9:16 olmalı")
            self.oran = o
        return self

    @property
    def wh(self): return BOYUT[self.oran][self.coz]

    @property
    def ek(self): return self.oran.replace(":", "x")

    def klas(self, *a):
        p = self.yol.joinpath(*a); p.mkdir(parents=True, exist_ok=True); return p

    def cekimler(self):
        for s in self.b["sahneler"]:
            for c in s["cekimler"]:
                yield s, c

    def motoru(self, c): return "yerel" if c.get("siyah") else c.get("motor") or self.b.get("motor") or self.dizi.get("motor", "yerel")

    def kart(self, k): return self.dizi["karakterler"][k]

    def zaman(self): return oku(self.yol / "zaman.json")


def dogrula(B):
    """(hatalar, uyarılar) döndürür."""
    H, U = [], []; d, b = B.dizi, B.b
    poz, ifade = motor_sozluk("POZLAR"), motor_sozluk("IFADELER"); idler = set()
    if B.oran not in BOYUT: H.append(f"oran geçersiz: {B.oran}")
    if B.coz not in ("720p", "1080p"): H.append(f"cozunurluk geçersiz: {B.coz}")
    sesler = {}
    for k, v in d.get("karakterler", {}).items():
        if not re.fullmatch(r"[a-z0-9_]+", k): H.append(f"karakter anahtarı '{k}' yalnız a-z 0-9 _ içermeli")
        if not v.get("cizim"): H.append(f"karakter {k}: cizim kartı yok")
        if not v.get("kimlik_en"): U.append(f"karakter {k}: kimlik_en yok (yapay zekâ görseli/videosu için gerekli)")
        if v.get("ses"):
            s = json.dumps(v["ses"], sort_keys=True)
            if s in sesler: U.append(f"{k} ile {sesler[s]} aynı sesi kullanıyor")
            sesler[s] = k
    onceki = None; gorulen = []
    for s in b.get("sahneler", []):
        sid = s.get("id", "?"); m = d.get("mekanlar", {}).get(s.get("mekan"))
        if not m: H.append(f"sahne {sid}: mekân '{s.get('mekan')}' dizi.json'da yok")
        elif m.get("tip") not in MEKAN: H.append(f"mekân {s['mekan']}: tip geçersiz ({', '.join(MEKAN)})")
        if s.get("saat", "gunduz") not in SAAT: H.append(f"sahne {sid}: saat geçersiz")
        if not s.get("cekimler"): H.append(f"sahne {sid}: çekim yok")
        for c in s.get("cekimler", []):
            cid = c.get("id", "?"); yer = f"çekim {cid}"
            if not re.fullmatch(r"[A-Za-z0-9_-]+", cid): H.append(f"{yer}: id geçersiz")
            if cid in idler: H.append(f"{yer}: id tekrar ediyor")
            idler.add(cid)
            for al, izin, v in (("olcek", OLCEK, "orta"), ("kamera", KAMERA, "sabit"), ("gecis", GECIS, "kes")):
                if c.get(al, v) not in izin: H.append(f"{yer}: {al} '{c.get(al)}' geçersiz ({', '.join(izin)})")
            if B.motoru(c) not in MOTOR: H.append(f"{yer}: motor geçersiz ({', '.join(MOTOR)})")
            var = set()
            for k in c.get("karakterler", []):
                a = k.get("k"); var.add(a)
                if a not in d.get("karakterler", {}): H.append(f"{yer}: karakter '{a}' dizi.json'da yok"); continue
                for al, izin in (("poz", poz), ("poz2", poz), ("ifade", ifade), ("ifade2", ifade), ("elde", ELDE)):
                    if k.get(al) and k[al] not in izin: H.append(f"{yer}/{a}: {al} '{k[al]}' geçersiz ({', '.join(izin)})")
                for al in ("cizim", "kiyafet", "sac"):
                    if al in k: H.append(f"{yer}/{a}: '{al}' çekimde değiştirilemez; görünüş kilitlidir (kostüm değişimi için ayrı karakter kartı aç)")
                if k.get("omuz") and k["omuz"] not in ("sol", "sag"): H.append(f"{yer}/{a}: omuz sol ya da sag")
            if c.get("odak") and not set(c["odak"]) <= var: H.append(f"{yer}: odak çekimde olmayan karakteri gösteriyor")
            for r in c.get("replikler", []):
                if r.get("k") != "anlatici" and r.get("k") not in d.get("karakterler", {}): H.append(f"{yer}: replik sahibi '{r.get('k')}' tanımsız")
                if r.get("k") == "anlatici" and not d.get("anlatici", {}).get("ses"): H.append(f"{yer}: dizi.json > anlatici.ses yok")
                if not (r.get("metin") or "").strip(): H.append(f"{yer}: boş replik")
                if re.search(r"\d", r.get("metin", "")): U.append(f"{yer}: replikte rakam var; okunuş için yazıyla yaz")
                if r.get("k") not in var and r.get("k") != "anlatici" and not r.get("dis_ses"): U.append(f"{yer}: {r.get('k')} konuşuyor ama kadrajda değil (bilinçliyse dis_ses: true)")
            if B.motoru(c) in ("resim", "video") and not c.get("aksiyon_en"): H.append(f"{yer}: {B.motoru(c)} motoru için aksiyon_en gerekli")
            imza = (c.get("olcek", "orta"), c.get("kamera", "sabit"), tuple(sorted(x for x in var if x)))
            if imza == onceki and not c.get("yazi"): U.append(f"{yer}: önceki çekimle aynı kadraj; açı/ölçek değiştir")
            onceki = imza; gorulen.append(c.get("olcek", "orta"))
    if not idler: H.append("bölümde çekim yok")
    if len(gorulen) > 9 and len(set(gorulen)) < 4: U.append("çekim ölçeği çeşitliliği düşük (en az 4 farklı ölçek kullan)")
    return H, U


def zamanla(B):
    """Ses sürelerinden çekim sürelerini kesinleştirir; her süre tam kareye yuvarlanır."""
    t = 0.0; cik = []; sesler = oku(B.yol / "ses" / "sesler.json", {})
    for s, c in B.cekimler():
        imlec = float(c.get("ses_basla", .35)); rp = []
        for i, r in enumerate(c.get("replikler", [])):
            v = sesler.get(f"{c['id']}_{i}")
            if not v or v["ozet"] != replik_ozet(B, r): raise Hata(f"{c['id']} repliği seslendirilmemiş ya da metni değişmiş; önce 'ses' adımını çalıştır")
            b = float(r["an"]) if "an" in r else imlec; rp.append({"k": r["k"], "metin": r["metin"], "bas": round(b, 3), "son": round(b + v["sure"], 3), "dosya": v["dosya"], **({"harf": v["harf"]} if v.get("harf") else {})}); imlec = b + v["sure"] + float(r.get("bosluk", .3))
        uz = max(float(c.get("sure", 3)), (imlec + .15) if rp else 0); kare = max(12, round(uz * B.fps)); sn = kare / B.fps
        cik.append({"id": c["id"], "sahne": s["id"], "bas": round(t, 4), "sure": round(sn, 4), "kare": kare, "replikler": rp}); t += sn
    z = {"toplam": round(t, 3), "fps": B.fps, "cekimler": cik}; yaz(B.yol / "zaman.json", z); return z


def ses_karti(B, k):
    return (B.dizi.get("anlatici") if k == "anlatici" else B.kart(k)).get("ses") or {}


def replik_ozet(B, r):
    return ozet(r["metin"], r.get("duygu"), ses_karti(B, r["k"]), B.dizi.get("ses_motoru", "taslak"))[:16]
