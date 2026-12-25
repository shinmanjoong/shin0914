#!/usr/bin/env python3
"""Build SEO rewrites of Korea Plus posts from current live content.

Adds: quick-answer box, question-style subheadings, verified AI images
(labeled), a Korean words table and an FAQ. Existing text is kept as is.
Usage: build.py IMGBASE   (base URL where ai-images/*.jpg are served)
"""
import re, sys, html, os

HERE = os.path.dirname(os.path.abspath(__file__))
IMGBASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else '../ai-images'

TD = 'padding:8px;border:1px solid #e2d8ca;'
TH = 'text-align:left;' + TD


def box(text):
    return ('<div style="background:#fff7ec;border-left:4px solid #e08a3c;padding:14px 18px;'
            'margin:0 0 1.6em;border-radius:8px;"><p style="margin:0 0 6px;"><b>Quick answer</b></p>'
            f'<p style="margin:0;">{text}</p></div>\n')


def fig(img, alt, cap):
    return ('<div class="kp-figure" style="margin:1.8em 0;text-align:center;">'
            f'<img src="{IMGBASE}/ai-{img}.jpg" alt="{html.escape(alt)}" width="1200" height="800" '
            'loading="lazy" style="max-width:100%;height:auto;border-radius:12px;" />'
            '<div style="font-size:13px;color:#7a7268;margin-top:8px;line-height:1.5;">'
            f'{cap}<br />AI-generated illustration</div></div>\n')


def words(title, rows):
    body = ''.join(f'<tr><td style="{TD}">{k}</td><td style="{TD}">{r}</td><td style="{TD}">{m}</td></tr>'
                   for k, r, m in rows)
    return (f'<h3>{title}</h3>\n<table style="width:100%;border-collapse:collapse;margin:1em 0 1.4em;font-size:0.95em;">'
            f'<thead><tr style="background:#f3ece2;"><th style="{TH}">Korean</th><th style="{TH}">Sounds like</th>'
            f'<th style="{TH}">Meaning</th></tr></thead><tbody>{body}</tbody></table>\n')


def faq(title, qas):
    return f'<h3>{title}</h3>\n' + ''.join(f'<p><b>{q}</b><br />{a}</p>\n' for q, a in qas)


