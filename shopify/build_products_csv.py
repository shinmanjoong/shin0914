import csv, re
G = "https://shinspire535.gumroad.com/l/"
SAMPLE = "<p>Try before you buy: free sample at moonandcalm-books.netlify.app</p>"
def wyg(n, pages, extra, answers=True):
    a = ", answers included" if answers is True else (", solutions included" if answers == "sol" else "")
    return ("<p>What you get:</p><ul>\n"
            f"<li>{n}, {pages} printable pages (PDF)</li>\n"
            "<li>US Letter, 8.5 x 11 in (choose \"Fit to page\" for A4)</li>\n"
            f"<li>The same pages as our Amazon paperback{a}</li>\n"
            "<li>Print as many copies as you like for yourself and your household</li>\n</ul>")
def book(sub, intro, n, pages, answers=True):
    return f"<p>{sub}</p><p>{intro}</p>{wyg(n,pages,None,answers)}{SAMPLE}"

P = []  # (handle, gumroad_slug, title, price, compare, type, tags, body, summary, images)
P.append(("your-saju-decoded","saju","Your Saju, Decoded — A Practical Guide to Korean Four Pillars Astrology (eBook)",
 "9.99","", "Saju eBook",
 "ebook, astrology, saju, bazi, five-elements, four-pillars, korean-astrology, 2027-forecast, day-master",
 """<p><strong>Read your own Saju chart — no prior knowledge needed.</strong></p>
<p>Saju (사주), Korean Four Pillars astrology, turns your birth date and time into eight characters: four pillars of a stem and a branch. This guide teaches you to build that chart, find your Day Master and read what the pillars say, in plain English with worked examples.</p>
<p><strong>Inside (73 pages):</strong></p>
<ul>
<li>The Five Elements, ten Heavenly Stems and twelve Earthly Branches, explained simply</li>
<li>Step by step: build your Four Pillars from your birth date and time, with a fully worked example</li>
<li>In-depth portraits of all ten Day Masters: nature, strengths, blind spots, love, work and money, and what helps you</li>
<li>Balancing your elements, the Ten Gods, and the harmonies and clashes between branches</li>
<li>Luck cycles, and what 2027 — the Jeong-Mi year of the Fire Goat — brings each Day Master</li>
<li>A printable worksheet, quick-reference tables (the cycle of sixty, year pillars 1950–2029) and a glossary</li>
</ul>
<p><strong>Formats:</strong> PDF (6 × 9 in, print-ready) and EPUB (Kindle, Apple Books, Kobo).</p>
<p>Not sure yet? Read the <a href="/products/saju-starter">free starter</a> first.</p>
<p><em>For reflection and entertainment. Not a substitute for medical, financial, legal or psychological advice.</em></p>""",
 "73-page guide to reading your own Korean Saju chart, with a 2027 outlook. PDF + EPUB.",
 ["https://public-files.gumroad.com/01tmsupilag9mdryfz2r3oeenhq9","https://public-files.gumroad.com/zr4ba66at44evoz54160iu5f2prt","https://public-files.gumroad.com/hs4iaurguw9uepvl59xufidjp4nr"]))
P.append(("saju-starter","saju-starter","Your Saju, Decoded — Free Starter Edition (eBook)",
 "0.00","", "Saju eBook",
 "astrology, bazi, free-ebook, saju, five-elements, four-pillars, korean-astrology, day-master",
 """<p><strong>New to Korean Saju? Start here — free.</strong></p>
<p>Saju (사주), Korean Four Pillars astrology, reads the moment you were born as eight characters. At the center sits your Day Master: the element that stands for you.</p>
<p>This 19-page starter shows you:</p>
<ul>
<li>Yin, yang and the Five Elements in plain English</li>
<li>"Find Your Day Master in Two Minutes": a step-by-step method</li>
<li>A first look at all ten Day Masters — the image, the nature and the sentence each one lives by</li>
</ul>
<p><strong>Formats:</strong> PDF and EPUB (Kindle, Apple Books, Kobo).</p>
<p>Want the whole chart? The full guide, <a href="/products/your-saju-decoded">Your Saju, Decoded</a>, adds in-depth Day Master portraits, the Ten Gods, harmonies and clashes, luck cycles and a 2027 outlook for every Day Master.</p>
<p><em>For reflection and entertainment. Not a substitute for professional advice.</em></p>""",
 "Free 19-page starter: find your Day Master in minutes. PDF + EPUB.",
 ["https://public-files.gumroad.com/n6tb12jqe4zfae28ueqiy5l3ry84"]))
