# Fortune · Tarot · Lotto (운세·타로·로또 영문판)

영어권 사용자용 운세·타로·로또 앱입니다. 인터넷 연결 없이 동작하고, 데이터는 모두 기기 안에만 저장됩니다.

> 기존 한국어판 운세 앱의 소스(`app/` 폴더)는 저장소에 없어서, 영문판은 처음부터 새로 만들었습니다.

## 기능

| 탭 | 내용 |
|---|---|
| **Today** | 생년월일로 사주(년·월·일주)를 계산하고, 오늘의 일진과 일간(Day Master)의 오행 관계로 오늘의 운세를 보여줍니다. 종합 점수, 연애·금전·일·건강 점수와 풀이, 행운의 색·숫자·방향이 나옵니다. 같은 사람은 같은 날 항상 같은 결과를 봅니다. |
| **Tarot** | 메이저 아르카나 22장. 오늘의 카드, 과거·현재·미래, 예/아니오, 나·상대·관계 스프레드. 정방향·역방향 해석을 보여주고, 카드 그림은 저작권 문제가 없도록 직접 그린 디자인입니다. |
| **Lotto** | 미국 로또를 게임별로 나눴습니다(아래 표). 게임마다 번호 규칙, 1등 확률(계산값), 가격, 추첨 요일을 보여주고, 1~10줄 번호를 만듭니다. "완전 무작위"와 "오늘의 행운 번호"(생일과 날짜로 고정) 중에 고를 수 있습니다. 복사와 저장도 됩니다. |
| **Me** | 생년월일·이름 저장, 사주 명식(년·월·일주)과 오행 분포, 띠, 서양 별자리, 데이터 전체 삭제. |

### 미국 로또 게임 (2026년 12월 기준으로 확인)

| 구분 | 게임 | 번호 | 1등 확률 | 가격 |
|---|---|---|---|---|
| 전국(여러 주) | Powerball | 1–69 중 5개 + Powerball 1–26 | 1 / 292,201,338 | $2 |
| 전국(여러 주) | Mega Millions | 1–70 중 5개 + Mega Ball 1–24 | 1 / 290,472,336 | $5 |
| 전국(여러 주) | Millionaire for Life | 1–58 중 5개 + Millionaire Ball 1–5 | 1 / 22,910,580 | $5 |
| 전국(여러 주) | Lotto America | 1–52 중 5개 + Star Ball 1–10 | 1 / 25,989,600 | $1 |
| 캘리포니아 | SuperLotto Plus | 1–47 중 5개 + Mega 1–27 | 1 / 41,416,353 | $1 |
| 텍사스 | Lotto Texas | 1–54 중 6개 | 1 / 25,827,165 | $1 |
| 플로리다 | Florida Lotto | 1–53 중 6개 | 1 / 22,957,480 | $2 |
| 뉴욕 | New York Lotto | 1–59 중 6개 | 1 / 45,057,474 | 2줄에 $1 |
| 매일 게임(대부분의 주) | Pick 3 / Pick 4 | 0–9 숫자 3개 / 4개 (중복 가능) | 1 / 1,000 / 1 / 10,000 | 주마다 다름 |

- Mega Millions는 2025년 4월부터 $5에 Mega Ball 1–24로 바뀌었고, Millionaire for Life는 2026년 2월에 Lucky for Life와 Cash4Life를 대신해 새로 나왔습니다. 두 게임 모두 바뀐 규칙을 반영했습니다.
- Millionaire for Life는 매일 밤(동부시간 오후 11시 15분) 추첨합니다. Florida Lotto는 1줄 $2(Double Play 추가 시 +$1), New York Lotto는 2줄에 $1입니다(2026년 12월 재확인).
- 게임 정보는 `app/src/main/assets/www/data.js`의 `LOTTO_GAMES`에 모여 있습니다. 규칙이 바뀌면 여기만 고치면 되고, 확률은 자동으로 다시 계산됩니다.

### 스토어 정책 관련

- 화면에 "재미용이며 어떤 방법도 당첨 확률을 높이지 않는다", "주별 법정 연령", 미국 도박 문제 상담 전화(1-800-GAMBLER)를 표시했습니다.
- 복권을 판매하거나 대신 구매하는 기능은 없습니다. 스토어 등록 정보에도 당첨 가능성을 높여 준다는 식의 표현은 쓰지 마세요.

## 폴더 구조

```
fortune-en/
├── app/                      Android 앱 (WebView 셸)
│   └── src/main/assets/www/  모든 플랫폼이 함께 쓰는 앱 화면
│       ├── index.html, styles.css
│       ├── data.js           사주 표, 운세 문구, 타로 카드, 미국 로또 게임 정보
│       ├── app.js            동작 코드 (외부 라이브러리 없음)
│       └── manifest.webmanifest, sw.js, icons/   웹(PWA)용
├── ios/                      iOS 셸 (Swift, WKWebView) + XcodeGen 설정(project.yml)
├── desktop/                  데스크톱 셸 (Electron)
├── test/                     화면·계산 테스트 (Playwright)
└── branding/                 앱 아이콘 원본
```

