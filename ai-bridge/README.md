# Claude ↔ ChatGPT 연결 (ai-bridge)

두 AI를 연결하는 방법 두 가지를 담았습니다.

| 방법 | 파일 | 특징 |
|---|---|---|
| **1. 파이썬 스크립트** | `ai_bridge.py` | 검토·비교·토론 3가지 모드, 결과를 마크다운으로 저장 |
| **2. 자동화 도구 (n8n·Zapier·Make)** | `n8n/chatgpt-to-claude-review.json` | 코딩 없이 화면에서 흐름 구성, 구글 문서·메일 등과 연결 가능 |

> 두 방법 모두 **API 키**가 필요합니다. 웹 구독(ChatGPT Plus, Claude Pro)과 별개로, 쓴 만큼 요금이 나갑니다.

---

## 0. API 키 발급 (공통)

1. **Claude**: https://console.anthropic.com → Settings → API Keys → *Create Key* (`sk-ant-...`)
2. **ChatGPT**: https://platform.openai.com → API keys → *Create new secret key* (`sk-...`)
3. 두 곳 모두 **결제 수단 등록과 크레딧 충전**을 해야 API가 동작합니다. 사용 한도(Usage limit)를 낮게 걸어두면 안전합니다.

⚠️ 키는 비밀번호와 같습니다. 이 저장소는 공개 저장소이니 키를 코드나 커밋에 절대 넣지 마세요. (`.env` 파일은 `.gitignore`로 제외되어 있습니다.)

---

## 1. 파이썬 스크립트

### 설치

```bash
cd ai-bridge
pip install -r requirements.txt
cp .env.example .env      # .env 를 열어 두 API 키를 입력
```

### 사용법

```bash
# ① 검토: ChatGPT 초안 → Claude 검토·최종본
python ai_bridge.py review "사주 전자책 소개문을 300자로 써줘"

# 순서 반대 (Claude 초안 → ChatGPT 검토)
python ai_bridge.py review "사주 전자책 소개문을 300자로 써줘" --reverse

# ② 비교: 두 AI 답변 + 비교표
python ai_bridge.py compare "2027년 전자책 마케팅 전략 5가지"

# ③ 토론: 번갈아 의견을 주고받은 뒤 최종 정리
python ai_bridge.py debate "전자책 가격은 9,900원과 14,900원 중 어느 쪽이 나을까" --rounds 2

# 긴 원고는 파일로
python ai_bridge.py review --file 원고.txt

# API 키 없이 흐름만 확인 (요금 없음)
python ai_bridge.py review "테스트" --dry-run
```

결과는 화면에 출력되고 `results/날짜-모드.md` 파일로도 저장됩니다. (`results/`도 git에서 제외됩니다.)

### 모델 바꾸기

`.env`에서 지정합니다.

```
CLAUDE_MODEL=claude-opus-5-5      # 기본값: claude-sonnet-5-5 (속도·비용 균형)
OPENAI_MODEL=gpt-6.3-astra        # 기본값: gpt-6.2-sol
```

---

## 2. 자동화 도구

### 2-A. n8n (추천: 무료로 직접 설치 가능, 파일 바로 가져오기)

준비된 워크플로: **수동 실행 → 요청 입력 → ChatGPT 초안 → Claude 검토 → 결과**

1. n8n을 엽니다. (n8n.io 클라우드 또는 직접 설치: `npx n8n`)
2. **Credentials → Add credential → Header Auth**를 두 개 만듭니다.
   | 이름 | Name | Value |
   |---|---|---|
   | `OpenAI 키` | `Authorization` | `Bearer sk-...` (앞에 `Bearer ` 띄어쓰기 포함) |
   | `Claude 키` | `x-api-key` | `sk-ant-...` |
3. **Workflows → Import from File**에서 `n8n/chatgpt-to-claude-review.json`을 선택합니다.
4. **ChatGPT 초안** 노드를 열어 Credential에 `OpenAI 키`를, **Claude 검토** 노드에는 `Claude 키`를 지정합니다.
5. **요청 입력** 노드에서 `task`(요청 내용)를 원하는 대로 고친 뒤 **Test workflow**를 누릅니다.
6. **결과** 노드에서 `draft`(초안)와 `review`(검토·최종본)를 확인합니다.

**확장 아이디어**
- 시작을 *수동 실행* 대신 **Google Sheets 트리거**로 바꾸면, 시트에 주제를 적기만 해도 자동으로 처리됩니다.
- 마지막에 **Google Docs / Gmail / Notion** 노드를 붙이면 결과를 문서나 메일로 받아볼 수 있습니다.

### 2-B. Zapier

Zapier에는 ChatGPT(OpenAI)와 Claude(Anthropic) 앱이 모두 있습니다.

1. **Create Zap → Trigger**: 예) *Google Sheets – New Spreadsheet Row* (A열에 주제)
2. **Action 1 – ChatGPT (OpenAI)**: *Conversation*(또는 *Send Prompt*)
   - Account: OpenAI API 키로 연결
   - User Message: `{{A열 주제}}`에 대해 한국어로 초안을 써줘
3. **Action 2 – Anthropic (Claude)**: *Send Message*
   - Account: Claude API 키로 연결
   - Message: `다음 초안을 검토하고 '## 최종본' 아래 고친 글을 제시해줘: {{Action 1의 응답}}`
4. **Action 3 – Google Sheets: Update Row**: B열에 Claude 결과를 저장
5. **Test → Publish**

> 앱과 액션 이름은 Zapier 업데이트에 따라 조금씩 다를 수 있습니다. 검색창에 "OpenAI", "Anthropic"을 입력해서 찾으세요. 단계가 여러 개인 Zap은 유료 요금제가 필요할 수 있습니다.

### 2-C. Make (구 Integromat)

1. **Create a new scenario**
2. 모듈 추가: **Google Sheets – Watch Rows** → **OpenAI – Create a Completion / Generate a response** → **Anthropic Claude – Create a Prompt** → **Google Sheets – Update a Row**
3. 각 모듈에서 API 키로 Connection을 만들고, 앞 모듈의 출력을 다음 모듈의 프롬프트에 끌어다 놓습니다.
4. **Run once**로 테스트한 뒤 스케줄을 켭니다.

---

## 비용 참고

- 한 번 실행할 때 API를 2~5번 호출합니다. (review 2회, compare 3회, debate는 라운드×2+1회)
- 글 한 편 검토는 보통 수십 원에서 수백 원 수준이지만, 모델과 글 길이에 따라 달라집니다. 정확한 요금은 각 콘솔의 가격표와 사용량 화면에서 확인하세요.
