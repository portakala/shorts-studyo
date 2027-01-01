#!/usr/bin/env python3
"""Animasyon Stüdyosu: hikâyeden bitmiş bölüme tek komut satırı.  python studyo.py -h"""
import argparse, importlib.util, json, os, shutil, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
for a in (sys.stdout, sys.stderr): a.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
from ortak import *


def ortam(_):
    R = []; e = lambda ad, ok, n: R.append((ad, ok, n)); e("Python 3.9+", sys.version_info >= (3, 9), sys.version.split()[0])
    for m in ("numpy", "PIL"): e(m, importlib.util.find_spec(m), "gerekli")
    for m in ("ffmpeg", "ffprobe", "node"): e(m, shutil.which(m), shutil.which(m) or "gerekli")
    if shutil.which("ffmpeg"): s = subprocess.run(["ffmpeg", "-hide_banner", "-filters"], capture_output=True, text=True).stdout; e("ffmpeg altyazı (libass)", " ass " in s, "gerekli"); e("ffmpeg loudnorm", " loudnorm " in s, "gerekli")
    if shutil.which("node"): t = subprocess.run(["node", "-e", "const p=require('playwright');p.chromium.launch(process.env.CHROMIUM_YOLU?{executablePath:process.env.CHROMIUM_YOLU}:{}).then(b=>b.close()).then(()=>console.log('tamam')).catch(e=>{console.log(e.message.split('\\n')[0]);process.exit(1)})"], capture_output=True, text=True, cwd=KOK / "motor"); e("playwright + chromium", t.returncode == 0, (t.stdout or t.stderr).strip().splitlines()[0][:110] if (t.stdout or t.stderr).strip() else "gerekli")
    for ad, ok, n in R: print(("✓" if ok else "✗"), ad, "-", n)
    e2 = lambda ad: print("·", ad, "tanımlı" if os.environ.get(ad) else "tanımlı değil (isteğe bağlı)"); [e2(a) for a in ("FAL_KEY", "ELEVENLABS_API_KEY")]; print("· piper", "kurulu" if importlib.util.find_spec("piper_tts") or importlib.util.find_spec("piper") else "kurulu değil (isteğe bağlı, ücretsiz Türkçe ses)")
    return 0 if all(r[1] for r in R) else 1


def yeni(a):
    k = Path(a.dizi)
    if (k / "dizi.json").exists(): raise Hata(f"{k} zaten var; üzerine yazılmaz")
    yaz(k / "dizi.json", {"ad": a.ad or k.name, "dil": "tr", "oran": a.oran, "cozunurluk": "1080p", "fps": 24, "motor": "yerel", "ses_motoru": "taslak", "butce_usd": 0, "video_modeli": "kling4", "video_cozunurluk": "720p", "sinemaskop": False, "stil_en": "2D animated adult drama, semi-realistic digital painting, soft volumetric shading, no ink outlines, fine hair strands, weathered painted backgrounds, rim light, muted cinematic grade", "anlatici": {"ses": {"perde": 105}}, "karakterler": {}, "mekanlar": {}})
    yaz(k / "b01" / "bolum.json", {"baslik": "", "sahneler": []})
    (k / "hafiza.md").write_text("# Dizi hafızası\n\n## Kesinleşen gerçekler\n\n## Açık sorular\n\n## Karakter durumları (yara, eşya, ilişki)\n\n## Bölüm özetleri\n", encoding="utf-8"); print("Kuruldu:", k)


