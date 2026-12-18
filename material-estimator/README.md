# 도면 자재 산출 — Android 앱

설계도나 도면을 촬영하거나 PDF로 올리면, AI(Claude)가 도면을 읽고 **필요한 자재의 종류와 수량**을 산출해 주는 모바일 앱입니다.

## 주요 기능

- **도면 입력**: 카메라 촬영, 사진·스캔(JPG/PNG), PDF. 한 번에 최대 10개, 합계 약 22MB까지 올릴 수 있습니다(사진은 자동으로 줄여서 보내므로 PDF 용량이 주로 문제가 됩니다). 평면도와 구조도를 함께 올리면 더 정확합니다.
- **산출 조건**: 공종 선택(골조, 내장 마감, 타일·방수, 단열, 창호, 설비 등), 구조 방식, 층고, 층수, 표준 할증률 적용 여부, 추가 설명.
- **결과 화면**
  - 공종별 자재 목록: 자재명, 규격, 정미 수량, 할증률, 소요 수량, 신뢰도(높음/보통/낮음), 산출 근거 식
  - 기본 수량: 바닥면적, 벽 길이, 벽 면적 등과 각각의 계산식
  - 가정·주의: AI가 가정한 값, 판독이 불확실한 부분, 정확도를 높이는 데 필요한 추가 도면
- **엑셀(CSV) 저장·공유**: 카카오톡, 메일, 드라이브 등으로 보낼 수 있습니다. 엑셀에서 한글이 깨지지 않습니다.
- **분석 기록**: 최근 30건이 기기에 저장됩니다.

> 결과는 **개략 견적용**입니다. 발주나 계약 전에는 반드시 적산 담당자가 검토해야 합니다.

## 폴더 구조

```
material-estimator/
├── app/                         Android 앱 (Android Studio에서 이 폴더의 상위 폴더를 엽니다)
│   └── src/main/
│       ├── java/.../MainActivity.java   WebView, 카메라, 파일 선택, CSV 공유, 뒤로가기
│       └── assets/www/                  앱 화면 (index.html, styles.css, app.js ← 빌드 결과물)
└── web/                         앱 화면 소스 (TypeScript)
    ├── src/estimate.ts          Claude API 호출, 응답 형식(JSON 스키마), 지시문(프롬프트)
    ├── src/main.ts              화면 동작
    ├── src/files.ts             사진 크기 조정(긴 변 2576px), PDF 처리
    ├── src/report.ts            CSV 만들기
    └── test/e2e.test.mjs        화면 전체 흐름 테스트 (가짜 API 응답 사용)
```

## 빌드 방법

### 1. 앱 화면 빌드 (화면 코드를 고쳤을 때만)

`app/src/main/assets/www/app.js`는 이미 빌드되어 들어 있습니다. `web/src`를 고쳤다면 다시 빌드하세요.

```bash
cd material-estimator/web
npm install
npm run build
```

### 2. APK / AAB 만들기

1. Android Studio에서 **`material-estimator` 폴더**를 엽니다. (Open → 폴더 선택 → Gradle Sync)
2. 휴대폰을 연결하고 ▶ Run을 누르면 바로 설치됩니다.
3. Play 스토어용은 **Build → Generate Signed App Bundle / APK → Android App Bundle**을 선택합니다.

설정값은 다음과 같습니다.
- 패키지명: `app.drawing.materials`. Play에 올린 뒤에는 바꿀 수 없으니 먼저 원하는 값으로 바꾸세요. 바꿀 곳은 `app/build.gradle`의 namespace와 applicationId, 그리고 java 폴더 경로와 `package` 선언입니다.
- minSdk 26 (Android 8.0 이상), targetSdk 36

### 명령줄로 서명된 배포 파일 만들기

`material-estimator` 폴더에 `keystore.properties`를 두면 배포 빌드에 자동으로 서명합니다. 이 파일과 키(`.jks`)는 `.gitignore`에 있어 저장소에 올라가지 않습니다.

```
storeFile=/키/파일/경로/release.jks
storePassword=비밀번호
keyAlias=drawing-materials
keyPassword=비밀번호
```

```bash
./gradlew assembleRelease bundleRelease
```

- 설치용 APK: `app/build/outputs/apk/release/app-release.apk`
- Play 스토어 업로드용: `app/build/outputs/bundle/release/app-release.aab`

**서명 키를 잃어버리면 같은 앱으로 업데이트를 올릴 수 없습니다.** 키 파일과 비밀번호를 안전한 곳 두 군데 이상에 보관하세요. Play 스토어에서는 ‘Play 앱 서명’을 켜 두면 이 키는 업로드 키로만 쓰이고, 잃어버려도 Google에 재설정을 요청할 수 있습니다.

