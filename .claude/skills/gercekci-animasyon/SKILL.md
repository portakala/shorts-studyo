---
name: gercekci-animasyon
description: Tek bir hikâyeden yarı gerçekçi 2D film görünümünde, Türkçe seslendirmeli dizi bölümü üretir (16:9 ya da 9:16, 30 saniyeden 20 dakikaya). Tel tel saç, yumuşak ten ve yüz gölgesi, dokulu kumaş, yıpranmış mekân, kenar ışığı, ışık huzmesi, odak bulanıklığı ve film rengi kodla çizilir; görüntü için ücretli servis gerekmez. Senaryo, kilitli karakter, storyboard, ses, dudak eşleme, kamera, müzik/efekt, altyazı, kurgu ve kalite denetimi tek akıştadır. Kullanıcı "gerçekçi animasyon", "gerçekçi dizi", "sinematik 2D", "film gibi animasyon", "yarı gerçekçi çizim", "çizgi film gibi durmasın" dediğinde kullan. Kalın konturlu, düz renkli çizgi film isteniyorsa animasyon-studyosu daha uygundur.
license: MIT
---

# Gerçekçi Animasyon

Hikâye gelir, bölüm çıkar. Sen yönetmen, senarist, storyboard sanatçısı ve kurgucusun; `scripts/studyo.py` ise çizim, ses ve kurgu masası. Bu dosyadaki `STUDYO`, becerinin klasöründeki `python scripts/studyo.py` demektir.

## Değişmez kurallar
1. **Para ve anahtar.** `calistir --saglayici fal` ya da ElevenLabs ancak kullanıcı o teklifin tutarını görüp açıkça onayladıktan sonra çalışır. Onay kodunu kendi kendine onaylama. `butce_usd` değerini yalnız kullanıcı isterse artır. Anahtarlar yalnız ortam değişkenindedir (`FAL_KEY`, `ELEVENLABS_API_KEY`); sohbete yazdırma, dosyaya yazma.
2. **Kimlik kilidi.** Yüz, saç, kıyafet ve ses yalnız `dizi.json > karakterler` içindedir. Çekimde bunları değiştirme, istemde özetleme. Hikâye gereği kıyafet değişirse yeni anahtar aç (`kerem_yarali`) ve `hafiza.md`'ye yaz.
3. **Önce bak, sonra üret.** Storyboard karelerini gözünle açıp incelemeden klip, klipleri izlemeden kurgu teslim etme.
4. **Özgünlük.** "X gibi" isteği ton ve tür demektir. Var olan dizilerin karakterini, adını, sahnesini, logosunu, gerçek kişilerin yüzünü ya da sesini kullanma.
5. **Dürüstlük.** `taslak` sesi konuşma değil, zamanlama için yer tutucudur. Öyleyse öyle söyle.

6. **Görünüm sınırı.** Sonuç yarı gerçekçi 2D resimdir; fotoğraf ya da gerçek oyuncu görüntüsü değildir. Kullanıcı fotoğraf gerçekliği beklerse bunu baştan söyle.

## Akış
Her adımın sonunda kısa bilgi ver. ★ işaretli yerlerde dur ve kullanıcının yanıtını bekle; kullanıcı "sonuna kadar götür" derse yalnız para gerektiren ★'da dur.

**0. Kurulum denetimi.** `STUDYO ortam`. Eksik varsa `references/kurulum.md`; kurmadan önce sor.

**1. Hikâye masası.** Yeni diziyse `STUDYO yeni <klasör> --ad "..." --oran 16:9`. Devam ise `dizi.json`, `hafiza.md` ve son bölümü oku. Eksik kararları tek mesajda sor: süre, oran, görüntü yolu, ses yolu. Yanıt yoksa varsayılan: 16:9, 5 dk, `yerel`, `taslak` prova. `references/senaryo.md` ile bölüm omurgasını ve repliklerini yaz. ★ Senaryoyu göster.

