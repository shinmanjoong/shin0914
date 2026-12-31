# 사주 릴스: "Born in January?"

- **길이·화면:** 25초, 세로 1080×1920, 얼굴·목소리 없이 글자와 음악만
- **보는 사람:** 점성술과 한국 문화에 관심 있는 영어권 독자
- **브랜드:** Moon & Calm / 연결 상품: 사주 전자책 무료판
- **확인일:** 2026-12-31

## 만드는 순서 (AI 역할 나누기)

| 단계 | 하는 일 | 넘기는 기준 |
|---|---|---|
| 1. 소재 | 최근 인스타그램·틱톡에서 평소보다 크게 터진 영상을 찾음 | 조회 수가 실제로 확인된 주제이고, 우리 상품과 이어짐 |
| 2. 대본 | 25초 안팎의 영어 대본과 게시글을 씀 | 한 장면에 한 가지 말, 첫 3초에 대상이 드러남 |
| 3. 검수 | **대본을 쓰지 않은 AI**가 통과·반려를 정함 | 사실 재계산, 과장, 독창성, 개인정보, 마지막 권유 |
| 4. 제작 | `reel.html`을 고쳐 영상으로 뽑음 | 글자 잘림 없음, 아래쪽 버튼 자리 비움 |
| 5. 게시 | 사람이 보고 직접 올림 | 프로필 링크가 열리는지 확인 |

## 이번 검수 기록

| 차수 | 판정 | 이유와 수정 |
|---|---|---|
| 1차 | 반려 | "띠가 틀렸다"는 단정 → "놀랄 수도 있다". 예시 2000-01-15는 음력설 기준으로도 토끼띠라 근거가 안 됨 → 1998-01-30. 댓글로 생일을 묻던 문구 → 띠만 묻기. 해시태그 교체 |
| 2차 | 통과 | 첫 문장과 줄바꿈 제안 2건도 반영 |

## 대본

| 시간 | 화면 글자 | 뜻 |
|---|---|---|
| 0–3초 | Born in January? Your zodiac animal may surprise you. | 1월생이세요? 띠가 뜻밖일 수 있어요. |
| 3–6.2초 | In Korean saju, the year doesn't start on January 1. | 사주에서 한 해는 1월 1일에 시작하지 않습니다. |
| 6.2–8.9초 | Not at Lunar New Year either. | 음력설도 아닙니다. |
| 8.9–12초 | It starts around February 4. | 2월 4일 무렵(입춘)입니다. |
| 12–17초 | Born January 30, 1998? Lunar calendar: Tiger. Saju: Ox. | 음력으로는 호랑이띠, 사주로는 소띠입니다. |
| 17–20.5초 | And your animal is only 1 of 8 characters. | 띠는 여덟 글자 중 하나일 뿐입니다. |
| 20.5–25초 | Find the one that stands for you. Free guide · Link in bio | 나를 뜻하는 글자를 찾아보세요. |

화면의 사주는 1998년 1월 30일 낮 12시 무렵 기준(丁丑년 癸丑월 丁丑일 丙午시)입니다.

## 게시글

> Born January 1 to about February 3? In Korean saju, your year animal belongs to the year before.
>
> Which animal did you grow up with? Comment just the animal.
>
> Free starter guide: link in bio.
>
> #saju #koreanastrology #fourpillars #chinesezodiac #januarybaby

- 프로필 링크: https://shinspire535.gumroad.com/l/saju-starter

## 다시 만들기

```bash
mkdir -p /tmp/reel && node render.js "$PWD/reel.html" /tmp/reel all && python3 make_music.py /tmp/reel/music.wav
```

```bash
ffmpeg -framerate 30 -i /tmp/reel/%04d.jpg -i /tmp/reel/music.wav -c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -t 25 -movflags +faststart saju-january-reel.mp4
```

음악은 `make_music.py`로 직접 합성한 것이라 저작권 문제가 없습니다.
