#!/usr/bin/env bash
# Moon & Calm 통합 사이트(moonandcalm.netlify.app)에 올릴 폴더를 만든다.
#   사이트 본체: moon-and-calm/public (원본 브랜치: claude/magical-hamilton-mb9vrx)
#   /coloring/        사진 컬러링 앱, 영어판 (app/src/main/assets/www)
#   /coloring-kr/     한국판 (공용 파일 + app/src/kr/assets/www)
#   /coloring-vn/     베트남판: 베트남어·영어·한국어 (공용 파일 + app/src/vn/assets/www)
#   /photo-coloring/  소개 페이지 (intro/)
# 사용: photo-coloring-en/netlify/assemble.sh <출력 폴더> [사이트 브랜치]
set -euo pipefail
OUT=${1:?출력 폴더를 지정하세요}
BRANCH=${2:-claude/magical-hamilton-mb9vrx}
HERE=$(cd "$(dirname "$0")/.." && pwd)
ROOT=$(git -C "$HERE" rev-parse --show-toplevel)
rm -rf "$OUT" && mkdir -p "$OUT"
git -C "$ROOT" fetch -q origin "$BRANCH"
git -C "$ROOT" archive FETCH_HEAD moon-and-calm/public | tar -x -C "$OUT" --strip-components=2
cp -r "$HERE/app/src/main/assets/www" "$OUT/coloring"
for ed in kr vn; do
  cp -r "$HERE/app/src/main/assets/www" "$OUT/coloring-$ed"
  cp -r "$HERE/app/src/$ed/assets/www/." "$OUT/coloring-$ed/"
done
cp -r "$HERE/intro" "$OUT/photo-coloring"
printf '[build]\n  publish = "."\n' > "$OUT/netlify.toml"
echo "준비됨: $OUT ($(find "$OUT" -type f | wc -l)개 파일)"
