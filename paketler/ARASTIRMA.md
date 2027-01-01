# Claude ile animasyon dizisi: beceri araştırması

Tarih: 1 Ocak 2027. On altı depo klonlanıp SKILL.md dosyaları ve betikleri okundu; hiçbiri kurulmadı, ücretli servis çağrılmadı.

## Sonuç
Hiçbir hazır beceri istenenin tamamını (uzun bölüm, kilitli karakter, Türkçe ses, iki oran, ücretsiz başlangıç, maliyet onayı) tek başına karşılamıyor. Bu yüzden en iyi yöntemler birleştirilip yeni bir paket yazıldı: [`animasyon-studyosu`](../.claude/skills/animasyon-studyosu/SKILL.md). Ücretsiz yerel animasyon motoruyla hemen çalışır; istenen çekimler onayla Kling, Seedance, Gemini Omni, PixVerse ya da Wan ile üretilir.

Hazır bir beceri tercih edilirse: kapalı abonelikle en kolay yol **Kling resmî eklentisi**, en iyi dizi yöntemi **gyoridavid/short-drama-skills**, ücretsiz ve yerel yapay zekâ için **MCKRUZ/comfyui-expert**.

## Karşılaştırma
"Video" sütunu: beceri kurulup bağlandığında gerçekten hareketli görüntü üretiyor mu?

