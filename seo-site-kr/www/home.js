// 첫 화면: 주소로 확인할 곳 안내, 업종별 예시, 페이지 소스 점검
(function () {
  "use strict";
  const { el, showReport, SAMPLE } = UI;
  const $ = (id) => document.getElementById(id);
  const source = $("source"), error = $("error"), result = $("result");
  const MAX_FILE = 5 * 1024 * 1024;

  /* 주소 입력: 이 페이지는 다른 사이트를 읽을 수 없으므로, 직접 열어 볼 곳을 만들어 준다 */
  function places({ host, path, origin }) {
    const site = encodeURIComponent("site:" + host + path);
    return [
      ["구글에 나오나요?", "검색 결과에 내 페이지가 하나라도 보이면 구글이 알고 있는 거예요.", "https://www.google.com/search?q=" + site, "구글에서 보기"],
      ["네이버에 나오나요?", "네이버도 같은 방법으로 확인해요. 새 사이트라면 먼저 등록하세요.", "https://search.naver.com/search.naver?query=" + site, "네이버에서 보기"],
      ["로봇을 막고 있나요?", "Disallow: / 라는 줄이 있으면 내용을 복사해 robots.txt 검사기에 넣어 보세요.", origin + "/robots.txt", "robots.txt 열기"],
      ["페이지 목록이 있나요?", "사이트맵이 열리면 네이버와 구글에 제출할 수 있어요. 다른 주소를 쓰는 곳도 있어요.", origin + "/sitemap.xml", "사이트맵 열기"],
      ["휴대폰에서 빠른가요?", "구글의 속도 측정 도구로 이동해요. 결과가 나오기까지 조금 걸려요.", "https://pagespeed.web.dev/analysis?url=" + encodeURIComponent(origin + path), "속도 재 보기"],
    ];
  }
  $("address-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("address"), site = Address.parse(input.value), box = $("places");
    $("address-error").textContent = site ? "" : "주소를 알아볼 수 없어요. example.com처럼 적어 주세요.";
    input.setAttribute("aria-invalid", String(!site));
    if (!site) { box.hidden = true; input.focus(); return; }
    const ul = el("ul", "place-list");
    for (const [title, text, href, label] of places(site)) {
      const li = el("li"), a = el("a", "", label);
      a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
      li.append(el("h3", "", title), el("p", "", text), a);
      ul.append(li);
    }
    const next = el("a", "btn", "페이지 내용도 점검하기");
    next.href = "#check";
    $("places-body").replaceChildren(
      el("h2", "", `${site.shown} 확인할 곳 다섯 군데`),
      el("p", "intro", "아래 버튼은 새 창에서 열려요. 약도가 대신 읽은 결과가 아니라 직접 눈으로 확인하는 곳이에요."),
      ul, next);
    box.hidden = false;
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: "start" });
  });

  /* 업종별 예시: 모두 지어낸 가게 */
  const SHOPS = {
    flower: { shop: "꽃집", host: "flower.example", g: ["예시 꽃집 | 망원동 부케와 꽃다발", "당일 꽃다발은 오후 2시까지 주문받아요. 부케는 2주 전에 상담해요."], n: ["망원동 꽃다발 예약, 예시 꽃집", "계절 꽃다발 사진과 가격, 찾아오는 길을 안내해요."], q: "망원동에서 작은 부케 맞출 곳 있어?", a: "예시 꽃집을 볼 만해요. 부케는 2주 전 상담이라고 안내하고 있어요." },
    cafe: { shop: "카페", host: "cafe.example", g: ["예시 카페 | 전주 한옥마을 조용한 카페", "콘센트 자리 여덟 석, 평일 오전 8시부터 열어요. 주차는 두 대까지 돼요."], n: ["한옥마을 노트북 하기 좋은 카페", "자리 배치와 메뉴, 쉬는 날을 사진과 함께 적었어요."], q: "한옥마을에서 노트북 할 수 있는 카페는?", a: "예시 카페가 있어요. 콘센트 자리가 여덟 석이고 평일 8시에 연다고 적혀 있어요." },
    craft: { shop: "공방", host: "craft.example", g: ["예시 공방 | 부산 도자기 하루 수업", "두 시간 동안 컵 두 개를 만들어요. 구운 작품은 4주 뒤에 보내 드려요."], n: ["부산 도자기 체험 수업 안내", "수업 순서와 준비물, 아이와 함께할 때 알아둘 점을 적었어요."], q: "부산에서 커플이 할 만한 도자기 수업 찾아줘", a: "예시 공방의 하루 수업이 맞아 보여요. 두 시간 과정이고 작품은 4주 뒤에 받아요." },
  };
  const put = (id, text) => { $(id).textContent = text; };
  for (const input of document.querySelectorAll("input[name=shop]")) input.addEventListener("change", () => {
    const s = SHOPS[input.value];
    put("g-host", s.host); put("g-title", s.g[0]); put("g-desc", s.g[1]);
    put("n-host", s.host); put("n-title", s.n[0]); put("n-desc", s.n[1]);
    put("ai-q", s.q); put("ai-a", s.a); put("map-shop", s.shop);
  });

  /* 페이지 소스 점검 */
  function run() {
    const msg = PageCheck.problem(source.value);
    error.textContent = msg;
    source.setAttribute("aria-invalid", String(!!msg));
    if (msg) { result.hidden = true; source.focus(); return; }
    showReport(result, PageCheck.analyze(source.value), source.value === SAMPLE);
    result.hidden = false;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: "start" });
  }
  $("form").addEventListener("submit", (e) => { e.preventDefault(); run(); });
  $("sample").addEventListener("click", () => { source.value = SAMPLE; run(); });
  $("file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE) { error.textContent = "파일이 5MB보다 커요. HTML 파일이 맞는지 확인하세요."; return; }
    source.value = PageCheck.decode(await file.arrayBuffer());
    run();
  });
})();
