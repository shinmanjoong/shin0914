#!/usr/bin/env python3
"""Builds the Moon & Calm site into public/. Run: python3 build.py

Every page is plain HTML with the full list already in it, so search engines
and link previews see the content without running JavaScript.
"""
import html, json, pathlib

SITE = "https://moonandcalm.netlify.app"  # change to the real address, then rebuild
BOOKS = "https://moonandcalm-books.netlify.app"
YT = "https://www.youtube.com/@moonandcalm"
UPDATED = "2026-12-27"
# Paste the code from beehiiv (Subscribers > Subscribe forms > Get embed code) into beehiiv-embed.html, then rebuild.
# While that file is missing or empty, the site shows no sign-up at all.
EMBED = pathlib.Path(__file__).parent / "beehiiv-embed.html"
EMBED = EMBED.read_text(encoding="utf-8").strip() if EMBED.exists() else ""
OUT = pathlib.Path(__file__).parent / "public"
e = html.escape

FREE = BOOKS + "/free/"
# title, detail, url, tags, extra search words
PRINT = [
    ("Bible word search: Psalm 23", "15 words from the KJV in a big 13 x 13 grid. Answers on page 2.", FREE + "free-bible-word-search-psalm-23.pdf", "scripture verse church"),
    ("Easy sudoku", "One giant 9 x 9 grid with bold numbers. Answers on page 2.", FREE + "free-large-print-sudoku.pdf", "number puzzle"),
    ("Easy maze: The Quiet Garden", "Thick lines and wide paths. Answer on page 2.", FREE + "free-large-print-maze.pdf", "labyrinth"),
    ("Winter coloring page: First Snow", "A bold, simple bunny in the snow.", FREE + "free-winter-coloring-page.pdf", "colouring rabbit christmas"),
]
# title, length, video id, tags, group on the topic page, extra search words
SOUND = [
    ("Rain on a camper van", "5 hours", "phm7-Fik_0s", "sleep", "Rain", "roof cozy"),
    ("Rain on a night train", "5 hours", "a8dJWXuaOF4", "sleep", "Rain", "railway"),
    ("Gentle rain on leaves", "3 hours 50 minutes", "B18LBs0j8hI", "sleep", "Rain", "forest"),
    ("Rain and distant thunder", "3 hours 50 minutes", "vkTN6ri8Tkg", "sleep", "Rain", "storm forest stream"),
    ("Night ocean waves", "3 hours 50 minutes", "6RK0KjiS0zw", "sleep", "Water and wind", "sea beach"),
    ("Forest stream with birds", "5 hours", "kJlAq8H0VuM", "sleep focus", "Water and wind", "river water nature"),
    ("Blizzard night wind", "5 hours", "_REOKWgjccA", "sleep", "Water and wind", "winter snow storm"),
    ("Summer night crickets", "5 hours", "qDaNSAfcHDY", "sleep", "Quiet nights", "insects countryside"),
    ("Snowy cabin fireplace", "5 hours", "CBPgZlgDTHs", "sleep", "Quiet nights", "fire crackling winter"),
    ("Pink noise", "5 hours", "bk2M7pSWyTM", "sleep focus", "Quiet nights", "white noise steady"),
    ("Rainy night study room", "3 hours", "grx9brbGtr8", "focus", "Rooms to work in", "studying desk"),
    ("Rain on a study window", "3 hours", "jyDBOyO7WXk", "focus", "Rooms to work in", "rainy night reading studying"),
    ("Quiet library at dawn", "2 hours", "rYKQsKEunhw", "focus", "Rooms to work in", "books reading studying"),
    ("Rainy night cafe", "3 hours", "7efdQQ0Hbuc", "focus", "Rooms to work in", "coffee shop"),
    ("Singing bowls", "2 hours", "55KkJ5aTIS0", "focus", "Steady sound", "meditation"),
]
FAQ = [
    ("Is the free library really free?", "Yes. The printable pages download straight away and the sounds play on YouTube. You do not need an account or an email address for either. Our full books are sold separately."),
    ("How large is the print?", "Our large print books use type of 16 points or larger, with one puzzle to a page. The free pages come from those books."),
    ("What paper do I need?", "The pages are US Letter, 8.5 x 11 inches. On A4 paper, choose \"Fit to page\" when you print."),
    ("Can I make copies for a group?", "Yes. Print as many copies of the free pages as you like for your family, Bible study group or care home. For a whole book, one copy covers your household and one group leader. If several leaders or staff will print, there is an organization license."),
]

