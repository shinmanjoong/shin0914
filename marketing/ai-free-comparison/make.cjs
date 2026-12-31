// 비교표 이미지 만들기: node make.cjs <글꼴 폴더>
// 글꼴 폴더에 literata-latin-500-normal.woff2, atkinson-hyperlegible-latin-{400,700}-normal.woff2, PretendardVariable.woff2가 필요하다.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const F = process.argv[2];
const font = (n) => "data:font/woff2;base64," + fs.readFileSync(path.join(F, n)).toString("base64");

const DATA = {
  en: {
    title: "ChatGPT, Claude and Gemini: what’s free?",
    sub: "Free plans side by side, checked against each company’s own pages on December 31, 2026",
    rows: [
      ["Everyday chat", "<b>Unlimited</b> text chats, with safeguards against abuse", "<b>Limited.</b> Resets every 5 hours, with a weekly limit too", "<b>Limited.</b> Resets every 5 hours, with a weekly limit too"],
      ["Long documents", "About <b>12 pages</b> of text at a time", "<b>Varies</b> by model and demand; no page count given", "<b>32,000 tokens</b>, shared by your files and the chat"],
      ["Making pictures", "<b>Yes</b>, a limited number", "<b>Charts and diagrams</b> only, not photos or artwork", "<b>Yes</b>, and it uses up your chat limit"],
      ["Searching the web", "<b>Yes</b>", "<b>Yes</b>", "<b>Yes</b>, with Google Search"],
      ["Also free", "Voice chats and file uploads, both limited", "Makes Word, Excel, PowerPoint and PDF files", "Connects to Google apps such as Gmail and Drive"],
      ["If you pay, per month", "Go <b>$8</b><br>Plus <b>$20</b>", "Pro <b>$20</b><br>($17 if billed yearly)", "AI Plus <b>$4.99</b><br>AI Pro <b>$19.99</b>"],
      ["Keep your chats out of AI training", "Settings › Data controls › turn off <b>Improve the model for everyone</b>", "Settings › Privacy › turn off <b>Help improve our AI models</b>", "Settings › Gemini History › turn off <b>Chat content including text &amp; uploads</b>*"],
    ],
    note: "* You can leave History itself on. Turning History off makes most connected apps, such as Gmail and Drive, unavailable.",
    foot: "Free limits and prices change often, so check before you rely on them. US prices before tax. Made with the help of Claude, one of the tools compared here.",
    src: "Sources: chatgpt.com/pricing, claude.com/pricing, gemini.google/subscriptions, and each company’s help center",
  },
  ko: {
    title: "ChatGPT · Claude · Gemini<br>무료로 어디까지 될까?",
    sub: "각 회사 공식 페이지에서 확인한 무료 요금제 비교 (2026년 12월 31일 기준)",
    rows: [
      ["일상 대화", "글 대화 <b>무제한</b> (남용 방지 기준 적용)", "<b>한도 있음.</b> 5시간마다 초기화, 주간 한도도 적용", "<b>한도 있음.</b> 5시간마다 초기화, 주간 한도도 적용"],
      ["긴 문서", "한 번에 글 약 <b>12페이지</b>", "모델과 이용량에 따라 <b>다름</b> (페이지 수 안내 없음)", "<b>32,000토큰</b> (파일과 대화를 합친 양)"],
      ["이미지 만들기", "<b>가능</b> (개수 제한)", "<b>차트·다이어그램</b>만 가능, 사진·그림은 안 됨", "<b>가능</b> (대화 한도에서 함께 차감)"],
      ["웹 검색", "<b>가능</b>", "<b>가능</b>", "<b>가능</b> (Google 검색)"],
      ["그 밖의 무료 기능", "음성 대화, 파일 올리기 (각각 한도 있음)", "Word, Excel, PowerPoint, PDF 파일 만들기", "Gmail, 드라이브 등 Google 앱 연결"],
      ["유료 요금 (월)", "Go <b>8달러</b><br>Plus <b>20달러</b>", "Pro <b>20달러</b><br>(연간 결제 시 17달러)", "AI Plus <b>4.99달러</b><br>AI Pro <b>19.99달러</b>"],
      ["내 대화를 AI 학습에서 빼기", "설정 › 데이터 제어 › <b>Improve the model for everyone</b> 끄기", "설정 › Privacy › <b>Help improve our AI models</b> 끄기", "설정 › Gemini History › <b>Chat content including text &amp; uploads</b> 끄기*"],
    ],
    note: "* History 전체를 끌 필요는 없습니다. History를 끄면 Gmail, 드라이브 등 연결된 앱을 대부분 쓸 수 없습니다. 메뉴 이름은 앱 언어에 따라 다를 수 있습니다.",
    foot: "무료 한도와 요금은 자주 바뀌니 쓰기 전에 확인하세요. 요금은 미국 기준, 세금 별도입니다. 비교 대상 중 하나인 Claude의 도움을 받아 만들었습니다.",
    src: "출처: chatgpt.com/pricing, claude.com/pricing, gemini.google/subscriptions, 각 회사 도움말",
  },
};

