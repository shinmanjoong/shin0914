#!/usr/bin/env bash
# 사이트에 나오는 글자만 남긴 웹 글꼴을 만든다. 글을 고쳐 새 글자가 생기면 다시 돌린다.
# 준비: pip install fonttools brotli
# 사용: tools/subset-fonts.sh <원본 TTF 폴더>
#   폴더 안에 DoHyeon-Regular.ttf, IBMPlexSansKR-Regular.ttf, IBMPlexSansKR-SemiBold.ttf 가 있어야 한다.
#   원본: https://github.com/google/fonts (ofl/dohyeon, ofl/ibmplexsanskr)
set -euo pipefail
SRC=${1:?원본 TTF 폴더를 지정하세요}
SITE=$(cd "$(dirname "$0")/../site" && pwd)
CHARS=$(mktemp)
trap 'rm -f "$CHARS"' EXIT
cat "$SITE"/*.html "$SITE"/guide/*.html "$SITE"/js/*.js > "$CHARS"
sub() { pyftsubset "$SRC/$1" --text-file="$CHARS" --unicodes="U+20-7E,U+2026" --flavor=woff2 --layout-features='*' --output-file="$SITE/fonts/$2"; }
sub DoHyeon-Regular.ttf dohyeon.woff2
sub IBMPlexSansKR-Regular.ttf plexkr-400.woff2
sub IBMPlexSansKR-SemiBold.ttf plexkr-600.woff2
# IBM Plex 라이선스는 수정본에 "Plex"라는 이름을 쓰지 못하게 한다. 내부 이름을 바꾼다.
for w in 400 600; do
  mv "$SITE/fonts/plexkr-$w.woff2" "$SITE/fonts/ganpan-text-$w.woff2"
done
python3 - "$SITE/fonts" <<'PY'
import sys
from fontTools.ttLib import TTFont
for w in ("400", "600"):
    path = f"{sys.argv[1]}/ganpan-text-{w}.woff2"
    f = TTFont(path)
    for r in list(f["name"].names):
        if r.nameID in (1, 3, 4, 6, 16):
            f["name"].setName(f"GanpanText-{w}", r.nameID, r.platformID, r.platEncID, r.langID)
        elif r.nameID == 7:
            f["name"].removeNames(nameID=7)
    f.save(path)
PY
ls -l "$SITE/fonts"