POSTS = {
 # ---------------- Christmas ----------------
 '1805470274363755903': dict(
  quick="Yes, Christmas is a public holiday in South Korea, and has been since 1949. For Christian families it's a religious day, but for most people it's a day off spent as a couple: Christmas Eve feels closer to Valentine's Day. The one food nearly everyone buys is a strawberry and whipped cream Christmas cake.",
  heads={"Yes, it's a public holiday": "Is Christmas a public holiday in Korea?",
         "A holiday for couples": "Why is Christmas a couples' holiday in Korea?",
         "The Christmas cake": "What do Koreans eat on Christmas? The Christmas cake",
         "Kids and Santa": "Do Korean kids get presents from Santa?",
         "Where to see it": "Where to see Christmas lights in Seoul",
         "The week after": "What happens after Christmas in Korea?"},
  figs=[("The Christmas cake", "christmas-cake", "A whipped cream sponge cake with strawberries in a bakery box, on a living room table with a Christmas tree behind it", "A strawberry and whipped cream cake, the most common Korean Christmas cake."),
        ("Where to see it", "christmas-street", "A couple in winter coats walking hand in hand on a lit-up street with a large Christmas tree at night", "December evenings downtown are busy with couples and photo-takers.")],
  words=("Christmas words in Korean", [("메리 크리스마스", "me-ri keu-ri-seu-ma-seu", "Merry Christmas"), ("크리스마스 케이크", "keu-ri-seu-ma-seu ke-i-keu", "Christmas cake"), ("솔로", "sol-lo", "single (not dating)"), ("산타", "san-ta", "Santa")]),
  faq=[("Are shops open on Christmas Day in Korea?", "Most restaurants, cafés, department stores and malls are open, and they're busy. Banks and government offices are closed."),
       ("Do Koreans have Christmas dinner?", "Not a turkey dinner. Fried chicken, pizza or a restaurant meal is more typical, with a cake from the bakery."),
       ("Is it cold in Seoul at Christmas?", "Yes. Late December nights are often below freezing, so dress warmly for any outdoor light displays.")]),
 # ---------------- K-drama picks ----------------
 '2007109094437537826': dict(
  quick="For a first K-drama, start with Crash Landing on You: romantic, funny and an easy way in. Pick Signal if you want a mystery, Hospital Playlist for comfort, Reply 1988 for family stories and The Glory if you want something darker. Most K-dramas are a single season of 12 to 16 episodes with a real ending, which is why they're so easy to binge.",
  heads={"How K-dramas are built": "How many episodes does a K-drama have?",
         "If you want romance": "Best romance K-dramas for beginners",
         "If you want a mystery": "Best mystery and thriller K-dramas",
         "If you want comfort": "Comforting K-dramas to unwind with",
         "If you want family (and to cry)": "Family K-dramas that will make you cry",
         "If you want something darker": "Dark K-dramas: revenge and survival",
         "A few tips before you start": "Tips before you start watching"},
  figs=[("How K-dramas are built", "kdrama-sofa", "A woman wrapped in a blanket on a sofa watching a drama on TV on a snowy evening, tangerines on the table", "A winter binge setup: blanket, warm drink, tangerines.")],
  words=("Drama words you'll hear", [("드라마", "deu-ra-ma", "drama, TV series"), ("막장", "mak-jang", "over-the-top drama"), ("오에스티", "o-e-seu-ti", "OST, soundtrack"), ("시즌", "si-jeun", "season")]),
  faq=[("Where can I watch K-dramas?", "Netflix carries many of them, and others are on different streaming services depending on your country. Availability changes over time, so search the title on your service."),
       ("Are K-dramas dubbed or subtitled?", "Most are watched with subtitles. Some popular titles also have dubbed versions on streaming services."),
       ("What's a good K-drama if I don't like romance?", "Signal, a time-bending detective story, or Kingdom, a historical zombie thriller.")]),
 # ---------------- Fortune ----------------
 '2166412179262745547': dict(
  quick="Koreans check their New Year's fortune, sinnyeon unse, every December and January. It comes from the old Tojeong Bigyeol book and now lives in free portal pages, saju apps and saju cafés. Most people say they don't really believe it, but they still want to know which months to be careful in, and whether they're in samjae, a three-year stretch of bad luck.",
  heads={"The book that started it: Tojeong Bigyeol": "What is Tojeong Bigyeol?",
         "Now it's an app": "Saju apps and samjae: how Koreans check now",
         "Your zodiac year doesn't start January 1": "When does your Korean zodiac year start?",
         "Why bother, then?": "Why Koreans check their fortune anyway"},
  figs=[("Now it's an app", "fortune-hanji", "Hands holding a folded sheet of hanji paper beside a cup of tea, an inkstone, a brush and a lit candle", "A quiet New Year moment with hanji paper, ink and tea.")],
  words=("Fortune words in Korean", [("운세", "un-se", "fortune"), ("신년운세", "sin-nyeon un-se", "New Year's fortune"), ("사주", "sa-ju", "four pillars of birth"), ("삼재", "sam-jae", "three-year bad-luck stretch"), ("토정비결", "to-jeong bi-gyeol", "Tojeong Bigyeol")]),
  faq=[("What does saju mean?", "Saju means \"four pillars\": the year, month, day and hour you were born. A saju reading interprets those four."),
       ("How do I know if I'm in samjae?", "Samjae depends on your zodiac animal and comes for three years in every twelve. Fortune apps and readers will tell you which years apply to you."),
       ("Is it rude to ask a Korean about their fortune?", "Not at all in December and January. Comparing readings is a normal, light topic.")]),
 # ---------------- Red Goat ----------------
 '2278545852958195396': dict(
  quick="2027 is the year of the Red Goat, jeongmi (丁未) in Korean. 未 is the goat, and 丁 is a fire stem, and fire's color is red. Colors change every two years, so 2026 (Red Horse) and 2027 are both red. In Korea the goat year begins at Lunar New Year on February 7, 2027, or at Ipchun around February 4 for fortune-tellers, not on January 1.",
  heads={"The name is two characters": "What does Jeongmi mean?",
         "Five colors, two years each": "Why is 2027 a red year? Five colors, two years each",
         "Goat? Sheep?": "Is 2027 the year of the goat or the sheep?",
         "It doesn't start on January 1": "When does the Year of the Goat start?",
         "Turning 60 in 2027": "Who turns 60 in 2027? Hwangap and the goat",
         "The goat personality, if you're into that": "Goat year personality"},
  figs=[("The name is two characters", "redgoat-figurine", "A small red ceramic goat figurine on a wooden table next to a bowl of tteokguk", "A red goat ornament for the 2027 New Year table.")],
  words=("Year-of-the-Goat words", [("정미년", "jeong-mi-nyeon", "the Jeongmi (Red Goat) year"), ("양", "yang", "sheep / goat"), ("띠", "tti", "zodiac sign"), ("환갑", "hwan-gap", "60th birthday"), ("오방색", "o-bang-saek", "the five traditional colors")]),
  faq=[("What years are goat years?", "1943, 1955, 1967, 1979, 1991, 2003, 2015 and 2027."),
       ("Is a baby born in January 2027 a goat?", "No. In the Korean count the goat year starts at Lunar New Year (February 7, 2027) or Ipchun (around February 4), so January babies are still Horses."),
       ("When is the next Red Goat year?", "Every 60 years. After 2027, the next one is 2087.")]),
 # ---------------- Convenience store ----------------
 '3517960172727208120': dict(
  quick="At a Korean convenience store (pyeonuijeom), the classics are triangle gimbap, a microwaveable dosirak lunch box and cup ramyeon made with the free hot water, plus banana milk or sikhye to drink. Look for 1+1 and 2+1 deals, and use the store for T-money top-ups, parcels and emergency supplies too.",
  heads={"Triangle gimbap": "How to open triangle gimbap",
         "Dosirak: the lunch box": "What is a convenience store dosirak?",
         "Ramyeon, made in the store": "How to make ramyeon at a Korean convenience store",
         "Drinks to try": "Best Korean convenience store drinks to try",
         "\"1+1\" and \"2+1\"": "What do 1+1 and 2+1 mean?",
         "More than food": "What else can you do at a Korean convenience store?",
         "A few tips": "Convenience store tips for visitors"},
  figs=[("Ramyeon, made in the store", "cvs-ramen", "A cup of instant ramen, a triangle rice ball, an egg and a carton of milk on a window counter with a rainy city street outside", "The classic late-night combo: cup ramyeon and triangle gimbap at the window counter.")],
  words=("Words on the shelf", [("편의점", "pyeo-nui-jeom", "convenience store"), ("삼각김밥", "sam-gak gim-bap", "triangle gimbap"), ("도시락", "do-si-rak", "lunch box"), ("컵라면", "keop-ra-myeon", "cup ramyeon"), ("바나나맛우유", "ba-na-na-mat u-yu", "banana milk")]),
  faq=[("Are Korean convenience stores open 24 hours?", "Many are, especially in cities, though some close late at night. Stores inside buildings follow the building's hours."),
       ("Can I pay with a foreign card?", "Card payment is accepted almost everywhere. Some ATMs inside stores don't take foreign cards, so check before you need cash."),
       ("Can I eat inside the store?", "Many stores have a small counter or table by the window for exactly that.")]),
 # ---------------- Korean age ----------------
 '392542324182665210': dict(
  quick="Korean age was a traditional count: you were 1 at birth and everyone turned a year older on January 1. Since June 28, 2023, Korea uses international age (man nai) for legal and official purposes. A few rules, like buying alcohol and school grades, still go by birth year, and people still ask your age because it decides how they speak to you.",
  heads={"The old way: \"Korean age\"": "How did Korean age work?",
         "The third way: \"year age\"": "What is year age (yeon nai)?",
         "What changed in 2023": "Does Korea still use Korean age? What changed in 2023",
         "Why age matters so much": "Why do Koreans ask your age?",
         "\"Friends\" means same age": "Why \"chingu\" means same age",
         "So, how old are you in Korea?": "So, how old are you in Korea?"},
  figs=[("The old way: \"Korean age\"", "age-tteokguk", "A mother and a young child eating bowls of tteokguk at a low table in a Korean apartment", "New Year's tteokguk: the bowl that, in the old saying, makes you a year older.")],
  words=("Age words in Korean", [("나이", "na-i", "age"), ("만 나이", "man na-i", "international age"), ("세는 나이", "se-neun na-i", "Korean age"), ("동갑", "dong-gap", "same age"), ("몇 살이에요?", "myeot sa-ri-e-yo?", "How old are you?")]),
  faq=[("How do I calculate my old Korean age?", "Take the current year minus your birth year, then add 1. That's the number someone using the old count would give."),
       ("When did Korea stop using Korean age?", "On June 28, 2023, when a revised law made international age the legal standard."),
       ("Is it rude to ask someone's age in Korea?", "Not usually. It helps people choose polite or casual speech. Many people ask your birth year instead.")]),
 # ---------------- Dongji ----------------
 '3947988969271722830': dict(
  quick="On Dongji, the winter solstice, Koreans eat patjuk: a thick red bean porridge with small chewy rice balls called saealsim. Red was believed to chase away bad spirits on the longest night of the year, and an old saying claims you only turn a year older after your Dongji patjuk. In 2026 Dongji fell on December 22.",
  heads={"What Dongji is": "What is Dongji?",
         "Why red beans": "Why do Koreans eat red bean porridge on the winter solstice?",
         "The rice balls": "What are the rice balls in patjuk?",
         "The \"early Dongji\" exception": "What is aedongji (early Dongji)?",
         "Sweet or savory?": "Is patjuk sweet or savory?",
         "Trying it yourself": "How to make patjuk at home"},
  figs=[("Why red beans", "dongji-patjuk", "A bowl of red bean porridge with white rice balls, a side of radish water kimchi and a spoon on a wooden table", "Patjuk with saealsim rice balls and a side of dongchimi."),
        ("Trying it yourself", "dongji-saealsim", "Hands rolling small white glutinous rice balls beside a tray of finished balls dusted with flour", "Rolling saealsim from glutinous rice flour dough.")],
  words=("Dongji words in Korean", [("동지", "dong-ji", "winter solstice"), ("팥죽", "pat-juk", "red bean porridge"), ("새알심", "sae-al-sim", "rice balls in patjuk"), ("동치미", "dong-chi-mi", "radish water kimchi")]),
  faq=[("When is Dongji?", "Around December 21 or 22, on the winter solstice. In 2026 it was December 22."),
       ("Does patjuk contain gluten?", "Traditional patjuk is made from red beans and glutinous rice, which despite the name contains no gluten. Check store-bought versions for additives."),
       ("Where can I eat patjuk in Korea?", "Porridge chains sell it year-round, and traditional markets and temples serve it around the solstice.")]),
 # ---------------- Haedoji ----------------
 '4439738357020524637': dict(
  quick="Haedoji is watching the first sunrise of the year on January 1 and making a wish. The famous spots are on the east coast, like Jeongdongjin, Homigot, Ganjeolgot and Seongsan Ilchulbong on Jeju, but many people simply climb a hill near home. On January 1 the sun rises a little before 8 a.m. in Seoul.",
  heads={"Why the sunrise": "What is haedoji?",
         "The famous spots": "Best places to see the first sunrise in Korea",
         "Closer to the city": "Where to see the New Year sunrise in Seoul",
         "How the morning goes": "What time is the first sunrise, and what to bring",
         "Two New Years": "January 1 vs Lunar New Year in Korea"},
  figs=[("Why the sunrise", "haedoji-beach", "A crowd in winter jackets on a beach watching the sun rise over the sea, some holding up phones", "The first sunrise of the year over the East Sea."),
        ("Closer to the city", "haedoji-city", "Three hikers on a rocky hilltop watching the sunrise over a city of apartment towers and mountains", "Many people climb a hill near home instead of driving to the coast.")],
  words=("Sunrise words in Korean", [("해돋이", "hae-do-ji", "sunrise"), ("새해 첫 해", "sae-hae cheot hae", "the year's first sun"), ("해 떴다!", "hae tteot-da!", "the sun's up!"), ("핫팩", "hat-paek", "heat pack")]),
  faq=[("What time is sunrise on January 1 in Korea?", "A little before 8 a.m. in Seoul, and slightly earlier on the east coast."),
       ("Do I need to book ahead for Jeongdongjin?", "Yes. Special trains and nearby lodging sell out weeks or months ahead."),
       ("What do people eat after the sunrise?", "Something hot. Tteokguk is a common New Year's breakfast.")]),
 # ---------------- Seollal ----------------
 '4620134887528113984': dict(
  quick="Seollal is Korean Lunar New Year, one of the two biggest family holidays. In 2027 it falls on Sunday, February 7. On the morning itself, families hold charye, a rite for the ancestors. The younger generation then does sebae, a deep bow, and receives sebaetdon, New Year's money. Breakfast is tteokguk, and the afternoon is often yutnori.",
  heads={"Morning: new clothes and charye": "What do Koreans do on Seollal morning?",
         "Sebae, the bow": "What is sebae, the New Year's bow?",
         "Sebaetdon, the money": "How much is sebaetdon (New Year's money)?",
         "Tteokguk": "Why tteokguk on Seollal?",
         "Afternoon: graves, or yut": "How to play yutnori",
         "It's changing": "How Seollal is changing"},
  figs=[("Sebae, the bow", "seollal-sebae", "A child in a hanbok doing a deep kneeling bow to smiling grandparents seated on cushions", "Sebae: a deep bow to the grandparents first."),
        ("It's changing", "seollal-yut", "Four half-round wooden yut sticks, two flat side up and two round side up, next to a cloth yutnori board", "Yut sticks have one flat side and one round side; how many land flat decides the move.")],
  words=("Seollal words in Korean", [("설날", "seol-lal", "Lunar New Year"), ("새해 복 많이 받으세요", "sae-hae bok ma-ni ba-deu-se-yo", "Happy New Year"), ("세배", "se-bae", "New Year's bow"), ("세뱃돈", "se-baet-don", "New Year's money"), ("윷놀이", "yun-no-ri", "yutnori")]),
  faq=[("When is Seollal in 2027?", "Sunday, February 7, 2027. The holiday runs from Saturday the 6th, and Tuesday the 9th is expected to be a substitute holiday."),
       ("Are shops open during Seollal?", "Big supermarkets, convenience stores and many restaurants in tourist areas stay open, but many small family businesses close for the day itself."),
       ("What should I say on Seollal?", "새해 복 많이 받으세요 (saehae bok mani badeuseyo): \"receive many blessings in the new year.\"")]),
 # ---------------- Street food ----------------
 '5614484010799819816': dict(
  quick="The classic Korean winter street foods are bungeoppang (fish-shaped pastry with red bean or custard), hotteok (a pancake filled with melted brown sugar and nuts), eomuk (fish cake skewers in hot broth), roasted chestnuts and sweet potatoes, and gyeranppang (egg bread). Carts appear with the first cold snap. Bring small cash.",
  heads={"Bungeoppang: the fish-shaped one": "What is bungeoppang?",
         "Hotteok: the sweet pancake": "What is hotteok?",
         "Eomuk: fish cake on a stick": "What is eomuk (odeng)?",
         "Gunbam and gungoguma: roasted chestnuts and sweet potatoes": "Roasted chestnuts and sweet potatoes",
         "Gyeranppang: egg bread": "What is gyeranppang?",
         "A few practical things": "How to buy Korean street food"},
  figs=[("Bungeoppang: the fish-shaped one", "street-bungeoppang", "Fish-shaped bungeoppang pastries in an open cast iron mold at a street cart, with more in a paper bag", "Bungeoppang straight out of the iron mold."),
        ("Eomuk: fish cake on a stick", "street-hotteok", "A vendor pressing hotteok on a griddle, one torn open showing melted brown sugar syrup and seeds", "Hotteok on the griddle; the filling melts into hot syrup.")],
  words=("Read the cart signs", [("붕어빵", "bung-eo-ppang", "fish-shaped pastry"), ("호떡", "ho-tteok", "sweet filled pancake"), ("어묵", "eo-muk", "fish cake"), ("군고구마", "gun-go-gu-ma", "roasted sweet potato"), ("계란빵", "gye-ran-ppang", "egg bread")]),
  faq=[("How much does Korean street food cost?", "Prices have gone up in recent years, but a snack still costs much less than a café drink. Prices are usually written per piece or per bag on the cart."),
       ("What's the difference between bungeoppang and taiyaki?", "Very little. Bungeoppang came to Korea from Japan's taiyaki, and the two are close cousins."),
       ("Is Korean street food vegetarian?", "Hotteok, bungeoppang, roasted sweet potatoes and chestnuts are usually vegetarian. Eomuk broth and fish cakes are not.")]),
 # ---------------- K-pop words ----------------
 '5639343677007908175': dict(
  quick="The K-pop words you'll see most: bias (your favorite member), maknae (the youngest member), comeback (any new release, not a return from a break), first win (a group's first music show trophy), lightstick (a group's official glow stick) and daesang (the grand prize at year-end awards).",
  heads={"Inside the group": "What do bias, maknae and visual mean?",
         "How releases work": "What does comeback mean in K-pop?",
         "Being a fan": "Lightsticks, fanchants and fansigns",
         "Why December is a big month": "What is a daesang? K-pop award season",
         "A few Korean words from the comments": "Korean words in K-pop comments"},
  figs=[("Being a fan", "kpop-photocard", "Hands holding a clear photocard holder with a heart keychain next to a glowing heart-shaped light stick and a coffee", "Photocard holders and lightsticks are everyday fan gear.")],
  words=None,
  faq=[("What is an ult bias?", "Your favorite idol across all groups, not only within one."),
       ("Why do K-pop fans buy so many albums?", "Albums come with random photocards, and buying more can mean more chances to win a fansign spot."),
       ("What does daebak mean?", "\"Amazing\" or \"no way.\" It works for almost anything good.")]),
 # ---------------- Bosingak ----------------
 '7008106937711944204': dict(
  quick="At midnight on New Year's Eve, the bell at Bosingak in Jongno, central Seoul, is struck 33 times. Thirty-three was the old dawn count for opening the city gates, and it's linked to the 33 heavens of Buddhism. The Mayor of Seoul and citizens chosen for something they did that year ring it, and tens of thousands gather to watch.",
  heads={"The bell and where it hangs": "What is Bosingak?",
         "Why 33 strikes": "Why is the bell rung 33 times?",
         "Who rings it": "Who rings the Bosingak bell?",
         "The countdown": "What happens at the Bosingak countdown?",
         "If you want to go": "Tips for the Bosingak bell ceremony",
         "What comes next": "After the bell"},
  figs=[("Why 33 strikes", "bosingak-bell", "A large Korean bronze bell with relief decoration hanging in a wooden pavilion at night, with a wooden striking log on ropes beside it", "A Korean bronze bell is struck from outside with a hanging wooden log, not a clapper."),
        ("If you want to go", "bosingak-crowd", "A huge New Year's Eve crowd holding up phones toward a lit two-story traditional pavilion among office towers", "The crowd around the bell pavilion at midnight.")],
  words=("New Year's Eve words in Korean", [("보신각", "bo-sin-gak", "Bosingak pavilion"), ("제야의 종", "je-ya-ui jong", "New Year's Eve bell"), ("타종", "ta-jong", "bell striking"), ("새해 복 많이 받으세요", "sae-hae bok ma-ni ba-deu-se-yo", "Happy New Year")]),
  faq=[("What time does the Bosingak bell ring?", "At midnight, 00:00 on January 1. The 33 strikes take several minutes."),
       ("How do I get to Bosingak?", "It's at the Jongno intersection near Jonggak Station on Seoul subway Line 1. Trains sometimes pass without stopping for crowd control, so check the year's notice."),
       ("Can I watch it without going?", "Yes. The main TV channels broadcast the bell live at midnight.")]),
 # ---------------- K-pop concert ----------------
 '737644336948070105': dict(
  quick="For your first K-pop concert: buy the group's official lightstick and pair it with your seat in the app before the show, learn the fanchant for a few songs, join the fan club for presale tickets, bring ID that matches your booking, and check the venue's photo rules.",
  heads={"Lightsticks: every group has its own": "How do K-pop lightsticks work?",
         "Fanchants: the crowd sings too": "What is a K-pop fanchant?",
         "Slogans and other fan gear": "What to bring to a K-pop concert",
         "Getting tickets": "How to get K-pop concert tickets",
         "Concert etiquette": "K-pop concert etiquette",
         "After the show": "After the show"},
  figs=[("Fanchants: the crowd sings too", "concert-arena", "An arena full of fans holding glowing purple light sticks facing a bright distant stage", "A synchronized sea of lightsticks, controlled from the production booth.")],
  words=("Concert words in Korean", [("응원봉", "eung-won-bong", "lightstick"), ("응원법", "eung-won-beop", "fanchant"), ("콘서트", "kon-seo-teu", "concert"), ("팬클럽", "paen-keul-leop", "fan club"), ("앵콜", "aeng-kol", "encore")]),
  faq=[("Do I need a lightstick for a K-pop concert?", "It isn't required, but it's a big part of the experience. Without one you'll miss the synchronized light effects."),
       ("Can foreigners buy K-pop concert tickets in Korea?", "Some Korean ticketing sites have English pages or a global booking option, but not every show offers one."),
       ("Can I film at a K-pop concert?", "It depends on the show. Some ban filming, some allow phones; check the rules for your concert.")]),
 # ---------------- K-drama food ----------------
 '8868471175779611801': dict(
  quick="In K-dramas, food carries meaning: \"Want to eat ramyeon before you go?\" is an invitation in, soju at a street tent means trouble, chimaek (fried chicken and beer) means relaxing, jajangmyeon means moving day, and \"Have you eaten?\" is a way of saying \"I care about you.\"",
  heads={"Ramyeon: \"Want to come up for ramyeon?\"": "What does \"Want to eat ramyeon?\" mean in K-dramas?",
         "Soju: when things get serious": "Soju scenes and drinking etiquette",
         "Chimaek: fried chicken and beer": "What is chimaek?",
         "Tteokbokki and street food": "Why tteokbokki means friendship",
         "Jajangmyeon: moving day and lonely days": "Why jajangmyeon on moving day?",
         "Samgyeopsal: family and company dinners": "Samgyeopsal and hoesik",
         "The convenience store table": "The convenience store table scene",
         "\"Have you eaten?\"": "Why Koreans ask \"Have you eaten?\""},
  figs=[("Soju: when things get serious", "kfood-ramyeon", "A person lifting ramyeon noodles onto the lid of a small yellow aluminum pot, with kimchi on the side", "Ramyeon eaten from the pot, using the lid as a plate."),
        ("Tteokbokki and street food", "kfood-chimaek", "Plain and red-glazed Korean fried chicken with pickled radish and two glasses of beer", "Chimaek: fried chicken, pickled radish and beer.")],
  words=("Lines and food words from dramas", [("라면 먹고 갈래?", "ra-myeon meok-go gal-lae?", "Want to eat ramyeon before you go?"), ("밥 먹었어?", "bap meo-geo-sseo?", "Have you eaten?"), ("치맥", "chi-maek", "chicken and beer"), ("포장마차", "po-jang-ma-cha", "street tent bar"), ("짜장면", "jja-jang-myeon", "black bean noodles")]),
  faq=[("Why do K-drama characters eat ramyeon from the pot lid?", "It cools the noodles quickly and saves washing a bowl. It's a common habit in real Korean homes too."),
       ("What is the green bottle in K-dramas?", "Soju, Korea's most common liquor."),
       ("Why do the youngest people grill the meat?", "At group meals the youngest or most attentive person often takes the tongs as a sign of care and respect.")]),
 # ---------------- Kimjang ----------------
 '9204713297248275020': dict(
  quick="Kimjang is the yearly making of a big batch of kimchi before winter, usually from mid-November to mid-December. Napa cabbages are salted, then family and neighbors rub a red pepper seasoning between every leaf and share the kimchi. The tradition was added to UNESCO's Intangible Cultural Heritage list in 2013.",
  heads={"What kimjang is": "What is kimjang?",
         "When it happens": "When is kimjang season?",
         "How it works": "How is kimjang kimchi made?",
         "The best part: bossam": "Why bossam is eaten on kimjang day",
         "Kimjang today": "Kimjang today",
         "More than cabbage": "Other kinds of kimchi made at kimjang"},
  figs=[("The best part: bossam", "kimjang-family", "Family members in red rubber gloves rubbing red chili seasoning into salted napa cabbages in a courtyard", "Rubbing the sok seasoning between every leaf: the long, talkative part."),
        ("How it works", "kimjang-salt", "Halved napa cabbages with coarse sea salt between the leaves in a large basin", "Salting the halved cabbages, usually overnight.")],
  words=("Kimchi words in Korean", [("김장", "gim-jang", "making winter kimchi"), ("배추김치", "bae-chu gim-chi", "napa cabbage kimchi"), ("깍두기", "kkak-du-gi", "cubed radish kimchi"), ("보쌈", "bo-ssam", "boiled pork wraps"), ("김치냉장고", "gim-chi naeng-jang-go", "kimchi refrigerator")]),
  faq=[("How long does kimjang kimchi last?", "Months. It's fresh in December, nicely sour by February and very sour by spring, when it goes into stews."),
       ("Do Koreans still make kimjang?", "Many do, in smaller batches. Others buy kimchi or join community kimjang events."),
       ("Is kimchi vegan?", "Traditional kimjang kimchi usually contains salted seafood or fish sauce, so it isn't vegan unless made without them.")]),
}


