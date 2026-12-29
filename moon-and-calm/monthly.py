"""Makes the monthly large print word search (page 1 puzzle, page 2 answers).
Add a month to MONTHS, then run: python3 monthly.py 2027-01
Needs reportlab and the Liberation fonts."""
import math, pathlib, random, sys
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

MONTHS = {
    "2027-01": dict(
        file="january-2027-word-search.pdf", title="A Quiet January",
        intro=["Snow at the window, a kettle on the stove, and nowhere to be.",
               "Find the words across, down or diagonally. No words are backward."],
        words="Blanket Candle Cocoa Fireside Frost Icicle January Kettle Mittens Pine Quiet Scarf Sleigh Snow Starlight".split()),
    "2027-02": dict(
        file="february-2027-word-search.pdf", title="A Gentle February",
        intro=["A warm teacup, a letter from a friend, and the first small flowers.",
               "Find the words across, down or diagonally. No words are backward."],
        words="Bouquet Chocolate Crocus February Friend Heart Letter Ribbon Robin Snowdrop Sunshine Sweet Teacup Thaw Valentine".split()),
}
N, W, H = 13, 612, 792
INK, GOLD, GREY = HexColor("#1a2238"), HexColor("#fae3a6"), HexColor("#4a5673")
DIRS = [(0, 1), (1, 0), (1, 1)]
AVOID = "ASS SEX TIT CUM FAG GAY DIE DEAD KILL HELL DAMN SHIT PISS FUCK CUNT COCK DICK SLUT TWAT RAPE NAZI ANAL ANUS ARSE CRAP PORN HATE SUICIDE CANCER DEATH GOD GUN DRUG BUTT BOOB POOP FART TURD WANK HOMO SPIC COON KKK NIG".split()


def lines(g):
    """Every row, column and diagonal, read both ways."""
    out = ["".join(r) for r in g] + ["".join(c) for c in zip(*g)]
    for d in range(-N + 1, N):
        out.append("".join(g[r][r - d] for r in range(N) if 0 <= r - d < N))
        out.append("".join(g[r][N - 1 - (r - d)] for r in range(N) if 0 <= r - d < N))
    return out + [s[::-1] for s in out]


def count(ls, w):
    return sum(s.startswith(w, i) for s in ls for i in range(len(s)))


def make(words, seed):
    rnd = random.Random(seed)
    up = [w.upper() for w in words]
    for _ in range(50000):
        g, spots = [[None] * N for _ in range(N)], {}
        for k, w in enumerate(sorted(up, key=len, reverse=True)):
            options = []
            for dr, dc in DIRS:
                for r in range(N - dr * (len(w) - 1)):
                    for c in range(N - dc * (len(w) - 1)):
                        cells = [(r + dr * i, c + dc * i) for i in range(len(w))]
                        if all(g[y][x] in (None, ch) for (y, x), ch in zip(cells, w)):
                            options.append(((dr, dc), cells))
            if not options:
                break
            # Pick the direction first, so across, down and diagonal are balanced.
            d = rnd.choice(sorted({o[0] for o in options}))
            spots[w] = rnd.choice([o[1] for o in options if o[0] == d])
            for (y, x), ch in zip(spots[w], w):
                g[y][x] = ch
        if len(spots) < len(up):
            continue
        # The page promises across, down and diagonal, so each needs a few words.
        used = [(s[1][0] - s[0][0], s[1][1] - s[0][1]) for s in spots.values()]
        if min(used.count(d) for d in DIRS) < 3:
            continue
        for _ in range(50):
            full = [[ch or rnd.choice("AABCDEEFGHIKLMNOOPRSTUWY") for ch in row] for row in g]
            ls = lines(full)
            if all(count(ls, w) == 1 for w in up) and not any(count(ls, b) for b in AVOID):
                return full, spots
    sys.exit("No grid found")