P.append(("bundle-all","bundle-all","The Complete Library: All 14 Moon & Calm Printable Books",
 "24.99","65.86","Bundle",
 "printable, bundle, seniors, sudoku, mazes, large-print, coloring-book, bible-puzzles, puzzle-books",
 """<p>Every Moon &amp; Calm printable book in one download: 14 large print PDFs with Bible puzzles, sudoku, mazes, coloring books and the Grandparents vs. Grandkids activity book.</p><p>14 books for $24.99 instead of $65.86 bought separately.</p><p>Included:</p><ul>
<li>8 Bible puzzle books (word search, cryptograms, missing vowels, trivia, word scramble and variety puzzles)</li>
<li>Large Print Sudoku for Seniors and Large Print Mazes for Seniors</li>
<li>Snug &amp; Merry, Frosty &amp; Cozy and Large Print Coloring Book for Seniors</li>
<li>Grandparents vs. Grandkids: The Activity Book for Two</li>
</ul><p>US Letter PDFs. Print as many copies as you like for yourself and your household.</p>""",
 "14 printable books for $24.99. Bought separately: $65.86.",
 ["https://public-files.gumroad.com/tam97x8ovbn4hw5j7z0qpe7rmyto"]))
P.append(("bundle-bible","bundle-bible","Bible Puzzle Collection: 8 Large Print Bible Puzzle Books",
 "19.99","38.92","Bundle",
 "printable, bundle, seniors, kjv, cryptograms, large-print, word-search, bible-puzzles, christian-gifts",
 """<p>Every Moon &amp; Calm Bible puzzle book in one download: 8 large print printable PDFs with word searches, cryptograms, missing vowels, trivia, word scrambles, sudoku and mazes from the King James Version.</p><p>8 books for $19.99 instead of $38.92 bought separately.</p><p>Included:</p><ul>
<li>Large Print Bible Puzzle Book for Seniors</li>
<li>Large Print Bible Verse Puzzles for Seniors</li>
<li>Large Print Bible Variety Puzzles for Seniors</li>
<li>Large Print Bible Verse Word Search for Seniors</li>
<li>Large Print Bible Verse Cryptograms for Seniors</li>
<li>Large Print Bible Missing Vowels for Seniors</li>
<li>Large Print Bible Trivia for Seniors</li>
<li>Large Print Bible Word Scramble for Seniors</li>
</ul><p>US Letter PDFs. Print as many copies as you like for yourself and your household.</p>""",
 "8 printable Bible puzzle books for $19.99. Bought separately: $38.92.",
 ["https://public-files.gumroad.com/mvsiezt95jn410ofk6knpoamd4fm"]))
