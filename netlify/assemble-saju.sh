#!/usr/bin/env bash
# 쉬운 사주 노트(easy-saju-notes.netlify.app)에 올릴 폴더를 만든다.
#   site/                            공개 쪽(saju-web/site)과 누구나 보는 풀이(js/free-*.js)
#   netlify/functions/saju-unlock/   전체 풀이. 구매 열쇠가 맞을 때만 내려주며 공개되지 않는다
# Netlify 환경 변수 SAJU_PRODUCT_ID(Gumroad 상품 번호)가 있어야 열쇠를 확인한다.
# 사용: SAJU_APP=<비공개 저장소 saju-app 폴더> netlify/assemble-saju.sh <출력 폴더>
set -euo pipefail
OUT=${1:?출력 폴더를 지정하세요}
: "${SAJU_APP:?비공개 저장소 saju-app 폴더를 SAJU_APP으로 지정하세요}"
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
rm -rf "$OUT" && mkdir -p "$OUT"
cp -r "$ROOT/saju-web/site" "$OUT/site"
node "$SAJU_APP/web/build.mjs" "$OUT/netlify/functions/saju-unlock" "$OUT/site"
printf '[build]\n  publish = "site"\n' > "$OUT/netlify.toml"
echo "준비됨: $OUT ($(find "$OUT/site" -type f | wc -l)개 파일)"
