"""Yerel çizim, storyboard, kurgu, altyazı, kalite denetimi."""
import json, os, re, shutil, subprocess, tempfile
from pathlib import Path
import ses
from ortak import *


SURU = [dict(cinsiyet="k", boy=163, sac="#6b5a48", sacTipi="uzun", ust="kapusonlu", ustRenk="#5b5346"), dict(boy=186, sac="#201c1a", sacTipi="kisa", ust="tisort", ustRenk="#4a4f45", altRenk="#33363b"), dict(boy=170, sacTipi="kel", ust="palto", ustRenk="#4b423c", yapi="iri"), dict(cinsiyet="k", boy=168, sac="#3a2620", sacTipi="at_kuyrugu", ust="gomlek", ustRenk="#77604f"),
        dict(boy=180, sac="#8d887c", sacTipi="kisa", sakal="sakal", ust="yelek", ustRenk="#54493a"), dict(cinsiyet="k", boy=159, sac="#1d1a1c", sacTipi="kut", ust="parka", ustRenk="#434b55"), dict(boy=173, sac="#4a3d30", sacTipi="daginik", ust="kazak", ustRenk="#5f4440", altRenk="#2e2c2b")]


def sahne_isi(B, s, c, q, ek=0, hiz=None):
    w, h = hiz or B.wh; m = B.dizi["mekanlar"][s["mekan"]]; kar = []
    for i, k in enumerate(c.get("karakterler", [])):
        kar.append({**k, "x": k.get("x", 0), "kart": B.kart(k["k"])["cizim"], "tohum": tohum(k["k"] + str(i) if B.kart(k["k"])["cizim"].get("tur") == "hasta" else k["k"])})
    gor = {}
    for i, k in enumerate(kar):  # aynı hastadan birden çok varsa kopya durmasın; ilki kilitli görünümde kalır
        n = gor[k["k"]] = gor.get(k["k"], -1) + 1
        if n and k["kart"].get("tur") == "hasta": kar[i] = {**k, "kart": {**k["kart"], **SURU[(n - 1) % len(SURU)]}, "tohum": (k["tohum"] + n * 7) % 97}
    kare = q["kare"] + round(ek * B.fps); r = dict(id=q["id"], w=w, h=h, fps=B.fps, kare=kare, sure=q["sure"], mekan={"tip": m["tip"], "ad": s["mekan"], "tohum": m.get("tohum", s["mekan"]), "ek": {**m.get("ek", {}), **s.get("ek", {})}}, saat=s.get("saat", "gunduz"), hava=c.get("hava", s.get("hava", "")), olcek=c.get("olcek", "orta"), kamera=c.get("kamera", "sabit"), karakterler=kar, agiz=ses.agiz(B, q), tohum=q["id"], sinemaskop=B.dizi.get("sinemaskop", False))
    for a in ("odak", "kameraGuc", "kameraX", "dx", "dy", "darbe", "simsek", "yazi", "siyah", "onsuz", "acil", "kapan"):
        if a in c: r[a] = c[a]
    return r


def ciz(isler, isci=None):
    if not isler: return
    nod = shutil.which("node")
    if not nod: raise Hata("node bulunamadı (references/kurulum.md)")
    with tempfile.TemporaryDirectory() as t:
        p = Path(t) / "isler.json"; p.write_text(json.dumps(isler, ensure_ascii=False, default=str), encoding="utf-8")
        r = subprocess.run([nod, str(KOK / "motor" / "render.mjs"), str(p), str(isci or max(1, (os.cpu_count() or 2)))])
        if r.returncode: raise Hata("çizim hatası (yukarıdaki iletiye bak)")


def motor_surum(): return ozet(*[(KOK / "motor" / f).read_text(encoding="utf-8") for f in ("temel.js", "karakter.js", "yuz.js", "hareket.js", "mekan.js", "sahne.js")])[:8]


def uygula_gecis(B):  # karart geçişi: önceki çekimin sonu, sonrakinin başı karar
    L = [c for _, c in B.cekimler()]
    for a, b in zip(L, L[1:] + [None]):
        if a.get("gecis") == "karart": a.setdefault("kapan", .6); b is not None and b.setdefault("acil", .6)
    if L: L[0].setdefault("acil", .5); L[-1].setdefault("kapan", .9)