B = "Printable Bible Puzzle Book"
P += [
 ("bible-puzzle-book","bible-puzzle-book","Large Print Bible Puzzle Book for Seniors","4.99","",B,
  "printable, seniors, kjv, sudoku, mazes, large-print, word-search, bible-puzzles, christian-gifts",
  book("100 Relaxing Puzzles: Word Search, Sudoku, Word Scramble &amp; Mazes","Four favorite puzzle types with a faith-filled theme, printed in big, clear type with one puzzle per page.","100 puzzles",146),
  "100 word searches, sudoku, word scrambles and mazes. 146-page PDF.",["https://public-files.gumroad.com/y09bmzahknw5hk1muk3nxlbp8wj2"]),
 ("bible-verse-puzzles","bible-verse-puzzles","Large Print Bible Verse Puzzles for Seniors","4.99","",B,
  "printable, seniors, kjv, cryptograms, large-print, word-search, bible-trivia, bible-puzzles, christian-gifts",
  book("100 Faith-Filled Brain Exercises: Verse Word Search, Cryptograms, Missing Vowels &amp; Bible Trivia","Puzzles built around well-loved KJV verses, so every page is a small moment with Scripture.","100 puzzles",144),
  "100 puzzles built on KJV verses, answers included. 144-page PDF.",["https://public-files.gumroad.com/fbvxxn6b0ierdm3rm7fg8188rfr9"]),
 ("bible-variety-puzzles","bible-variety-puzzles","Large Print Bible Variety Puzzles for Seniors","4.99","",B,
  "printable, seniors, kjv, mazes, cryptograms, large-print, word-search, bible-puzzles, christian-gifts",
  book("100 Faith-Filled Puzzles: Verse Word Search, Cryptograms, Missing Vowels, Bible Trivia, Sudoku, Word Scramble &amp; Mazes","Seven puzzle types in one book: the perfect sampler for anyone who likes a little of everything.","100 puzzles",130),
  "100 puzzles of 7 types, answers included. 130-page printable PDF.",["https://public-files.gumroad.com/dv2vvchzlrfu9hu4xwgm5ke4dtbu"]),
 ("bible-verse-word-search","bible-verse-word-search","Large Print Bible Verse Word Search for Seniors","4.99","",B,
  "printable, seniors, kjv, large-print, word-search, bible-verses, bible-puzzles, christian-gifts",
  book("100 Word Search Puzzles from Beloved KJV Verses, One Verse and One Big Grid per Page, with Answers","One beloved KJV verse and one big word search on every page, with the key words printed in bold.","100 puzzles",130),
  "100 word searches, one KJV verse per page. 130-page printable PDF.",["https://public-files.gumroad.com/anzhiz5m7r003dvaozt224x1jpef"]),
 ("bible-verse-cryptograms","bible-verse-cryptograms","Large Print Bible Verse Cryptograms for Seniors","4.99","",B,
  "printable, seniors, kjv, proverbs, cryptograms, large-print, bible-puzzles, christian-gifts",
  book("100 Cryptogram Puzzles of Wisdom from the Book of Proverbs (KJV), with Starter Letters, Code Key and Answers","Crack the letter code to reveal wisdom from Proverbs. Starter letters and a code key on every page.","100 puzzles",120),
  "100 cryptograms from Proverbs with starter letters. 120-page PDF.",["https://public-files.gumroad.com/zp06f41q7rkdw3zampmdsr2z0nm3"]),
 ("bible-missing-vowels","bible-missing-vowels","Large Print Bible Missing Vowels for Seniors","4.99","",B,
  "printable, seniors, psalms, kjv, large-print, word-puzzles, bible-puzzles, christian-gifts",
  book("100 Fill-in-the-Vowel Puzzles from the Psalms (KJV), Extra-Large Letters and Writing Lines, with Answers","Put the A, E, I, O and U back into verses from all 150 Psalms, in extra-large letters.","100 puzzles",120),
  "100 extra-large fill-in-the-vowel puzzles from the Psalms. 120-page PDF.",["https://public-files.gumroad.com/2x24po4uhpik6svgwn3hlfgylk5v"]),
 ("bible-trivia","bible-trivia","Large Print Bible Trivia for Seniors","3.99","",B,
  "printable, seniors, kjv, large-print, bible-study, bible-quiz, bible-trivia, bible-puzzles, christian-gifts",
  book("300 Multiple-Choice Questions in 50 Quizzes: Finish the Verse and Name the Book (KJV), with Answers","Fifty multiple-choice quizzes from Genesis to Revelation. Great for Bible study groups.","300 questions",68),
  "300 questions in 50 quizzes, answers included. 68-page printable PDF.",["https://public-files.gumroad.com/3imktkpnsyo9jp24geozpz3sofv1"]),
 ("bible-word-scramble","bible-word-scramble","Large Print Bible Word Scramble for Seniors","4.99","",B,
  "printable, seniors, kjv, large-print, bible-study, word-scramble, bible-puzzles, christian-gifts",
  book("100 Puzzles and 1,000 Words from Favorite Bible Chapters (KJV), Genesis to Revelation, with Answers","Ten scrambled words on every page, all from one favorite Bible chapter.","100 puzzles",122),
  "100 puzzles, 1,000 words, answers included. 122-page printable PDF.",["https://public-files.gumroad.com/ga3e1njmn1cxa1gnqic3x9afruda"]),
 ("sudoku","sudoku","Large Print Sudoku for Seniors","4.99","","Printable Puzzle Book",
  "printable, seniors, sudoku, large-print, easy-sudoku, number-puzzles, hard-sudoku, puzzle-books",
  book("150 Easy to Hard Puzzles, One Giant 9 x 9 Grid per Page, with Solutions","One giant 9 x 9 grid per page with bold numbers. Fifty easy, fifty medium and fifty hard.","150 puzzles",180,"sol"),
  "150 puzzles, one giant grid per page, with solutions. 180-page PDF.",["https://public-files.gumroad.com/d340wpk8rwmhlgy4ngs7lsjf1fcc"]),
 ("mazes","mazes","Large Print Mazes for Seniors","4.99","","Printable Puzzle Book",
  "printable, relaxation, seniors, mazes, large-print, maze-book, puzzle-books",
  book("120 Relaxing Mazes from Easy to Hard, Thick Lines and One Maze per Page, with Solutions","Thick lines and wide paths. Forty easy, forty medium and forty hard mazes.","120 mazes",156,"sol"),
  "120 mazes from easy to hard, with solutions. 156-page printable PDF.",["https://public-files.gumroad.com/1pehxgv214gynwi58yd1a5frddhp"]),
 ("coloring-seniors","coloring-seniors","Large Print Coloring Book for Seniors","3.99","","Printable Coloring Book",
  "printable, relaxation, seniors, mandala, large-print, coloring-book, coloring-pages, adult-coloring, bold-and-easy",
  book("50 Bold and Easy Designs for Relaxation: Flowers, Animals, Home &amp; Garden and Simple Mandalas","Big shapes, thick outlines and no tiny details. Made for steady, relaxing coloring with markers or pencils.","50 designs",108,False),
  "50 simple designs with thick outlines. Instant printable PDF.",["https://public-files.gumroad.com/y6xbfjv786nq5g6h606w0btmzgrz"]),
 ("snug-merry","snug-merry","Snug & Merry: Christmas Coloring Book","3.99","","Printable Coloring Book",
  "printable, cozy, holiday, coloring-book, coloring-pages, adult-coloring, christmas-coloring, kids-coloring, bold-and-easy",
  book("Christmas Coloring Book for Adults and Kids: 40 Bold &amp; Easy Cozy Holiday Designs","Cozy cottages, mugs of cocoa, sleepy pets and twinkling trees, drawn with bold, easy lines for a calm holiday coloring session.","40 designs",88,False),
  "40 bold and easy Christmas designs to print at home. Instant PDF.",["https://public-files.gumroad.com/lftqjf0q2oyzjkvs1mtwo8fbv0zv","https://public-files.gumroad.com/le0srxrkk5oxk2fftte47gdr8f0f"]),
 ("frosty-cozy","frosty-cozy","Frosty & Cozy: Winter Coloring Book","3.99","","Printable Coloring Book",
  "printable, snowman, cozy, coloring-book, coloring-pages, adult-coloring, kids-coloring, bold-and-easy, winter-coloring",
  book("Winter Coloring Book for Adults and Kids: 40 Bold &amp; Easy Snowy Designs","Snowmen, mittens, warm drinks and frosty landscapes. A gentle winter book that lasts all season long, not just Christmas.","40 designs",88,False),
  "40 bold and easy winter designs to print at home. Instant PDF.",["https://public-files.gumroad.com/yc8nkeytoln3rhr6mgeppnhl2aal"]),
 ("grandparents-vs-grandkids","grandparents-vs-grandkids","Grandparents vs. Grandkids: The Activity Book for Two","4.99","","Printable Activity Book",
  "printable, trivia, grandparents, grandkids, activity-book, kids-activities, family-games, would-you-rather",
  book("The Activity Book for Two: Trivia Battles, Word Search Races, Drawing Games, Would You Rather and Sudoku","A friendly competition across the generations: quiz each other, race through word searches, draw together and keep score.","6 game chapters",106),
  "6 chapters of games for two generations. 106-page printable PDF.",["https://public-files.gumroad.com/fit17xnjlrcnfqxro5ysihra284z"]),
]
assert len(P) == 18