def komut(a):
    B = Bolum(a.dizi, a.bolum).oran_sec(getattr(a, "oran", None)); H, U = dogrula(B)
    if a.komut == "kontrol" or H:
        for u in U: print("! ", u)
        for h in H: print("✗ ", h)
        n = sum(1 for _ in B.cekimler()); print(f"{n} çekim, {len(H)} hata, {len(U)} uyarı")
        if H: return 1
    if a.komut == "kontrol": return 0
    import montaj, ses, uretici
    sec = a.cekim.split(",") if getattr(a, "cekim", None) else None
    if sec and set(sec) - {c["id"] for _, c in B.cekimler()}: raise Hata("Bilinmeyen çekim: " + a.cekim)
    if a.komut == "ses": n = ses.seslendir(B); z = zamanla(B); print(f"{n} replik seslendirildi; bölüm süresi {z['toplam'] / 60:.1f} dk")
    elif a.komut == "zaman": z = zamanla(B); [print(f"{q['bas']:7.2f} {q['sure']:6.2f}  {q['id']}") for q in z["cekimler"]]; print(f"toplam {z['toplam']:.1f} sn")
    elif a.komut == "karakter": [print(p) for p in montaj.karakter_karti(B)]
    elif a.komut == "storyboard": [print(p) for p in montaj.storyboard(B, sec)]
    elif a.komut == "canlandir": montaj.canlandir(B, sec, a.isci); print("klipler hazır")
    elif a.komut == "montaj": f, s = montaj.birlestir(B, not a.yazisiz, a.taslak, a.isci); print(f); print(s)
    elif a.komut == "kalite":
        f = Path(a.dosya) if a.dosya else B.yol / "cikti" / f"{B.ad}_{B.ek}.mp4"; zamanla(B); R, k = montaj.kalite(B, f); [print("✓" if o else "✗", ad, "-", d) for ad, o, d in R]; print("kontrol karesi:", k); return 0 if all(r[1] for r in R) else 1
    elif a.komut == "tutarlilik": [print(p) for p in montaj.tutarlilik(B)] or print("denetlenecek dış görüntü yok")
    elif a.komut == "teklif": zamanla(B) if a.asama in ("video", "dudak") else None; T = uretici.teklif(B, a.asama, a.model); print(json.dumps({k: v for k, v in T.items() if k != "isler"}, ensure_ascii=False, indent=1)); print("\nKullanıcıya iş sayısını, tutarı ve gönderilecek dosyaları göster. Açık onay gelmeden 'calistir' KULLANMA.")
    elif a.komut == "calistir":
        if a.saglayici == "fal" and not a.onay: raise Hata("--onay KOD gerekli (teklif çıktısındaki kod, kullanıcı onayından sonra)")
        n = uretici.calistir(B, a.asama, a.onay, a.model, a.tekrar, a.saglayici, a.en_cok); a.asama == "ses" and zamanla(B); print(f"{n} iş işlendi; toplam harcama ${uretici.harcanan(B):.2f}")
    elif a.komut == "istemler":  # aboneliklerle elle üretim için
        zamanla(B); Y = B.klas("istemler")
        for asama in ("referans", "kare", "video"):
            L = uretici.isler(B, asama, a.model if asama == "video" else None)
            if L: (Y / f"{asama}.md").write_text("\n\n".join(f"## {i['id']}\nKaydet: `{('gelen/' + Path(i['cikti']).name) if asama != 'referans' else Path(i['cikti']).relative_to(B.kok).as_posix()}`\nEkle: {', '.join(p.relative_to(B.kok).as_posix() for p in uretici.dosyalar(i.get('dosya', {}))) or '-'}\n\n```\n{i['girdi']['prompt']}\n```" for i in L), encoding="utf-8"); print(Y / f"{asama}.md")
    elif a.komut == "durum":
        n = list(B.cekimler()); print(f"{B.dizi['ad']} / {B.ad}: {B.b.get('baslik', '')}"); print("seslendirilmemiş replik:", len(ses.bekleyen(B)))
        for m in MOTOR: k = [c for _, c in n if B.motoru(c) == m]; k and print(f"{m}: {len(k)} çekim, eksik görüntü: {sum(1 for c in k if (m in ('video', 'gelen') and not montaj.kaynak(B, c)) or (m == 'resim' and not montaj.resim(B, c)))}")
        print("çıktılar:", [p.name for p in (B.yol / "cikti").glob("*.mp4")]); print(f"harcama ${uretici.harcanan(B):.2f} / bütçe ${B.dizi.get('butce_usd', 0)}")
    return 0


def main():
    p = argparse.ArgumentParser(description=__doc__); s = p.add_subparsers(dest="komut", required=True); s.add_parser("ortam", help="gerekli programları denetle")
    y = s.add_parser("yeni", help="boş dizi klasörü kur"); y.add_argument("dizi"); y.add_argument("--ad"); y.add_argument("--oran", default="16:9", choices=list(BOYUT))
    for ad, h in dict(kontrol="senaryo/çekim dosyasını doğrula", ses="seslendir (ücretsiz motorlar)", zaman="çekim sürelerini göster", karakter="kilitli karakter kartlarını çiz", storyboard="her çekimden kare", canlandir="klipleri üret", montaj="bitmiş bölüm", kalite="bitmiş dosyayı denetle", tutarlilik="karakter karşılaştırma sayfası", teklif="ücretli aşama için fiyat ve onay kodu", calistir="onaylı ücretli aşama / ComfyUI", istemler="elle üretim için istem dosyaları", durum="özet").items():
        q = s.add_parser(ad, help=h); q.add_argument("dizi"); q.add_argument("bolum"); q.add_argument("--oran", choices=list(BOYUT))
        if ad in ("storyboard", "canlandir"): q.add_argument("--cekim", help="virgülle çekim id'leri")
        if ad in ("canlandir", "montaj"): q.add_argument("--isci", type=int)
        if ad == "montaj": q.add_argument("--yazisiz", action="store_true"); q.add_argument("--taslak", action="store_true", help="360p hızlı önizleme (dış motorlar da yerel çizilir)")
        if ad == "kalite": q.add_argument("--dosya")
        if ad in ("teklif", "calistir"): q.add_argument("--asama", required=True, choices=["ses", "referans", "kare", "video", "dudak"])
        if ad in ("teklif", "calistir", "istemler"): q.add_argument("--model")
        if ad == "calistir": q.add_argument("--onay"); q.add_argument("--tekrar"); q.add_argument("--saglayici", default="fal", choices=["fal", "comfy"]); q.add_argument("--en-cok", type=int, dest="en_cok")
    a = p.parse_args()
    try: sys.exit({"ortam": ortam, "yeni": yeni}.get(a.komut, komut)(a) or 0)
    except Hata as e: print("HATA:", e, file=sys.stderr); sys.exit(1)


if __name__ == "__main__": main()
