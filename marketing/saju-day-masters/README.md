# 사주 릴스 시리즈: 일간 열 가지 (Day Masters)

- **길이·화면:** 편당 20초, 세로 1080×1920, 글자·그림·음악만 (얼굴·목소리 없음)
- **브랜드:** Moon & Calm / 연결 상품: 사주 전자책 무료판 https://shinspire535.gumroad.com/l/saju-starter
- **내용 출처:** 공개된 무료판 *Your Saju, Decoded* 12~17쪽. 유료 본편 내용은 쓰지 않음
- **확인일:** 2026-12-31

| 파일 | 내용 |
|---|---|
| `series.js` | 열 편의 대본. 글자는 여기서만 고침 |
| `reel.html` | 화면 틀과 직접 그린 그림 열 개 (`?d=0`~`9`) |
| `render.js` | 화면을 소리 없는 MP4로 만듦 |
| `make_music.py` | 배경음 합성. 오행마다 조가 다름 |
| `make_captions.js` → `captions.md` | 게시글 열 개 |

## 한 편의 흐름

| 시간 | 화면 |
|---|---|
| 0–3초 | 성격 한마디로 시작 |
| 3–6.5초 | 한자, 이름, 상징, 오행 |
| 6.5–12.7초 | 특징 두 가지 |
| 12.7–16초 | 그 일간의 한 문장 |
| 16–20초 | Is this your Day Master? + 무료 안내서 |

## 검수 기록

대본을 쓰지 않은 AI가 책과 한 줄씩 맞춰 보았습니다.

- **통과 9편, 반려 1편(5편 Mu).** 책은 "마음을 바꾸는 데 느리다"인데 대본이 "결심이 느리다"로 되어 있어 고침
- 끝 장면에 일간이 태어난 날에서 나온다는 설명 추가
- 2·4·10편이 비슷하게 끝나 4편과 10편의 둘째 특징을 교체
- 게시글에 "For fun and self-reflection" 추가, 8편 Sin은 영어 단어로 읽히지 않게 발음 표기

## 다시 만들기 (예: 1편)

```bash
mkdir -p /tmp/dm && node render.js /tmp/dm 0 && python3 make_music.py /tmp/dm/m0.wav 0
```

```bash
ffmpeg -i /tmp/dm/v0.mp4 -i /tmp/dm/m0.wav -c:v copy -c:a aac -t 20 -movflags +faststart 01-gap.mp4
```