COLS = ["Title","URL handle","Description","Vendor","Type","Tags","Collection","Published on online store","Status",
        "Option1 name","Option1 value","Price","Compare-at price","Charge tax","Requires shipping","Fulfillment service",
        "Product image URL","Image position","Image alt text","Gift card","SEO title","SEO description"]
rows = []
for h, slug, title, price, cmp_, typ, tags, body, summ, imgs in P:
    body = body + ("<p><strong>Instant download</strong> after purchase — a download link is also sent to your email.</p>"
                   f"<p><em>Buying from the EU or UK? Please purchase through our <a href=\"{G}{slug}\">Gumroad store</a>.</em></p>")
    seo = (title + " | Moon & Calm")
    if len(seo) > 70: seo = title[:70]
    tag_list = tags + ", ebook-store"
    r = dict.fromkeys(COLS, "")
    r.update({"Title": title, "URL handle": h, "Description": body, "Vendor": "Moon & Calm", "Type": typ,
              "Tags": tag_list, "Collection": "eBooks", "Published on online store": "true", "Status": "draft",
              "Option1 name": "Title", "Option1 value": "Default Title", "Price": price, "Compare-at price": cmp_,
              "Charge tax": "true", "Requires shipping": "false", "Fulfillment service": "manual",
              "Product image URL": imgs[0], "Image position": "1", "Image alt text": title, "Gift card": "false",
              "SEO title": seo, "SEO description": summ[:160]})
    rows.append(r)
    for i, u in enumerate(imgs[1:], start=2):
        x = dict.fromkeys(COLS, ""); x.update({"URL handle": h, "Product image URL": u, "Image position": str(i), "Image alt text": title})
        rows.append(x)
with open("/home/user/shin0914/shopify/products_ebooks.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=COLS); w.writeheader(); w.writerows(rows)
print(len(P), "products,", len(rows), "rows")
