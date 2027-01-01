"""python -m unittest discover tests   |  Gerçek servise bağlanmaz: fal, ElevenLabs ve ComfyUI bu dosyadaki sahte sunucudur."""
import base64, copy, io, json, os, re, shutil, subprocess, sys, tempfile, threading, unittest
from contextlib import redirect_stdout
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
KOK = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(KOK / "scripts"))
from ortak import *
import montaj, ses, uretici
ORNEK = KOK / "ornek" / "sonukler"; GIZLI = "sahte-anahtar-123"


class Sahte(BaseHTTPRequestHandler):
    gonderi, bozuk, kota, medya, dus, hiza = [], None, 10000, {}, False, False

    def log_message(self, *a): pass
    def ver(self, v, kod=200, tip="application/json"):
        b = v if isinstance(v, bytes) else json.dumps(v).encode(); self.send_response(kod); self.send_header("Content-Type", tip); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_POST(self):
        g = self.rfile.read(int(self.headers["Content-Length"])); T = f"http://127.0.0.1:{self.server.server_port}"; S = Sahte
        if self.path == "/upload/image": return self.ver({"name": "yuklenen.png"})
        if self.path == "/prompt": S.gonderi.append(("comfy", json.loads(g))); return self.ver({"prompt_id": "p1"})
        if self.path.startswith("/v1/text-to-speech/"): S.gonderi.append(("eleven", json.loads(g))); m = json.loads(g)["text"]; return self.ver({"audio_base64": base64.b64encode(S.medya["ses"]).decode(), **({"alignment": {"characters": list(m), "character_start_times_seconds": [i * .9 / len(m) for i in range(len(m))], "character_end_times_seconds": [(i + 1) * .9 / len(m) for i in range(len(m))]}} if S.hiza else {})})
        assert self.headers["Authorization"] == "Key " + GIZLI; S.gonderi.append((self.path, json.loads(g)))
        if S.bozuk: return self.ver({"detail": "hata"}, S.bozuk)
        n = len(S.gonderi); tur = "video" if "video" in self.path else "resim"; self.ver({"request_id": f"r{n}", "status_url": f"{T}/durum/{tur}", "response_url": f"{T}/sonuc/{tur}"})

    def do_GET(self):
        S, T, p = Sahte, f"http://127.0.0.1:{self.server.server_port}", self.path
        if p == "/v1/user/subscription": return self.ver({"character_limit": S.kota, "character_count": 0})
        if p.startswith("/durum/"): return self.ver({}, 404) if S.dus else self.ver({"status": "COMPLETED"})
        if p == "/sonuc/video": return self.ver({"video": {"url": T + "/medya/video"}})
        if p == "/sonuc/resim": return self.ver({"images": [{"url": T + "/medya/resim"}]})
        if p.startswith("/medya/"): return self.ver(S.medya[p.split("/")[-1]], tip="application/octet-stream")
        if p.startswith("/history/"): return self.ver({"p1": {"outputs": {"9": {"images": [{"filename": "a.png", "subfolder": "", "type": "output"}]}}}})
        if p.startswith("/view"): return self.ver(S.medya["resim"])
        self.ver({}, 404)


def sessizce(f, *a, **k):
    with redirect_stdout(io.StringIO()): return f(*a, **k)