ICON = {
    "print": '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 4h11l6 6v18H8z"/><path d="M19 4v6h6M12 16h9M12 20h9M12 24h6"/></svg>',
    "sound": '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 13v6M11 9v14M16 5v22M21 10v12M26 13v6"/></svg>',
}
MOON = '<svg class="moon" viewBox="0 0 48 48" aria-hidden="true"><path d="M29 6a19 19 0 1 0 14 27A17 17 0 0 1 29 6z" fill="#e9c97a"/><path d="M38 9l1.6 4.4L44 15l-4.4 1.6L38 21l-1.6-4.4L32 15l4.4-1.6z" fill="#fbeec9"/></svg>'

# Word search shown in the hero: (word, row, column, row step, column step)
WORDS = [("MOON", 0, 1, 0, 1), ("CALM", 1, 6, 1, 0), ("REST", 2, 0, 1, 1), ("RAIN", 6, 0, 0, 1), ("STAR", 7, 3, 0, 1)]
FILL = "KUEDPHGYBLIVWFJTEOUCDGPHKYUBEIWVLDFGOHPEUYKBCIDVGWLEUHFPYOBKDEGI"


def word_grid():
    g = [list(FILL[r * 8:r * 8 + 8]) for r in range(8)]
    for w, r, c, dr, dc in WORDS:
        for i, ch in enumerate(w):
            g[r + dr * i][c + dc * i] = ch
    return g


def item(kind, title, detail, url, tags, extra):
    label = "Download PDF" if kind == "print" else "Play on YouTube"
    hay = f"{title} {detail} {tags} {extra} {'printable puzzle large print' if kind == 'print' else 'sounds ambience'}".lower()
    return (f'<li class="item" data-tags="{tags}" data-text="{e(hay)}"><a href="{e(url)}"{"" if kind == "print" else " rel=noopener"}>'
            f'<span class="ico {kind}">{ICON[kind]}</span><span class="txt"><strong>{e(title)}</strong><span>{e(detail)}</span></span>'
            f'<span class="act">{label}</span></a></li>')


def sound(s):
    return item("sound", s[0], s[1], "https://www.youtube.com/watch?v=" + s[2], s[3], s[5])


def ld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace("<", "\\u003c") + "</script>"


def page(path, title, desc, og_title, og_desc, og_img, og_alt, body, data):
    url = SITE + path
    og = f"{SITE}/og/{og_img}.png"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="google-site-verification" content="OT7MZsv7Fay7mfdBy2TIsxk9mHSL-nIBEFv9FBcBaNw">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Moon &amp; Calm">
