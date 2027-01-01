"""Ücretli/uzak üretim: fal.ai kuyruğu ve yerel ComfyUI. Onay, bütçe, kayıt defteri ve yarım işi kurtarma burada."""
import base64, hashlib, json, mimetypes, os, time, urllib.error, urllib.request, uuid
from pathlib import Path
from ortak import *

FAL_KUYRUK = os.environ.get("FAL_KUYRUK", "https://queue.fal.run")
ASAMALAR = ["ses", "referans", "kare", "video", "dudak"]
# alanlar @fal-ai/client 1.11.0 resmî tip tanımlarından alındı (2027-01-01); fiyatlar references/fiyatlar.json
MODELLER = {
    "kling4": dict(uc="kling/v4/reference-to-video", min=3, max=30, ref=10),
    "seedance25": dict(uc="bytedance/seedance-2.5/us/reference-to-video", min=4, max=30, ref=30),
    "seedance20mini": dict(uc="bytedance/seedance-2.0/mini/reference-to-video", min=4, max=15, ref=9, coz="720p"),
    "omni": dict(uc="google/gemini-omni-flash/v1.1/reference-to-video", min=3, max=10, ref=6),
    "pixverse": dict(uc="fal-ai/pixverse/c1/reference-to-video", min=1, max=15, ref=5),
    "wan3": dict(uc="alibaba/wan-3.0/reference-to-video", min=3, max=15, ref=10),
}
KAM_EN = {"sabit": "locked-off static camera", "it": "slow motivated push-in", "cek": "slow pull-back reveal", "kaydir_sag": "smooth lateral track to the right", "kaydir_sol": "smooth lateral track to the left", "yuksel": "crane up", "alcal": "crane down", "hizli_it": "fast punch-in", "egik": "dutch angle, slow creep", "el": "subtle handheld", "takip": "tracking shot following the subject at matching speed", "sarsinti": "violent handheld shake"}
OLC_EN = {"cok_genis": "extreme wide shot", "genis": "wide shot", "boy": "full shot, head to toe", "orta": "medium shot, waist up", "gogus": "medium close-up, chest up", "yakin": "close-up on the face", "cok_yakin": "extreme close-up on the eyes"}
SAAT_EN = {"safak": "dawn", "gunduz": "overcast day", "gunbatimi": "golden-hour sunset", "gece": "night"}


def fiyat(): return oku(KOK / "references" / "fiyatlar.json")


def kimlik(B, k): v = B.kart(k); return f"{v['ad']}: {v['kimlik_en']}"


def istem(B, s, c, video, adlar, kare=None):
    """Sabit sıralı istem. Kimlik metni her çekimde harfi harfine aynıdır; özetlenmez."""
    m = B.dizi["mekanlar"][s["mekan"]]; hep = [x["k"] for x in c.get("karakterler", [])]; ks = list(dict.fromkeys(hep)); L = [f"STYLE: {B.dizi['stil_en']}"]
    L.append(f"CAST ({len(hep)} character{'s' if len(hep) != 1 else ''} in frame, exactly, no extra people):" if ks else "CAST: no people in frame.")
    for k in ks: L.append(f"- {adlar.get(k, '')} {kimlik(B, k).rstrip('.')}. {'Keep face, hair and outfit exactly as in the reference; ignore the reference background.' if hep.count(k) == 1 else f'{hep.count(k)} different people of this kind, same condition and style, varied build, hair and clothes.'}".strip())
    L += [f"LOCATION: {adlar.get('@mekan', '')} {m['tarif_en'].rstrip('.')}. Time: {SAAT_EN[s.get('saat', 'gunduz')]}. Weather: {s.get('hava_en') or 'as described'}.", f"FRAMING: {OLC_EN[c.get('olcek', 'orta')]}, {B.oran} composition."]
    if kare: L.append(f"OPENING FRAME: {kare} is the approved first frame; start exactly from it.")
    if video: L.append(f"CAMERA: {KAM_EN[c.get('kamera', 'sabit')]}, one continuous take, no cuts.")
    L.append(f"ACTION: {c['aksiyon_en']}")
    if video:
        kon = [r["k"] for r in c.get("replikler", []) if r["k"] in ks]
        L.append("PERFORMANCE: " + ("; ".join(f"{B.kart(k)['ad']} speaks with natural mouth movement" for k in dict.fromkeys(kon)) + "; everyone else keeps the mouth closed." if kon else "nobody speaks, mouths closed.")); L.append("AUDIO: no music, no voices.")
    L.append("AVOID: text, subtitles, logos, watermark, extra fingers, identity drift, costume change, photorealism."); return "\n".join(L)


