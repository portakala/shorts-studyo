#!/usr/bin/env bash
# usage: bash tools/publish.sh NNN-slug /path/final.mp4
# Pushes the mp4 alone on an orphan branch "video/NNN-slug" and prints its public raw URL.
# After YouTube upload succeeds, delete it:  bash tools/publish.sh --cleanup NNN-slug
set -euo pipefail
REPO="portakala/shorts-studyo"
if [ "$1" = "--cleanup" ]; then git push origin --delete "video/$2" >/dev/null 2>&1 && echo "deleted video/$2"; exit 0; fi
SLUG="$1"; FILE="$(realpath "$2")"; BR="video/$SLUG"
TMP=$(mktemp -d); git worktree add --detach "$TMP" >/dev/null 2>&1
( cd "$TMP" && git checkout -q --orphan "$BR" && git rm -rq --cached . && find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} + \
  && cp "$FILE" "$SLUG.mp4" && git add "$SLUG.mp4" \
  && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -qm "video $SLUG" && git push -qf origin "$BR" )
git worktree remove --force "$TMP"
echo "https://raw.githubusercontent.com/$REPO/$BR/$SLUG.mp4"
