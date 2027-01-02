#!/usr/bin/env bash
# 사이트에 나오는 글자만 남긴 웹 글꼴을 만든다. 글을 고쳐 새 글자가 생기면 다시 돌린다.
# 준비: pip install fonttools brotli
# 사용: SAJU_APP=<saju-app 폴더> tools/subset-fonts.sh <Hahmlet[wght].ttf> <NotoSerifKR[wght].ttf> <IBM Plex Sans KR 글꼴 폴더>
#   원본: github.com/google/fonts 의 ofl/hahmlet, ofl/notoserifkr
#         npm @ibm/plex-sans-kr 의 fonts/complete/woff2/hinted
set -euo pipefail
HAHMLET=${1:?}; SERIF=${2:?}; PLEX=${3:?}
SITE=$(cd "$(dirname "$0")/../site" && pwd)
CHARS=$(mktemp); trap 'rm -f "$CHARS" "$CHARS.ttf"' EXIT
cat "$SITE"/*.html "$SITE"/en/*.html "$SITE"/js/*.js "$SITE"/js/ways/*.js > "$CHARS"
# 유료 풀이 글(비공개 저장소 saju-app)에 나오는 글자도 넣는다
cat "${SAJU_APP:?비공개 저장소 saju-app 폴더를 SAJU_APP에 지정하세요}"/web/*.js >> "$CHARS"
sub() { pyftsubset "$1" --flavor=woff2 --layout-features='kern,liga,calt,ccmp,locl,mark,mkmk,tnum' --output-file="$SITE/fonts/$2" "${@:3}"; }
fonttools varLib.instancer -q "$HAHMLET" wght=600 -o "$CHARS.ttf" # 제목은 굵기 600만 쓴다
sub "$CHARS.ttf" hahmlet.woff2 --text-file="$CHARS" --unicodes="U+20-7E"
sub "$PLEX/IBMPlexSansKR-Regular.woff2" plex-400.woff2 --text-file="$CHARS" --unicodes="U+20-7E"
sub "$PLEX/IBMPlexSansKR-SemiBold.woff2" plex-600.woff2 --text-file="$CHARS" --unicodes="U+20-7E"
sub "$SERIF" hanja.woff2 --text="甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥木火土金水 목화토금수$(grep -ohP '\p{Han}+' "$SITE"/js/ways/iching.js "$SITE"/js/ways/ziwei.js | tr -d '\n')"
ls -l "$SITE/fonts"