<meta property="og:locale" content="en_US">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(og_title)}">
<meta property="og:description" content="{e(og_desc)}">
<meta property="og:image" content="{og}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{e(og_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(og_title)}">
<meta name="twitter:description" content="{e(og_desc)}">
<meta name="twitter:image" content="{og}">
<meta name="theme-color" content="#141b30">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/literata-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
{"".join(ld(d) for d in data)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
<a class="brand" href="/">{MOON}<span>Moon &amp; Calm</span></a>
<nav aria-label="Main"><a href="/#library">Free library</a><a href="/sleep-sounds/">Sleep<span> sounds</span></a><a href="/study-sounds/">Study<span> sounds</span></a><a href="{BOOKS}/">Books</a></nav>
</div></header>
<main id="main">
{body}
</main>
<footer><div class="wrap">
<p class="brand">{MOON}<span>Moon &amp; Calm</span></p>
<p>Large print puzzles, coloring pages and long, gentle sounds.</p>
<ul><li><a href="{BOOKS}/">Books</a></li><li><a href="{YT}" rel="me noopener">YouTube</a></li><li><a href="{BOOKS}/#groups">Group licenses</a></li><li><a href="{BOOKS}/terms">Terms</a></li><li><a href="/privacy/">Privacy</a></li></ul>
<p>© 2026 Moon &amp; Calm</p>
</div></footer>
</body>
</html>
"""


SIGNUP = f"""<section class="signup" id="monthly" aria-labelledby="monthly-h"><div class="wrap">
<div><h2 id="monthly-h">One new puzzle page, once a month</h2>
<p>A free large print page to print, with a short note on new books and sounds. Unsubscribe whenever you like.</p></div>
<div>{EMBED}<p class="fine">We use your address only for a welcome email and this monthly email. <a href="/privacy/">Privacy</a></p></div>
</div></section>""" if EMBED else ""

MONTHLY_LINK = '<a class="text" href="#monthly">Get a new page each month</a>' if EMBED else '<a class="text" href="/sleep-sounds/">Go to sleep sounds</a>'

ORG = {"@context": "https://schema.org", "@type": "Organization", "@id": SITE + "/#org", "name": "Moon & Calm", "url": SITE + "/", "logo": SITE + "/icon-512.png", "sameAs": [YT, BOOKS + "/"]}


def crumbs(name, path):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Moon & Calm", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": name, "item": SITE + path}]}


def itemlist(name, rows):
    return {"@context": "https://schema.org", "@type": "ItemList", "name": name, "itemListElement": [
        {"@type": "ListItem", "position": i, "name": n, "url": u} for i, (n, u) in enumerate(rows, 1)]}


def yurl(s):
    return "https://www.youtube.com/watch?v=" + s[2]


def home():
    grid = "".join(f'<button type="button" data-r="{r}" data-c="{c}" aria-label="{ch}, row {r+1}, column {c+1}">{ch}</button>'
                   for r, row in enumerate(word_grid()) for c, ch in enumerate(row))
    words = "".join(f"<li>{w[0]}</li>" for w in WORDS)
    n = len(PRINT) + len(SOUND)
    count = lambda t: sum(t in s[3].split() for s in SOUND)
    chips = [("all", "Everything", n), ("print", "To print", len(PRINT)), ("sleep", "For sleep", count("sleep")), ("focus", "For study", count("focus"))]
    body = f"""<section class="hero"><div class="wrap">
<div class="say"><h1>Large print puzzles and quiet sounds for a calmer hour</h1>
<p>Print a page or put the rain on. It is all free, with no sign-up.</p>
<p class="go"><a class="btn" href="#library">Open the free library</a>{MONTHLY_LINK}</p></div>
<div class="play"><div class="sheet"><p id="ws-help">Try one now. Tap the first letter of a word, then the last.</p>
<div class="grid" id="ws" role="group" aria-label="Word search" aria-describedby="ws-help">{grid}</div>
<ul class="words" id="ws-words">{words}</ul><p class="status" id="ws-status" role="status"></p></div></div>
</div></section>
<section class="library" id="library" aria-labelledby="lib-h"><div class="wrap">
<h2 id="lib-h">The free library</h2>
<div class="tools" id="tools" hidden><label for="q">Search the library</label><input id="q" type="search" placeholder="rain, sudoku, train" autocomplete="off">
<div class="chips" role="group" aria-label="Show">{"".join(f'<button type="button" data-f="{f}" aria-pressed="{"true" if f == "all" else "false"}">{l} <span>{c}</span></button>' for f, l, c in chips)}</div></div>
<p class="count" id="count" role="status"></p>
<ul class="items" id="items">{"".join(item("print", p[0], p[1], p[2], "print", p[3]) for p in PRINT)}{"".join(sound(s) for s in SOUND)}</ul>
<p id="none" hidden>Nothing matches that yet. Try a shorter word, or <button type="button" class="linkish" id="reset">show everything</button>.</p>
<p class="more">More about the sounds: <a href="/sleep-sounds/">sounds for sleep</a> and <a href="/study-sounds/">sounds for studying</a>.</p>
</div></section>
{SIGNUP}
<section class="books" aria-labelledby="books-h"><div class="wrap">
<h2 id="books-h">When one page is not enough</h2>
<p class="lead">There are 14 printable books, each with a free sample to try first.</p>
<ul class="shelves">
<li><a href="{BOOKS}/#shop"><strong>Bible puzzles</strong><span>Word searches, cryptograms, trivia and more, from the King James Version</span></a></li>
<li><a href="{BOOKS}/#shop"><strong>Sudoku and mazes</strong><span>Big grids and thick lines, one to a page</span></a></li>
<li><a href="{BOOKS}/#shop"><strong>Coloring</strong><span>Bold, simple designs for relaxed afternoons</span></a></li>
<li><a href="{BOOKS}/#groups"><strong>Churches and care homes</strong><span>One license covers everyone at your location</span></a></li>
</ul></div></section>
<section class="faq" aria-labelledby="faq-h"><div class="wrap"><h2 id="faq-h">Questions</h2>
{"".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in FAQ)}</div></section>
<script src="/app.js" defer></script>"""
    data = [ORG, {"@context": "https://schema.org", "@type": "WebSite", "name": "Moon & Calm", "url": SITE + "/", "publisher": {"@id": SITE + "/#org"}},
            itemlist("Moon & Calm free library", [(p[0], p[2]) for p in PRINT] + [(s[0], yurl(s)) for s in SOUND]),
            {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]
    return page("/", "Free Large Print Puzzles & Sleep Sounds | Moon & Calm",
                "Free large print puzzles to print at home, plus long rain, ocean and fireplace sounds for sleep and study. No sign-up needed.",
                "Print a puzzle. Put the rain on.", "Free large print puzzles and long, gentle sounds. No sign-up needed.",
                "home", "Moon & Calm: Print a puzzle. Put the rain on.", body, data)


def topic(path, tag, h1, intro, tips_h, tips, title, desc, ogt, ogd, img, other):
    rows = [s for s in SOUND if tag in s[3].split()]
    groups = list(dict.fromkeys(s[4] for s in rows))
    lists = "".join(f'<h2>{e(g)}</h2><ul class="items">{"".join(sound(s) for s in rows if s[4] == g)}</ul>' for g in groups)
    body = f"""<section class="hero small"><div class="wrap"><div class="say"><h1>{e(h1)}</h1><p>{e(intro)}</p></div></div></section>
