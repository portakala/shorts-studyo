#!/usr/bin/env bash
# Rhubarb Lip Sync 1.14.0 (MIT) kurar. Bulut makinesi silinince yeniden çalıştır.
set -euo pipefail
Y=${RHUBARB_KLASOR:-/opt/rhubarb}; A=Rhubarb-Lip-Sync-1.14.0-Linux
[ -x "$Y/$A/rhubarb" ] && { echo "$Y/$A/rhubarb"; exit 0; }
mkdir -p "$Y"; curl -sSfL -o "$Y/r.zip" "https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/$A.zip"
echo "a9a9074862cff47b2d59b8bf399a678a3b0b74f9452ad6ad94cb292913dd8667  $Y/r.zip" | sha256sum -c -
unzip -q -o "$Y/r.zip" -d "$Y"; rm "$Y/r.zip"; echo "$Y/$A/rhubarb"
