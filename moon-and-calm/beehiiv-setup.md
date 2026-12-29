# beehiiv 준비 안내

메뉴 이름은 beehiiv 도움말(2026년 12월)을 기준으로 적었습니다. 실제 화면과 조금 다를 수 있습니다.

## 1. 가입
1. Moon & Calm 전용 이메일을 새로 만듭니다. 개인 메일은 쓰지 않습니다.
2. 그 이메일로 beehiiv 무료(Free) 요금제에 가입합니다.

## 2. 붙여 넣을 내용

| 항목 | 넣을 값 |
|---|---|
| 발행물 이름 (Publication name) | Moon & Calm |
| 한 줄 소개 (Description) | One new large print puzzle page, once a month. |
| 보내는 사람 (Settings > Emails > Sender name) | Moon & Calm |
| 답장 주소 (Settings > Emails > Reply-to) | 새로 만든 전용 이메일 |
| 발송 주소 (Settings > Domains > Email username) | moonandcalm (이미 쓰이면 moonandcalmpuzzles) |
| 우편 주소 (Settings > Emails > Email Footer Details) | 비워 둠. beehiiv의 뉴욕 주소가 표시됨 |
| 저작권 문구 (Copyright Text) | Moon & Calm |

집 주소와 본명은 공개되는 칸에 넣지 않습니다.

## 3. 신청 폼
Subscribers > Subscribe forms > Create new form

| 항목 | 넣을 값 |
|---|---|
| 폼 이름 | Moon & Calm site |
| Title, Subtitle | 끔 (사이트에 이미 제목이 있음) |
| 입력 칸 | Email 하나만 |
| 버튼 | Subscribe |
| 전송 중 문구 (While submitting) | One moment... |
| Privacy Policy 링크 | https://moonandcalm.netlify.app/privacy/ |
| Layout / Embed type | Regular / Inline |
| 배경 | 투명 (Transparent background) |
| 버튼 색 / 글자 색 | #E9C97A / #1A2238 |

저장한 뒤 **Get embed code**로 나온 코드를 채팅에 붙여 주시면 됩니다.

## 4. 첫 메일 초안
PDF 링크는 사이트를 공개한 뒤에 열립니다. 공개하기 전에는 이 메일을 보내지 않습니다.

**제목:** Your January puzzle page
**미리보기 문구:** One large print page, ready to print.

> Hello,
>
> Here is this month's free page, a word search called A Quiet January. There are 15 winter words to find. The print is large, and the answers are on page 2.
>
> [Print the January page](https://moonandcalm.netlify.app/monthly/january-2027-word-search.pdf)
>
> If you would like something quiet to listen to while you solve, the sleep and study sounds are here:
> https://moonandcalm.netlify.app/#library
>
> The next page comes in February.
>
> Moon & Calm

## 5. 매달 할 일
1. 새 퍼즐 PDF를 준비합니다. Claude에게 "2월 퍼즐 만들기"라고 하면 `monthly.py`로 만듭니다.
2. beehiiv에서 지난 메일을 복사해 달 이름, 링크, 소식을 바꿉니다.
3. 자신에게 시험 메일을 보내 링크를 눌러 봅니다.
4. 발송합니다.

### 2월 메일에 넣을 글
- 제목: `Your February puzzle page`
- 미리보기 문구: `One large print page, ready to print.`

> Here is this month's free page, a word search called A Gentle February. There are 15 words to find, from the first small flowers to a letter from a friend. The print is large, and the answers are on page 2.
>
> [Print the February page](https://moonandcalm.netlify.app/monthly/february-2027-word-search.pdf)
>
> If you would like something quiet to listen to while you solve, the sleep and study sounds are in our [free library](https://moonandcalm.netlify.app/#library).
>
> The next page comes in March.
>
> Moon & Calm

## 6. 사이트 연결 (Claude가 할 일)
1. 받은 코드를 `beehiiv-embed.html`에 넣고 `python3 build.py`를 실행합니다. 신청란과 개인정보 안내가 함께 켜집니다.
2. 폼이 쿠키나 추적 도구를 쓰는지 확인합니다. 쓴다면 개인정보 안내의 "no advertising cookies and no tracking tools" 문장을 고칩니다.
3. 시험 신청을 한 번 해서 beehiiv 명단에 들어가는지 확인합니다.