const css = `
@font-face{font-family:Literata;src:url(${font("literata-latin-500-normal.woff2")})}
@font-face{font-family:Atkinson;font-weight:400;src:url(${font("atkinson-hyperlegible-latin-400-normal.woff2")})}
@font-face{font-family:Atkinson;font-weight:700;src:url(${font("atkinson-hyperlegible-latin-700-normal.woff2")})}
@font-face{font-family:Pretendard;font-weight:100 900;src:url(${font("PretendardVariable.woff2")})}
*{box-sizing:border-box;margin:0}
body{width:1000px;height:1500px;display:flex;flex-direction:column;background:#eef1f7;color:#1a2238;font:21px/1.34 Atkinson,Pretendard,sans-serif}
.ko{font-family:Pretendard,sans-serif;word-break:keep-all;letter-spacing:-.01em}
header{background:linear-gradient(#141b30,#2c3a5e);color:#fff;padding:38px 44px 30px;position:relative}
.brand{font:500 25px Literata,serif;color:#fbeec9;margin-bottom:12px;display:flex;align-items:center;gap:12px}
.brand i{color:#e9c97a;margin-right:4px}
h1{font:500 47px/1.14 Literata,Pretendard,serif;letter-spacing:-.015em;text-wrap:balance}
.ko h1{font-family:Pretendard;font-weight:700;font-size:44px;letter-spacing:-.03em}
.sub{margin-top:12px;color:#d5dcec;font-size:21px}
table{flex:1;width:912px;margin:20px 44px 0;border-collapse:separate;border-spacing:0;table-layout:fixed}
thead th{font-size:28px;text-align:left;padding:0 18px 10px;color:#141b30}
.q th{background:#2c3a5e;color:#fbeec9;text-align:left;font-size:20px;padding:6px 18px;border-radius:8px 8px 0 0}
.a td{background:#fff;padding:11px 18px 13px;vertical-align:top;border-left:1px solid #cdd5e4}
.a td:first-child{border-left:0;border-radius:0 0 0 8px}.a td:last-child{border-radius:0 0 8px 0}
.gap td{height:9px;padding:0}
footer{padding:12px 62px 26px;font-size:17px;line-height:1.38;color:#3d4963}
footer p+p{margin-top:6px}
.url{font-weight:700;color:#141b30;font-size:20px}
`;
const moon = `<svg width="34" height="34" viewBox="0 0 34 34"><mask id="m"><circle cx="16" cy="18" r="14" fill="#fff"/><circle cx="22" cy="13.500" r="12.300" fill="#000"/></mask><rect width="34" height="34" fill="#e9c97a" mask="url(#m)"/></svg>`;

(async () => {
  const b = await chromium.launch();
  for (const [lang, d] of Object.entries(DATA)) {
    const p = await b.newPage({ viewport: { width: 1000, height: 1500 }, deviceScaleFactor: 2 });
    await p.setContent(`<!DOCTYPE html><html lang="${lang}"><meta charset="utf-8"><style>${css}</style><body class="${lang}">
<header><div class="brand">${moon}<span>Moon <i>&amp;</i> Calm</span></div><h1>${d.title}</h1><p class="sub">${d.sub}</p></header>
<table><thead><tr><th>ChatGPT</th><th>Claude</th><th>Gemini</th></tr></thead><tbody>
${d.rows.map(([q, ...a]) => `<tr class="q"><th colspan="3">${q}</th></tr><tr class="a">${a.map((x) => `<td>${x}</td>`).join("")}</tr><tr class="gap"><td colspan="3"></td></tr>`).join("")}
</tbody></table>
<footer><p>${d.note}</p><p>${d.foot}</p><p>${d.src}</p><p class="url">moonandcalm.netlify.app</p></footer></body></html>`);
    await p.evaluate(() => document.fonts.ready);
    const h = await p.evaluate(() => document.querySelector("footer").getBoundingClientRect().bottom);
    if (h > 1500.5) throw new Error(`${lang}: 내용이 넘칩니다 (${h}px)`);
    console.log(lang, h);
    await p.screenshot({ path: path.join(__dirname, `free-ai-comparison-${lang}.png`) });
  }
  await b.close();
})();
