#!/usr/bin/env bash
# Moon & Calm 통합 사이트(moonandcalm.netlify.app)에 올릴 폴더를 만든다.
#   사이트 본체: moon-and-calm/public (원본 브랜치: claude/magical-hamilton-mb9vrx)
#   /coloring/        사진 컬러링 앱, 영어판 (app/src/main/assets/www)
#   /coloring-kr/     한국판 (공용 파일 + app/src/kr/assets/www)
#   /coloring-vn/     베트남판: 베트남어·영어·한국어 (공용 파일 + app/src/vn/assets/www)
#   /photo-coloring/  소개 페이지 (intro/)
#   /estimator/        견적 앱 (material-estimator-en/app/src/main/assets/www)
#   /material-takeoff/ 견적 앱 소개 페이지 (material-estimator-en/intro)
# 앱과 소개 페이지는 사이트맵에도 넣는다. 날짜는 해당 폴더의 마지막 커밋 날짜.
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
  # 화면 문구는 JS가 바꾸지만, 링크 미리보기·검색 결과에 쓰이는 HTML 첫 줄의 언어와 설명은 여기서 바꾼다.
  python3 - "$OUT/coloring-$ed/index.html" "$ed" <<'PY'
import sys
path, ed = sys.argv[1], sys.argv[2]
lang, title, desc = {
    "kr": ("ko", "사진 색칠 도안 · Moon &amp; Calm", "내 사진으로 인쇄용 색칠 도안을 만듭니다. 무료이고, 인터넷 없이도 되며, 사진은 기기 밖으로 나가지 않습니다."),
    "vn": ("vi", "Tranh tô màu từ ảnh · Moon &amp; Calm", "Biến ảnh của bạn thành trang tô màu để in. Miễn phí, dùng được khi không có mạng và ảnh không rời khỏi thiết bị."),
}[ed]
s = open(path, encoding="utf-8").read()
for old, new in [('<html lang="en">', f'<html lang="{lang}">'),
                 ("<title>Photo Coloring Pages · Moon &amp; Calm</title>", f"<title>{title}</title>"),
                 ('content="Turn your own photos into printable coloring pages. Free, works offline, and your photos never leave your device."', f'content="{desc}"')]:
    assert s.count(old) == 1, old
    s = s.replace(old, new)
open(path, "w", encoding="utf-8").write(s)
PY
done
cp -r "$HERE/intro" "$OUT/photo-coloring"
cp -r "$ROOT/material-estimator-en/app/src/main/assets/www" "$OUT/estimator"
cp -r "$ROOT/material-estimator-en/intro" "$OUT/material-takeoff"
add_url() { # <주소 경로> <원본 폴더>
  grep -q "netlify.app/$1/<" "$OUT/sitemap.xml" && return
  sed -i "s|</urlset>|<url><loc>https://moonandcalm.netlify.app/$1/</loc><lastmod>$(git -C "$ROOT" log -1 --format=%cs -- "$2")</lastmod></url></urlset>|" "$OUT/sitemap.xml"
}
add_url photo-coloring photo-coloring-en/intro
add_url coloring photo-coloring-en/app/src/main/assets/www
add_url coloring-kr photo-coloring-en/app/src/kr
add_url coloring-vn photo-coloring-en/app/src/vn
add_url material-takeoff material-estimator-en/intro
add_url estimator material-estimator-en/app/src/main/assets/www
printf '[build]\n  publish = "."\n' > "$OUT/netlify.toml"
echo "준비됨: $OUT ($(find "$OUT" -type f | wc -l)개 파일)"
