// Korea Plus 설날 핀 7장(1000x1500) 만들기. Moon & Calm 핀(../build_pins.py)과 섞지 않는다.
// 글꼴: 빈 폴더에서 npm i @fontsource/young-serif @fontsource/instrument-sans @fontsource/noto-serif-kr
// 사용법: node build_pins.cjs <그 폴더의 node_modules 경로>
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const mods = path.resolve(process.argv[2] || 'node_modules');
const img = f => pathToFileURL(path.resolve(__dirname, '../../web-landing/blog-img', f)).href;
const font = f => `<link rel="stylesheet" href="${pathToFileURL(path.join(mods, '@fontsource', f)).href}">`;
const foot = '<footer><b>Korea Plus</b><span>thekoreaplus.blogspot.com</span></footer>';
const ai = '<i class="ai">AI-generated illustration</i>';
const ph = (f, pos, h, extra = '') => `<div class="ph" style="height:${h}px;background-image:url('${img(f)}');background-position:${pos};${extra}">${ai}</div>`;
const pins = {
  'seollal-1-guide': `<main class="red">${ph('ai-seollal-sebae.jpg', '62% 50%', 850)}
    <section><h1>How Koreans celebrate Lunar New Year</h1>
    <p class="lead">The deep bow, the white envelopes, the rice cake soup and a very competitive stick game.</p>
    <p class="date">Seollal 2027: Sunday, February 7</p></section>${foot}</main>`,
  'seollal-2-yutnori': `<main class="cream"><section class="top"><h1>How to play yutnori</h1>
    <p class="lead">Korea’s New Year board game. Throw four sticks, count the flat sides, move.</p></section>
    ${ph('ai-seollal-yut.jpg', '20% 50%', 480)}
    <section class="moves">${[['Do', 1], ['Gae', 2], ['Geol', 3], ['Yut', 4], ['Mo', 0]].map(([n, k]) =>
      `<div><b>${n}</b><span class="sticks">${[0, 1, 2, 3].map(i => `<s class="${i < k ? 'flat' : ''}"></s>`).join('')}</span><em>${k ? k + ' flat' : 'none flat'}</em><strong>${k || 5} space${k === 1 ? '' : 's'}</strong></div>`).join('')}</section>${foot}</main>`,
  'seollal-3-words': `<main class="blue"><section class="top"><h1>5 Korean words for Lunar New Year</h1></section>
    <section class="words">${[['설날', 'seol-lal', 'Lunar New Year'], ['세배', 'se-bae', 'the New Year’s bow'], ['세뱃돈', 'se-baet-don', 'New Year’s money'], ['떡국', 'tteok-guk', 'rice cake soup'], ['윷놀이', 'yun-no-ri', 'the stick game']].map(w =>
      `<div><b lang="ko">${w[0]}</b><p><em>${w[1]}</em><br>${w[2]}</p></div>`).join('')}</section>
    <section class="greet"><p lang="ko">새해 복 많이 받으세요</p><span>sae-hae bok ma-ni ba-deu-se-yo<br>Happy New Year</span></section>${foot}</main>`,
  'tteokguk-1-why': `<main class="cream"><section class="top"><h1>Why Koreans eat this soup on Lunar New Year</h1>
    <p class="lead">It’s called tteokguk. Tradition says you’re not a year older until you finish your bowl.</p></section>
    ${ph('ai-tteokguk-bowl.jpg', '48% 50%', 880)}${foot}</main>`,
  'tteokguk-2-meaning': `<main class="red">${ph('ai-tteokguk-slicing.jpg', '35% 50%', 800)}
    <section><h1>Every slice of this rice cake is a wish</h1>
    <dl><dt>White</dt><dd>a clean start to the year</dd><dt>Long</dt><dd>a long life</dd><dt>Round</dt><dd>money, like old coins</dd></dl></section>${foot}</main>`,
  'tteokguk-3-recipe': `<main class="cream">${ph('ai-tteokguk-bowl.jpg', '48% 46%', 610, 'background-size:125%')}
    <section class="recipe"><h1>Tteokguk in 4 steps</h1><p class="lead">Korean rice cake soup for Lunar New Year</p>
    <ol><li><b>Soak</b><span>sliced rice cakes in cold water, 20 to 30 minutes</span></li>
    <li><b>Simmer</b><span>dried anchovies and kelp for 15 minutes, or use beef brisket</span></li>
    <li><b>Cook</b><span>the rice cakes a few minutes, until they float</span></li>
    <li><b>Top</b><span>with egg, toasted seaweed, green onion and sesame oil</span></li></ol></section>${foot}</main>`,
  'sebae-howto': `<main class="red steps"><section class="top"><h1>How to do a Korean New Year’s bow</h1>
    <p class="lead">It’s called sebae. Once is enough, and slow is better.</p></section>
    <section class="recipe"><ol><li><b>Fold</b><span>your hands at your belly. Men: left on top. Women: right on top.</span></li>
    <li><b>Kneel</b><span>left knee first, then the right</span></li>
    <li><b>Bow</b><span>slowly, for about three seconds, without speaking</span></li>
    <li><b>Rise</b><span>right knee first, then fold your hands again</span></li>
    <li><b>Listen</b><span>to the elder’s good wishes, then say yours</span></li></ol></section>
    <section class="greet"><p lang="ko">새해 복 많이 받으세요</p><span>sae-hae bok ma-ni ba-deu-se-yo<br>Happy New Year</span></section>${foot}</main>`,
};
const css = `*{box-sizing:border-box;margin:0;padding:0}body{width:1000px;height:1500px}
main{width:1000px;height:1500px;display:flex;flex-direction:column;font:400 34px/1.35 'Instrument Sans','Noto Serif KR',sans-serif;overflow:hidden}
.red{background:#9e2a22;color:#fff6e9;--a:#f4c95d}.cream{background:#f8efdf;color:#2b1d17;--a:#9e2a22}.blue{background:#173f4f;color:#fff6e9;--a:#f4c95d}
.ph{background-size:cover;position:relative;flex:none}.ai{position:absolute;right:18px;bottom:14px;font:400 18px 'Instrument Sans';color:#fff;background:#0009;padding:5px 12px;border-radius:4px}
section{padding:52px 64px 0;flex:1}section.top{flex:none;padding:68px 64px 46px}
h1{font:400 82px/1.06 'Young Serif',serif;letter-spacing:-.01em;text-wrap:balance}.lead{margin-top:24px;text-wrap:pretty;font-size:36px}
.date{margin-top:26px;font-weight:600;color:var(--a);font-size:38px}
footer{margin-top:auto;flex:none;height:96px;padding:0 64px;display:flex;align-items:center;justify-content:space-between;font-size:28px}footer b{font:400 36px 'Young Serif'}
.moves{padding-top:28px}.moves div{display:grid;grid-template-columns:190px 210px 1fr auto;align-items:center;height:107px;border-bottom:2px solid #2b1d1726}.moves div:last-child{border:0}
.moves b{font:400 54px 'Young Serif'}.moves em{font-style:normal}.moves strong{color:var(--a);font-size:40px;font-weight:600}
.sticks{display:flex;gap:13px}.sticks s{width:26px;height:74px;border-radius:13px;background:#6b4028}.sticks .flat{background:#ecc98f;border:3px solid #6b4028;border-radius:5px}
.words{padding-top:0;flex:none}.words div{display:grid;grid-template-columns:350px 1fr;align-items:center;height:166px;border-top:2px solid #fff6e938}
.words b{font:700 86px 'Noto Serif KR'}.words em{font-style:normal;color:var(--a);font-weight:600}.words p{font-size:38px}
.greet{flex:none;margin-top:14px;padding:32px 64px 34px;background:#f4c95d;color:#2b1d17}.greet p{font:700 72px/1.2 'Noto Serif KR';white-space:nowrap}.greet span{display:block;margin-top:10px;font-size:34px}
dl{display:grid;grid-template-columns:230px 1fr;margin-top:40px;align-items:baseline;row-gap:22px}dt{font:400 58px 'Young Serif';color:var(--a)}dd{font-size:42px}
.steps .top{padding-bottom:0}.steps .recipe{padding-top:10px}.steps li{padding:22px 0;border-color:#fff6e938}.steps li b{font-size:54px}.steps li span{font-size:37px}.recipe{padding-top:44px}.recipe .lead{margin-top:12px}ol{list-style:none;margin-top:30px}li{display:grid;grid-template-columns:225px 1fr;align-items:baseline;padding:15px 0;border-top:2px solid #2b1d1726}li b{font:400 46px 'Young Serif';color:var(--a)}li span{font-size:34px;line-height:1.25}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 1500 } });
  const out = path.join(__dirname, 'pins'), tmp = path.join(out, '_tmp.html');
  for (const [name, body] of Object.entries(pins)) {
    fs.writeFileSync(tmp, `<!doctype html><html lang="en"><meta charset="utf-8">${['young-serif/400.css', 'instrument-sans/400.css', 'instrument-sans/600.css', 'noto-serif-kr/korean-700.css'].map(font).join('')}<style>${css}</style>${body}</html>`);
    await p.goto(pathToFileURL(tmp).href); await p.evaluate(() => document.fonts.ready);
    const bad = await p.evaluate(() => { const r = []; if (document.querySelector('main').scrollHeight > 1500) r.push('main overflow');
      const f = document.querySelector('footer').getBoundingClientRect(); if (f.bottom > 1501) r.push('footer out');
      document.querySelectorAll('h1,p,li,dd,strong').forEach(e => { const c = e.getBoundingClientRect(); if (c.right > 960 || c.bottom > f.top + 1) r.push(e.textContent.slice(0, 30)); });
      document.fonts.forEach(x => x.status === 'error' && r.push('font ' + x.family)); return r; });
    console.log(name, bad.length ? bad : 'ok');
    await p.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 92 });
  }
  fs.unlinkSync(tmp); await b.close();
})();
