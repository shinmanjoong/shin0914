#!/usr/bin/env bash
# Moon & Calm 통합 사이트(moonandcalm.netlify.app)에 올릴 폴더를 만든다.
#   사이트 본체: moon-and-calm/public (원본 브랜치: claude/magical-hamilton-mb9vrx)
#   /estimator/        견적 앱 (material-estimator-en/app/src/main/assets/www)
#   /material-takeoff/ 견적 앱 소개 페이지 (material-estimator-en/intro)
#   /ganpan/           SEO 간판불 (seo-check-kr/site)
#   /saju/, /saju/en/  2027-01-02에 독립 사이트(easy-saju-notes.netlify.app)로 옮겼다. 옛 주소만 넘긴다. 그 사이트는 assemble-saju.sh로 만든다
# 사진 컬러링 앱(/coloring/, /coloring-kr/, /coloring-vn/, /photo-coloring/)은 2026-12-31에 없앴다.
# 그 주소는 첫 화면으로 넘기고, 방문자 기기에 남은 오프라인 사본(서비스 워커)은 지우게 한다.
# 사용: netlify/assemble.sh <출력 폴더> [사이트 브랜치]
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
rm "$OUT/ganpan/sitemap.xml" # 주소는 아래에서 본 사이트맵에 넣는다
add_url() { # <주소 경로> <원본 폴더>
  grep -q "netlify.app/$1/<" "$OUT/sitemap.xml" && return
  sed -i "s|</urlset>|<url><loc>https://moonandcalm.netlify.app/$1/</loc><lastmod>$(git -C "$ROOT" log -1 --format=%cs -- "$2")</lastmod></url></urlset>|" "$OUT/sitemap.xml"
}
add_url material-takeoff material-estimator-en/intro
add_url estimator material-estimator-en/app/src/main/assets/www
# 간판불은 사이트맵에 적힌 주소와 날짜를 그대로 옮긴다
for d in seo-check-kr; do
  sed -i "s|</urlset>|$(tr -d '\n' < "$ROOT/$d/site/sitemap.xml" | grep -oE '<url>.*</url>')</urlset>|" "$OUT/sitemap.xml"
done
# 없앤 사진 컬러링 앱
for p in coloring coloring-kr coloring-vn; do
  mkdir -p "$OUT/$p"
  printf 'self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.map(n=>caches.delete(n)))).then(()=>self.registration.unregister())));\n' > "$OUT/$p/sw.js"
done
{
  printf '/saju  https://easy-saju-notes.netlify.app/  301\n/saju/*  https://easy-saju-notes.netlify.app/:splat  301\n'
  for p in coloring coloring-kr coloring-vn photo-coloring; do
    printf '/%s  /  301\n/%s/*  /  301\n' "$p" "$p"
  done
} >> "$OUT/_redirects"
printf '[build]\n  publish = "site"\n' > "$TOP/netlify.toml"
echo "준비됨: $TOP ($(find "$OUT" -type f | wc -l)개 파일)"