def kaynak(B, c):
    for uz in (".mp4", ".mov", ".webm"):
        for ad in (f"{c['id']}_{B.ek}", c["id"]):
            p = B.yol / "gelen" / (ad + uz)
            if p.exists(): return p
    for kl in ("dudak", "ham"):
        p = B.yol / kl / f"{c['id']}_{B.ek}.mp4"
        if p.exists(): return p
    return None


def resim(B, c):
    for kl in ("gelen", "kareler"):
        for uz in (".png", ".jpg", ".jpeg"):
            p = B.yol / kl / f"{c['id']}_{B.ek}{uz}"
            if p.exists(): return p
    return None


def canlandir(B, sadece=None, isci=None, taslak=False):
    """Her çekimi aynı biçimde (boyut, fps, kare sayısı) klibe çevirir; değişmeyeni yeniden çizmez."""
    uygula_gecis(B); z = zamanla(B); Z = {q["id"]: q for q in z["cekimler"]}; kl = B.klas("klipler", "taslak" if taslak else B.ek); hiz = tuple(v // 2 * 2 for v in (B.wh[0] // 3, B.wh[1] // 3)) if taslak else None
    if taslak: hiz = (640, 360) if B.oran == "16:9" else (360, 640)
    oz = oku(kl / "ozet.json", {}); I, yeni, eksik = [], {}, []
    for s, c in B.cekimler():
        q = Z[c["id"]]; ek = ERIT if c.get("gecis") == "erit" else 0; mot = B.motoru(c); yer = kl / f"{c['id']}.mp4"
        if sadece and c["id"] not in sadece: continue
        if mot in ("video", "gelen") and not taslak:
            k = kaynak(B, c)
            if not k: eksik.append(c["id"]); continue
            o = ozet("v1", k.name, k.stat().st_size, k.stat().st_mtime_ns, q["kare"], ek, B.wh, c.get("acil"), c.get("kapan"))
            if oz.get(c["id"]) != o or not yer.exists(): normal(B, k, yer, q["kare"] + round(ek * B.fps), c, q["sure"]); oz[c["id"]] = o; yaz(kl / "ozet.json", oz)
            continue
        j = sahne_isi(B, s, c, q, ek, hiz)
        if mot == "resim" and not taslak:
            g = resim(B, c)
            if not g: eksik.append(c["id"]); continue
            j["resimDosya"] = str(g); j["_r"] = [g.stat().st_size, g.stat().st_mtime_ns]
        o = ozet(motor_surum(), j)
        if oz.get(c["id"]) == o and yer.exists(): continue
        j["cikti"] = str(yer); j["crf"] = 24 if taslak else 16; I.append(j); yeni[c["id"]] = o; yer.unlink(missing_ok=True)
    if I: print(f"  {len(I)} çekim çiziliyor ({sum(i['kare'] for i in I)} kare)")
    try: ciz(I, isci)
    finally:
        for a, o in yeni.items():
            if (kl / f"{a}.mp4").exists(): oz[a] = o
        yaz(kl / "ozet.json", oz)
    if eksik: raise Hata("Görüntüsü eksik çekimler: " + ", ".join(eksik) + "  (üret, gelen/ klasörüne koy ya da motor: yerel yap)")
    return z


def normal(B, k, c, kare, cek, sn):  # dış klip -> ortak biçim; kısa ise son kare uzatılır
    w, h = B.wh; d = sure(k); fark = kare / B.fps - d
    if fark > 1.0: raise Hata(f"{cek['id']}: klip {d:.1f} sn, gereken {kare / B.fps:.1f} sn; donuk kare oluşmasın diye durdu. Daha uzun üret ya da çekimi böl")
    f = f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h},fps={B.fps},setsar=1,tpad=stop_mode=clone:stop_duration=2"
    if cek.get("acil"): f += f",fade=in:st=0:d={cek['acil']}"
    if cek.get("kapan"): f += f",fade=out:st={sn - cek['kapan']:.3f}:d={cek['kapan']}"
    ff("-i", k, "-an", "-vf", f, "-frames:v", kare, "-c:v", "libx264", "-preset", "medium", "-crf", 16, "-pix_fmt", "yuv420p", "-video_track_timescale", 90000, c)


