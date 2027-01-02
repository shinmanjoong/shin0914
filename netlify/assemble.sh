#!/usr/bin/env bash
# Moon & Calm 통합 사이트(moonandcalm.netlify.app)에 올릴 폴더를 만든다.
#   사이트 본체: moon-and-calm/public (원본 브랜치: claude/magical-hamilton-mb9vrx)
#   /estimator/        견적 앱 (material-estimator-en/app/src/main/assets/www)
#   /material-takeoff/ 견적 앱 소개 페이지 (material-estimator-en/intro)
#   /ganpan/           SEO 간판불 (seo-check-kr/site)
#   /saju/, /saju/en/  쉬운 사주 노트 (saju-web/site). SAJU_APP에 비공개 저장소 saju-app 폴더를 줄 때만 넣는다
# 출력 폴더의 site/만 공개되고, 유료 풀이가 든 함수는 netlify/functions/에 따로 둔다.
# 사진 컬러링 앱(/coloring/, /coloring-kr/, /coloring-vn/, /photo-coloring/)은 2026-12-31에 없앴다.
# 그 주소는 첫 화면으로 넘기고, 방문자 기기에 남은 오프라인 사본(서비스 워커)은 지우게 한다.
# 사용: [SAJU_APP=<saju-app 폴더>] netlify/assemble.sh <출력 폴더> [사이트 브랜치]
set -euo pipefail
OUT=${1:?출력 폴더를 지정하세요}
BRANCH=${2:-claude/magical-hamilton-mb9vrx}
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
rm -rf "$OUT" && mkdir -p "$OUT/site"
TOP=$(cd "$OUT" && pwd) && OUT=$TOP/site
git -C "$ROOT" fetch -q origin "$BRANCH"
git -C "$ROOT" archive FETCH_HEAD moon-and-calm/public | tar -x -C "$OUT" --strip-components=2
cp -r "$ROOT/material-estimator-en/app/src/main/assets/www" "$OUT/estimator"
cp -r "$ROOT/material-estimator-en/intro" "$OUT/material-takeoff"
cp -r "$ROOT/seo-check-kr/site" "$OUT/ganpan"
maps=(seo-check-kr)
if [ -n "${SAJU_APP:-}" ]; then
  [ ! -e "$OUT/saju" ] || { echo "사이트 본체에 이미 /saju/가 있습니다" >&2; exit 1; }
  cp -r "$ROOT/saju-web/site" "$OUT/saju"
  rm "$OUT/saju/sitemap.xml"
  node "$SAJU_APP/web/build.mjs" "$TOP/netlify/functions/saju-unlock"
  maps+=(saju-web)
fi
rm "$OUT/ganpan/sitemap.xml" # 주소는 아래에서 본 사이트맵에 넣는다
add_url() { # <주소 경로> <원본 폴더>
  grep -q "netlify.app/$1/<" "$OUT/sitemap.xml" && return
  sed -i "s|</urlset>|<url><loc>https://moonandcalm.netlify.app/$1/</loc><lastmod>$(git -C "$ROOT" log -1 --format=%cs -- "$2")</lastmod></url></urlset>|" "$OUT/sitemap.xml"
}
add_url material-takeoff material-estimator-en/intro
add_url estimator material-estimator-en/app/src/main/assets/www
# 간판불과 사주 노트는 사이트맵에 적힌 주소와 날짜를 그대로 옮긴다
for d in "${maps[@]}"; do
  sed -i "s|</urlset>|$(tr -d '\n' < "$ROOT/$d/site/sitemap.xml" | grep -oE '<url>.*</url>')</urlset>|" "$OUT/sitemap.xml"
done
# 없앤 사진 컬러링 앱
for p in coloring coloring-kr coloring-vn; do
  mkdir -p "$OUT/$p"
  printf 'self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.map(n=>caches.delete(n)))).then(()=>self.registration.unregister())));\n' > "$OUT/$p/sw.js"
done
{
  for p in coloring coloring-kr coloring-vn photo-coloring; do
    printf '/%s  /  301\n/%s/*  /  301\n' "$p" "$p"
  done
} >> "$OUT/_redirects"
printf '[build]\n  publish = "site"\n' > "$TOP/netlify.toml"
echo "준비됨: $TOP ($(find "$OUT" -type f | wc -l)개 파일)"
