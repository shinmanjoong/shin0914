# Moon & Calm 전자책 Shopify 스토어 세팅 가이드 (mooncalm-store)

> 대상 상품: **Your Saju, Decoded** (유료 $9.99, 현재 Gumroad `shinspire535.gumroad.com/l/saju`) + 무료 스타터
> 작성일: 2026-12-22. 요금·정책은 Shopify 공식 페이지에서 2026-12-22에 확인한 내용이며, 바뀔 수 있습니다.
> 이 세션은 Shopify 관리자에 직접 접속할 수 없어서, 클릭은 직접 하시고 붙여 넣을 문구는 여기 있는 것을 쓰시면 됩니다.

---

## 0. 먼저 알아야 할 것 3가지

### ① 한국 판매자는 Shopify Payments를 못 씁니다 → PayPal로 결제 받기
Shopify 자체 결제(Shopify Payments)는 지원 국가가 정해져 있고 한국은 들어 있지 않습니다. 한국 판매자가 바로 쓸 수 있는 현실적인 방법은 **PayPal 비즈니스 계정**입니다. 이 경우 Shopify가 **외부 결제 수수료(Basic 요금제 2%)**를 따로 받습니다.

### ② 비용: 판매가 적을 때는 Gumroad보다 비쌉니다
| | Gumroad (지금) | Shopify Basic + PayPal |
|---|---|---|
| 월 고정비 | 0원 | **$39/월** (연간 결제 시 $29/월). 지금은 3일 무료 뒤 **3개월간 $1/월** 프로모션 |
| 판매당 수수료 ($9.99 기준) | 플랫폼 수수료 10% + 고정 수수료 등 | PayPal 수수료(해외 결제는 대략 4~5% + 고정 수수료) + Shopify 2% |
| 해외 세금(VAT) 처리 | Gumroad가 대신 처리 | **판매자가 직접 처리** (아래 ③) |

정확한 판매당 차이는 PayPal 요율에 따라 다르지만, 대략 **판당 $1 안팎** 차이입니다. 월 $29~39를 메우려면 **월 30~40권 이상** 팔려야 Shopify가 이득입니다. 현재 Gumroad 판매가 아직 없으므로:

> **권장 전략:** $1/월 프로모션 3개월 동안 Shopify를 **브랜드 홈 겸 두 번째 판매 채널**로 세팅해 보고, 4개월 차 결제 전에 판매량을 보고 유지할지 결정합니다. Gumroad는 계속 유지합니다(책 속 구매 링크가 Gumroad로 연결되어 있음).

### ③ 전자책은 EU·영국 소비자에게 팔면 VAT 의무가 생깁니다
디지털 상품은 EU·영국 소비자에게 1권만 팔아도 판매자가 그 나라 VAT를 내야 하는 구조입니다. Gumroad는 이걸 대신 처리하지만, Shopify에서는 판매자 몫입니다. 처음에는 **두 가지 중 하나**를 고르세요.
- **(간단) EU·영국을 판매 지역에서 빼기** → 그 지역 고객은 Gumroad 링크로 안내
- **(정식) VAT 등록 후 Shopify 세금 설정에서 징수** → 세무사 확인 권장

국내 쪽도 해외에 디지털 콘텐츠를 파는 개인 판매자의 사업자등록·부가세 신고 방식은 세무사에게 한 번 확인하세요.

> **결정 (2026-12-22): EU·영국은 Shopify 판매 지역에서 뺀다.** 그 지역 고객은 Gumroad로 안내한다. 설정 방법은 아래 **1-A**.

---

## 1-A. EU·영국 판매 제외 설정