| Depo | Lisans | Son güncelleme | Video | Nasıl | Öne çıkan | Eksik |
|---|---|---|---|---|---|---|
| [gyoridavid/short-drama-skills](https://github.com/gyoridavid/short-drama-skills) | MIT | 2026-12 | Evet, dolaylı | Higgsfield MCP (ücretli) + FFmpeg kurgu | Karakter devamlılığı ve baştan sona akış | Üretim servisi ayrıca gerekir |
| [fal-ai-community/skills](https://github.com/fal-ai-community/skills) | MIT | 2026-12 | Evet | fal.ai: Kling, Seedance, PixVerse, Omni… | 42 beceri, geniş model seçimi | Uzun bölüm yönetimi yok |
| [klingai-tech/claude-plugin](https://github.com/klingai-tech/claude-plugin) | MIT | 2026-12 | Evet | Kling hesabı, OAuth | Resmî; karakter öğeleri | Tek model; kurgu sınırlı |
| [PixVerseAI/skills](https://github.com/PixVerseAI/skills) | MIT | 2026-12 | Evet | PixVerse CLI, abonelik | Ses ve müzik de var | Abonelik şart |
| [cnemri/google-genai-skills](https://github.com/cnemri/google-genai-skills) | MIT | 2026-02 | Evet | Google Veo betikleri | Veo için hazır kod | Uzatma betiği kapatıldığı bildirilen önizleme modelini kullanıyor |
| [HKUDS/ViMax](https://github.com/HKUDS/ViMax) | MIT | 2026-12 | Evet | Google, Seedance, OpenRouter | Hikâyeden videoya ajan uygulaması | Ayrı uygulama; ücretli anahtarlar |
| [10291124jcjc-dotcom/ai-anime-series](https://github.com/10291124jcjc-dotcom/ai-anime-series) | İkili lisans | 2026-12 | Evet | Seedance, MiniMax + FFmpeg | Anime dizisi betikleri | Çince; lisans koşulu var |
| [MCKRUZ/comfyui-expert](https://github.com/MCKRUZ/comfyui-expert) | MIT | 2026-03 | Evet, yerel | ComfyUI: Wan, LTX, FramePack | Ücretsiz; kimlik yöntemleri | Güçlü ekran kartı gerekir |
| [remotion-dev/skills](https://github.com/remotion-dev/skills) | Remotion | 2026-12 | Evet, kodla | React ile render | Kurgu, altyazı, grafik | Yapay zekâ görüntüsü üretmez; 3 çalışandan büyük şirkete ücretli |
| [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) | MIT | 2026-11 | Evet, kodla | three.js + Remotion | Kısa çizgi video | 55–70 sn, İngilizce |
| [abisheksapkota-spec/ClaudeAnimeSkill](https://github.com/abisheksapkota-spec/ClaudeAnimeSkill) | Dosya yok | 2026-12 | Evet, kodla | Kodla 3D anime | Dövüş sahneleri | Lisanssız, kopyalanamaz |
| [xixihhhh/ai-short-drama-skill](https://github.com/xixihhhh/ai-short-drama-skill) | MIT | 2026-12 | Hayır (kaba kurgu) | Plan, kalite, bütçe | Maliyet koruması | Video çağrısı görülmedi |
| [nigo-studio/ai-film-skills](https://github.com/nigo-studio/ai-film-skills) | MIT | 2026-08 | Hayır | İstem | Karakter sayfası yöntemi | Yalnız istem |
| [eternityspring/shuohao-skills](https://github.com/eternityspring/shuohao-skills) | Apache-2.0 | 2026-12 | Hayır | Senaryo, storyboard | Ayrıntılı yazım | Çince |
| [alifnsu/anime-episode-process](https://github.com/alifnsu/anime-episode-process) | MIT | 2026-12 | Hayır | Higgsfield süreç rehberi | Bölüm süreci | Kod yok |
| [rathorekhemanshu0-star/anime-production-skill](https://github.com/rathorekhemanshu0-star/anime-production-skill) | Dosya yok | 2026-12 | Hayır | Talimat | Üretim sözlüğü | Kod ve lisans yok |

İncelenemedi: `makevoid/claude-make-an-anime` ve `calesthio/OpenMontage` (bu oturumda erişim izni verilmedi). Haklarında yargı yok.

İncelenenlerde Türkçeye özel destek bulunmadı.

## Karakter tutarlılığında sıralama
1. **Kodla çizim** (pakette `yerel` motor): görünüş değişmez, çünkü her karede aynı karttan çizilir. Bedeli daha yalın görsel.
2. **Kling öğeleri**: karakter başına yüz + ek açı, ayrıca onaylı ilk kare.
3. **gyoridavid yöntemi**: kimlik metni her istemde harfi harfine aynı, referanslar her çekimde yeniden verilir.
4. **Seedance çok referans**: çok sayıda görsel alır, pahalıdır.
5. **ComfyUI + LoRA/kimlik düğümleri**: çok güçlü olabilir, kurulum ve eğitim ister.

2–5 arası yöntem incelemesine dayanır; ücretli üretim izni olmadığından yan yana görüntü testi yapılmadı.

## Birleştirilen yöntemler
| Alınan fikir | Kaynak | Pakette |
|---|---|---|
| Kimlik metni değişmeden her isteme | gyoridavid | `istem()` |
| Yüz, boy, profil, arka referans; gri fon | nigo-studio | `referans` aşaması |
| Yüz + ek açı öğesi | Kling | `kling4` |
| Referans → kare → video | fal | aşamalar |
| Ücretli çağrıda onay, bütçe, yinelememe | Dramake | `teklif`, `defter.jsonl` |
| Ücretsiz yerel model | comfyui-expert | `--saglayici comfy` |

Kod kopyalanmadı; lisanslı fikir kaynakları `NOTICE.md` içinde.

## Anahtar ve maliyet
Fiyatlar arama sonuçlarındaki özetlerden alındı; fal.ai bu ortamdan açılamadı. Büyük işten önce [fal fiyat sayfasından](https://fal.ai/pricing) doğrula. Kareler 2K, video 720p, yeniden üretim hariç.

| Yol | Anahtar | 10 dk bölüm için yaklaşık |
|---|---|---|
| Yerel çizim + Piper ya da kendi sesin | yok | 0 $ |
| Yapay zekâ karesi + kamera hareketi | `FAL_KEY` | 8–17 $ (70–140 kare) |
| PixVerse C1 (0,05 $/sn) | `FAL_KEY` | 30 $ + kareler |
| Gemini Omni Flash 1.1 (0,10 $/sn) | `FAL_KEY` | 60 $ + kareler |
| Wan 3.0 (0,10 $/sn) | `FAL_KEY` | 60 $ + kareler |
| Kling 4.0 (0,157 $/sn) | `FAL_KEY` | 94 $ + kareler |
| Seedance 2.5 (0,473 $/sn) | `FAL_KEY` | 284 $ + kareler |
| Karma: 15 çekim Kling (75 sn), kalanı yerel | `FAL_KEY` | 12 $ + kareler |
| Wan/LTX, ComfyUI | yok | 0 $, ekran kartı |

Ses: ElevenLabs ücretsiz planı yaklaşık 10 bin kredi verir ve ticari kullanıma kapalıdır; ticari hak ücretli planla (yaklaşık 5–6 $/ay) başlar. 10 dakikalık bölüm kabaca 6–8 bin karakterdir. Ücretsiz seçenek Piper'dır, ses modelinin lisansına bakılmalıdır.

**Veo:** ikincil kaynaklar Gemini API'deki Veo 3.1 önizlemelerinin 22 Ekim 2026'da kapatıldığını, Gemini Omni Flash'ın yerini aldığını ve Vertex AI sürümünün sürdüğünü söylüyor. Pakette Veo'nun doğrudan bağlantısı yok; klip elle eklenebilir.

## Claude Code ve Claude Desktop
| | Claude Code | Claude Desktop / claude.ai sohbeti |
|---|---|---|
| Becerinin yüklenmesi | klasör `~/.claude/skills/` içine | ZIP yükleme; kod yürütme açık olmalı |
| Senaryo, storyboard planı, istem | var | var |
| Yerel çizim ve kurgu | var (bu ortamda denendi) | bulut kutusunda Node, Chromium ve ffmpeg varsa; denenmedi |
| fal, ComfyUI, ElevenLabs | var (sahte sunucuyla denendi) | ağ sınırına bağlı; denenmedi |
| 5–20 dk render | uygun | önerilmez |
| İncelenen diğerleri | tümü Claude Code için uygun biçimde | istem becerileri uygun; CLI, GPU ya da yerel dosya isteyenler uygun değil |

Masaüstü uygulamasının **Code** sekmesi Claude Code'dur; oradan tam işlev alınır.

## Kurulum
Onaydan sonra:
```bash
mkdir -p ~/.claude/skills && cp -r .claude/skills/animasyon-studyosu ~/.claude/skills/
cd ~/.claude/skills/animasyon-studyosu/motor && npm install playwright && npx playwright install chromium
python -m pip install numpy pillow
python ~/.claude/skills/animasyon-studyosu/scripts/studyo.py ortam
```
Ayrıntı ve Windows: [`kurulum.md`](../.claude/skills/animasyon-studyosu/references/kurulum.md). Claude Desktop sohbeti: `animasyon-studyosu.zip` dosyasını beceri olarak yükle ([resmî yardım](https://support.claude.com/en/articles/12512180-using-skills-in-claude)).

## Ne denendi, ne denenmedi
Denendi (yalnız Linux): 15 otomatik testin tamamı geçti (onay, bütçe, yarım iş, fal, ComfyUI ve ElevenLabs yolları sahte sunucuyla); 23 çekimlik, 97 saniyelik örnek bölüm 16:9 ve 9:16 1080p üretildi; aynı sahnelerin tekrarıyla 92 çekimlik, 6,5 dakikalık bölüm 360p taslak olarak kuruldu. 1080p uzun bölüm ve 20 dakika denenmedi. Örnekteki ses `taslak` yer tutucudur, gerçek Türkçe konuşma değildir.

Denenmedi: gerçek fal.ai, ElevenLabs, Piper ve ComfyUI çağrıları; Windows ve macOS; Claude Desktop kutusu; yapay zekâ kliplerinde gerçek yüz tutarlılığı.

## Kaynaklar
[Kling 4](https://fal.ai/models/kling/v4/reference-to-video/api) · [Seedance 2.5](https://fal.ai/models/bytedance/seedance-2.5/us/reference-to-video) · [Omni Flash](https://fal.ai/models/google/gemini-omni-flash/v1.1/reference-to-video) · [PixVerse C1](https://fal.ai/models/fal-ai/pixverse/c1/reference-to-video) · [Nano Banana 2](https://fal.ai/models/fal-ai/nano-banana-2/edit) · [Kling/Seedance karşılaştırması](https://refvid.com/kling-4-vs-seedance-2-5) · [Veo kapanışı](https://saqqaacademy.com/blog/veo-3-1-shut-down-gemini-omni-flash) · [Vertex Veo](https://innfactory.ai/en/ai-models/google-veo/) · [ElevenLabs fiyatları](https://magichour.ai/blog/elevenlabs-pricing) · [Piper sesleri](https://huggingface.co/rhasspy/piper-voices) · [fal istemci tipleri](https://registry.npmjs.org/@fal-ai/client/latest)
