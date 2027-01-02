# CLAUDE.md

이 저장소에서 일하는 Claude가 매번 먼저 읽는 안내입니다. 제품과 판매 원칙은 [docs/PRODUCT.md](docs/PRODUCT.md)에 있습니다.

## 소통

- 답변, 작업 보고, 오류 설명, 요약은 **언제나 한국어**로 씁니다. 코드·명령어·파일명은 원문 그대로 두고 설명만 한국어로 씁니다.
- 앱 화면, 스토어 문구, 전자책 본문처럼 영어권 독자에게 보이는 글은 영어로 씁니다. 저장소 안의 안내 문서(README 등)는 한국어로 씁니다.

## 이름과 브랜드

- 저자명·판매자명은 언제나 **Moon & Calm**입니다. 본명은 어디에도 넣지 않습니다.
- 로고와 아바타는 `brand/`에 있습니다.
- **Korea Plus** 블로그(thekoreaplus.blogspot.com)는 Moon & Calm과 다른 브랜드입니다. 홍보 문구, Pinterest 계정, 링크를 섞지 않습니다.

## 저장소 구조

| 폴더 | 내용 |
|---|---|
| `fortune-en/` | 운세·타로·로또 영문판 앱. 화면은 `app/src/main/assets/www/`, 테스트는 `test/` |
| `material-estimator-en/` | 도면 자재 산출 영문판 앱. TypeScript 원본은 `web/src/`, 빌드 결과는 `app/src/main/assets/www/app.js`. 소개 페이지는 `intro/`. 공개는 moonandcalm.netlify.app(`netlify/assemble.sh`) |
| `seo-check-kr/` | 가게 홈페이지 검색 점검 도구 ‘SEO 간판불’(한국어). 사이트는 `site/`, 테스트는 `test/`. 공개는 moonandcalm.netlify.app/ganpan/(`netlify/assemble.sh`) |
| `saju-web/` | 한국어·영어 사주 사이트 ‘쉬운 사주 노트’(Easy Saju Notes). 열두 가지 점술(사주, 자미두수, 주역, 오방기, 점성술, 타로, 수비학, 룬, 손금, 관상, 조티쉬, 토정비결)을 무료로 골라 보고, 더 자세한 풀이만 유료. 사이트는 `site/`, 테스트는 `test/`, HTML은 `tools/build-pages.mjs`로 만듦. 풀이 글과 함수는 비공개 저장소 `saju-app`의 `web/`에만 둠. 공개 주소는 easy-saju-notes.netlify.app, /en/(2027-01-02 공개, 전체 풀이는 Gumroad `saju-online` $4.99) |
| `estimator-relay/` | 견적 앱 중계 서버(Cloudflare Workers, 아직 배포 안 함). 설계는 `docs/estimator-relay-design.md` |
| `web-landing/` | GitHub Pages 첫 화면(랜딩), 사주 전자책 무료판 파일(`saju/`), Korea Plus 블로그 이미지(`blog-img/`) |
| `brand/` | Moon & Calm 로고·아바타 |
| `.claude/skills/` | 외부 디자인 스킬(Emil Kowalski, Impeccable, Taste) 복사본. 출처와 버전은 `.claude/skills/README.md`. 직접 고치지 않음 |
| `.github/workflows/pages.yml` | 웹 버전 배포 |

## 확인 명령

변경한 앱의 테스트를 돌리고, 화면을 바꿨으면 브라우저로 직접 열어 깨지지 않았는지 봅니다.

```bash
cd fortune-en && node --test test/*.test.mjs
```

```bash
cd seo-check-kr && node --test test/*.test.mjs
```

```bash
cd saju-web && node --test test/*.test.mjs
```

```bash
cd material-estimator-en/web && npm install && npm run typecheck && npm run build && npm test
```

```bash
cd estimator-relay && npm install && npm run typecheck && npm test
```

- 운세 앱, 간판불, 쉬운 사주 노트 테스트는 Playwright와 Chromium을 씁니다.
- `material-estimator-en/web/src/spec.ts`(프롬프트와 결과 형식)는 중계 서버도 함께 씁니다. 고치면 두 쪽을 모두 시험합니다.
- `material-estimator-en/app/src/main/assets/www/app.js`는 빌드 결과물입니다. 직접 고치지 말고 `web/src/`를 고친 뒤 `npm run build`로 만듭니다.

## 배포

- `main`에 푸시하면 GitHub Actions가 랜딩·운세 앱을 GitHub Pages에 올립니다(`pages.yml`의 `paths`에 있는 폴더가 바뀔 때만).
- 견적 앱(`/estimator/`, `/material-takeoff/`), 간판불(`/ganpan/`)은 GitHub Pages가 아니라 Moon & Calm 사이트(moonandcalm.netlify.app)에 올립니다. `main`에 병합해도 자동으로 올라가지 않습니다. `netlify/assemble.sh <폴더>`로 사이트 본체(`claude/magical-hamilton-mb9vrx` 브랜치의 `moon-and-calm/public`)와 합친 뒤 Netlify에 배포합니다. Pages의 옛 주소는 새 주소로 넘겨 줍니다. 배포는 사이트 전체를 바꾸므로, 빠뜨리면 그 쪽이 사라집니다. 올리기 전에 지금 공개된 쪽과 비교합니다.
- 사주 노트는 독립 사이트(easy-saju-notes.netlify.app)입니다. `SAJU_APP=<saju-app 폴더> netlify/assemble-saju.sh <폴더>`로 묶어 Netlify 프로젝트 `easy-saju-notes`에 올립니다.
- 그래서 `main`에 들어가는 것은 곧 공개됩니다. 공개 전에 링크와 화면을 확인합니다.

## 작업 규칙

- 이 저장소는 **공개**입니다. 사주 전자책 유료 본편 원고와 파일은 비공개 저장소 `shinmanjoong/saju-ebook`에만 둡니다(`ebook/`은 `.gitignore`로 제외). API 키, `.jks`/`.keystore` 서명 키, `node_modules/`, 빌드 폴더도 커밋하지 않습니다.
- `.claude/hooks/guard-public-repo.sh`가 Claude의 `git commit`·`git push` 직전에 유료 원고, 서명 키, API 키 형식을 검사해 막습니다. 막히면 우회하지 말고 사용자에게 알립니다.
- Claude 세션의 작업 브랜치에서 커밋하고, `main`에는 PR로 합칩니다. PR은 사용자가 요청할 때만 만듭니다.
- 커밋 메시지에 모델 이름을 넣지 않습니다.
- 외부 상품 페이지(Gumroad 등)로 가는 링크는 그 페이지가 실제로 열리는 것을 확인한 뒤에 `main`에 병합합니다. 404인 상태로 병합하면 공개 사이트에 깨진 링크가 걸립니다.
- 후기, 판매 실적, 경력, 수상 같은 사실은 지어내지 않습니다. 사용자가 말한 범위를 넘겨 부풀리지 않습니다.
- 가격·규칙처럼 바뀌는 정보(로또 규칙, 상품 가격 등)는 확인한 날짜를 함께 적습니다.