def ref_yol(B, k, ad): return B.kok / "referans" / k / f"{ad}.png"


def referans_isleri(B):
    st = B.dizi["stil_en"]; I = []; kull = {x["k"] for _, c in B.cekimler() for x in c.get("karakterler", [])}; mek = {s["mekan"] for s in B.b["sahneler"]}
    for k in sorted(kull):
        t = kimlik(B, k); on = ref_yol(B, k, "yuz"); son = "Plain seamless cool-grey studio background, even soft light, one single person, no text, no panels."
        I.append(dict(id=f"ref_{k}_yuz", cikti=on, uc="fal-ai/nano-banana-2", girdi=dict(prompt=f"Character design portrait, chest-up, front three-quarter view, neutral expression. {t} {son} STYLE: {st}", aspect_ratio="1:1")))
        for ad, tarif in (("boy", "full body standing straight, front view, arms relaxed, feet visible"), ("profil", "full body, exact side profile view"), ("arka", "full body seen from directly behind")):
            I.append(dict(id=f"ref_{k}_{ad}", cikti=ref_yol(B, k, ad), uc="fal-ai/nano-banana-2/edit", dosya={"image_urls": [on]}, girdi=dict(prompt=f"The exact same character as the reference image: {tarif}. Identical face, hair, outfit and colours. {t} {son} STYLE: {st}", aspect_ratio="3:4")))
    for m in sorted(mek):
        v = B.dizi["mekanlar"][m]; I.append(dict(id=f"ref_mekan_{m}", cikti=ref_yol(B, "mekan_" + m, "plan"), uc="fal-ai/nano-banana-2", girdi=dict(prompt=f"Empty establishing background plate, no people. {v['tarif_en']} No text. STYLE: {st}", aspect_ratio=B.oran)))
    for i in I: i["tur"] = "gorsel"; i["girdi"].update(num_images=1, resolution="1K", output_format="png")
    return I


def kare_isleri(B):
    I = []
    for s, c in B.cekimler():
        if B.motoru(c) not in ("resim", "video") or c.get("yazi") and not c.get("aksiyon_en"): continue
        D, ad = [], {}
        for x in {y["k"]: y for y in reversed(c.get("karakterler", []))}.values(): D += [ref_yol(B, x["k"], "yuz"), ref_yol(B, x["k"], "arka" if x.get("arka") or x.get("omuz") else "boy")]; ad[x["k"]] = f"[reference images {len(D) - 1} and {len(D)}]"
        D.append(ref_yol(B, "mekan_" + s["mekan"], "plan")); ad["@mekan"] = f"[reference image {len(D)}]"
        I.append(dict(id=f"kare_{c['id']}_{B.ek}", tur="gorsel", cikti=B.yol / "kareler" / f"{c['id']}_{B.ek}.png", uc="fal-ai/nano-banana-2/edit", dosya={"image_urls": D}, girdi=dict(prompt="Single finished animation film frame.\n" + istem(B, s, c, False, ad), aspect_ratio=B.oran, num_images=1, resolution="2K" if B.coz == "1080p" else "1K", output_format="png")))
    return I


