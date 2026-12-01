# Shorts Stüdyo — otomatik YouTube Shorts üretimi

Bu depo, "İlkel çağda hayatta kalma" serisi için 9:16 dikey, Türkçe seslendirmeli, low-poly 3D çizgi Shorts videoları üretir ve YouTube'a yükler.
Her zamanlanmış çalışma **bir** bölüm üretir ve yükler. Kanal: "Mustafa Taceddin" (Windsor.ai `youtube` bağlayıcısı, hesap id `143398`).

## Tarz (ilk bölüm `episodes/001-su` referanstır)
- 1080x1920, 30 fps, 60-75 sn. Low-poly 3D dünya, önde kesitli toprak dilimi (kahverengi benekli kesit yüzü), çimen üstü, low-poly ağaçlar, bulutlu gökyüzü.
- Kahraman: `engine/scene.js` içindeki `hero` (deri tunik, kırmızı alın bandı). Her bölümde aynı karakter.
- Anlatım ikinci tekil şahıs, "Sen..." diliyle: bir ihtiyaç → deneme → yeni sorun → çözüm zinciri. Her adım bir öncekinden doğar.
- Ekranda anlatılanı gösteren oklar (akış, buhar, çökme), kesit görünümleri, mikroskobik "zoom" sahneleri.
- Kelime öbekli altyazı (`tools/captions.py`), üstte ortada beyaz Inter Bold.
- Filigran/marka yok. Başka kanalların senaryosunu, karakterini veya sahnesini kopyalama.

## Bir bölümün adımları (sırayla, her adımda git commit)
1. **Konu seç.** `TOPICS.md` içinden "yapılmadı" işaretli ilk konuyu al (yoksa seriye uygun yeni bir konu ekle). Daha önce yapılanlarla (`episodes/`) tekrar etme.
2. **Araştır.** WebSearch ile 3-6 gerçek olgu bul (arkeoloji/bilim kaynakları). `episodes/NNN-slug/SCRIPT.md` dosyasına üstte olgular + kaynaklar, sonra `## Senaryo (anlatım metni)` başlığı altında metin. `voice_id: WxzalgG0j2cVO7dNY5bf` satırı olsun.
   - Senaryo 130-160 kelime (~65-75 sn), ~850-1000 karakter. Rakamları yazıyla yaz. Kanca ilk cümlede. Son cümle başa bağlansın.
   - Uydurma bilgi yok; emin olmadığın iddiayı yazma.
3. **Ses.** `python3 tools/tts.py episodes/NNN-slug` (anahtar `~/.config/elevenlabs/key`). Önce kalan kotayı kontrol et: `GET https://api.elevenlabs.io/v1/user/subscription`; senaryo karakterinden az kaldıysa DUR ve kullanıcıya bildir.
4. **Sahneler.** `engine/scene.js` dosyasını `episodes/NNN-slug/scene.js` olarak kopyala ve bölüme göre yeniden yaz: dünya, aksesuarlar, `SHOTS` tablosu (zamanlar `words.json`'dan, `WT('kelime')` yardımcısı), kahraman pozları (`P` sözlüğü), oklar, partiküller. Ortak parçalar (zemin dilimi, ağaçlar, `Char`, `arrow`, `puffs`, `microbe`, `updFire`) yeniden kullanılabilir.
   - `engine/render.mjs`, `EP` klasöründe `scene.js` varsa onu otomatik yükler (yoksa `engine/scene.js`). `import * as THREE from 'three'` aynen kalsın.
5. **Kare kontrolü.** `EP=... SD=/tmp/stX node engine/render.mjs stills t1,t2,... 0.5` + `python3 engine/sheet.py /tmp/stX sheet.jpg 10`. Karelere BAK: karakter kadrajda mı, kafa kesik mi, obje kameraya çok mu yakın, sahne anlatımı gösteriyor mu, siyah/boş kare var mı. Düzelt, tekrar bak (en az 2 tur).
6. **Ses tasarımı.** `audio/audio.py`'yi bölüm klasörüne kopyala, olay zamanlarını yeni sahnelere göre düzenle, `python3 episodes/NNN-slug/audio.py episodes/NNN-slug` → `mix.wav` (-14 LUFS; ses müzikten ~8 dB, efektlerden ~10 dB yüksek).
7. **Render.** `EP=... node engine/render.mjs video /tmp/video.mp4 30 0 <süre>` (~0,4 sn/kare, 75 sn ≈ 15 dk; arka planda çalıştır ve bekle). `python3 tools/captions.py episodes/NNN-slug`. Birleştir:
   `ffmpeg -i /tmp/video.mp4 -i EP/mix.wav -map 0:v:0 -map 1:a:0 -vf "ass=EP/captions.ass" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart /tmp/final.mp4`
   Son kontrol: `ffmpeg -i /tmp/final.mp4 -vf "fps=1/3,scale=200:-1,tile=8x3" -frames:v 1 qa.jpg` ve bak. Dosya < 100 MB olmalı.
8. **Barındır.** `bash tools/publish.sh NNN-slug /tmp/final.mp4` → videoyu tek dosyalık `video/NNN-slug` dalına iter ve herkese açık raw URL yazar. YouTube yüklemesi başarılı olunca `bash tools/publish.sh --cleanup NNN-slug` ile dalı sil.
9. **YouTube'a yükle.** Windsor `execute_action`: connector `youtube`, account `143398`, action `upload_video`, params: `video_url`, `title` (≤100 karakter, merak uyandıran Türkçe başlık + ` #shorts`), `description` (2-3 cümle özet + kaynaklar + hashtagler), `tags`, `category_id` "27" (Eğitim), `made_for_kids` false, `privacy_status` "public".
10. **Kayıt.** `TOPICS.md`'de konuyu "yapıldı" + video URL'si olarak işaretle, `episodes/NNN-slug/` (SCRIPT.md, words.json, scene.js, audio.py, captions.ass; mp4/wav HARİÇ) commit + push.

## Kurallar
- API anahtarını asla dosyaya, commit'e, log'a, açıklamaya yazma.
- Bir adım başarısız olursa (kota, render hatası, yükleme hatası) yarım video YÜKLEME; hatayı açıkça raporla.
- Kopya içerik yok; her bölüm özgün senaryo ve gerçek olgularla.
