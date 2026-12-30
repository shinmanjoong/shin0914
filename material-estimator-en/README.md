# Plan Material Estimator (도면 자재 산출 영문판)

기존 한국어판 `도면 자재 산출` 앱(`claude/intelligent-clarke-r8ukiu` 브랜치의 `material-estimator`)을 영어권 사용자용으로 옮긴 앱입니다.
설계도나 도면을 찍거나 PDF로 올리면 Claude가 도면을 읽고 **필요한 자재의 종류와 수량**을 산출합니다.

하나의 웹 앱 화면(`app/src/main/assets/www`)을 네 가지 형태로 배포합니다.

| 플랫폼 | 폴더 | 빌드 도구 | 배포 형태 |
|---|---|---|---|
| Android | `app/` (Gradle) | Android Studio | Google Play (AAB), APK |
| iOS / iPadOS | `ios/` | Mac + Xcode + XcodeGen | App Store |
| Windows · macOS · Linux | `desktop/` | Node.js + Electron | .exe 설치 파일, .dmg, AppImage |
| 웹 (PWA) | `app/src/main/assets/www` | 정적 호스팅 | 웹사이트, 홈 화면·데스크톱에 설치 |

## 한국어판과 달라진 점

- 화면, 오류 문구, CSV, AI 지시문(프롬프트)을 모두 영어로 바꿨습니다. AI도 결과를 영어로 씁니다.
- **단위 선택**을 추가했습니다. 기본값은 미국식(ft, sq ft, cu yd, lb)이고, 미터법(m, m², m³, kg)도 고를 수 있습니다. 층고 입력칸 단위도 함께 바뀝니다.
- 공종을 북미 현장 기준으로 다시 나눴습니다: Concrete & rebar, Framing, Masonry & plaster, Drywall & interior finishes, Tile & waterproofing, Insulation, Doors & windows, Roofing, Siding & exterior, Plumbing & HVAC, Electrical, Decks & sitework.
- 할증률은 한국 표준품셈 대신 북미에서 흔히 쓰는 값(예: 석고보드 10%, 레미콘 3~5%, 지붕 싱글 10~15%)을 기준으로 하게 했습니다.
- 낱개 단위(sheets, boxes, rolls, bags, pcs 등)는 소요 수량을 정수로 올림합니다.
- 저장 키(`me-en.*`)와 패키지명(`app.drawing.materials.en`)을 한국어판과 다르게 해서, 한 기기에 두 앱을 함께 설치할 수 있습니다.
- iPhone 노치 영역을 고려해 상단 바에 안전 영역 여백을 넣었습니다.

## 폴더 구조

```
material-estimator-en/
├── app/                      Android 앱 (WebView 셸)
│   └── src/main/assets/www/  모든 플랫폼이 함께 쓰는 앱 화면 (index.html, styles.css, app.js ← 빌드 결과물,
│                             manifest.webmanifest, sw.js, icons/)
├── web/                      앱 화면 소스 (TypeScript) + 테스트
├── ios/                      iOS 셸 (Swift, WKWebView) + XcodeGen 설정(project.yml)
├── desktop/                  데스크톱 셸 (Electron)
└── branding/                 앱 아이콘 원본 (icon.svg, icon-1024.png)
```

## 1. 앱 화면 빌드 (화면 코드를 고쳤을 때만)

```bash
cd material-estimator-en/web
npm install
npm run typecheck
npm run build
npm test
```

`npm run build`가 `app/src/main/assets/www/app.js`를 만들고, Android·iOS·데스크톱·웹이 모두 이 파일을 씁니다.
`npm test`는 가짜 API 응답으로 화면 전체 흐름을 검사합니다(35개). Playwright와 Chromium이 필요합니다.

## 2. Android

1. Android Studio에서 `material-estimator-en` 폴더를 엽니다.
2. 휴대폰을 연결하고 ▶ Run을 누르면 설치됩니다.
3. Play 스토어용 파일은 **Build → Generate Signed App Bundle / APK → Android App Bundle**로 만듭니다.

명령줄로 서명된 빌드를 만들려면 `keystore.properties`를 두고 실행합니다(이 파일과 `.jks`는 저장소에 올라가지 않습니다).

```
storeFile=/키/파일/경로/release.jks
storePassword=비밀번호
keyAlias=plan-estimator
keyPassword=비밀번호
```

```bash
./gradlew assembleRelease bundleRelease
```

- 패키지명 `app.drawing.materials.en`은 Play에 올린 뒤 바꿀 수 없습니다. 바꾸려면 `app/build.gradle`의 `applicationId`를 먼저 고치세요.
- minSdk 26 (Android 8.0 이상), targetSdk 36

## 3. iOS / iPadOS (Mac 필요)

```bash
brew install xcodegen
cd material-estimator-en/ios
xcodegen
open MaterialEstimator.xcodeproj
```

1. Xcode에서 **MaterialEstimator** 타깃 → **Signing & Capabilities**에서 Apple 개발자 팀을 고릅니다.
2. ▶로 시뮬레이터나 기기에서 실행합니다.
3. App Store 제출은 **Product → Archive → Distribute App → App Store Connect** 순서입니다.

- 번들 ID는 `app.drawing.materials.en`이고 `ios/project.yml`에서 바꿀 수 있습니다.
- 앱 화면 폴더(`www`)는 빌드할 때 앱 안으로 복사되므로, 화면을 고친 뒤 다시 빌드하면 됩니다.
- 카메라와 사진 보관함은 기본 파일 선택 창을 통해 쓰고, 권한 안내 문구는 `project.yml`에 있습니다.
- CSV 내보내기를 누르면 iOS 공유 시트(파일에 저장, AirDrop, 메일 등)가 열립니다. 분석하는 동안에는 화면이 꺼지지 않습니다.

