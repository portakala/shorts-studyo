#!/usr/bin/env bash
# fresh session setup: run from repo root
set -e
(cd engine && npm i --silent)
python3 -c "import numpy, scipy, PIL" 2>/dev/null || pip install --break-system-packages -q numpy scipy pillow
which ffmpeg >/dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg)
fc-list | grep -qi "Inter" || echo "UYARI: Inter fontu yok, altyazı yedek fonta düşer"
test -f ~/.config/elevenlabs/key && echo "elevenlabs key: ok" || echo "elevenlabs key: YOK"
