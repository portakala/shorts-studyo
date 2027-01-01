# Ses

| ses_motoru | kalite | gereken | maliyet |
|---|---|---|---|
| `taslak` | konuşma değil, heceye benzer yer tutucu | yok | 0 |
| `piper` | anlaşılır, biraz mekanik Türkçe | `piper-tts` + `.onnx` ses modeli | 0 |
| `kayit` | senin ya da oyuncunun sesi | `kayit/<çekim>_<sıra>.wav` (mp3, m4a da olur) | 0 |
| `elevenlabs` | en doğal, duygulu | `ELEVENLABS_API_KEY`, her karaktere `ses.eleven_id` | karakter başına kredi |

Önerilen yol: senaryoyu `taslak` ile prova et, metin kesinleşince gerçek sese geç. Motor değişince replikler yeniden seslendirilir, süreler ve ağızlar kendiliğinden güncellenir.

## Piper
Türkçe modeller (fahrettin, fettah, dfki) https://huggingface.co/rhasspy/piper-voices/tree/main/tr/tr_TR adresindedir. `.onnx` ve `.onnx.json` dosyalarını birlikte indir, tam yolunu karakterin `ses.piper_model` alanına yaz. Ses sayısı az olduğundan ana rollere ayrı model, yan rollere farklı `hiz` ver. **Ses modelinin lisansına bak**: dfki veri kümesi CC BY-NC-SA'dır, ticari/para kazanan kanalda kullanılmaz; diğerlerini model kartından doğrula.

## ElevenLabs
`ses`: `{"eleven_id":"…","model":"eleven_multilingual_v2","hiz":1.0,"kararlilik":0.5,"stil":0.2}`. Duygu etiketi (`duygu:"fısıldayarak"`) yalnız `model:"eleven_v3"` ile gönderilir. Aşama: `teklif --asama ses` → kullanıcı onayı → `calistir --asama ses --onay KOD`. Program önce kalan krediyi denetler, yetmiyorsa başlamaz. Ücretsiz planın çıktısı ticari kullanıma kapalıdır.

Gerçek bir kişinin sesini izni olmadan kopyalama.

## Dudak
`yerel` motorda ElevenLabs sesi varsa ağız, servisin döndürdüğü harf zamanlarından sürülür (m, b, p'de dudak kapanır; o, ö, u, ü'de büzülür). Diğer seslerde ses zarfı ve Türkçe harf sırası kullanılır; bu yaklaşıktır. `video` motorunda model ağzı genel olarak oynatır; birebir eşleme istenirse çekime `dudak:true` yaz (çekimde tek konuşan olmalı). `resim` motorunda ağız oynamaz; o çekimde konuşanı gösterme, dış ses ya da tepki çekimi kullan.

## Müzik ve efekt
Hazır müzik ve efektler kodla üretilir, telif içermez. Kendi dosyanı `sesler/` içine koyup adını yaz (`"muzik":"tema.mp3"`). Konuşma sırasında müzik ve ortam kendiliğinden kısılır. Miks -14 LUFS, tepe -1,5 dBTP hedefler.
