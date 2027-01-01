# Görüntüden video modelleri

Fiyatlar `fiyatlar.json` içindedir; tarihine bak, büyük işten önce https://fal.ai/pricing ile karşılaştır. `null` fiyatlı iş çalışmaz.

| video_modeli | fal adresi | güçlü yanı | süre | dikkat |
|---|---|---|---|---|
| `kling4` (varsayılan) | kling/v4/reference-to-video | karakter başına ayrı öğe (yüz + 3 açı) + onaylı ilk kare; çok karakterli sahne | 3–30 sn | en çok 7 öğe |
| `seedance25` | bytedance/seedance-2.5/us/reference-to-video | 30 referans, karmaşık hareket | 4–30 sn | en pahalı |
| `seedance20mini` | bytedance/seedance-2.0/mini/… | orta fiyat | 4–15 sn | 9 referans |
| `omni` | google/gemini-omni-flash/v1.1/… | ucuz, Google ailesi (Veo'nun yerine gelen) | 3–10 sn | 6 referans: kare + en çok 2 karakter + mekân |
| `pixverse` | fal-ai/pixverse/c1/… | en ucuzlardan | 1–15 sn | istem 2048 bayt; onaylı kareyi ilk kare olarak almaz |
| `wan3` | alibaba/wan-3.0/… | açık aile, ucuz | 3–15 sn | 10 referans |

Çekime `"model":"wan3"` yazarak o çekimde başka model kullanılabilir. `teklif --model X` bütün aşamayı o modelle fiyatlar; iki modeli karşılaştırmak için iki kez teklif al (para harcamaz).

**Veo:** Gemini API'deki Veo 3.1 önizleme modelleri kapatıldı diye bildiriliyor; Vertex AI'da sürüyor. Bu pakette doğrudan Veo bağlantısı yoktur. Veo klibini Google arayüzünde üretip `gelen/` klasörüne koyabilirsin.

## Abonelikle, API'siz
Kling, PixVerse, Gemini ya da Dreamina aboneliğin varsa: çekimleri `video` bırakıp `STUDYO istemler` çalıştır. `istemler/*.md` her çekimin istemini, ekleyeceğin referansları ve kaydedeceğin dosya adını verir. Klipleri `gelen/` içine koy; kurgu kendiliğinden kullanır, `motor` alanını değiştirmene gerek yok.

## ComfyUI (kendi ekran kartın, ücretsiz)
1. ComfyUI'de çalışan bir iş akışı kur (görsel için referanslı düzenleme, video için Wan ya da LTX image-to-video).
2. "Export (API)" ile `comfy/referans.json`, `comfy/kare.json`, `comfy/video.json` olarak kaydet.
3. Değerlerin yerine şu metinleri tırnak içinde koy: `"{{PROMPT}}"` `"{{SEED}}"` `"{{W}}"` `"{{H}}"` `"{{FRAMES}}"` `"{{FPS}}"` `"{{IMAGE1}}"` `"{{IMAGE2}}"`… Video aşamasında IMAGE1 onaylı karedir.
4. `STUDYO calistir <dizi> <bölüm> --asama video --saglayici comfy --en-cok 1` ile bir çekim dene.
Adres farklıysa `COMFY_ADRES`. Küçük kartta 720p yerine düşük çözünürlük üret; kurgu büyütür.

## Güvenlik davranışı
Her gönderim önce deftere yazılır. Bağlantı koparsa iş `belirsiz` olur ve kendiliğinden yinelenmez; fal panelinden bak, gitmediyse `--tekrar <iş>`. Yarım kalan iş yeniden ücretlenmeden sürdürülür. Onaydan sonra istem ya da referans değişirse kod geçersizleşir.