def build(pid, spec, src):
    s = src
    for old, new in spec['heads'].items():
        pat = re.compile(r'(<h3[^>]*>)' + re.escape(html.escape(old, quote=False).replace('"', '&quot;')) + r'(</h3>)')
        n = 0
        for cand in {old, html.escape(old, quote=False), html.escape(old)}:
            p2 = re.compile(r'(<h3[^>]*>)' + re.escape(cand) + r'(</h3>)')
            s, n = p2.subn(lambda m: m.group(1) + new + m.group(2), s)
            if n:
                break
        assert n == 1, (pid, old)
    for before, img, alt, cap in spec['figs']:
        new = spec['heads'][before]
        i = s.index(f'>{new}</h3>')
        i = s.rindex('<h3', 0, i)
        s = s[:i] + fig(img, alt, cap) + s[i:]
    # quick answer: before first paragraph that isn't a photo credit
    for m in re.finditer(r'<p[ >]', s):
        seg = re.sub(r'<[^>]+>', '', s[m.start():s.index('</p>', m.start())]).strip()
        if not seg.startswith('Photo:'):
            s = s[:m.start()] + box(spec['quick']) + s[m.start():]
            break
    # words table before the closing Hangul Snack paragraph
    if spec['words']:
        i = s.rindex('<p')
        assert 'hangulsnack' in s[i:], pid
        s = s[:i] + words(*spec['words']) + s[i:]
    s = s.rstrip() + '\n' + faq('FAQ', spec['faq'])
    return s