## 빌드 방법

### Android

1. Android Studio에서 `fortune-en` 폴더를 엽니다.
2. ▶ Run으로 실행하거나, **Build → Generate Signed App Bundle / APK**로 Play 스토어용 AAB를 만듭니다.
3. 명령줄 서명 빌드는 `keystore.properties`를 두고 `./gradlew bundleRelease`를 실행합니다(방법은 도면 자재 산출 앱 README와 같습니다).

- 패키지명은 `app.saju.fortune.en`이고, minSdk 26 (Android 8.0 이상)입니다.
- 권한을 하나도 요청하지 않습니다(인터넷 권한도 없음).

### iOS / iPadOS (Mac 필요)

```bash
brew install xcodegen
cd fortune-en/ios
xcodegen
open FortuneApp.xcodeproj
```

Xcode에서 Signing 팀을 고른 뒤 실행하고, **Product → Archive**로 App Store에 올립니다. 번들 ID는 `app.saju.fortune.en`이며 `ios/project.yml`에서 바꿀 수 있습니다.

### Windows · macOS · Linux

```bash
cd fortune-en/desktop
npm install
npm start            # 바로 실행
npm run dist:win     # Windows 설치 파일(.exe)
npm run dist:mac     # macOS .dmg (Mac에서만)
npm run dist:linux   # Linux AppImage
```

서명 관련 주의점은 도면 자재 산출 앱 README의 데스크톱 항목과 같습니다.

### 웹 (PWA)

`app/src/main/assets/www` 폴더를 https 정적 호스팅에 올리면 됩니다. 설치형 웹앱으로 동작하고 오프라인에서도 열립니다.

## 테스트

```bash
cd fortune-en
node --test test/*.test.mjs
```

12개 테스트가 다음을 확인합니다.
- 사주 계산: 2000-01-01 무오일, 2024-01-01 갑자일, 2024년 입춘 전후 계묘년·갑진년, 2024년 2월 병인월, 12월 병자월 등 알려진 날짜
- 로또 1등 확률이 공식 확률(Powerball 1/292,201,338, Mega Millions 1/290,472,336, Millionaire for Life 1/22,910,580)과 일치하는지
- 만든 번호가 게임 규칙(범위, 중복 없음, 보너스 볼)을 지키는지
- 첫 실행, 운세 화면, 타로, 로또 저장·삭제, 뒤로가기, 데이터 삭제, 320px 좁은 화면
- 미래 생년월일 거부, 저장 공간이 가득 찼을 때 오류 안내

## 확인한 것과 못 한 것

- ✅ 웹 화면 테스트 12개 통과
- ✅ 데스크톱(Electron) 앱을 실제로 띄워 첫 실행, 운세, 로또 저장, 다시 실행해도 데이터가 남는지 확인
- ✅ Android: `assembleDebug`, `assembleRelease`(난독화 포함) 빌드 성공, Android Lint 오류 0건(경고는 라이브러리 새 버전 안내 3건과 웹앱이라 필요한 JavaScript 사용 1건). 실제 기기·에뮬레이터 실행은 하지 못했습니다.
- ✅ 데스크톱: `electron-builder --linux dir`로 패키징한 앱을 실행해 확인했습니다. Windows `.exe`와 macOS `.dmg`는 각 OS에서 만들어야 합니다. 설치 파일의 게시자 이름을 넣으려면 `desktop/package.json`에 `"author"`를 추가하세요.
- ⚠️ iOS: 이 작업 환경에 Xcode가 없어 **빌드해 보지 못했습니다.** 처음 빌드할 때 오류가 나면 알려주세요. App Store 제출에 필요한 개인정보 매니페스트(`PrivacyInfo.xcprivacy`, 추적·데이터 수집 없음)는 넣어 두었습니다.
- ✅ 사주 년·월·일주를 1900~2099년 모든 날짜(73,049일)에 대해 독립된 만세력 라이브러리(sxtwl)와 비교해 전부 일치함을 확인했습니다. 절기 날짜는 실제 천문 계산값을 표로 넣었습니다(`data.js`의 `TERM_BASE`, `TERM_OFFSETS`).
- ⚠️ 절기가 시작되는 바로 그날 태어난 사람은 태어난 시각에 따라 월주가 달라질 수 있습니다. 앱은 태어난 시간을 받지 않으므로 날짜 기준으로 계산하고, 앱 안에도 이렇게 안내합니다. 시주는 쓰지 않습니다.