class Temel(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.t = Path(tempfile.mkdtemp()); m = {}
        for ad, a in dict(resim=["-f", "lavfi", "-i", "testsrc2=s=640x360", "-frames:v", 1, cls.t / "m.png"], video=["-f", "lavfi", "-i", "testsrc2=s=640x360:r=30:d=6", "-pix_fmt", "yuv420p", cls.t / "m.mp4"], ses=["-f", "lavfi", "-i", "sine=300:d=1", cls.t / "m.mp3"]).items(): ff(*a); m[ad] = Path(a[-1]).read_bytes()
        Sahte.medya = m; cls.s = ThreadingHTTPServer(("127.0.0.1", 0), Sahte); threading.Thread(target=cls.s.serve_forever, daemon=True).start(); T = f"http://127.0.0.1:{cls.s.server_port}"
        os.environ.update(FAL_KEY=GIZLI, ELEVENLABS_API_KEY=GIZLI, ELEVEN_TABAN=T, COMFY_ADRES=T, FAL_BEKLE="0"); uretici.FAL_KUYRUK = T

    @classmethod
    def tearDownClass(cls): cls.s.shutdown(); cls.s.server_close(); shutil.rmtree(cls.t)

    def setUp(self):
        Sahte.gonderi, Sahte.bozuk, Sahte.kota, Sahte.dus, Sahte.hiza = [], None, 10000, False, False; self.d = self.t / self.id().split(".")[-1]; (self.d / "b01").mkdir(parents=True)
        dz = oku(ORNEK / "dizi.json"); b = oku(ORNEK / "b01" / "bolum.json"); dz["cozunurluk"] = "720p"; s = b["sahneler"][0]; C = {c["id"]: c for c in s["cekimler"]}; s["cekimler"] = [C["1c"], C["1e"]]; C["1c"]["gecis"] = "erit"; b["sahneler"] = [s]; self.dz, self.b = dz, b; self.kaydet()

    def kaydet(self): yaz(self.d / "dizi.json", self.dz); yaz(self.d / "b01" / "bolum.json", self.b); self.B = Bolum(self.d, "b01"); return self.B
    def hazir(self, motor="video", butce=100.): self.dz.update(motor=motor, butce_usd=butce); B = self.kaydet(); sessizce(ses.seslendir, B); zamanla(B); return B
    def onayla(self, B, a): return sessizce(uretici.calistir, B, a, uretici.teklif(B, a)["kod"])


class Dogrulama(Temel):
    def test_hareket_ayak_kaymaz_eklem_sicramaz(self):
        o = json.loads(subprocess.run(["node", str(KOK / "tests" / "hareket_olc.mjs"), "--json"], capture_output=True, text=True, check=True).stdout)
        for ad, v in o.items(): self.assertLess(v["kayma"], 1.5, ad); self.assertLess(v["bilek"], 10, ad); self.assertLess(v["kalca"], 3, ad); self.assertLess(v["acik"], .1, ad)
        for ad, k in dict(yurume=dict(x=0, x2=330), kalk_dur=dict(x=0, x2=260, bas=.8, son=3.4), yumusak=dict(x=0, x2=260, yumusak=True)).items():  # ayak sesi görüntüdeki basışla aynı anda
            js = [float(t) for t in o[ad]["inis"].split()]; py = [t for t, _ in ses.adim_anlari(k, {"boy": 178}, 4, 12)]; self.assertGreater(len(js), 3); self.assertTrue(all(min(abs(a - b) for b in py) < .04 for a in js), (ad, js, py))

    def test_harf_zamanli_dudak(self):
        h = ses.harf_zamani({"characters": list("[öfke] Ama!"), "character_start_times_seconds": [i * .1 for i in range(11)], "character_end_times_seconds": [(i + 1) * .1 for i in range(11)]})
        self.assertEqual([x[0] for x in h], ["a", "m", "a"]); self.assertEqual(h[0][1], .7)
        a = ses.harften_agiz([["a", 0, .2], ["m", .2, .4], ["o", .4, .6]], 24, 24)
        self.assertGreater(a[3][0], .6); self.assertLess(a[7][0], .05); self.assertGreater(a[12][1], .6); self.assertLess(a[23][0], .05); self.assertIsNone(ses.harf_zamani(None)); self.assertEqual(ses.kucuk("IŞIK İNCİ"), "ışık inci")

    def test_eleven_hizasi_cekime_ulasir(self):
        Sahte.hiza = True; self.dz["ses_motoru"] = "elevenlabs"
        for k in self.dz["karakterler"].values(): k.setdefault("ses", {})["eleven_id"] = "x"
        self.dz.setdefault("anlatici", {}).setdefault("ses", {})["eleven_id"] = "x"; B = self.kaydet(); sessizce(ses.seslendir, B, True); z = zamanla(B)
        q = next(q for q in z["cekimler"] if any(r["k"] != "anlatici" for r in q["replikler"])); r = next(r for r in q["replikler"] if r["k"] != "anlatici"); self.assertTrue(r["harf"]); self.assertGreater(max(v[0] for v in ses.agiz(B, q)[r["k"]]), .3)

    def test_ornek_temiz(self): self.assertEqual(dogrula(Bolum(ORNEK, "b01")), ([], []))
    def test_hatalar_yakalanir(self):
        c = self.b["sahneler"][0]["cekimler"][0]; c["olcek"] = "yok"; c["karakterler"][0]["poz"] = "ucan"; c["replikler"][0]["k"] = "kimse"; H, _ = dogrula(self.kaydet()); self.assertGreaterEqual(len(H), 3, H)
    def test_kilitli_kart_sahnede_degismez(self):
        self.b["sahneler"][0]["cekimler"][0]["karakterler"][0]["kart"] = {"sac": "#fff"}; B = self.hazir("yerel"); s, c = next(B.cekimler()); self.assertEqual(montaj.sahne_isi(B, s, c, B.zaman()["cekimler"][0])["karakterler"][0]["kart"], self.dz["karakterler"]["ada"]["cizim"])


class Onay(Temel):
    def test_onaysiz_yanlis_kod_ve_butce(self):
        B = self.hazir(butce=0); kod = uretici.teklif(B, "referans")["kod"]
        with self.assertRaisesRegex(Hata, "uyuşmuyor"): uretici.calistir(B, "referans", "YANLIS")
        with self.assertRaisesRegex(Hata, "Bütçe"): uretici.calistir(B, "referans", kod)
        self.assertEqual(Sahte.gonderi, [])
    def test_onaydan_sonra_degisen_is(self):
        B = self.hazir(); kod = uretici.teklif(B, "referans")["kod"]; self.dz["karakterler"]["ada"]["kimlik_en"] += " red hat"; B = self.kaydet()
        with self.assertRaisesRegex(Hata, "değişmiş"): uretici.calistir(B, "referans", kod)
        self.assertEqual(Sahte.gonderi, [])
    def test_fiyatsiz_is_durur(self):
        B = self.hazir()
        for c in self.b["sahneler"][0]["cekimler"]: c["dudak"] = True
        B = self.kaydet(); zamanla(B); T = uretici.teklif(B, "dudak"); self.assertTrue(T["fiyati_bilinmeyen"])
        with self.assertRaisesRegex(Hata, "Fiyatı"): uretici.calistir(B, "dudak", T["kod"])
    def test_eleven_onaysiz_ve_kota(self):
        self.dz["ses_motoru"] = "elevenlabs"
        for k in self.dz["karakterler"].values(): k.setdefault("ses", {})["eleven_id"] = "x"
        B = self.kaydet(); self.assertRaisesRegex(Hata, "kredi", ses.seslendir, B); kod = uretici.teklif(B, "ses")["kod"]; Sahte.kota = 5; self.assertRaisesRegex(Hata, "kotası", uretici.calistir, B, "ses", kod); self.assertEqual(Sahte.gonderi, []); Sahte.kota = 9999
        sessizce(uretici.calistir, B, "ses", kod); self.assertEqual(len(Sahte.gonderi), 2); self.assertEqual(ses.bekleyen(B), [])


class Uretim(Temel):
    def test_bes_asama_ve_kurgu(self):
        B = self.hazir(); n = [self.onayla(B, a) for a in ("referans", "kare", "video")]; self.assertEqual(n, [9, 2, 2]); self.assertEqual(len(Sahte.gonderi), 13)
        v = [g for p, g in Sahte.gonderi if "kling" in p]; self.assertTrue(all(g["start_image_url"].startswith("data:image/png") and len(g["elements"]) == 1 for g in v)); kim = self.dz["karakterler"]["ada"]["kimlik_en"]; self.assertEqual(sum(kim in g["prompt"] for _, g in Sahte.gonderi), 6)
        self.assertEqual(uretici.teklif(B, "video")["is_sayisi"], 0); self.assertNotIn(GIZLI, "".join(p.read_text(errors="ignore") for p in self.d.rglob("*.json*")))
        f, _ = sessizce(montaj.birlestir, B); self.assertAlmostEqual(sure(f), B.zaman()["toplam"], delta=.1); self.assertTrue(montaj.tutarlilik(B))
    def test_belirsiz_gonderim_tekrarlanmaz(self):
        B = self.hazir(); kod = uretici.teklif(B, "referans")["kod"]; Sahte.bozuk = 503; self.assertRaises(Hata, sessizce, uretici.calistir, B, "referans", kod); Sahte.bozuk = None
        self.assertRaisesRegex(Hata, "belirsiz", sessizce, uretici.calistir, B, "referans", kod); self.assertEqual(len(Sahte.gonderi), 1); sessizce(uretici.calistir, B, "referans", kod, None, "ref_ada_yuz"); self.assertEqual(len(Sahte.gonderi), 10)
    def test_yarim_is_yeniden_ucretlenmez(self):
        B = self.hazir(); kod = uretici.teklif(B, "referans")["kod"]; Sahte.dus = True; self.assertRaises(Hata, sessizce, uretici.calistir, B, "referans", kod); Sahte.dus = False; h = uretici.harcanan(B); sessizce(uretici.calistir, B, "referans", kod, None, None, "fal", 1); self.assertEqual(len(Sahte.gonderi), 1); self.assertEqual(h, uretici.harcanan(B))
    def test_butun_modeller_istek_kurar(self):
        B = self.hazir(); [self.assertEqual(len(uretici.video_isleri(B, m)), 2, m) for m in uretici.MODELLER]
    def test_ornek_bolum_butun_modellerle_kurulur(self):
        shutil.copytree(ORNEK, self.d, dirs_exist_ok=True); self.dz, self.b = oku(ORNEK / "dizi.json"), oku(ORNEK / "b01" / "bolum.json"); B = self.hazir(); self.assertEqual(dogrula(B)[0], [])
        for m in uretici.MODELLER: self.assertEqual(len(uretici.video_isleri(B, m)), 22, m)
        p = [i for i in uretici.video_isleri(B, "kling4") if i["id"].startswith("video_4d")][0]; self.assertEqual(len(p["dosya"]["elements"]), 1); self.assertIn("8 characters in frame", p["girdi"]["prompt"])
    def test_comfy(self):
        B = self.hazir(); yaz(self.d / "comfy" / "referans.json", {"1": {"inputs": {"text": "{{PROMPT}}", "seed": "{{SEED}}"}}}); self.assertEqual(sessizce(uretici.calistir, B, "referans", None, None, None, "comfy", 2), 2); self.assertIsInstance(Sahte.gonderi[0][1]["prompt"]["1"]["inputs"]["seed"], int); self.assertEqual(uretici.harcanan(B), 0)


class Yerel(Temel):
    def test_iki_oran_bastan_sona(self):
        B = self.hazir("yerel")
        for o in ("16:9", "9:16"):
            B.oran_sec(o); f, s = sessizce(montaj.birlestir, B); R, _ = montaj.kalite(B, f); self.assertEqual([r for r in R if not r[1]], []); self.assertIn("Işığa geliyorlar", s.read_text(encoding="utf-8"))
        t = (B.yol / "klipler" / "9x16" / "1c.mp4").stat().st_mtime_ns; sessizce(montaj.canlandir, B); self.assertEqual(t, (B.yol / "klipler" / "9x16" / "1c.mp4").stat().st_mtime_ns)
    def test_gelen_resim_ve_kayit(self):
        self.dz["ses_motoru"] = "kayit"; self.b["sahneler"][0]["cekimler"][0]["motor"] = "gelen"; self.b["sahneler"][0]["cekimler"][1]["motor"] = "resim"; B = self.kaydet(); self.assertRaisesRegex(Hata, "Kayıt bekleniyor", ses.seslendir, B)
        for a in ("1c_0", "1e_0"): (B.klas("kayit") / f"{a}.mp3").write_bytes(Sahte.medya["ses"])
        sessizce(ses.seslendir, B); self.assertRaisesRegex(Hata, "1c, 1e", sessizce, montaj.canlandir, B); (B.klas("gelen") / "1c.mp4").write_bytes(Sahte.medya["video"]); (B.klas("gelen") / "1e_16x9.png").write_bytes(Sahte.medya["resim"]); f, _ = sessizce(montaj.birlestir, B); self.assertAlmostEqual(sure(f), B.zaman()["toplam"], delta=.1)


if __name__ == "__main__": unittest.main()
