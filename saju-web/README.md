# 쉬운 사주 노트 (Easy Saju Notes)

한국어와 영어로 된 독립 운세 사이트입니다. 첫 화면은 정통운세(다섯 가지), 생활운세(네 가지), 애정/궁합(세 가지) 그림 카드 열두 장입니다. 카드를 누르면 누구나 바로 생년월일을 넣고 무료 풀이를 봅니다. 더 자세한 풀이는 결과 아래에서 엽니다(2027-01-02 기준 $4.99, 한 번 결제로 열 가지 모두).

| 언어 | 주소 |
|---|---|
| 한국어 (유튜브에는 이 주소를 넣음) | `https://easy-saju-notes.netlify.app/` |
| 영어 | `https://easy-saju-notes.netlify.app/en/` |

옛 주소(`moonandcalm.netlify.app/saju/`)는 `netlify/assemble.sh`로 묶은 Moon & Calm 사이트를 올려야 새 주소로 넘어갑니다.

언어 선택 화면도, 브라우저 언어에 따른 자동 이동도 없습니다. 모든 쪽 위쪽의 단추로 같은 쪽의 다른 언어로 갑니다.

## 구조

| 위치 | 내용 |
|---|---|
| `site/js/saju.js`, `tables.js`, `cities.js` | 사주 계산, 절기·음력·옛 표준시 표, 태어난 곳의 시간대와 경도 |
| `site/js/daily.js`, `daily-ko.js`, `daily-en.js` | 첫 화면 오늘의 운세와 두 언어의 글 |
| `site/js/tarot.js`, `tarot-texts.js` | 무료 오늘의 타로와 두 언어의 글 |
| `site/js/read.js` | 입력 화면을 열고, 구매 열쇠가 맞으면 전체 풀이로 바꿈 |
| `site/js/free-ko.js`, `free-en.js` | 누구나 보는 풀이. `saju-app`의 `web/build.mjs`가 만들며 커밋하지 않음(`.gitignore`) |
| `site/img/` | 카드와 입력 화면 그림 열두 장(960×540). 2027-01-02에 Higgsfield로 만듦 |
| `site/js/texts.js`, `texts-en.js` | 일간 열 가지 글 |
| `tools/build-pages.mjs` | 두 언어의 HTML 열 쪽과 `sitemap.xml` 생성 |
| `tools/subset-fonts.sh` | 쓰는 글자만 남긴 글꼴 생성 |
| 비공개 저장소 `saju-app`의 `web/` | 풀이 화면과 글(무료·전체), 열쇠를 확인하는 Netlify 함수 |

이 저장소는 공개라서 유료 풀이 글을 넣지 않습니다. HTML은 직접 고치지 않습니다. 글을 고친 뒤 아래를 실행하고, 새 글자가 생겼으면 글꼴도 다시 만듭니다.

```bash
node tools/build-pages.mjs && node --test test/*.test.mjs
```

풀이와 글꼴 시험은 `saju-app` 폴더에서 돌립니다.

```bash
SAJU_SITE=<shin0914>/saju-web/site node --test web/test/*.test.mjs
```

## 판매와 배포

- 상품: `https://shinspire535.gumroad.com/l/saju-online`($4.99, 2027-01-02 공개). License key가 상품 내용에 들어 있어 구매할 때마다 열쇠가 나갑니다.
- Netlify 환경 변수 `SAJU_PRODUCT_ID`에 상품 번호가 들어 있습니다. 바꾸면 다시 배포해야 적용됩니다.
- 가격이나 상품 주소를 바꾸면 `saju-app`의 `web/ko.js`, `web/en.js`에 있는 `lock`과 첫 화면 안내문(`tools/build-pages.mjs`의 `note`)도 고칩니다.
- 무료와 유료의 경계는 `saju-app`의 `web/build.mjs`(`PAID`)와 `web/reader.js`(`open`)에 있습니다.
- 배포: `SAJU_APP=<saju-app 폴더> netlify/assemble-saju.sh <출력 폴더>`로 묶어 Netlify 프로젝트 `easy-saju-notes`에 올립니다. `main`에 병합해도 자동으로 올라가지 않습니다.
- 실제 구매 열쇠로 여는 확인은 아직 하지 않았습니다(2027-01-02).

## 계산 근거

- 1920~2049년 생일을 계산합니다. 화면은 올해까지만 받습니다.
- 연주와 월주는 입춘 등 열두 절기가 드는 **시각**에 바뀝니다. 절기 시각은 npm `lunar-javascript`, 음력은 한국천문연구원 기준인 npm `korean-lunar-calendar`에서 뽑았습니다.
- 시주와 일주는 태어난 곳 경도의 평균태양시로 정합니다. 한국은 동경 127도(시계보다 32분 늦음)입니다. 균시차는 넣지 않습니다. 옛 표준시와 서머타임은 IANA 시간대 자료를 따릅니다.
- 자시(밤 11시)부터 다음 날 일주로 봅니다. 결과에서 자정 기준으로 바꿀 수 있습니다.
- 2027-01-02에 npm `manseryeok` 2.0.0과 1920~2049년 전체를 142,446번 대조했습니다. 차이 14건은 모두 서머타임이 바뀐 날, 시계가 건너뛰거나 겹치는 한 시간에 태어난 경우입니다.
- 토정비결 괘는 상괘(세는나이+태세수, 8), 중괘(그해 생월 날수+월건수, 6), 하괘(생일+일진수, 3)의 나머지로 뽑습니다. 수는 선천수·중천수 표에서 계산하며, 2027-01-02에 bujasaju.net에 공개된 2027년 예시 세 건과 월별 중괘 열두 개와 대조해 모두 같았습니다. 풀이 글은 직접 썼습니다.

## 지키는 것

- 생일을 서버로 보내거나 저장하지 않습니다. 언어를 바꿔도 이어지도록 탭의 `sessionStorage`에만 두고, 탭을 닫으면 사라집니다. `localStorage`에는 구매 열쇠와 그날 고른 타로 카드만 남습니다. 궁합에 넣는 상대의 생일도 같은 방식으로 다룹니다.
- Gumroad의 `saju-2027-reading` 상품은 영어 결과 맨 끝에만 연결합니다. 한국어 화면에는 넣지 않습니다.
- 같은 입력에는 같은 결과가 나옵니다. 미래를 단정하지 않습니다.
- 로또 번호는 확률을 높이지 않는다고 결과에 적어 둡니다. 영어판 복권 규칙은 2026년 12월에 확인한 값입니다.
- 메뉴 이름과 설명은 `tools/build-pages.mjs`의 `TOPICS`에 있습니다. 이름은 `saju-app`의 `ko.js`, `en.js`에 있는 `topics`와 같아야 합니다(시험으로 확인).
- 2028년이 되면 `reader.js`의 `YEAR`와 메뉴 이름의 연도, `texts.js`와 `texts-en.js`의 `year` 글과 화면의 연도를 고칩니다.