## 처음 실행할 때: API 키 입력

앱 하단 **설정** 탭에서 Claude API 키를 입력합니다.

1. https://console.anthropic.com 에 가입하고 결제 수단을 등록합니다.
2. **API Keys** 메뉴에서 키를 만듭니다. 키는 `sk-ant-`로 시작합니다.
3. 앱 설정 화면에 붙여넣고 저장합니다. 키는 그 휴대폰에만 저장됩니다.

**비용(참고용)**: 분석 한 번에 도면 수와 복잡도에 따라 대략 0.1~0.5달러가 듭니다. 모델은 Claude Opus 5.5(입력 100만 토큰당 4달러, 출력 100만 토큰당 20달러)이고, 이미지 한 장은 최대 약 4,800토큰입니다. 실제 사용량은 Anthropic 콘솔에서 확인할 수 있습니다.

## 여러 사람에게 배포하려면 (중요)

지금 구조는 **사용자 각자가 자기 API 키를 입력**하는 방식입니다. 본인이나 사내에서 쓰기에 적합합니다.

불특정 다수에게 배포하면서 **회사 키 하나로 요금을 내려면, 키를 앱에 넣으면 안 됩니다.** APK에서 키를 꺼낼 수 있기 때문입니다. 이 경우에는 다음과 같이 구성하세요.

1. 회사 서버에 중계 서버를 둡니다. 서버가 API 키를 갖고 Anthropic API로 요청을 넘겨 주고, 로그인과 사용량 제한도 서버에서 처리합니다.
2. 앱 설정의 **중계 서버 주소**에 그 서버 주소를 넣습니다. 그러면 앱이 Anthropic 대신 그 서버로 요청을 보냅니다.

## 테스트

API 키나 비용 없이, 가짜 API 응답으로 화면 전체 흐름을 검사합니다. 검사하는 흐름은 다음과 같습니다.
- 도면 업로드 → 요청 내용 확인 → 결과 표시 → CSV 저장 → 기록 → 뒤로가기
- 잘못된 키를 넣었을 때의 오류 안내
- 키가 없을 때 설정 화면으로 안내하는지
- 분석 도중 취소

```bash
cd material-estimator/web
npm run typecheck
npm run build
npm test
```

`npm test`에는 Playwright와 Chromium이 필요합니다. 없다면 먼저 설치하세요.

```bash
npm i -g playwright && npx playwright install chromium
```

## 알려진 한계

- 장·매·개·본·롤처럼 낱개로 사는 자재는 소요 수량(할증 포함)을 올림해 정수로 보여줍니다. ㎡·㎥·m·ton 같은 단위는 소수 둘째 자리까지 보여줍니다.
- 카메라 앱을 여는 동안 메모리가 부족해 Android가 이 앱을 종료하면, 돌아왔을 때 첫 화면부터 다시 시작하고 방금 찍은 사진과 그 전에 추가해 둔 도면도 들어가지 않습니다. 다시 촬영하거나 갤러리에서 고르세요.
- 분석은 휴대폰에서 직접 Claude API 를 호출합니다. 분석 중에 다른 앱으로 오래 나가 있으면 Android가 네트워크를 끊거나 앱을 종료해 결과를 받지 못할 수 있습니다. 분석하는 동안에는 화면이 꺼지지 않도록 해 두었으니 앱을 연 채로 기다려 주세요.
- API 키는 휴대폰 안(WebView 저장소)에만 저장됩니다. 루팅된 기기나 백업 도구로는 읽힐 수 있으므로 여러 사람에게 배포할 때는 아래 ‘중계 서버’ 방식을 쓰세요.

## 정확도를 높이는 팁

- 사진은 도면 전체가 **정면에서 반듯하게** 나오도록, 그림자와 반사 없이 찍으세요.
- 가능하면 스캔본, PDF, 원본 출력 파일을 쓰세요. 워터마크가 있거나 해상도가 낮으면 치수를 잘못 읽을 수 있습니다.
- 평면도, 단면도, 구조도, 창호표처럼 **관련 도면을 함께** 올리세요.
- 층고, 구조 방식처럼 알고 있는 값은 산출 조건에 입력하세요. 입력하지 않은 값은 AI가 가정하고, 그 내용을 ‘가정·주의’ 탭에 표시합니다.
- 결과가 길어서 끊기면 공종을 나눠서 분석하세요.
