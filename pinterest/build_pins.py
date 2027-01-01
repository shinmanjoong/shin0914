"""Pinterest pin images (1000x1500) for the saju ebook. Run: python3 pinterest/build_pins.py"""
import pathlib, subprocess, json
OUT = pathlib.Path(__file__).parent / "pins"
CSS = """
*{margin:0;padding:0;box-sizing:border-box}
body{width:1000px;height:1500px;overflow:hidden;font-family:Inter,sans-serif;color:#F3EBDD;
 background:radial-gradient(ellipse at 50% 30%,#23305A 0%,#141B36 55%,#0B1024 100%);position:relative}
.stars{position:absolute;inset:0;background-image:
 radial-gradient(2px 2px at 12% 8%,#fff8 50%,transparent),radial-gradient(1.5px 1.5px at 85% 14%,#fff9 50%,transparent),
 radial-gradient(2px 2px at 70% 4%,#fff6 50%,transparent),radial-gradient(1.5px 1.5px at 25% 22%,#fff7 50%,transparent),
 radial-gradient(2px 2px at 92% 40%,#fff5 50%,transparent),radial-gradient(1.5px 1.5px at 6% 48%,#fff6 50%,transparent),
 radial-gradient(1.5px 1.5px at 40% 6%,#fff8 50%,transparent),radial-gradient(2px 2px at 58% 16%,#fff5 50%,transparent)}
.frame{position:absolute;inset:36px;border:2px solid #C9A55C55;border-radius:28px}
.wrap{position:absolute;inset:0;padding:110px 90px 0;display:flex;flex-direction:column;align-items:center;text-align:center}
.eyebrow{font-size:28px;letter-spacing:.28em;text-transform:uppercase;color:#D9B56A;font-weight:600}
h1{font-family:'DejaVu Serif',serif;font-weight:700;font-size:92px;line-height:1.08;margin-top:34px;color:#FFF6E6}
.sub{font-size:38px;line-height:1.35;margin-top:30px;color:#D8D2E6;max-width:780px}
.art{flex:1;display:flex;align-items:center;justify-content:center;width:100%}
.cta{position:absolute;left:0;right:0;bottom:150px;display:flex;justify-content:center}
.pill{background:#D9B56A;color:#141B36;font-weight:800;font-size:40px;padding:26px 56px;border-radius:999px;letter-spacing:.02em}
.pill.free{background:#9FD3B5}
.brand{position:absolute;left:0;right:0;text-align:center;bottom:78px;font-size:26px;letter-spacing:.12em;text-transform:uppercase;color:#B9B2CC}
.moon{width:300px;height:300px;border-radius:50%;box-shadow:inset -60px -10px 0 0 #E8C77A;transform:rotate(-20deg);filter:drop-shadow(0 0 40px #E8C77A66)}
.pillars{display:flex;gap:34px}
.pillar{width:140px;border:2px solid #D9B56A;border-radius:18px;padding:22px 0;background:#ffffff0a}
.pillar .lab{font-size:22px;letter-spacing:.15em;color:#B9B2CC;text-transform:uppercase}
.pillar .ch{font-family:'WenQuanYi Zen Hei',sans-serif;font-size:68px;color:#FFF6E6;margin-top:14px;line-height:1.25}
.pillar.me{border-color:#FFE3A3;box-shadow:0 0 40px #E8C77A66;background:#E8C77A22}
.els{display:grid;grid-template-columns:repeat(3,200px);gap:34px 40px;justify-items:center}
.el{width:190px;height:190px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-direction:column;
 font-size:30px;font-weight:700;color:#141B36}
.el small{font-family:'WenQuanYi Zen Hei';font-size:48px;font-weight:400;margin-bottom:2px}
.sheet{width:640px;background:#FBF6EC;color:#2A2F45;border-radius:16px;padding:36px 40px;transform:rotate(-3deg);box-shadow:0 30px 60px #0008;text-align:left}
.sheet h3{font-family:'DejaVu Serif';font-size:34px}
.sheet .row{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:22px}
.sheet .cell{border:2px solid #2A2F45;height:96px;border-radius:8px;display:flex;align-items:flex-end;justify-content:center;font-size:18px;padding-bottom:8px;color:#6b6f80}
.sheet .line{border-bottom:2px dotted #9a9db0;height:40px}
.vs{display:flex;align-items:center;gap:36px;font-family:'DejaVu Serif';font-size:40px;color:#B9B2CC}
.zod{width:200px;height:200px;flex:none;border-radius:50%;border:3px solid #8E88A8;display:flex;align-items:center;justify-content:center;font-family:'DejaVu Sans';font-size:110px;color:#8E88A8}
.badge{position:absolute;top:1060px;right:80px;width:190px;height:190px;border-radius:50%;background:#C2453A;color:#fff;
 display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;transform:rotate(12deg);box-shadow:0 10px 30px #0007}
.badge b{font-size:64px;line-height:1}.badge span{font-size:26px;letter-spacing:.08em}
"""
PILLARS = """<div class="pillars">
<div class="pillar"><div class="lab">Hour</div><div class="ch">庚<br>午</div></div>
<div class="pillar me"><div class="lab">Day</div><div class="ch">丙<br>寅</div></div>
<div class="pillar"><div class="lab">Month</div><div class="ch">壬<br>子</div></div>
<div class="pillar"><div class="lab">Year</div><div class="ch">丁<br>未</div></div></div>"""
ELS = """<div class="els">
<div class="el" style="background:#8CC79A"><small>木</small>Wood</div>
<div class="el" style="background:#E98A6B"><small>火</small>Fire</div>
<div class="el" style="background:#E0C07A"><small>土</small>Earth</div>
<div class="el" style="background:#D7D9E3;grid-column:1/2;margin-left:120px"><small>金</small>Metal</div>
<div class="el" style="background:#7FA7DE;grid-column:3/4;margin-right:120px"><small>水</small>Water</div></div>"""
SHEET = """<div class="sheet"><h3>My Four Pillars</h3>
<div class="row"><div class="cell">Hour</div><div class="cell">Day</div><div class="cell">Month</div><div class="cell">Year</div></div>
<div class="row"><div class="cell">branch</div><div class="cell">branch</div><div class="cell">branch</div><div class="cell">branch</div></div>
<p style="margin-top:26px;font-size:22px;font-weight:600">Day Master: ____________</p>
<div class="line"></div><div class="line"></div></div>"""
VS = """<div class="vs"><div class="zod">&#x264C;&#xFE0E;</div>→<div style="zoom:.7">""" + PILLARS + "</div></div>"
SALE = '<div class="pill">30% OFF · until Jan 7</div>'
FREE = '<div class="pill free">FREE DOWNLOAD</div>'
BADGE = '<div class="badge"><b>30%</b><span>OFF</span></div>'
PINS = [
 ("pin1_2027", "Korean Saju · 2027", "What Does 2027 Hold for You?", "The year of the Fire Goat, read through your own birth chart",
  '<div class="moon"></div>', SALE, BADGE),
 ("pin2_day_master", "Korean Saju for Beginners", "Find Your Day Master", "The element that stands for you in your Four Pillars", PILLARS, SALE, BADGE),
 ("pin3_beyond_zodiac", "Korean Four Pillars", "Beyond Your Zodiac Sign", "One sign uses one point. Saju reads eight characters from your birth.", VS, SALE, BADGE),
 ("pin4_worksheet", "Printable Worksheet Inside", "Map Your Saju Chart", "Build your Four Pillars on paper, step by step", SHEET, SALE, BADGE),
 ("pin5_free_starter", "Free 19-Page Starter", "Free Korean Saju Starter", "Find your Day Master in two minutes", '<div class="moon"></div>', FREE, ""),
 ("pin6_five_elements", "Free Korean Saju Starter", "Which Element Are You?", "Wood · Fire · Earth · Metal · Water", ELS, FREE, ""),
]
OUT.mkdir(exist_ok=True)
jobs = []
EVERGREEN = '<div class="pill">Read Your Chart · PDF + EPUB</div>'
PINS += [(n + "_evergreen", eb, h, sub, art, EVERGREEN, "") for n, eb, h, sub, art, cta, badge in PINS[:4]]
for name, eb, h, sub, art, cta, badge in PINS:
    html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="stars"></div><div class="frame"></div>{badge}
<div class="wrap"><div class="eyebrow">{eb}</div><h1>{h}</h1><div class="sub">{sub}</div><div class="art" style="padding-bottom:300px">{art}</div></div>
<div class="cta">{cta}</div><div class="brand">Moon &amp; Calm · Your Saju, Decoded</div></body></html>"""
    p = OUT / f"{name}.html"; p.write_text(html, encoding="utf-8")
    jobs.append([str(p.resolve()), str((OUT / f"{name}.png").resolve())])
js = """const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const pg=await b.newPage({viewport:{width:1000,height:1500},deviceScaleFactor:1});
for(const [h,o] of JOBS){await pg.goto('file://'+h);await pg.waitForTimeout(150);await pg.screenshot({path:o});}
await b.close();})();""".replace("JOBS", json.dumps(jobs))
subprocess.run(["node", "-e", js], check=True)
for _, o in jobs: pathlib.Path(o.replace(".png", ".html")).unlink()
print("done", len(jobs))
