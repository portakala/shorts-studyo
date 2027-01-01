# Kurulum

Gerekli: Python 3.9+, `numpy`, `Pillow`, `ffmpeg` (libass ile), Node 18+, Playwright + Chromium. Sonra `python scripts/studyo.py ortam` hepsini denetler.

```bash
# macOS
brew install python node ffmpeg
# Windows (PowerShell)
winget install Python.Python.3.12 OpenJS.NodeJS.LTS Gyan.FFmpeg
# Debian/Ubuntu
sudo apt install python3-pip nodejs npm ffmpeg
```
```bash
python -m pip install numpy pillow
cd <becerinin klasörü>/motor && npm install playwright && npx playwright install chromium
```
Chrome zaten kuruluysa indirmeyi atla ve `CHROMIUM_YOLU` değişkenine Chrome'un yolunu yaz. Inter yazı tipi kuruluysa altyazıda kullanılır, yoksa sistem yazı tipi.

## İsteğe bağlı
- Piper (ücretsiz Türkçe ses): `python -m pip install piper-tts`, sonra `ses.md`.
- Ücretli servis: anahtarı yalnız ortam değişkeni olarak ver. macOS/Linux `export FAL_KEY=…`, PowerShell `$env:FAL_KEY="…"`. Dosyaya ya da sohbete yazma.

## Nerede çalışır
- **Claude Code (terminal, masaüstü uygulamasının Code sekmesi):** tam işlev. Klasörü `~/.claude/skills/animasyon-studyosu` (her proje) ya da `<proje>/.claude/skills/animasyon-studyosu` (tek proje) yap.
- **Claude Desktop / claude.ai sohbeti:** ZIP olarak yüklenir, ayarlardan "Code execution and file creation" açık olmalıdır. Kod bulut kutusunda çalışır: senaryo, çekim planı, doğrulama, istem dosyaları ve taslak ses için uygundur. Çizim için kutuda Node + Chromium + ffmpeg bulunmalı; `ortam` eksik derse çizimi Claude Code'da yap. Uzun bölüm, fal ve ComfyUI için Claude Code kullan.
