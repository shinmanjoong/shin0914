// Renders the 1200x630 link-preview images into public/og/. Run: node og.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const pub = path.join(__dirname, 'public');
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(pub, 'fonts', f)).toString('base64');
const rows = ['KMOONHGY', 'BLIVWFCT', 'REOUCDAG', 'PEKYUBLE', 'IWSVLDMF', 'GOHTEUYK', 'RAINBCDV', 'GWLSTARE'];
const hit = new Set(['01','02','03','04','16','26','36','46','20','31','42','53','60','61','62','63','73','74','75','76']);
const sheet = `<div class=sheet>${rows.map((r, i) => [...r].map((c, j) => `<i class="${hit.has('' + i + j) ? 'h' : ''}">${c}</i>`).join('')).join('')}</div>`;
const bars = (n) => `<svg class=bars viewBox="0 0 460 300">${Array.from({ length: 23 }, (_, i) => { const h = 40 + 210 * Math.abs(Math.sin(i * n) * Math.cos(i * 0.21)); return `<rect x="${i * 20}" y="${150 - h / 2}" width="8" height="${h}" rx="4"/>`; }).join('')}</svg>`;
const pages = {
  home: ['Print a puzzle.<br>Put the rain on.', 'Free. No sign-up needed.', sheet],
  sleep: ['Choose the weather you fall asleep to', 'Ten free sounds, up to five hours', bars(0.9)],
  study: ['A quiet library, wherever you are', 'Six free sounds for study and work', bars(1.7)],
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  fs.mkdirSync(path.join(pub, 'og'), { recursive: true });
  for (const [name, [h, s, art]] of Object.entries(pages)) {
    await p.setContent(`<style>@font-face{font-family:L;src:url(${font('literata-latin-500-normal.woff2')})}@font-face{font-family:A;font-weight:400;src:url(${font('atkinson-hyperlegible-latin-400-normal.woff2')})}@font-face{font-family:A;font-weight:700;src:url(${font('atkinson-hyperlegible-latin-700-normal.woff2')})}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:linear-gradient(#141b30,#2c3a5e);color:#e6ebf6;font:34px A;display:grid;grid-template-columns:600px 1fr;gap:50px;align-items:center;padding:60px 64px}
.b{display:flex;gap:16px;align-items:center;font:36px L;color:#fbeec9;margin-bottom:44px}.b svg{width:58px}h1{font:500 68px/1.1 L;color:#fbeec9;letter-spacing:-1px;margin-bottom:28px;text-wrap:balance}
.sheet{background:#fff;color:#1a2238;border-radius:4px;padding:26px;display:grid;grid-template-columns:repeat(8,1fr);box-shadow:0 30px 60px #060a1690}.sheet i{font:700 32px/50px A;text-align:center}.sheet .h{background:#e9c97a}.bars{width:100%;fill:#e9c97a}</style>
<div><div class=b><svg viewBox="0 0 48 48"><path d="M29 6a19 19 0 1 0 14 27A17 17 0 0 1 29 6z" fill="#e9c97a"/><path d="M38 9l1.6 4.4L44 15l-4.4 1.6L38 21l-1.6-4.4L32 15l4.4-1.6z" fill="#fbeec9"/></svg>Moon &amp; Calm</div><h1>${h}</h1><p>${s}</p></div><div>${art}</div>`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(pub, 'og', name + '.png') });
  }
  await b.close();
})();
