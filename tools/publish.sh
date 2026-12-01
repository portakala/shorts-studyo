#!/usr/bin/env bash
# usage: bash tools/publish.sh NNN-slug /path/final.mp4   -> prints public download URL (GitHub release asset)
set -euo pipefail
SLUG="$1"; FILE="$2"; REPO="portakala/shorts-studyo"; TAG="ep-$SLUG"
ID=$(gh api "repos/$REPO/releases/tags/$TAG" --jq .id 2>/dev/null || gh api -X POST "repos/$REPO/releases" -f tag_name="$TAG" -f name="$SLUG" -f body="Bölüm $SLUG" --jq .id)
NAME="$SLUG.mp4"
OLD=$(gh api "repos/$REPO/releases/$ID/assets" --jq ".[] | select(.name==\"$NAME\") | .id" || true)
[ -n "$OLD" ] && gh api -X DELETE "repos/$REPO/releases/assets/$OLD" >/dev/null
gh api -X POST "https://uploads.github.com/repos/$REPO/releases/$ID/assets?name=$NAME" -H "Content-Type: video/mp4" --input "$FILE" --jq .browser_download_url