### 빼야 할 나라 (28곳)
- **EU 27개국:** 오스트리아, 벨기에, 불가리아, 크로아티아, 키프로스, 체코, 덴마크, 에스토니아, 핀란드, 프랑스, 독일, 그리스, 헝가리, 아일랜드, 이탈리아, 라트비아, 리투아니아, 룩셈부르크, 몰타, 네덜란드, 폴란드, 포르투갈, 루마니아, 슬로바키아, 슬로베니아, 스페인, 스웨덴
- **영국** (북아일랜드 포함)
- 참고: 노르웨이·스위스 등도 디지털 상품 VAT 제도가 있지만 연 매출 기준선이 있어서 소규모 판매는 보통 해당하지 않습니다. 걱정되면 같이 빼도 됩니다.

### 설정 순서
1. **설정 → 마켓(Markets)** 으로 들어갑니다.
2. 해외 판매용 마켓(보통 **International** 또는 국가 그룹 마켓)을 엽니다.
3. **국가/지역 관리**에서 위 28곳의 체크를 해제하고 저장합니다.
   - 다른 마켓에 이 나라들이 들어 있지 않은지도 확인합니다. 어느 마켓에도 없는 나라에서는 결제할 수 없습니다.
4. (메뉴 이름은 Shopify 화면 개편에 따라 조금 다를 수 있습니다. "Markets"에서 국가 목록을 관리하는 화면을 찾으면 됩니다.)

### 꼭 테스트하세요
전자책은 배송 주소가 없어서, 나라 제한이 결제 화면에서 제대로 걸리는지 확인이 필요합니다.
1. 결제 화면에서 **청구지 국가를 독일 등 EU 국가로 넣어** 결제를 시도해 봅니다.
2. **결제가 막히면** 설정 완료입니다.
3. **결제가 그대로 진행되면:** 설정 → 체크아웃에서 **청구지 주소를 필수**로 바꾸고 다시 테스트합니다. 그래도 진행되면 그 결과를 알려 주세요. 다른 방법을 찾아야 합니다.

### EU·영국 고객 안내 문구
상품 설명 맨 아래와 FAQ에 넣습니다. Gumroad는 EU·영국 세금을 대신 처리하므로 그 지역 고객은 Gumroad에서 사면 됩니다.

**상품 설명 끝에 추가**
```
Buying from the EU or UK? Please purchase through our Gumroad store:
https://shinspire535.gumroad.com/l/saju
```

**FAQ에 추가**
```
I'm in the EU or UK. Can I buy the eBook?
Yes! For customers in the EU and UK, our books are available through Gumroad,
which handles local VAT for you: https://shinspire535.gumroad.com/l/saju
The free Saju Starter is here: https://shinspire535.gumroad.com/l/saju-starter
```

---

## 1. 세팅 순서 (체크리스트)

| # | 할 일 | 위치 (관리자 메뉴) | 시간 |
|---|---|---|---|
| 1 | 스토어 기본 정보: 스토어 이름 **Moon & Calm**, 통화 **USD**, 단위·시간대 | 설정 → 일반 | 5분 |
| 2 | PayPal 비즈니스 계정 연결 | 설정 → 결제 | 15분 |
| 3 | 판매 지역 정하기 (0-③ 결정대로) | 설정 → 마켓 | 10분 |
| 4 | **Shopify Digital Products** 앱 설치 (Shopify 공식, 무료) | 앱 → Shopify 앱 스토어 | 5분 |
| 5 | 유료 상품 등록 + PDF·EPUB 첨부 | 상품 → 추가, 그다음 Digital Products 앱 | 20분 |
| 6 | 무료 스타터 상품 등록 ($0, 이메일 수집용) | 상품 → 추가 | 10분 |
| 7 | 테마 선택·브랜딩 (로고, 색상) | 온라인 스토어 → 테마 | 30분 |
| 8 | 페이지 만들기: About, FAQ | 온라인 스토어 → 페이지 | 15분 |
| 9 | 정책: 환불·개인정보·이용약관·연락처 | 설정 → 정책 | 15분 |
| 10 | 메뉴 구성 | 온라인 스토어 → 탐색 | 5분 |
| 11 | 체크아웃 설정: 이메일만 받기, 주소 받지 않기 | 설정 → 체크아웃 | 5분 |
| 12 | 테스트 주문 → 다운로드 메일 확인 | (PayPal 소액 결제 후 환불) | 15분 |
| 13 | 비밀번호 보호 해제 → 공개 | 온라인 스토어 → 환경설정 | 2분 |

