# 매일 자동 수집 (GitHub Actions)

매일 **한국시간 오전 7시 13분**에 자동으로 돌아갑니다. 휴대폰이나 PC를 켜 둘 필요가 없습니다.

1. 네이버·다음(카카오) **공식 검색 API**와 덕덕고로 불법 도박 광고 검색어(`config.json`의 `queries`)를 검색합니다.
2. 검색 결과 사이트와 블로그·카페·커뮤니티 글을 **글자로만** 방문해 본문·링크 속 주소까지 모읍니다.
3. 앱과 **같은 분석 엔진**(`app/src/main/assets/www/engine.js`)으로 검사합니다. **한국어로 된 사이트만** 신고 대상으로 삼습니다. 화면 글자 대부분이 한국어가 아닌 사이트는 도박 정황이 있어도 '해외(제외)'로 분류해 신고서와 차단 목록에서 뺍니다.
4. 결과를 이렇게 남깁니다.
   - 아직 신고서에 넣지 않은 위험 사이트로 **오늘의 묶음 신고서**를 만들어 **GitHub 이슈**로 올립니다. 새 이슈가 생기면 GitHub 앱이나 메일로 알림이 옵니다.
   - 신고서에 한 번 넣은 사이트는 다음 날부터 다시 넣지 않습니다.
   - **위험 높음** 사이트로 차단 목록을 매일 갱신합니다.

👉 **사람이 할 일:** 이슈 속 상자의 내용을 복사해 신고 기관 양식에 붙여넣기 (하루 5분)

---

## 처음 한 번만 설정하기

### 0. 저장소를 비공개로 바꾸기 (중요)
지금 저장소가 **공개**입니다. 공개 상태로 쓰면 다음 두 가지가 생깁니다.
- 신고서 이슈와 의심 사이트 목록이 누구에게나 보입니다.
- 자동 판정에 섞인 오탐(정상 사이트)이 공개적으로 '불법'으로 표시될 수 있습니다.

**Settings → General → 맨 아래 Danger Zone → Change visibility → Private** 으로 바꾸세요. 비공개 저장소도 Actions 무료 사용량(월 2,000분)이면 하루 한 번 실행에 충분합니다.

### 1. 검색 API 키 받기 (무료)
| 키 | 받는 곳 | 저장할 이름 |
|---|---|---|
| 네이버 | developers.naver.com → Application → 애플리케이션 등록 → 사용 API: **검색** → Client ID / Client Secret | `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` |
| 카카오 | developers.kakao.com → 내 애플리케이션 → 애플리케이션 추가 → 앱 키의 **REST API 키** | `KAKAO_REST_API_KEY` |

키가 하나도 없어도 덕덕고만으로 돌아가지만, 결과가 훨씬 적습니다.

### 2. 키를 저장소 비밀값에 넣기
저장소 **Settings → Secrets and variables → Actions → New repository secret** 에서 위 이름 그대로 저장합니다. 키는 코드나 이슈에 드러나지 않습니다.

### 3. main 브랜치에 합치기
GitHub는 **기본 브랜치(main)에 있는 워크플로만** 정해진 시각에 실행합니다. 이 작업이 들어 있는 브랜치를 main에 합쳐야 매일 실행이 시작됩니다.

### 4. 첫 실행
**Actions 탭 → "불법도박 사이트 매일 수집" → Run workflow** 를 누르면 바로 한 번 돌아갑니다. 끝나면 Issues 탭에 `[신고서] 날짜 …` 이슈가 생깁니다.

---

## 매일 하는 일 (5분)
1. 알림으로 온 `[신고서] …` 이슈를 엽니다.
2. "신고서 1/n" 상자 오른쪽 위의 복사 버튼을 누릅니다.
3. 아래 신고처 중 한 곳의 신고 양식에 붙여넣어 접수합니다.
   - 사행산업통합감독위원회 불법사행산업감시신고센터: https://singo.ngcc.go.kr (☎ 1855-0112)
   - 방송통신심의위원회: https://www.kocsc.or.kr (☎ 1377)
   - 경찰청 사이버범죄 신고시스템: https://ecrm.police.go.kr (☎ 112)
4. 접수가 끝나면 이슈를 닫습니다(Close).

신고서는 한 묶음에 20곳씩 나뉩니다. 양식의 글자 수 제한에 걸리면 묶음을 나눠서 붙여넣으세요.

## 차단 목록 쓰기
`gamble-watch-data` 브랜치의 `blocklist/` 폴더에 매일 갱신됩니다.

| 파일 | 쓰는 곳 |
|---|---|
| `adguard.txt` | AdGuard, AdGuard Home, uBlock Origin (필터 목록 주소로 등록) |
| `hosts.txt` | Pi-hole, 공유기·PC의 hosts 차단 |
| `domains.txt` | NextDNS 등 도메인 목록을 받는 곳 |

등록할 주소 형식: `https://raw.githubusercontent.com/<계정>/<저장소>/gamble-watch-data/blocklist/adguard.txt`
(저장소를 비공개로 바꾸면 이 주소로는 받을 수 없습니다. 이때는 파일 내용을 복사해 붙여넣어야 합니다.)

## 바꿀 수 있는 설정 (`config.json`)
| 항목 | 뜻 |
|---|---|
| `queries` | 매일 검색할 검색어 |
| `maxResultPages` / `maxTargets` | 하루에 방문할 결과 페이지 수 / 검사할 주소 수 상한 |
| `blocklistLevels` | 차단 목록에 넣을 위험도 (`["high"]` 또는 `["high","mid"]`) |
| `blocklistKeepDays` | 이 기간 동안 응답이 없으면 차단 목록에서 뺌 |
| `useDuckDuckGo` | 키 없이 쓰는 덕덕고 검색 사용 여부 |

한국어 사이트만 신고하는 설정은 `app/src/main/assets/www/engine.js` 의 `KOREAN_ONLY = true` 입니다. `false` 로 바꾸면 모든 언어의 사이트를 신고 대상으로 삼습니다(앱도 함께 바뀜).

실행 시각은 `.github/workflows/gamble-watch-daily.yml` 의 `cron` 에서 바꿉니다(UTC 기준, 한국시간 −9시간).

## 시험
네트워크 없이 전체 흐름을 시험합니다.
```bash
cd automation && npm ci && npm test
```
