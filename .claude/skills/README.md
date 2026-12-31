# 외부 디자인 스킬

다른 사람이 만든 디자인 스킬을 복사해 둔 폴더입니다. Claude Code 세션이 이 저장소에서 시작할 때 자동으로 읽습니다. 원본을 그대로 두고, 고칠 일이 있으면 원본의 새 버전으로 바꿉니다.

| 스킬 | 원본 | 가져온 버전(2026-12-31) | 라이선스 |
|---|---|---|---|
| `impeccable` | [pbakaus/impeccable](https://github.com/pbakaus/impeccable)의 `.claude/skills/` | 4.13.22 (`98b3a9d`) | Apache 2.0 (`impeccable/LICENSE`, `impeccable/NOTICE.md`) |
| `design-taste-frontend`, `taste-copywriting` | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill)의 소형판(`tools/pack.mjs`로 만듦) | 2.6.0 (`033b4aa`) | MIT (각 폴더의 `LICENSE`) |
| 나머지 17개 | [emilkowalski/skills](https://github.com/emilkowalski/skills)의 `skills/` | `3ee2f06` | MIT (`LICENSE-emilkowalski.txt`) |

- `ask-emil`, `learn-taste`, `pick-ui-library`, `prototype`은 `/이름`으로 직접 불러야 합니다.
- Impeccable의 자동 검사 훅은 넣지 않았습니다. `/impeccable`을 쓰면 검사 프로그램을 GitHub에서 내려받고 해시를 확인합니다. 익명 사용 정보 공유는 처음에 묻고, 거절해도 됩니다.
- Taste 소형판에는 원본의 큰 자료 모음(약 110MB)과 자동 검사 훅이 없습니다.
- 두 스킬이 작업 폴더에 남기는 `.impeccable/`, `.taste-skill/`은 화면 캡처와 기록이 들어갈 수 있어 `.gitignore`로 제외했습니다.