### 꼭 확인할 세부 설정
- **5번 상품 등록 시:** "실제 상품입니다(배송 필요)" 체크를 **해제**하세요. 체크되어 있으면 결제 화면에서 배송 주소를 요구합니다.
- **5번 파일 첨부:** Digital Products 앱에서 상품을 고르고 PDF·EPUB 두 파일을 모두 올립니다. 다운로드 횟수 제한은 넉넉히(예: 5회) 두거나 무제한으로 두세요. 고객이 기기를 바꾸면 다시 받습니다.
- **5번 파일 출처:** `shinmanjoong/saju-ebook` 저장소의 `dist/` 폴더에 있는, Gumroad에 올린 것과 같은 파일입니다.
- **12번 테스트:** 구매 직후 화면과 이메일에 다운로드 링크가 오는지, 휴대폰에서 EPUB이 열리는지까지 확인합니다.
- **Gumroad와 가격 맞추기:** 두 곳 가격이 다르면 고객 신뢰가 떨어집니다. 둘 다 $9.99로 유지하세요.

---

## 2. 붙여 넣을 문구 (영문)

### 2-1. 유료 상품
**Title**
```
Your Saju, Decoded — A Practical Guide to Korean Four Pillars Astrology (eBook)
```

**Price** `9.99` USD · **Product type** `eBook` · **Vendor** `Moon & Calm`
**Tags** `ebook, astrology, saju, bazi, four-pillars, five-elements, korean-astrology, 2027-forecast, day-master`

**Description**
```
Read your own Saju chart — no prior knowledge needed.

Saju (사주), Korean Four Pillars astrology, turns your birth date and time into
eight characters: four pillars of a stem and a branch. This guide teaches you to
build that chart, find your Day Master and read what the pillars say — in plain
English, with worked examples.

WHAT'S INSIDE (73 pages)
• The Five Elements, ten Heavenly Stems and twelve Earthly Branches, explained simply
• Step by step: build your Four Pillars from your birth date and time, with a fully worked example
• In-depth portraits of all ten Day Masters: nature, strengths, blind spots, love, work and money
• Balancing your elements, the Ten Gods, and the harmonies and clashes between branches
• Luck cycles, and what 2027 — the Jeong-Mi year of the Fire Goat — brings each Day Master
• A printable worksheet, quick-reference tables (the cycle of sixty, year pillars 1950–2029) and a glossary

FORMATS
PDF (6 × 9 in, print-ready) and EPUB (Kindle, Apple Books, Kobo).
Instant download after purchase — a link is also sent to your email.

Not sure yet? Get the free Saju Starter first.

For reflection and entertainment. Not a substitute for medical, financial,
legal or psychological advice.
```

**SEO (검색엔진 목록)**
- Page title: `Your Saju, Decoded — Korean Four Pillars Astrology eBook | Moon & Calm`
- Meta description: `Learn to read your own Korean Saju (Four Pillars) chart. 73-page eBook with worked examples, all ten Day Masters and a 2027 outlook. PDF + EPUB.`
- URL handle: `your-saju-decoded`

**이미지:** Gumroad에 올린 커버 3장을 그대로 씁니다(첫 번째가 대표 이미지).

### 2-2. 무료 스타터 상품
- Title: `Saju Starter — Free Mini Guide to Korean Four Pillars Astrology`
- Price: `0.00`
- URL handle: `saju-starter`
- Description:
```
A free, short introduction to Saju (Korean Four Pillars astrology).
Find your Day Master and get a first look at how your chart works.

Enjoyed it? The full guide, "Your Saju, Decoded," covers all ten Day Masters,
the Ten Gods, luck cycles and a 2027 outlook.

Instant download — enter your email at checkout to receive the link.
```
> 무료 상품도 결제 화면에서 이메일을 받으므로, **구독자 목록을 쌓는 통로**가 됩니다. 체크아웃 설정에서 "마케팅 이메일 수신 동의" 체크박스를 켜 두세요.

