# Gerçekçi görünüm

Motor fotoğraf değil, hareketli dijital resim üretir. Gerçeklik duygusu ayrıntıdan çok ışık, kadraj ve ölçülü oyunculuktan gelir.

## Motorun kendi yaptığı
- Yüz: göz çukuru, burun, elmacık ve çene yumuşak gölgeyle; gözenek, kirli sakal, kaş ve kirpik tel tel. İris ışıklı, kapak gölgeli. Bakış bekler, sonra hızla atlar.
- Saç ve sakal: yüzlerce tel; aynı karakterde her karede aynı dizilir, titremez.
- Kıyafet: kumaş lifi, dirsek/diz kıvrımı, hacim gölgesi.
- Işık: karaktere en yakın ışığın rengi ve yönüyle kenar ışığı; pencere ve güneş huzmesi; zeminde temas gölgesi.
- Film: yakın planda arka plan bulanır; parlak yerler hafif yayılır; gölge soğuk, ışık sıcak; gren ve kenar kararması.

## Hareket
- Yürürken basan ayak yere kilitlidir: topuk vurur, taban oturur, parmak ucu iter. Adım boyu hızdan hesaplanır; saniyede 210 cm'yi geçen hareket koşudur.
- `bas` 0'dan büyükse karakter durduğu yerden kalkar, `son` çekim bitmeden gelirse adımını tamamlayıp durur. İkisi yoksa çekime yürürken girer ve yürürken çıkar. Dururken başlayan sahnede `bas: 0.5` yaz.
- Doğal yürüyüş 90–140 cm/sn, yorgun ya da temkinli 40–70, koşu 250–400. `x`–`x2` farkını süreye göre seç.
- Dururken ağırlık bir bacaktan ötekine geçer. Konuşurken el ve baş cümlenin vurgusuna uyar (`dur, rahat, anlat`); istemezsen karaktere `"jest": 0`.
- `poz2` geçişinde baş önce, kol en son gelir ve hafifçe taşıp oturur. Ani irkilme için `gecis: 0.3`, ağır hareket için `0.9`.

## Kart yazarken
- `ten`, `sac`, `ustRenk` için doygunluğu düşük renk seç. Parlak renk görüntüyü çizgi filme çevirir.
- `dudak` (isteğe bağlı renk) ve `cil: true` ek yüz ayrıntısıdır. Kimlik alanıdır; çekimde değişmez.
- Ana rollerde farklı `sacTipi` kullan: `daginik, kisa, kazinmis, kel, uzun, kut, at_kuyrugu, topuz`.

## Çekim yazarken
- Bölümün yarısı `gogus`, `yakin`, `cok_yakin` olsun; ayrıntı ve bulanıklık orada görünür. `cok_genis` çekimi mekânı tanıtmak için 3–5 saniye tut.
- İç mekân karanlıksa `ek: {"lamba": true}`; kenar ışığı lambanın rengini alır.
- İfadede `notr, kararli, supheli, yorgun, uzgun` ile başla; `korku` ve `saskin` yalnız doruk anında. Sürekli açık göz oyuncak bebek gibi durur.
- Kamera `it`, `cek`, `el`; `hizli_it` ve `sarsinti` bölüm başına bir iki kez.
- `hava: "toz"` içeride, `"sis"` dışarıda derinlik verir.

## Bakarken
Karakter kartında ve ilk yakın planda şunları ara: alna taşan tek tel, saçın göz üstünü kapatması, ağız kenarında kopukluk, gece çekiminde yüzün seçilmemesi. Görünmüyorsa `lamba` ekle ya da `saat`i değiştir.