<section class="library"><div class="wrap">{lists}
<div class="tips"><h2>{e(tips_h)}</h2><ul>{"".join(f"<li>{e(t)}</li>" for t in tips)}</ul></div>
<p class="more">{other}</p></div></section>
{SIGNUP}"""
    return page(path, title, desc, ogt, ogd, img, "Moon & Calm: " + ogt, body, [crumbs(h1, path), itemlist(h1, [(s[0], yurl(s)) for s in rows])])


PRIVACY_MONTHLY = """<h2>The monthly puzzle page</h2>
<p>If you sign up, we collect your email address. We use it to send a welcome email, then one email about once a month, with a free page to print and a short note on new books and sounds. Our email service, beehiiv, stores the address, sends the email and may record whether it was opened or a link was clicked. We never sell or share your address.</p>
<p>The sign-up form is loaded from beehiiv on the home page and the two sounds pages, even if you do not sign up. beehiiv and the security services it uses may set cookies to block automated sign-ups, and may measure how the form loads. The form also loads its lettering from Google Fonts. These companies receive your IP address and browser details, as any website does. <a href="https://www.beehiiv.com/privacy">Read beehiiv's privacy policy</a>.</p>
<p>To stop, use the unsubscribe link at the bottom of any email.</p>
""" if EMBED else ""


PRIVACY_FORM = " The monthly sign-up form is the one exception, explained below." if EMBED else ""

PRIVACY = f"""<section class="hero small"><div class="wrap"><div class="say"><h1>Privacy</h1></div></div></section>
<section class="library"><div class="wrap prose">
<p>You can use the free library without giving us any information. This site has no accounts, and we do not add advertising cookies or tracking tools of our own.{PRIVACY_FORM}</p>
{PRIVACY_MONTHLY}<h2>Links to other sites</h2>
<p>The sounds play on YouTube, and the books are on <a href="{BOOKS}/">our book site</a>. Those sites have their own privacy policies, including <a href="{BOOKS}/privacy">the one for our books</a>.</p>
<p>Last updated: December 2026</p>
</div></section>"""


def plain(path, h1, title, desc, text, img="home"):
    body = f'<section class="hero small"><div class="wrap"><div class="say"><h1>{h1}</h1><p>{text}</p><p class="go"><a class="btn" href="/#library">Back to the free library</a></p></div></div></section>'
    return page(path, title, desc, h1, desc, img, "Moon & Calm", body, []).replace('<link rel="canonical"', '<meta name="robots" content="noindex">\n<link rel="canonical"')


def main():
    pages = {
        "/": home(),
        "/sleep-sounds/": topic("/sleep-sounds/", "sleep", "Long sleep sounds: rain, waves, wind and night air",
            "Free sounds that run from almost four hours to five. Choose the weather you like to fall asleep to.",
            "Before you press play", ["Keep the volume just loud enough to cover the room, no louder.", "Turn the screen face down or dim it fully.", "If you wake when a sound stops, pick one of the five-hour ones."],
            "Free Sleep Sounds: Rain, Ocean & Fireplace | Moon & Calm", "Free sleep sounds, up to 5 hours long: rain on a camper van, a night train, ocean waves, crickets, a cabin fireplace and pink noise.",
            "Choose the weather you fall asleep to", "Rain, waves, wind and night air. Free sounds, up to five hours long.", "sleep",
            'Need to concentrate instead? Try the <a href="/study-sounds/">study sounds</a>, or <a href="/#library">print a puzzle</a>.'),
        "/study-sounds/": topic("/study-sounds/", "focus", "Study sounds: a library, a cafe and a rainy desk",
            "Free background sounds for reading, homework and long afternoons of work. They run from two hours to five.",
            "Using them for work", ["Let the length set the session: two hours of library, then a proper break.", "If words distract you, choose the stream or pink noise over the cafe.", "Leave it playing in another tab and keep the video out of sight."],
            "Study Sounds: Library, Cafe & Rain Ambience | Moon & Calm", "Free study sounds, 2 to 5 hours long: a quiet library at dawn, a rainy cafe, a study room, a forest stream, singing bowls and pink noise.",
            "A quiet library, wherever you are", "Library, cafe and rainy desk. Free background sounds for study and work.", "study",
            'Finished for the day? Here are the <a href="/sleep-sounds/">sleep sounds</a>, or <a href="/#library">print a puzzle</a>.'),
        "/privacy/": page("/privacy/", "Privacy | Moon & Calm", "What this Moon & Calm site collects about you, and what it does not.", "Privacy at Moon & Calm", "What this site collects, and what it does not.", "home", "Moon & Calm", PRIVACY, [crumbs("Privacy", "/privacy/")]),
    }
    for path, text in pages.items():
        f = OUT / path.strip("/") / "index.html"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text, encoding="utf-8")
    urls = "".join(f"<url><loc>{SITE}{p}</loc><lastmod>{UPDATED}</lastmod></url>" for p in pages)
    (OUT / "404.html").write_text(plain("/404", "That page is not here", "Page not found | Moon & Calm", "This page has moved or never existed.", "The link may be old. The free puzzles and sounds are all in the library."), encoding="utf-8")
    (OUT / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
    (OUT / "favicon.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="#141b30"/><path d="M28 9a16 16 0 1 0 12 22A14 14 0 0 1 28 9z" fill="#e9c97a"/></svg>')


if __name__ == "__main__":
    main()