### 2-3. 홈 화면 (테마의 첫 배너)
```
Heading:    Read your own Korean Saju chart
Subheading: Clear, beginner-friendly guides to Korean Four Pillars astrology — by Moon & Calm.
Button:     Get the guide
Button 2:   Start free
```

### 2-4. About 페이지
```
About Moon & Calm

Moon & Calm writes calm, practical guides to Korean traditions of self-reflection —
starting with Saju, Korean Four Pillars astrology.

Our books explain the ideas in plain English, show every step with worked examples,
and leave the interpretation to you. No jargon walls, no fear-based predictions —
just a clear map you can use to reflect on your own path.

Questions? Write to us at [contact email].
```

### 2-5. FAQ 페이지
```
How do I get my eBook?
Right after checkout you'll see a download button, and a download link is sent to
your email. If you can't find it, check your spam folder or contact us.

Which format should I use?
PDF is best for reading on a computer or printing the worksheet. EPUB adapts to
phone and e-reader screens (Kindle, Apple Books, Kobo).

Do I need to know my exact birth time?
It helps, but the book also explains what you can read from the date alone.

Can I get a refund?
Because eBooks are delivered instantly, we don't usually offer refunds. If a file
doesn't open or something went wrong with your order, contact us and we'll make it right.

Is this fortune-telling?
The book is for reflection and entertainment. It is not a substitute for medical,
financial, legal or psychological advice.
```

### 2-6. 환불 정책 (설정 → 정책 → 환불 정책)
```
Refund Policy

All products sold by Moon & Calm are digital downloads delivered immediately after
purchase. Because of this, all sales are final and we do not offer refunds once a
file has been delivered.

If your file is damaged, won't open, or you were charged twice, please contact us
within 14 days of purchase at [contact email] with your order number, and we will
send a working copy or issue a refund.
```
> 개인정보처리방침·이용약관은 같은 화면의 **"템플릿에서 만들기"**로 생성한 뒤, 회사명과 연락처만 바꾸세요.

### 2-7. 구매 완료 이메일에 넣을 안내 (Digital Products 앱의 이메일 문구)
```
Thank you for your purchase!

Start with Chapter 4 to build your chart, then jump to your Day Master in Chapter 5.
The worksheet in Appendix B is made to be printed.
```
(Gumroad 영수증 문구와 같은 내용입니다.)

### 2-8. 메뉴 구성
- 상단: `Shop` (전체 상품) · `Free Starter` · `About` · `FAQ`
- 하단: `Refund Policy` · `Privacy Policy` · `Terms of Service` · `Contact`

---

## 3. 테마·브랜딩
- 무료 테마 **Dawn**처럼 단순한 테마면 충분합니다. 상품이 적을 때는 화려한 테마보다 글이 잘 읽히는 테마가 낫습니다.
- 로고와 아바타는 `saju-ebook` 저장소의 `brand/` 폴더에 있는 Gumroad 로고를 그대로 쓰세요. 두 채널의 브랜드를 똑같이 맞춥니다.
- 색상은 커버 이미지의 주요 색에 맞추고, 본문 글꼴은 읽기 좋은 세리프 한 가지만 씁니다.

---

## 4. 출시 후 할 일
1. **Pinterest:** 전자책 핀은 Moon & Calm 계정(`moonandcalmbooks`)에 올리고 링크를 Shopify 상품 페이지로 연결합니다. (Korea Plus 블로그 계정과는 분리)
2. **두 채널 비교:** 한 달 뒤 Shopify(분석 메뉴)와 Gumroad 판매·조회 수를 비교합니다.
3. **4개월 차 결제 전 판단:** 월 30~40권 이상 팔리면 Shopify 유지(연간 결제가 더 쌈), 아니면 Shopify를 닫거나 무료 스타터용 랜딩으로만 쓰고 판매는 Gumroad로 모읍니다.