if __name__ == '__main__':
    out = os.path.join(HERE, 'out')
    os.makedirs(out, exist_ok=True)
    # tteokguk: pilot rewrite, with the live post's image URLs
    pilot = open(os.path.join(HERE, 'post-03-tteokguk-v3.html')).read()
    live = open(os.path.join(HERE, 'src', '7265967974720264041.html')).read()
    for name in ['Tteokguk-tteok.jpg', 'Korean.food-Tteok.mandu.guk-01.jpg']:
        old = re.search(r'https://upload\.wikimedia\.org/[^"]*/' + re.escape(name), pilot).group(0)
        alt = re.search(r'alt="([^"]+)"', pilot[pilot.index(old) - 400:pilot.index(old) + 400]).group(1)
        new = re.search(r'alt="' + re.escape(alt) + r'"[^>]*src="([^"]+)"', live).group(1)
        pilot = pilot.replace(old, new)
    assert 'wikimedia.org/wikipedia' not in pilot
    pilot = pilot.replace('AI_IMAGE_BOWL', IMGBASE + '/ai-tteokguk-bowl.jpg').replace('AI_IMAGE_SLICING', IMGBASE + '/ai-tteokguk-slicing.jpg')
    open(os.path.join(out, '7265967974720264041.html'), 'w').write(pilot)
    for pid, spec in POSTS.items():
        src = open(os.path.join(HERE, 'src', pid + '.html')).read()
        res = build(pid, spec, src)
        open(os.path.join(out, pid + '.html'), 'w').write(res)
        print(pid, len(src), '->', len(res))