def altyazi(B, z, srt, ass):
    w, h = B.wh; dik = h > w; R = min(w, h) / 1080; en = 30 if dik else 46; yz = lambda t, a=False: (f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}" if a else f"{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{int(t % 60):02d},{int(round(t % 1 * 1000)) % 1000:03d}")
    S, A = [], []; b = round((54 if dik else 48) * R)
    for q in z["cekimler"]:
        for r in q["replikler"]:
            soz, par, cur = r["metin"].split(), [], ""
            for x in soz:
                if len(cur) + len(x) + 1 > en * 2: par.append(cur); cur = x
                else: cur = (cur + " " + x).strip()
            par.append(cur); n = sum(map(len, par)); t = q["bas"] + r["bas"]; L = r["son"] - r["bas"]
            for p in par:
                u = t + L * len(p) / n; son = u + (.15 if p is par[-1] else 0); g = p
                if len(p) > en: o = min((i for i, h_ in enumerate(p) if h_ == " "), key=lambda i: abs(i - len(p) / 2) - (9 if p[i - 1] in ".,!?…;:" else 0)); g = p[:o] + "\n" + p[o + 1:]
                S.append(f"{len(S) + 1}\n{yz(t)} --> {yz(son)}\n{g}\n"); A.append(f"Dialogue: 0,{yz(t, 1)},{yz(son, 1)},{'Anlatici' if r['k'] == 'anlatici' else 'Alt'},,0,0,0,,{{\\fad(80,80)}}{g.replace(chr(10), chr(92) + 'N')}"); t = u
    Path(srt).write_text("\n".join(S), encoding="utf-8"); mv = round((330 if dik else 92 if B.dizi.get("sinemaskop") else 58) * R)
    st = lambda ad, it: f"Style: {ad},Inter,{b},&H00EAF2F6,&H00FFFFFF,&H00100C0A,&H96000000,-1,{it},0,0,100,100,0,0,1,{3.2 * R:.1f},{1.6 * R:.1f},2,{round(70 * R)},{round(70 * R)},{mv},1"
    Path(ass).write_text(f"[Script Info]\nScriptType: v4.00+\nPlayResX: {w}\nPlayResY: {h}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\n{st('Alt', 0)}\n{st('Anlatici', -1)}\n\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n" + "\n".join(A) + "\n", encoding="utf-8")


def birlestir(B, yazili=True, taslak=False, isci=None):
    z = canlandir(B, taslak=taslak, isci=isci); kl = B.klas("klipler", "taslak" if taslak else B.ek); ck = B.klas("cikti"); L = [c for _, c in B.cekimler()]; Z = {q["id"]: q for q in z["cekimler"]}; liste = []; on = None
    for c in L:
        k = kl / f"{c['id']}.mp4"; n = Z[c["id"]]["kare"]; y = kl / f"{c['id']}.kurgu.mp4"; ort = ["-an", "-c:v", "libx264", "-preset", "veryfast" if taslak else "fast", "-crf", 24 if taslak else 17, "-pix_fmt", "yuv420p", "-video_track_timescale", 90000, "-frames:v", n]
        if on: # önceki çekimin kuyruğu bu çekimin başında erir; toplam süre değişmez
            a, m = on; ff("-i", a, "-i", k, "-filter_complex", f"[0:v]trim=start_frame={m},setpts=PTS-STARTPTS,fps={B.fps},settb=1/{B.fps * 100}[a];[1:v]setpts=PTS-STARTPTS,fps={B.fps},settb=1/{B.fps * 100}[b];[a]format=yuva420p,fade=out:st=0:d={ERIT}:alpha=1[a2];[b][a2]overlay=eof_action=pass:format=auto,fps={B.fps}", *ort, y); liste.append(y)
        elif c.get("gecis") == "erit": ff("-i", k, *ort, y); liste.append(y)
        else: liste.append(k)
        on = (k, n) if c.get("gecis") == "erit" else None
    ad = f"{B.ad}_{B.ek}" + ("_taslak" if taslak else ""); tx = kl / "liste.txt"; tx.write_text("".join(f"file '{p.name}'\n" for p in liste), encoding="utf-8"); ses.miks(B, z, kl / "miks.wav"); srt = ck / f"{ad}.srt"; altyazi(B, z, srt, kl / "alt.ass"); son = ck / f"{ad}.mp4"
    v = ["-vf", "ass=alt.ass", "-c:v", "libx264", "-preset", "veryfast" if taslak else "fast", "-crf", 24 if taslak else 19, "-pix_fmt", "yuv420p"] if yazili else ["-c:v", "copy"]
    ff("-f", "concat", "-safe", 0, "-i", "liste.txt", "-i", "miks.wav", "-map", "0:v", "-map", "1:a", *v, "-r", B.fps, "-c:a", "aac", "-b:a", "192k", "-t", z["toplam"], "-metadata:s:a:0", "language=tur", "-movflags", "+faststart", str(son.resolve()), cwd=kl); return son, srt


def kareler_isi(B, secim, yer, boy=None):
    uygula_gecis(B); z = zamanla(B); Z = {q["id"]: q for q in z["cekimler"]}; I, P = [], []; yer.mkdir(parents=True, exist_ok=True)
    for s, c in B.cekimler():
        if secim and c["id"] not in secim: continue
        q = Z[c["id"]]; j = sahne_isi(B, s, c, q, 0, boy); N = q["kare"]; kn = [int(N * u) for u in ((.15, .5, .85) if secim else (.55,))]
        j["kareler"] = [[n, str(yer / f"{c['id']}_{i}.jpg")] for i, n in enumerate(kn)]; P += [(c, s, q, yer / f"{c['id']}_{i}.jpg") for i in range(len(kn))]; I.append(j)
    ciz(I); return P


def storyboard(B, secim=None):
    from PIL import Image, ImageDraw, ImageFont
    dik = B.oran == "9:16"; w, h = (270, 480) if dik else (480, 270); yer = B.klas("storyboard", B.ek); P = kareler_isi(B, secim, yer, (w * 2, h * 2)); kol = 6 if dik else 4; fo = None
    for f in ("Inter-SemiBold.otf", "DejaVuSans.ttf", "arial.ttf", "Arial.ttf"):
        try: fo = ImageFont.truetype(f, 15); break
        except OSError: pass
    fo = fo or ImageFont.load_default(); cik = []
    for sy in range(0, len(P), kol * 5):
        G = P[sy:sy + kol * 5]; st = -(-len(G) // kol); im = Image.new("RGB", (kol * (w + 12) + 12, st * (h + 58) + 12), "#17181b"); d = ImageDraw.Draw(im)
        for i, (c, s, q, p) in enumerate(G):
            x, y = 12 + i % kol * (w + 12), 12 + i // kol * (h + 58); im.paste(Image.open(p).resize((w, h)), (x, y)); d.text((x, y + h + 4), f"{c['id']}  {q['sure']:.1f}s  {c.get('olcek', 'orta')}/{c.get('kamera', 'sabit')}  [{B.motoru(c)}]", fill="#e8c48a", font=fo); r = c.get("replikler", []); d.text((x, y + h + 24), (f"{r[0]['k']}: {r[0]['metin']}" if r else c.get("not", ""))[: w // 9], fill="#c9ccd1", font=fo)
        o = B.klas("storyboard") / f"storyboard_{B.ek}{'_secim' if secim else ''}_{sy // (kol * 5) + 1}.jpg"; im.save(o, quality=88); cik.append(o)
    return cik


def karakter_karti(B):
    """Her karakter için ölçek/ifade/arka görünüm kartı (kilit belgesi)."""
    from PIL import Image
    yer = B.kok / "referans" / "yerel"; yer.mkdir(parents=True, exist_ok=True); I = []; m = {"tip": "depo", "ad": "kart", "tohum": "kart", "ek": {}}; K = []
    for k, v in B.dizi["karakterler"].items():
        G = [("boy", "notr", 0), ("boy", "notr", 1), ("yakin", "notr", 0), ("yakin", "ofke", 0), ("yakin", "korku", 0), ("yakin", "gulumse", 0)]; D = []
        for i, (o, f, a) in enumerate(G): p = yer / f".{k}_{i}.jpg"; D.append(p); I.append(dict(id=f"{k}{i}", w=300, h=400, fps=24, kare=1, sure=4, mekan=m, saat="gunduz", ortam="#f4f4f2", hava="", olcek=o, kamera="sabit", tohum="k", agiz={}, karakterler=[dict(k=k, x=0, ifade=f, arka=bool(a), kart=v["cizim"], tohum=tohum(k))], kareler=[[12, str(p)]]))
        K.append((k, D))
    ciz(I); C = []
    for k, D in K:
        im = Image.new("RGB", (300 * len(D), 400))
        for i, p in enumerate(D): im.paste(Image.open(p), (300 * i, 0)); p.unlink()
        o = yer / f"{k}.jpg"; im.save(o, quality=90); C.append(o)
    return C


def tutarlilik(B):
    """Dış üretim için: referans yüzü, karakterin geçtiği her klibin orta karesiyle yan yana."""
    from PIL import Image
    G = {}
    for s, c in B.cekimler():
        v = kaynak(B, c) if B.motoru(c) in ("video", "gelen") else None; r = resim(B, c) if B.motoru(c) == "resim" else None
        if v: p = B.klas("denetim") / f".{c['id']}.jpg"; ff("-ss", sure(v) / 2, "-i", v, "-frames:v", 1, p); r = p
        if r:
            for k in c.get("karakterler", []): G.setdefault(k["k"], []).append(r)
    C = []
    for k, L in G.items():
        ref = B.kok / "referans" / k / "yuz.png"; R = ([ref] if ref.exists() else []) + L; im = Image.new("RGB", (5 * 384, -(-len(R) // 5) * 384))
        for i, p in enumerate(R): a = Image.open(p).convert("RGB"); a.thumbnail((380, 380)); im.paste(a, (i % 5 * 384, i // 5 * 384))
        o = B.klas("denetim") / f"tutarlilik_{k}_{B.ek}.jpg"; im.save(o, quality=90); C.append(o)
    return C


def kalite(B, f):
    z = B.zaman(); S = sonda(f); v = next(x for x in S["streams"] if x["codec_type"] == "video"); a = [x for x in S["streams"] if x["codec_type"] == "audio"]; d = float(S["format"]["duration"]); R = []
    ek = lambda ad, ok, det: R.append([ad, bool(ok), det]); tas = "_taslak" in Path(f).name
    ek("süre plana eşit", abs(d - z["toplam"]) < .25, f"{d:.2f} / {z['toplam']:.2f} sn"); ek("çözünürlük", tas or (v["width"], v["height"]) == B.wh, f"{v['width']}x{v['height']}"); ek("kare hızı", v["avg_frame_rate"] == f"{B.fps}/1", v["avg_frame_rate"]); ek("ses kanalı", len(a) == 1, f"{len(a)} kanal")
    o = ff("-i", f, "-vf", "blackdetect=d=1.6:pix_th=0.06,freezedetect=n=-62dB:d=2.5", "-af", "ebur128=peak=true,silencedetect=n=-55dB:d=4", "-f", "null", "-", sessiz=False)
    i = re.findall(r"I:\s+(-?[\d.]+) LUFS", o); t = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", o); ek("ses düzeyi -14±1.5 LUFS", i and abs(float(i[-1]) + 14) <= 1.5, (i or ["?"])[-1]); ek("tepe ≤ -1 dB", t and float(t[-1]) <= -.9, (t or ["?"])[-1])
    kara = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", o); kasit = [(q["bas"] - 1.2, q["bas"] + q["sure"] + 1.2) for (_, c), q in zip(B.cekimler(), z["cekimler"]) if c.get("siyah")]; kara = [k for k in kara if not any(x <= float(k[0]) and float(k[1]) <= y for x, y in kasit)]; ek("uzun siyah kare yok", not kara, str(kara[:5])); don = [d_ for d_ in re.findall(r"freeze_start: ([\d.]+)", o) if not any(x <= float(d_) <= y for x, y in kasit)]; ek("donuk görüntü yok", not don, str(don[:5])); ses_ = re.findall(r"silence_start: ([\d.]+)", o); ek("4 sn'den uzun sessizlik yok", not ses_, str(ses_[:5]))
    n = 24; ks = B.klas("denetim") / (Path(f).stem + ".jpg"); ff("-i", f, "-vf", f"fps={n}/{d:.3f},scale={'200' if B.oran == '9:16' else '400'}:-2,tile={'8x3' if B.oran == '9:16' else '4x6'}", "-frames:v", 1, ks); yaz(B.klas("denetim") / (Path(f).stem + ".json"), R); return R, ks
