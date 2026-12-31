#!/usr/bin/env bash
# 사이트에 나오는 글자만 남긴 웹 글꼴을 만든다. 글을 고쳐 새 글자가 생기면 다시 돌린다.
# 준비: pip install fonttools brotli
# 사용: tools/subset-fonts.sh <WantedSansVariable.ttf>
#   원본: npm의 wanted-sans 1.0.3, fonts/variable/WantedSansVariable.ttf
set -euo pipefail
SRC=${1:?WantedSansVariable.ttf 경로를 지정하세요}
SITE=$(cd "$(dirname "$0")/../site" && pwd)
CHARS=$(mktemp)
trap 'rm -f "$CHARS"' EXIT
cat "$SITE"/*.html "$SITE"/guide/*.html "$SITE"/tool/*.html "$SITE"/js/*.js > "$CHARS"
pyftsubset "$SRC" --text-file="$CHARS" --unicodes="U+20-7E,U+2026" --flavor=woff2 --layout-features='kern,liga,calt,ccmp,locl,mark,mkmk' --output-file="$SITE/fonts/wanted-sans.woff2"
ls -l "$SITE/fonts"
