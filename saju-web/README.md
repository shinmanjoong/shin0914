# 쉬운 사주 노트 (Easy Saju Notes)

한국어와 영어로 된 사주 사이트입니다. 첫 화면은 띠만 고르면 보는 무료 오늘의 운세이고, 생년월일로 보는 사주 풀이는 구매한 사람만 엽니다. **아직 공개하지 않았습니다**(2027-01-02).

| 언어 | 공개할 주소 |
|---|---|
| 한국어 (유튜브에는 이 주소를 넣음) | `https://moonandcalm.netlify.app/saju/` |
| 영어 | `https://moonandcalm.netlify.app/saju/en/` |

언어 선택 화면도, 브라우저 언어에 따른 자동 이동도 없습니다. 모든 쪽 위쪽의 단추로 같은 쪽의 다른 언어로 갑니다.

## 구조

| 위치 | 내용 |
|---|---|
| `site/js/saju.js`, `tables.js`, `cities.js` | 사주 계산, 절기·음력·옛 표준시 표, 태어난 곳의 시간대와 경도 |
| `site/js/daily.js`, `daily-ko.js`, `daily-en.js` | 첫 화면 오늘의 운세와 두 언어의 글 |
| `site/js/read.js` | 구매 열쇠를 확인하고 풀이 프로그램을 받아 여는 화면 |
| `site/js/texts.js`, `texts-en.js` | 일간 열 가지 글 |
| `tools/build-pages.mjs` | 두 언어의 HTML 여덟 쪽과 `sitemap.xml` 생성 |
| `tools/subset-fonts.sh` | 쓰는 글자만 남긴 글꼴 생성 |
| 비공개 저장소 `saju-app`의 `web/` | 유료 풀이 화면과 글, 열쇠를 확인하는 Netlify 함수 |

이 저장소는 공개라서 유료 풀이 글을 넣지 않습니다. HTML은 직접 고치지 않습니다. 글을 고친 뒤 아래를 실행하고, 새 글자가 생겼으면 글꼴도 다시 만듭니다.

```bash
node tools/build-pages.mjs && node --test test/*.test.mjs
```

유료 풀이와 글꼴 시험은 `saju-app` 폴더에서 돌립니다.

```bash
SAJU_SITE=<shin0914>/saju-web/site node --test web/test/*.test.mjs
```

## 공개하는 순서

1. Gumroad 상품은 초안까지 만들었습니다(2027-01-02, $4.99, 주소 끝부분 `saju-online`, 표지 `store/cover.png`). 상품의 Content 쪽에서 Insert → License key를 넣어야 구매자에게 열쇠가 나갑니다.
2. Netlify 환경 변수 `SAJU_PRODUCT_ID`(범위에 Functions 포함)에 상품 번호 `pzF0xks3zpQbiQsS5Ny3Jg==`를 넣습니다. 없으면 풀이 쪽은 "아직 판매를 시작하지 않았습니다"라고 답합니다.
3. 상품 쪽이 열리는지 확인하고 `tools/build-pages.mjs`의 `SHOP`에 주소와 가격을 적어 다시 만듭니다.
4. `SAJU_APP=<saju-app 폴더> netlify/assemble.sh <출력 폴더>`로 묶어 배포합니다.
5. 실제 열쇠로 한 번 열어 봅니다.

## 계산 근거

- 1920~2049년 생일을 계산합니다. 화면은 올해까지만 받습니다.
- 연주와 월주는 입춘 등 열두 절기가 드는 **시각**에 바뀝니다. 절기 시각은 npm `lunar-javascript`, 음력은 한국천문연구원 기준인 npm `korean-lunar-calendar`에서 뽑았습니다.
- 시주와 일주는 태어난 곳 경도의 평균태양시로 정합니다. 한국은 동경 127도(시계보다 32분 늦음)입니다. 균시차는 넣지 않습니다. 옛 표준시와 서머타임은 IANA 시간대 자료를 따릅니다.
- 자시(밤 11시)부터 다음 날 일주로 봅니다. 결과에서 자정 기준으로 바꿀 수 있습니다.
- 2027-01-02에 npm `manseryeok` 2.0.0과 1920~2049년 전체를 142,446번 대조했습니다. 차이 14건은 모두 서머타임이 바뀐 날, 시계가 건너뛰거나 겹치는 한 시간에 태어난 경우입니다.

## 지키는 것

- 생일을 서버로 보내거나 저장하지 않습니다. 언어를 바꿔도 이어지도록 탭의 `sessionStorage`에만 두고, 탭을 닫으면 사라집니다. 구매 열쇠만 `localStorage`에 남습니다.
- Gumroad의 `saju-2027-reading` 상품은 영어 결과 맨 끝에만 연결합니다. 한국어 화면에는 넣지 않습니다.
- 같은 입력에는 같은 결과가 나옵니다. 미래를 단정하지 않습니다.
- 2028년이 되면 `texts.js`와 `texts-en.js`의 `year` 글과 화면의 연도를 고칩니다.