## 4. Windows · macOS · Linux 데스크톱

```bash
cd material-estimator-en/desktop
npm install
npm start            # 바로 실행
npm run dist:win     # Windows 설치 파일(.exe). Windows에서 실행 권장
npm run dist:mac     # macOS 디스크 이미지(.dmg). Mac에서만 가능
npm run dist:linux   # Linux AppImage
```

결과물은 `desktop/dist/`에 생깁니다.

- CSV 내보내기를 누르면 저장 위치를 고르는 창이 열립니다.
- 서명하지 않은 Windows 설치 파일은 SmartScreen 경고가 뜹니다. 널리 배포하려면 코드 서명 인증서로 서명하세요(`CSC_LINK`, `CSC_KEY_PASSWORD`).
- macOS는 Developer ID 인증서로 서명하고 공증(notarize)해야 경고 없이 열립니다(`APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`).

## 5. 웹 (PWA)

`app/src/main/assets/www` 폴더를 그대로 **https** 정적 호스팅(Netlify, Cloudflare Pages, GitHub Pages 등)에 올리면 됩니다.
브라우저 주소창의 설치 버튼이나 "홈 화면에 추가"로 앱처럼 설치할 수 있고, 한 번 연 화면은 오프라인에서도 열립니다(분석은 인터넷이 필요합니다).
`sw.js`의 `VERSION` 값을 바꾸면 방문자에게 새 버전이 확실히 전달됩니다.

## 폰 앱과 웹사이트 사이에서 기록 옮기기

서버 없이 **백업 파일**로 기록을 옮깁니다. 데이터는 계속 각 기기 안에만 있습니다.

1. 기록이 있는 기기(예: Android 앱)에서 **Settings → Use on another device → Export backup**을 누릅니다. 앱에서는 공유 창이 열리고, 웹사이트에서는 `material_estimator_backup_날짜.json` 파일이 내려받아집니다.
2. 그 파일을 메일, 드라이브, 메신저 등으로 다른 기기에 보냅니다.
3. 다른 기기(예: 컴퓨터의 웹사이트)에서 **Import backup**으로 그 파일을 고릅니다.

- 기록은 합쳐집니다. 같은 기록이 양쪽에 있으면 더 최근 것이 남고, 최신순으로 30개까지 보관합니다.
- API 키는 백업 파일에 들어가지 않습니다. 기기마다 따로 넣습니다.
- 다른 앱의 파일이나 깨진 파일은 거부하고 아무것도 바꾸지 않습니다.
- 자동 동기화는 하지 않습니다. 옮길 때마다 내보내기와 불러오기를 다시 합니다.

## API 키와 비용

설정 화면에서 각자 Claude API 키(`sk-ant-`로 시작)를 넣는 방식입니다. 키는 그 기기 안에만 저장됩니다.
분석 한 번에 도면 수와 복잡도에 따라 대략 0.1~0.5달러가 듭니다.

여러 사람에게 회사 키 하나로 서비스하려면 키를 앱에 넣지 말고, 중계 서버를 두고 설정의 **Proxy server URL**에 그 주소를 넣으세요. 앱 파일에서 키를 꺼낼 수 있기 때문입니다.

## 확인한 것과 못 한 것

- ✅ 웹 화면 테스트 39개 통과 (영어 문구, 단위 선택, CSV, 기록, 오류 안내, 백업 내보내기·불러오기 등)
- ✅ 데스크톱(Electron) 앱을 실제로 띄워 화면 표시, 도면 추가, CSV 저장 연결, Claude API 연결(CORS)을 확인
- ✅ Android: `assembleDebug`, `assembleRelease`(난독화 포함) 빌드 성공, Android Lint 오류 0건(경고는 라이브러리 새 버전 안내 3건과 웹앱이라 필요한 JavaScript 사용 1건). 실제 기기·에뮬레이터 실행은 하지 못했습니다.
- ✅ 데스크톱: `electron-builder --linux dir`로 패키징한 앱을 실행해 확인했습니다. Windows `.exe`와 macOS `.dmg`는 각 OS에서 만들어야 합니다. 설치 파일의 게시자 이름을 넣으려면 `desktop/package.json`에 `"author"`를 추가하세요.
- ⚠️ 백업 불러오기용 Android 파일 선택 창 변경(`MainActivity.java`)은 Android SDK가 없는 환경에서 고쳐서 빌드해 보지 못했습니다. 다음 Android 빌드 때 확인이 필요합니다.
- ⚠️ iOS: 이 작업 환경에 Xcode가 없어 **빌드해 보지 못했습니다.** 처음 빌드할 때 오류가 나면 알려주세요. App Store 제출에 필요한 개인정보 매니페스트(`PrivacyInfo.xcprivacy`, 추적·데이터 수집 없음)는 넣어 두었습니다.
- ℹ️ App Store 개인정보 라벨: 앱 개발자는 데이터를 수집하지 않지만, 사용자가 올린 도면은 사용자 본인의 키로 Anthropic API에 전송됩니다. 심사 때 이 점을 설명하세요.
- ⚠️ 북미 단위·할증률로 산출한 결과는 실제 도면으로 검증하지 않았습니다. 결과는 개략 견적용입니다.
