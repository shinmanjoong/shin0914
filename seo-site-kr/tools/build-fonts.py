"""화면에 쓰는 글자만 담은 웹폰트를 만든다.

사용법: pip install fonttools brotli
        python3 tools/build-fonts.py <원본 폰트 폴더>
원본 폴더에는 google/fonts 저장소의 DoHyeon-Regular.ttf,
IBMPlexSansKR-Regular.ttf, IBMPlexSansKR-SemiBold.ttf 가 있어야 한다.
"""
import pathlib, sys
from fontTools import subset

WWW = pathlib.Path(__file__).resolve().parent.parent / "www"
SOURCES = {"DoHyeon-Regular.ttf": "sign", "IBMPlexSansKR-Regular.ttf": "body-400", "IBMPlexSansKR-SemiBold.ttf": "body-600"}

text = "".join(f.read_text("utf-8") for f in sorted(WWW.glob("*.html")) + sorted(WWW.glob("*.js")))
chars = "".join(sorted({c for c in text if c.isprintable()} | {chr(i) for i in range(0x20, 0x7F)}))
for name, out in SOURCES.items():
    options = subset.Options(flavor="woff2", layout_features=["*"])
    font = subset.load_font(str(pathlib.Path(sys.argv[1]) / name), options)
    s = subset.Subsetter(options)
    s.populate(text=chars)
    s.subset(font)
    # 원본 폰트의 예약된 이름(Plex)은 고친 폰트에 쓸 수 없으므로 이름을 바꾼다 (OFL 3항)
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16):
            record.string = f"Yakdo-{out}"
    path = WWW / "fonts" / f"{out}.woff2"
    subset.save_font(font, str(path), options)
    print(path.name, path.stat().st_size)
(WWW / "fonts" / "chars.txt").write_text(chars + "\n", "utf-8")