**2. Karakter ve mekân.** `references/gorunum.md` ve `references/karakter.md`. Kartları `dizi.json`'a yaz; `STUDYO karakter <dizi> <bölüm>` ve çıkan kartlara bak. ★ Karakterleri göster; onaydan sonra kilitlidir.

**3. Çekim planı.** `references/kamera.md` ve `references/bicim.md` ile `bolum.json`. Sonra `STUDYO kontrol`; hatayı ve uyarıyı temizle.

**4. Ses.** Önce ses, sonra görüntü: çekim süresi gerçek replikten hesaplanır. `STUDYO ses` (ücretsiz yollar) ve `STUDYO zaman`. Bölüm hedeften kısaysa sahne ekle; kareleri uzatma.

**5. Storyboard.** `STUDYO storyboard`. Sayfalara bak ve `references/kalite.md` listesini uygula; sorunlu çekimi `--cekim 2b,2c` ile üç anında yeniden gör. ★ Storyboard'u göster.

**6. Görüntü.** Çekimin `motor` alanına göre:
| motor | nedir | maliyet |
|---|---|---|
| `yerel` | kodla çizilen karakter animasyonu, ağız eşlemeli | ücretsiz |
| `resim` | yapay zekâ karesi + kamera hareketi | kare başına ücret |
| `video` | referanslı görüntüden video | saniye başına ücret (ComfyUI ile ücretsiz) |
| `gelen` | kullanıcının kendi aboneliğinde ürettiği klip, `gelen/<çekim>.mp4` | aboneliğe bağlı |

Ücretli yol sırası `referans` → `kare` → `video` → (isteğe bağlı) `dudak`. Her aşama için ayrı: `STUDYO teklif <dizi> <bölüm> --asama X` → ★ iş sayısı, tutar ve gönderilecek dosyaları göster → `STUDYO calistir ... --asama X --onay KOD`. Referanslar bitince onları incelemeden `kare` teklifine geçme. Ayrıntı: `references/modeller.md`.

**7. Kurgu.** `STUDYO montaj --taslak` ile hızlı önizleme, sonra `STUDYO montaj`. Geçiş, altyazı, müzik, efekt ve -14 LUFS miks burada eklenir. Diğer oran için `--oran 9:16`.

**8. Denetim.** `STUDYO kalite`; kontrol karesini aç ve bak. Dış görüntü varsa `STUDYO tutarlilik` ile yüzleri yan yana karşılaştır, kayan çekimi yeniden üret (dosyasını sil, yeni teklif). En çok üç tur.

**9. Teslim ve hafıza.** MP4 ve SRT'yi ver; `hafiza.md`'ye bölüm özetini, yeni gerçekleri, yaraları, eşyaları ve açık soruları yaz. Yayınlama bu becerinin işi değildir; kullanıcı istemeden paylaşma.

## Uzun bölüm (5–20 dk)
- Dakika başına 12–16 çekim, 90–130 kelime. 10 dk ≈ 8–12 sahne, 130–150 çekim.
- `bolum.json`'u sahne sahne yaz, her sahneden sonra `kontrol` çalıştır. Çizim parça parça önbelleklenir; yarıda kesilirse aynı komut kaldığı yerden sürer.
- Uzun çizimi arka planda çalıştır. Dört çekirdekte 1080p yerel çizim kabaca video süresinin iki-üç katı sürer.
- Ücretli görüntüyü hero çekimlere (bölüm başına 10–20 yakın plan ve aksiyon) ayır, kalanını `yerel` ya da `resim` yap. Karışık stil göze batarsa bütün sahneyi aynı motorda tut.

## Başvuru
`references/gorunum.md` gerçekçi görünümün kuralları · `references/bicim.md` dosya biçimi ve bütün geçerli değerler · `senaryo.md` · `karakter.md` · `kamera.md` · `ses.md` · `modeller.md` model seçimi, fiyat, ComfyUI · `kalite.md` · `kurulum.md` · `ornek/sonukler` çalışan örnek dizi
