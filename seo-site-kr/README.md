# 약도: 한국어 SEO 서비스 사이트

작은 가게 사장님이 자기 홈페이지가 구글, 네이버, AI 답변에서 보일 준비가 되었는지 점검하는 사이트입니다. 서버가 없는 정적 페이지입니다. "약도"는 임시로 정한 이름입니다.

## 화면

| 메뉴 | 파일 | 내용 |
|---|---|---|
| 첫 화면 | `index` | 주소 입력(직접 확인할 곳 안내), 업종별 예시, 페이지 소스 점검 |
| 작동 방식 | `how` | 세 단계, 역할 나누기, 카페24와 아임웹에서 고치는 자리 |
| 샘플 리포트 | `report` | 지어낸 가게 페이지를 실제 규칙으로 점검한 결과 |
| 언어 | `languages` | 언어별 제목 예시, hreflang 만들기 |
| 후기 | `stories` | 후기가 없다는 안내, 이 사이트를 스스로 점검한 결과 |
| 요금 | `pricing` | 지금 무료인 것과 준비 중인 것 |
| 배우기 | `learn`, `learn-*` | 안내 글 일곱 편 |
| 리서치 | `research` | 공식 문서에서 확인한 사실과 출처 |
| 무료 도구 | `tools`, `tool-*` | robots.txt 검사기, 미리보기, 구조화 데이터, llms.txt |
| 자주 묻는 질문 | `faq` | 네 묶음 |

## 파일

| 위치 | 내용 |
|---|---|
| `src/pages/*.html` | 페이지 본문. **글은 여기서 고칩니다.** 맨 위 주석에 제목과 설명을 적습니다 |
| `tools/build.mjs` | 본문에 공통 메뉴와 바닥글을 붙여 `www/*.html`을 만듭니다 |
| `www/*.html` | 빌드 결과. 직접 고치지 않습니다 |
| `www/check.js` | 점검 규칙 열 가지 (HTML 문자열 → 결과) |
| `www/tools-core.js`, `www/tools-ui.js` | 무료 도구의 계산과 화면 |
| `www/home.js`, `ui.js`, `menu.js`, `report.js`, `self-check.js` | 첫 화면, 공통 조각, 메뉴, 샘플 리포트, 자기 점검 |
| `www/fonts/`, `tools/build-fonts.py` | 화면에 쓰는 글자만 담은 웹폰트 (Do Hyeon, IBM Plex Sans KR, SIL OFL 1.1) |

## 고치고 확인하기

```bash
cd seo-site-kr && node tools/build.mjs && node --test test/*.test.mjs
```

```bash
cd seo-site-kr && python3 -m http.server 8000 -d www
```

문구에 새 글자를 쓰면 폰트 테스트가 실패합니다. `tools/build-fonts.py`를 다시 실행하면 됩니다.

## 지키는 것

- 입력한 내용은 브라우저 밖으로 보내지 않습니다. 구글, 네이버 등으로 가는 버튼은 사용자가 누를 때만 열립니다.
- 준비 중인 기능은 "준비 중"이라고 적고 버튼을 두지 않습니다.
- 후기, 평점, 성과 수치, 가격을 지어내지 않고 순위를 약속하지 않습니다. 예시 가게는 지어낸 가게라고 적습니다.
- 바뀔 수 있는 사실에는 출처와 확인한 날짜를 적습니다. 지금 글은 2026-12-31에 확인했습니다.

## 배포

아직 배포하지 않습니다. `.github/workflows/pages.yml`에 이 폴더가 없어 `main`에 합쳐도 공개되지 않습니다. 공개 주소가 정해지면 `canonical`, `og:url`, `og:image`, 구조화 데이터, `sitemap.xml`을 함께 넣습니다.
