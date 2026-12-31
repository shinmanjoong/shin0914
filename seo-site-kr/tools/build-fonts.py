"""화면에 쓰는 글자만 담은 웹폰트를 만든다.

사용법: pip install fonttools brotli
        python3 tools/build-fonts.py <PretendardVariable.ttf>
원본은 github.com/orioncactus/pretendard 의
packages/pretendard/dist/public/variable/PretendardVariable.ttf
"""
import pathlib, sys
from fontTools import subset
from fontTools.varLib import instancer

WWW = pathlib.Path(__file__).resolve().parent.parent / "www"
text = "".join(f.read_text("utf-8") for f in sorted(WWW.glob("*.html")) + sorted(WWW.glob("*.js")))
chars = "".join(sorted({c for c in text if c.isprintable()} | {chr(i) for i in range(0x20, 0x7F)}))
options = subset.Options(flavor="woff2")
font = subset.load_font(sys.argv[1], options)
s = subset.Subsetter(options)
s.populate(text=chars)
s.subset(font)
instancer.instantiateVariableFont(font, {"wght": (400, 400, 800)}, inplace=True)
# 원본 폰트의 예약된 이름은 고친 폰트에 쓸 수 없으므로 이름을 바꾼다 (OFL 3항)
for record in font["name"].names:
    if record.nameID not in (0, 13, 14) and "pretendard" in record.toUnicode().lower():
        record.string = "Yakdo"
path = WWW / "fonts" / "yakdo.woff2"
subset.save_font(font, str(path), options)
print(path.name, path.stat().st_size)
(WWW / "fonts" / "chars.txt").write_text(chars + "\n", "utf-8")
