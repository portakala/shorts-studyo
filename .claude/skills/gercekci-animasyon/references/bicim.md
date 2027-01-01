# Dosya biçimi

```
dizim/
  dizi.json        kilitli karakter, mekân, stil, motor, bütçe
  hafiza.md        bölümler arası devamlılık
  defter.jsonl     ücretli işlerin kaydı (elle değiştirme)
  referans/        yapay zekâ karakter ve mekân görselleri
  sesler/          isteğe bağlı kendi müzik/efekt dosyaların
  comfy/           isteğe bağlı ComfyUI iş akışları
  b01/bolum.json   sahneler ve çekimler
  b01/gelen/       dışarıda üretilen klipler: <çekim>.mp4 ya da <çekim>_9x16.mp4
  b01/kayit/       kendi ses kayıtların: <çekim>_<sıra>.wav (1b_0.wav, 1b_1.wav)
  b01/cikti/       bitmiş MP4 ve SRT
```

## dizi.json
| alan | değer |
|---|---|
| oran | `16:9`, `9:16` (bölümde ya da `--oran` ile değişir) |
| cozunurluk / fps | `1080p` `720p` / 24 |
| motor | `yerel` `resim` `video` `gelen` (bölüm ve çekim kendi değerini yazabilir) |
| ses_motoru | `taslak` `piper` `elevenlabs` `kayit` |
| video_modeli, video_cozunurluk | `modeller.md` |
| butce_usd | fal üst sınırı; başlangıç 0 |
| stil_en | bütün görsellere giren tek stil cümlesi |
| sinemaskop | `true`: 2.2:1 siyah bant |
| mekanlar | `{ad, tip, tarif_en, ek}`; tip: `sehir orman kamp otoyol ev depo` |

`ek`: `arabaX`, `agacX`, `atesX` (konum, cm), `ates:true`, `lamba:true`, `kule:<x>` (uzakta ışıklı kule). Sahne de `ek` yazabilir.

## Sahne
`{id, mekan, saat, hava, hava_en, muzik, muzik_guc, ortam[], ek, cekimler[]}`
- saat: `safak gunduz gunbatimi gece` · hava (birleşebilir): `sis yagmur kar kul toz yaprak`
- muzik: `gerilim huzun umut aksiyon yok` ya da `sesler/` içindeki dosya adı · ortam: `ruzgar yagmur ates gece ic yok`

## Çekim
| alan | değer |
|---|---|
| id | benzersiz: `1a`, `1b`… |
| olcek | `cok_genis genis boy orta gogus yakin cok_yakin` |
| kamera | `sabit it cek kaydir_sag kaydir_sol yuksel alcal hizli_it egik el takip sarsinti` (`kameraGuc` 0–2) |
| gecis | bu çekimden sonrakine: `kes erit karart` |
| sure | en az süre (sn). Replik uzunsa kendiliğinden uzar; repliksiz çekimde zorunludur |
| odak | kadrajın izleyeceği karakter anahtarları |
| aksiyon_en | tek cümle, görünür eylem (yapay zekâ motorları kullanır) |
| replikler | `{k, metin, duygu, an, bosluk, dis_ses, filtre}`; `filtre:"telsiz"` sesi telsizden gelir gibi yapar; `k:"anlatici"` ekranda ağız oynatmaz |
| sesler | `{ad, an, guc}`; ad: `adim gum kapi gicirti cam hirilti kalp telsiz gokgurultusu vuruntu yukselis` ya da `sesler/` dosyası |
| yazi | `{metin, alt, y}` · `siyah:true` siyah kart |
| darbe, simsek | an listesi (sn): kamera sarsıntısı, şimşek |
| acil, kapan | karadan açılma/karaya kapanma süresi |

## Çekimdeki karakter
`{k, x, x2, bas, son, yon, poz, poz2, an, ifade, ifade2, elde, arka, omuz, derinlik, bakX, bakY, gecis, jest}`
- x santimetre, sahne ortası 0; iki kişilik konuşmada ±45 iyi başlar. `x2` verilirse yürür; saniyede 210 cm'den hızlıysa koşar.
- yon: 1 sağa, -1 sola bakar. Konuşanlar birbirine baksın: soldaki 1, sağdaki -1.
- poz: `dur rahat kavusuk isaret nisan tetikte el_goster anlat comel otur cokmus korun savur hasta uzan bak_yukari`; `poz2` ve `ifade2`, `an` saniyesinde devreye girer.
- `gecis` poz2'ye geçiş süresi (sn, varsayılan .6) · `jest` konuşma jestinin gücü (0 kapalı, 1 normal).
- ifade: `notr kararli ofke korku uzgun saskin gulumse yorgun aci supheli`
- elde: `fener levye tufek telsiz fotograf konserve` · `arka:true` sırtı dönük · `omuz:"sol"/"sag"` omuz üstü ön plan · derinlik 0–3 geride

## Karakter `cizim` kartı
`boy`(cm) `cinsiyet`(e/k) `yas` `ten` `sac` `goz` (renk kodu) · `sacTipi`: kisa daginik uzun kut at_kuyrugu topuz kazinmis kel · `sakal`: yok kirli sakal · `ust`: ceket kapusonlu gomlek yelek palto parka tisort kazak · `ustRenk icRenk altRenk ayakRenk` · `yapi`: iri ince · `yara`: `"sag"` ya da `"sol"` yanak (karakter dönse de yanak değişmez) · `aksesuar`: sirt_cantasi atki bere gozluk (`cantaRenk atkiRenk bereRenk`) · `tur:"hasta"` enfekte. 13 yaşından küçükler çocuk oranıyla çizilir. Aynı enfekteden bir çekimde birkaç tane varsa görünüşleri kendiliğinden çeşitlenir.
