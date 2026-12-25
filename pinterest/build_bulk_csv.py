"""Pinterest bulk-upload CSV (Settings > Import content). Usage:
   python3 pinterest/build_bulk_csv.py https://<public-host>/pins
The images in pinterest/pins/ must be reachable at <base>/<file>.png before uploading."""
import csv, sys, pathlib
BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "https://REPLACE-ME/pins"
SALE = "https://shinspire535.gumroad.com/l/saju?code=NEWYEAR2027"
FULL = "https://shinspire535.gumroad.com/l/saju"
FREE = "https://shinspire535.gumroad.com/l/saju-starter"
BOARD = "Korean Saju & Four Pillars Astrology"
T = "T14:00:00"  # 14:00 UTC = 9am US Eastern, 11pm Korea
D = {
 "pin1": ("What 2027, the Year of the Fire Goat, Brings You — Korean Saju Guide",
  "2027 is the Jeong-Mi year of the Fire Goat in Korean Saju (Four Pillars astrology). Find your Day Master and see what the year brings for your work, love and money. \"Your Saju, Decoded\" walks you through your own chart in plain English, with worked examples and a printable worksheet.",
  "saju, korean astrology, 2027 horoscope, four pillars, bazi, year of the goat"),
 "pin2": ("Find Your Day Master: A Beginner's Guide to Korean Saju (Four Pillars)",
  "In Korean Saju, your Day Master is the element at the center of your birth chart: Wood, Fire, Earth, Metal or Water. Learn to find yours from your birth date and time, then read its strengths, blind spots, love and work style. 73-page eBook (PDF + EPUB).",
  "saju, day master, five elements, korean astrology, four pillars, bazi"),
 "pin3": ("Beyond Your Zodiac Sign: Read Your Korean Four Pillars Birth Chart",
  "Your sun sign uses one point in your birth chart. Korean Saju uses eight characters from your year, month, day and hour of birth. This plain-English guide shows you how to build your Four Pillars step by step and what each pillar says about you.",
  "korean astrology, saju, birth chart, astrology for beginners, four pillars"),
 "pin4": ("Printable Saju Chart Worksheet + Beginner Guide to Korean Astrology",
  "Build your own Korean Saju chart on paper: a printable worksheet, quick-reference tables (the cycle of sixty, year pillars 1950-2029) and a glossary, inside a 73-page beginner guide. PDF and EPUB, instant download.",
  "saju, printable worksheet, korean astrology, four pillars, bazi"),
 "pin5": ("Free Korean Saju Guide: Find Your Day Master in Two Minutes",
  "New to Korean Saju (Four Pillars astrology)? Start with this free 19-page guide: yin, yang and the Five Elements in plain English, a two-minute method to find your Day Master, and a first look at all ten Day Masters. Free PDF + EPUB download.",
  "free ebook, saju, korean astrology, day master, five elements"),
 "pin6": ("Which of the Five Elements Are You? Free Korean Saju Starter Guide",
  "Wood, Fire, Earth, Metal or Water: in Korean Saju, one element stands for you. This free starter guide shows you how to find it from your birth date and what it says about your nature. Free download, PDF and EPUB.",
  "five elements, saju, korean astrology, wuxing, free ebook"),
}
FILES = {"pin1": "pin1_2027", "pin2": "pin2_day_master", "pin3": "pin3_beyond_zodiac", "pin4": "pin4_worksheet",
         "pin5": "pin5_free_starter", "pin6": "pin6_five_elements"}
SALE_TXT = " New Year launch: 30% off until January 7."
# (date, pin, variant)  sale pins only before Jan 8; evergreen copies after.
PLAN = [("2026-12-23","pin1","sale"),("2026-12-23","pin5","free"),("2026-12-25","pin2","sale"),
        ("2026-12-27","pin3","sale"),("2026-12-27","pin6","free"),("2026-12-30","pin4","sale"),
        ("2027-01-10","pin1","ever"),("2027-01-13","pin2","ever"),("2027-01-16","pin3","ever"),("2027-01-19","pin4","ever")]
rows = []
for date, k, v in PLAN:
    title, desc, kw = D[k]
    f = FILES[k] + ("_evergreen" if v == "ever" else "")
    assert (pathlib.Path(__file__).parent / "pins" / f"{f}.png").exists(), f
    desc = desc + (SALE_TXT if v == "sale" else "")
    assert len(title) <= 100 and len(desc) <= 500, (k, len(title), len(desc))
    rows.append({"Title": title, "Media URL": f"{BASE}/{f}.png", "Pinterest board": BOARD, "Thumbnail": "",
                 "Description": desc, "Link": {"sale": SALE, "ever": FULL, "free": FREE}[v],
                 "Publish date": date + T, "Keywords": kw})
out = pathlib.Path(__file__).parent / "pinterest_bulk_upload.csv"
with open(out, "w", newline="", encoding="utf-8") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
print(out, len(rows), "pins")