def page(c, m, grid, spots, answers):
    def text(y, s, font, size, color=INK):
        c.setFont(font, size); c.setFillColor(color); c.drawCentredString(W / 2, y, s)
    c.setStrokeColor(INK)
    c.setLineWidth(2); c.rect(36, 36, W - 72, H - 72)
    c.setLineWidth(.7); c.rect(41, 41, W - 82, H - 82)
    c.setFillColor(HexColor("#ffffff"))
    for x in (36, W - 36):
        for y in (36, H - 36):
            c.circle(x, y, 4, fill=1)
    text(722, m["label"], "SB", 11)
    text(686, m["title"] + (" — Answers" if answers else ""), "TB", 32)
    c.setLineWidth(1); c.line(W / 2 - 70, 675, W / 2 + 70, 675)
    for i, s in enumerate(["Here is where every word was hiding."] if answers else m["intro"]):
        text(657 - 17 * i, s, "S", 13)
    cell = 31; x0 = (W - N * cell) / 2; top = 622
    if answers:
        c.setFillColor(GOLD)
        for y, x in {p for s in spots.values() for p in s}:
            c.rect(x0 + x * cell + 1, top - (y + 1) * cell + 1, cell - 2, cell - 2, stroke=0, fill=1)
        c.setLineWidth(1.3); c.setStrokeColor(HexColor("#9a7010"))
        for s in spots.values():  # a rounded outline around each word
            (r1, c1), (r2, c2) = s[0], s[-1]
            c.saveState()
            c.translate(x0 + (c1 + .5) * cell, top - (r1 + .5) * cell)
            c.rotate(-math.degrees(math.atan2(r2 - r1, c2 - c1)))
            h = 10.5 if r1 != r2 and c1 != c2 else 13  # neighboring diagonals sit closer
            c.roundRect(-13, -h, math.hypot(r2 - r1, c2 - c1) * cell + 26, 2 * h, h)
            c.restoreState()
    c.setStrokeColor(INK); c.setLineWidth(1.2)
    c.rect(x0 - 5, top - N * cell - 5, N * cell + 10, N * cell + 10)
    c.setFillColor(INK); c.setFont("SB", 22)
    for r in range(N):
        for k in range(N):
            c.drawCentredString(x0 + (k + .5) * cell, top - (r + .5) * cell - 7.8, grid[r][k])
    c.setFont("SB", 16)
    for i, w in enumerate(m["words"]):
        c.drawString(x0 + 8 + (i // 5) * 145, 184 - (i % 5) * 22, w)
    text(68, "Free monthly page from Moon & Calm. Print as many copies as you like.", "S", 10.5, GREY)
    text(53, "More free pages and quiet sounds: moonandcalm.netlify.app", "SB", 10.5, GREY)
    c.showPage()


def main(key):
    m = MONTHS[key]
    d = "/usr/share/fonts/truetype/liberation/Liberation"
    for n, f in (("S", "Sans-Regular"), ("SB", "Sans-Bold"), ("TB", "Serif-Bold")):
        pdfmetrics.registerFont(TTFont(n, f"{d}{f}.ttf"))
    names = "January February March April May June July August September October November December".split()
    m["label"] = f"MOON & CALM  ·  {names[int(key[5:]) - 1].upper()} {key[:4]}"
    grid, spots = make(m["words"], key)
    out = pathlib.Path(__file__).parent / "public" / "monthly" / m["file"]
    out.parent.mkdir(exist_ok=True)
    c = canvas.Canvas(str(out), pagesize=(W, H), invariant=1)
    c.setTitle(f"{m['title']} Word Search — Moon & Calm"); c.setAuthor("Moon & Calm")
    page(c, m, grid, spots, False); page(c, m, grid, spots, True); c.save()
    print(out)
    for w, s in spots.items():
        print(f"{w:10}", {(0, 1): "across", (1, 0): "down", (1, 1): "diagonal"}[(s[1][0] - s[0][0], s[1][1] - s[0][1])])


main(sys.argv[1])