def video_isleri(B, secili=None):
    I = []; z = {q["id"]: q for q in B.zaman()["cekimler"]}
    for s, c in B.cekimler():
        if B.motoru(c) != "video": continue
        mod = secili or c.get("model") or B.dizi.get("video_modeli", "kling4")
        if mod not in MODELLER: raise Hata(f"video modeli geçersiz: {mod} ({', '.join(MODELLER)})")
        M = MODELLER[mod]; ek = ERIT if c.get("gecis") == "erit" else 0; sn = max(M["min"], int(-(-(z[c["id"]]["sure"] + ek) // 1))); ks = list(dict.fromkeys(x["k"] for x in c.get("karakterler", [])))
        if sn > M["max"]: raise Hata(f"{c['id']}: {sn} sn, {mod} en çok {M['max']} sn üretir; çekimi böl")
        kare = B.yol / "kareler" / f"{c['id']}_{B.ek}.png"; mek = ref_yol(B, "mekan_" + s["mekan"], "plan"); coz = M.get("coz", B.dizi.get("video_cozunurluk", "720p")); D, G = {}, {}
        if mod == "kling4":
            ad = {k: f"@Element{i + 1}" for i, k in enumerate(ks)}; D = {"start_image_url": kare, "image_urls": [mek], "elements": [{"frontal_image_url": ref_yol(B, k, "yuz"), "reference_image_urls": [ref_yol(B, k, a) for a in ("boy", "profil", "arka")]} for k in ks]}; ad["@mekan"] = "@Image1"; p = istem(B, s, c, True, ad); G = dict(duration=sn, resolution=coz, aspect_ratio=B.oran)
            if not ks: D.pop("elements")
            if len(ks) > 7: raise Hata(f"{c['id']}: Kling en çok 7 karakter öğesi alır")
        elif mod == "pixverse":
            ad = {k: f"@{k}" for k in ks}; ad["@mekan"] = "@mekan"; D = {"image_references": [{"image_url": ref_yol(B, k, "boy"), "ref_name": k, "type": "subject"} for k in ks] + [{"image_url": mek, "ref_name": "mekan", "type": "background"}]}; p = istem(B, s, c, True, ad); G = dict(duration=sn, resolution=coz, aspect_ratio=B.oran, generate_audio_switch=False)
            if len(p.encode()) > 2048: raise Hata(f"{c['id']}: PixVerse istemi 2048 bayt sınırını aşıyor ({len(p.encode())}); kimlik/mekân metnini kısalt")
        else:
            F = [kare]; ad = {}; et = {"wan3": "Image "}.get(mod, "@Image")
            for k in ks:  # sığmazsa karakter başına yalnız boy referansı
                if 2 + 2 * len(ks) <= M["ref"]: F += [ref_yol(B, k, "yuz"), ref_yol(B, k, "boy")]; ad[k] = f"{et}{len(F) - 1} and {et}{len(F)}"
                else: F.append(ref_yol(B, k, "boy")); ad[k] = f"{et}{len(F)}"
            F.append(mek); ad["@mekan"] = f"{et}{len(F)}"
            if len(F) > M["ref"]: raise Hata(f"{c['id']}: {mod} en çok {M['ref']} referans alır, {len(F)} gerekiyor; çekimdeki karakteri azalt ya da kling4 seç")
            p = istem(B, s, c, True, ad, et + "1"); D = {"reference_image_urls" if mod == "wan3" else "image_urls": F}; G = dict(aspect_ratio=B.oran, resolution=coz)
            if mod.startswith("seedance"): G.update(duration=str(sn), generate_audio=False)
            elif mod == "wan3": G.update(duration=sn, audio=False, enable_prompt_expansion=False)
            else: G.update(duration=sn)
        G["prompt"] = p; I.append(dict(id=f"video_{c['id']}_{B.ek}", tur="video", cikti=B.yol / "ham" / f"{c['id']}_{B.ek}.mp4", uc=M["uc"], dosya=D, girdi=G, sn=sn, model=mod, coz=coz))
    return I


def dudak_isleri(B):
    I = []; z = {q["id"]: q for q in B.zaman()["cekimler"]}
    for s, c in B.cekimler():
        if B.motoru(c) != "video" or not c.get("dudak"): continue
        q = z[c["id"]]; kon = {r["k"] for r in q["replikler"]} - {"anlatici"}
        if len(kon) != 1: raise Hata(f"{c['id']}: dudak eşleme çekim başına tek konuşan ister ({len(kon)} var)")
        I.append(dict(id=f"dudak_{c['id']}_{B.ek}", tur="dudak", cikti=B.yol / "dudak" / f"{c['id']}_{B.ek}.mp4", uc="fal-ai/sync-lipsync/v3", dosya={"video_url": B.yol / "ham" / f"{c['id']}_{B.ek}.mp4", "audio_url": B.yol / "ses" / f"{c['id']}_tam.wav"}, girdi=dict(sync_mode="cut_off"), sn=q["sure"]))
    return I


def ses_dudak_hazirla(B):
    import numpy as np, ses
    for q in B.zaman()["cekimler"]:
        x = np.zeros(round(q["sure"] * ses.SR), np.float32)
        for r in q["replikler"]:
            if r["k"] != "anlatici": y, _ = ses.wav_oku(B.kok / r["dosya"]); a = int(r["bas"] * ses.SR); m = min(len(y), len(x) - a); x[a:a + m] += y[:m]
        if q["replikler"]: ses.wav_yaz(B.yol / "ses" / f"{q['id']}_tam.wav", x)


def dosyalar(v):
    if isinstance(v, Path): yield v
    elif isinstance(v, dict):
        for x in v.values(): yield from dosyalar(x)
    elif isinstance(v, list):
        for x in v: yield from dosyalar(x)


def is_ozeti(B, i):  # istem + girdi + referans yolları ve (varsa) içerikleri
    D = [[p.relative_to(B.kok).as_posix(), hashlib.sha256(p.read_bytes()).hexdigest()[:16] if p.exists() else None] for p in dosyalar(i.get("dosya", {}))]; return ozet(i["uc"], i["girdi"], D)[:16]


def birim_fiyat(i):
    F = fiyat()
    if i["tur"] == "gorsel": return F["gorsel"]["nano-banana-2"][i["girdi"]["resolution"]]
    if i["tur"] == "dudak": v = F["dudak"]["sync-v3"]["usd_sn"]
    else: v = F["video"][i["model"]].get(i["coz"])
    return None if v is None else v * i["sn"]


def isler(B, asama, model=None):
    if asama == "referans": return referans_isleri(B)
    if asama == "kare": return kare_isleri(B)
    if asama == "video": return video_isleri(B, model)
    if asama == "dudak": ses_dudak_hazirla(B); return dudak_isleri(B)
    raise Hata(f"aşama geçersiz: {asama}")


def teklif(B, asama, model=None, yaz_=True):
    if asama == "ses":
        import ses
        L = ses.bekleyen(B); n = sum(len(r["metin"]) for _, r, _ in L); T = dict(asama="ses", is_sayisi=len(L), karakter=n, usd=0.0, isler=[[a, o] for a, _, o in L], not_="ElevenLabs kredisi (yaklaşık 1 karakter = 1 kredi); abonelik kotasından düşer, dolar bütçesine sayılmaz")
    else:
        L = [i for i in isler(B, asama, model) if not Path(i["cikti"]).exists()]; f = [birim_fiyat(i) for i in L]; bil = [i["id"] for i, x in zip(L, f) if x is None]
        T = dict(asama=asama, model=model, is_sayisi=len(L), usd=round(sum(x or 0 for x in f), 2), fiyati_bilinmeyen=bil, fiyat_tarihi=fiyat()["tarih"], isler=[[i["id"], is_ozeti(B, i), x] for i, x in zip(L, f)], gonderilecek_dosyalar=sorted({p.relative_to(B.kok).as_posix() for i in L for p in dosyalar(i.get("dosya", {}))}))
    T["butce_usd"] = B.dizi.get("butce_usd", 0); T["harcanan_usd"] = round(harcanan(B), 2); T["kod"] = ozet(asama, model, B.ek, T["isler"])[:6].upper()
    if yaz_: yaz(B.yol / "onay" / f"{asama}.json", T)
    return T


def defter(B): return B.kok / "defter.jsonl"
def kayitlar(B): p = defter(B); return [json.loads(x) for x in p.read_text(encoding="utf-8").splitlines() if x.strip()] if p.exists() else []
def not_et(B, **v):
    with open(defter(B), "a", encoding="utf-8") as f: f.write(json.dumps({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), **v}, ensure_ascii=False) + "\n"); f.flush(); os.fsync(f.fileno())
def harcanan(B): return sum(x.get("usd") or 0 for x in kayitlar(B) if x["olay"] == "gonderildi") + sum(x.get("usd") or 0 for x in kayitlar(B) if x["olay"] == "belirsiz")


def iste(url, govde=None, ek=None, zaman=120):
    a = os.environ.get("FAL_KEY")
    if not a: raise Hata("FAL_KEY ortam değişkeni yok")
    if not (url.startswith("https://") and ("." + url.split("/")[2]).endswith(".fal.run") or url.startswith("http://127.0.0.1:")): raise Hata(f"Anahtar bu adrese gönderilmez: {url}")
    q = urllib.request.Request(url, data=None if govde is None else json.dumps(govde).encode(), headers={"Authorization": f"Key {a}", "Content-Type": "application/json", **(ek or {})})
    return json.load(urllib.request.urlopen(q, timeout=zaman))


def veri_uri(v):
    if isinstance(v, Path): return f"data:{mimetypes.guess_type(v.name)[0] or 'application/octet-stream'};base64," + base64.b64encode(v.read_bytes()).decode()
    if isinstance(v, dict): return {k: veri_uri(x) for k, x in v.items()}
    if isinstance(v, list): return [veri_uri(x) for x in v]
    return v


def sonuc_url(r):
    for a in ("video", "image"):
        if isinstance(r.get(a), dict) and r[a].get("url"): return r[a]["url"]
    if r.get("images"): return r["images"][0]["url"]
    raise Hata("yanıtta medya yok: " + json.dumps(r)[:300])


def indir(url, p):
    p = Path(p); p.parent.mkdir(parents=True, exist_ok=True); g = p.with_name(p.stem + ".gecici" + p.suffix)
    if url.startswith("data:"): g.write_bytes(base64.b64decode(url.split(",", 1)[1]))
    else:
        if not url.startswith(("https://", "http://127.0.0.1:")): raise Hata("güvensiz indirme adresi")
        with urllib.request.urlopen(url, timeout=600) as r, open(g, "wb") as f:
            while b := r.read(1 << 20): f.write(b)
    os.replace(g, p)


def fal_is(B, i, usd, tekrar=False, bekle=5):
    oz = is_ozeti(B, i); es = [x for x in kayitlar(B) if x.get("is") == i["id"] and x.get("ozet") == oz]; son = es[-1] if es else None
    eksik = [p for p in dosyalar(i.get("dosya", {})) if not p.exists()]
    if eksik: raise Hata(f"{i['id']}: referans eksik: {eksik[0].relative_to(B.kok)} (önce önceki aşamayı tamamla)")
    acik = [x for x in es if x["olay"] == "gonderildi"]
    if son and son["olay"] == "gonderildi": k = acik[-1]; print(f"  {i['id']}: yarım iş sürdürülüyor, yeniden ücretlenmez")
    elif son and son["olay"] in ("belirsiz", "gonderiliyor") and not tekrar: raise Hata(f"{i['id']}: önceki gönderimin sonucu belirsiz; fal.ai panelinden kontrol et. Gerçekten gitmediyse --tekrar {i['id']}")
    else:
        g = {**i["girdi"], **veri_uri(i.get("dosya", {}))}; not_et(B, olay="gonderiliyor", ozet=oz, **{"is": i["id"]})
        try: r = iste(f"{FAL_KUYRUK}/{i['uc']}", g)
        except urllib.error.HTTPError as e:
            m = e.read()[:400].decode(errors="replace"); not_et(B, olay="reddedildi" if e.code < 500 else "belirsiz", ozet=oz, kod=e.code, usd=usd if e.code >= 500 else 0, **{"is": i["id"]}); raise Hata(f"{i['id']}: fal {e.code}: {m}")
        except (OSError, ValueError) as e: not_et(B, olay="belirsiz", ozet=oz, usd=usd, hata=str(e), **{"is": i["id"]}); raise Hata(f"{i['id']}: gönderim sonucu belirsiz ({e}); otomatik tekrar YAPILMADI")
        k = dict(durum=r["status_url"], sonuc=r["response_url"]); not_et(B, olay="gonderildi", ozet=oz, istek=r["request_id"], usd=usd, **k, **{"is": i["id"]})
    for n in range(720):
        try: d = iste(k["durum"])
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429: raise Hata(f"{i['id']}: durum sorgusu {e.code}")
            d = {}
        except OSError: d = {}
        if d.get("status") == "COMPLETED": break
        time.sleep(bekle)
    else: raise Hata(f"{i['id']}: zaman aşımı; aynı komutu yeniden çalıştır, kaldığı yerden bekler")
    try: r = iste(k["sonuc"])
    except urllib.error.HTTPError as e: not_et(B, olay="basarisiz", ozet=oz, kod=e.code, **{"is": i["id"]}); raise Hata(f"{i['id']}: üretim başarısız {e.code}: {e.read()[:400].decode(errors='replace')}")
    indir(sonuc_url(r), i["cikti"]); not_et(B, olay="tamam", ozet=oz, **{"is": i["id"]}); print(f"  tamam {i['id']}")


def calistir(B, asama, onay, model=None, tekrar=None, saglayici="fal", en_cok=None):
    if saglayici == "comfy": return comfy_calistir(B, asama, model, en_cok)
    T = oku(B.yol / "onay" / f"{asama}.json"); Y = teklif(B, asama, model or T.get("model"), False)
    if onay != T["kod"]: raise Hata("Onay kodu teklif ile uyuşmuyor")
    izinli = {a: b for a, b, *_ in T["isler"]}
    for a, b, *_ in Y["isler"]:
        if izinli.get(a) != b: raise Hata(f"{a}: onaydan sonra içerik değişmiş; yeni teklif çıkar ve yeniden onay al")
    if asama == "ses":
        import ses
        q = ses.eleven_iste("/v1/user/subscription"); kalan = q["character_limit"] - q["character_count"]
        if kalan < Y["karakter"]: raise Hata(f"ElevenLabs kotası yetersiz: kalan {kalan}, gereken {Y['karakter']}")
        return ses.seslendir(B, izin=True)
    if T["fiyati_bilinmeyen"]: raise Hata("Fiyatı doğrulanmamış iş var; references/fiyatlar.json içine güncel fiyatı yaz ve yeni teklif çıkar")
    L = [i for i in isler(B, asama, model or T.get("model")) if not Path(i["cikti"]).exists()][:en_cok]
    for i in L:
        u = birim_fiyat(i); acik = [x for x in kayitlar(B) if x.get("is") == i["id"]]; devam = acik and acik[-1]["olay"] == "gonderildi"; h = harcanan(B)
        if not devam and h + u > float(B.dizi.get("butce_usd", 0)) + 1e-9: raise Hata(f"Bütçe sınırı: harcanan ${h:.2f} + ${u:.2f} > butce_usd ${B.dizi.get('butce_usd', 0)}. Artırmak kullanıcının kararıdır.")
        fal_is(B, i, u, tekrar == i["id"], float(os.environ.get("FAL_BEKLE", 5)))
    return len(L)


# ---- ComfyUI (kendi ekran kartın, ücretsiz) ----
def comfy_calistir(B, asama, model, en_cok):
    """comfy/<asama>.json: API biçiminde dışa aktarılmış iş akışı. Yer tutucular: {{PROMPT}} {{SEED}} {{W}} {{H}} {{FRAMES}} {{FPS}} {{IMAGE1}}.."""
    T = os.environ.get("COMFY_ADRES", "http://127.0.0.1:8188"); s = (B.kok / "comfy" / f"{asama}.json")
    if not s.exists(): raise Hata(f"{s} yok: ComfyUI'den 'Export (API)' ile iş akışını buraya kaydet (references/modeller.md)")
    ham = s.read_text(encoding="utf-8"); L = [i for i in isler(B, asama, model) if not Path(i["cikti"]).exists()][:en_cok]; w, h = BOYUT[B.oran]["720p"]; w, h = (w // 2 // 16 * 16 + 192, h // 2 // 16 * 16 + 112) if asama == "video" else (w, h)
    al = lambda u, d=None, hd=None: urllib.request.urlopen(urllib.request.Request(T + u, data=d, headers=hd or {"Content-Type": "application/json"}), timeout=120)
    for i in L:
        D = list(dosyalar(i.get("dosya", {}))); sn = i.get("sn", 1); m = {"PROMPT": i["girdi"]["prompt"], "SEED": int(ozet(i["id"])[:8], 16), "W": w, "H": h, "FPS": 16, "FRAMES": int(sn * 16) // 4 * 4 + 1}
        for n, p in enumerate(D):
            if not p.exists(): raise Hata(f"{i['id']}: referans eksik {p}")
            if f"{{{{IMAGE{n + 1}}}}}" in ham:
                sn_ = uuid.uuid4().hex; ad = ozet(str(p))[:8] + "_" + p.name; g = (f"--{sn_}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{ad}\"\r\nContent-Type: image/png\r\n\r\n").encode() + p.read_bytes() + f"\r\n--{sn_}\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\ntrue\r\n--{sn_}--\r\n".encode(); m[f"IMAGE{n + 1}"] = json.load(al("/upload/image", g, {"Content-Type": f"multipart/form-data; boundary={sn_}"}))["name"]
        q = ham
        for a, v in m.items(): q = q.replace(f'"{{{{{a}}}}}"', json.dumps(v, ensure_ascii=False))
        if "{{" in q: raise Hata(f"{i['id']}: iş akışında doldurulamayan yer tutucu var: {q[q.index('{{'):][:20]}")
        pid = json.load(al("/prompt", json.dumps({"prompt": json.loads(q)}).encode()))["prompt_id"]
        while True:
            r = json.load(al(f"/history/{pid}")).get(pid)
            if r and r.get("status", {}).get("status_str") == "error": raise Hata(f"{i['id']}: ComfyUI hatası: {json.dumps(r['status'])[-500:]}")
            if r and r.get("outputs"): break
            time.sleep(float(os.environ.get("FAL_BEKLE", 3)))
        from urllib.parse import urlencode
        uz = (".mp4", ".webm", ".mov") if asama == "video" else (".png", ".jpg", ".webp"); cik = [f for o in r["outputs"].values() for v in o.values() if isinstance(v, list) for f in v if isinstance(f, dict) and str(f.get("filename", "")).lower().endswith(uz)]
        if not cik: raise Hata(f"{i['id']}: ComfyUI çıktısında {uz} yok")
        p = Path(i["cikti"]); p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(al("/view?" + urlencode({k: cik[-1].get(k, "") for k in ("filename", "subfolder", "type")})).read()); print("  tamam", i["id"])
    return len(L)
