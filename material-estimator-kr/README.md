# 도면 자재 산출 (한국어 시험판 사이트)

도면 사진이나 PDF를 올리면 Claude가 읽고 자재 종류와 수량을 뽑아 주는 웹 화면입니다.
주소: https://moonandcalm.netlify.app/estimator-kr/

한국어 안드로이드 앱(`claude/intelligent-clarke-r8ukiu` 브랜치의 `material-estimator`)의 화면과 지시문을 바탕으로 만들었고, 영문판(`material-estimator-en/`)에서 나중에 고친 내용을 옮겼습니다.

- **시험판**입니다. 한국 도면으로 정확도를 확인하기 전까지 검색에 나오지 않게 하고(`noindex`), 사이트맵에도 넣지 않습니다.
- 단위는 미터법, 공종과 할증률은 한국 기준입니다.
- **큰 PDF에서 쓸 쪽만 고르기:** 22MB가 넘어도 올린 뒤 `3, 5, 8-10`처럼 적으면 그 쪽만 보냅니다. 쪽 추출은 브라우저 안에서 합니다(pdf-lib).
- **API 키:** 영문판과 같은 사이트라 저장된 설정(`me-en.settings.v1`)을 함께 씁니다. 분석 기록(`me-kr.history.v1`)은 따로입니다.
- **확인 상태:** 자재마다 도면 확인·일부 가정·확인 필요로 나누고, 확정이 아닌 이유와 확정에 필요한 도면을 바로 보여 줍니다. 필요한 도면별로 모아 볼 수 있고 CSV에도 들어갑니다.
- **사용량:** 분석 시간과 토큰 수를 결과 화면과 CSV에 남깁니다.
- 영문판에 있는 예시 보기, 기록 백업, 오프라인 저장은 아직 없습니다.

## 빌드와 시험

`site/app.js`는 빌드 결과물입니다. `web/src/`를 고친 뒤 다시 만듭니다.

```bash
cd material-estimator-kr/web && npm install && npm run typecheck && npm run build && npm test
```

`test-data/`에 공개 표준설계도로 만든 시험용 정답표가 있습니다.

지시문과 결과 형식은 `web/src/estimate.ts`에 있습니다. 영문판의 `spec.ts`와 따로 관리하므로, 한쪽의 지시문을 고치면 다른 쪽에도 필요한지 확인합니다.
