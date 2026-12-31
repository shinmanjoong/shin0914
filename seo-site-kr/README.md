# 약도 — 한국어 SEO 서비스 사이트 (첫 버전)

작은 가게 사장님이 자기 홈페이지가 구글, 네이버, AI 답변에서 보일 준비가 되었는지 점검하는 사이트입니다. 서버와 빌드 과정이 없는 정적 페이지입니다. "약도"는 임시로 정한 이름입니다.

| 위치 | 내용 |
|---|---|
| `www/index.html`, `www/site.css` | 화면 |
| `www/check.js` | 점검 규칙 열 가지 (HTML 문자열 → 결과) |
| `www/site.js` | 입력, 결과 표시, 예시 |
| `www/fonts/` | 화면에 쓰는 글자만 담은 웹폰트 (Do Hyeon, IBM Plex Sans KR, SIL OFL 1.1) |
| `tools/build-fonts.py` | 웹폰트를 다시 만드는 스크립트 |

## 보기와 테스트

```bash
cd seo-site-kr && python3 -m http.server 8000 -d www
```

```bash
cd seo-site-kr && node --test test/*.test.mjs
```

문구에 새 글자를 쓰면 폰트 테스트가 실패합니다. `tools/build-fonts.py`를 다시 실행하면 됩니다.

## 지키는 것

- 붙여 넣은 소스는 브라우저 밖으로 보내지 않습니다.
- 준비 중인 기능은 "준비 중"이라고 적고 버튼을 두지 않습니다.
- 후기, 평점, 성과 수치를 지어내지 않고 순위를 약속하지 않습니다.
- 제목 40자, 설명 80자 기준은 [네이버 사이트 간단 체크](https://searchadvisor.naver.com/guide/diagnose-site)를 따릅니다 (2026-12-31 확인).

## 배포

아직 배포하지 않습니다. `.github/workflows/pages.yml`에 이 폴더가 없어 `main`에 합쳐도 공개되지 않습니다. 공개 주소가 정해지면 `canonical`, `og:url`, `og:image`, 구조화 데이터를 함께 넣습니다.
