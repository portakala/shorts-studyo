# Karakter tutarlılığı

Tutarlılık üç kilitten gelir; biri eksikse yüz kayar.

1. **Metin kilidi.** `kimlik_en` tek cümle, somut ve ölçülebilir: yaş, boy, ten, saç şekli ve rengi, yüzde bir ayırt edici iz, üst/alt/ayakkabı renkleriyle birlikte. Program bu cümleyi her isteme harfi harfine koyar. "Yakışıklı", "karizmatik" gibi sözler yazma; her üretimde başka yüz verir.
2. **Görsel kilit.** Dört referans: yüz, boy, profil, arka. Düz soğuk gri fon, yumuşak ışık, tek kişi. Önce yüz üretilir, diğer üçü ondan türetilir. Kareler bu referanslardan, videolar da kareler + referanslardan üretilir; hiçbir çekim bir önceki videonun son karesinden zincirlenmez, çünkü hata birikir.
3. **Ses kilidi.** Her karaktere ayrı ses kimliği; model, hız ve kararlılık karakter kartında durur, çekimde değişmez.

`yerel` motorda görünüş koddan çizildiği için kayma olmaz: aynı kart her karede aynı karakteri verir.

## Silüet testi
Grubu siyaha boya: kim kim belli mi? Boy, saç, üst giysi biçimi ve aksesuar farklı olsun. Ana renkler de ayrışsın (zeytin, tuğla, arduvaz, yosun). Aynı bölümde iki karaktere aynı saç tipi + aynı üst verme.

## Değişen görünüş
Yara, kan, yırtık, yeni ceket: yeni karakter anahtarı aç, kimlik cümlesini kopyala ve yalnız değişen parçayı düzelt. Referans yüzünü de eskisinden türet. Hangi bölümde başladığını `hafiza.md`'ye yaz.

## Kayma denetimi
`STUDYO tutarlilik` referans yüzünü bütün çekimlerle yan yana koyar. Sırayla bak: yüz oranı, saç çizgisi, iz/yara tarafı, giysi rengi, aksesuar. Biri farklıysa çekimi yeniden üret; kurguda gizlemeye çalışma.
