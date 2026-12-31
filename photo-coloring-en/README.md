# Photo Coloring Pages (사진 → 색칠 도안)

Moon & Calm의 무료 앱입니다. 사진을 고르면 인쇄용 색칠 도안(US Letter·A4)을 만들어 줍니다.

- **사진은 기기 밖으로 나가지 않습니다.** 선 추출은 브라우저 안의 JavaScript(`lineart.js`)로 하고, 서버나 AI API를 쓰지 않습니다. 운영비가 들지 않습니다.
- 화면은 웹과 Android가 함께 씁니다: `app/src/main/assets/www/`
- 웹 주소: 앱 https://moonandcalm.netlify.app/coloring/ , 소개 페이지 https://moonandcalm.netlify.app/photo-coloring/ (원본 `intro/`)
- 배포: `netlify/assemble.sh <폴더>`로 Moon & Calm 사이트 본체와 합친 폴더를 만든 뒤 그 폴더를 Netlify 사이트 moonandcalm에 올립니다. 사이트 본체를 덮어쓰지 않도록 반드시 이 스크립트로 만든 폴더 전체를 올립니다.

## 구성

| 파일 | 내용 |
|---|---|
| `www/lineart.js` | 사진 → 선화 변환. 흑백 → DoG 경계 → 약한 선은 강한 선과 이어질 때만 남김 → 작은 점 제거 → 선 굵기 → 가장자리 부드럽게 |
| `www/app.js` | 화면 동작: 사진 고르기, 스타일(Simple·Classic·Detailed), 세부 조절, 제목, 용지, 인쇄·저장·공유 |
| `MainActivity.java` | Android 껍데기. 사진 선택기(권한 없음), 갤러리 저장(Android 10+ MediaStore, 그 이하는 공유 시트), 공유, 인쇄(PrintHelper) |

## 확인 명령

```bash
node --test test/*.test.mjs
```

```bash
./gradlew assembleDebug assembleRelease
```

- 테스트는 Playwright와 Chromium을 씁니다.
- Android 빌드에는 Android SDK가 필요합니다(`local.properties`에 `sdk.dir`). 서명 정보는 `keystore.properties`에 두고 커밋하지 않습니다.

## 아직 하지 않은 것

- 실제 Android 기기·에뮬레이터에서 실행 확인
- iOS 앱 껍데기(운세 앱의 `ios/` 구조를 그대로 가져올 수 있음)
- Play 스토어 등록(아이콘·스크린샷·설명문)
