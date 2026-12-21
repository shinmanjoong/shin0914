#!/usr/bin/env python3
"""Claude ↔ ChatGPT 연결 스크립트.

모드
  review  : ChatGPT가 초안 → Claude가 검토·수정 (--reverse 로 순서 반대)
  compare : 같은 질문을 두 AI에 동시에 보내 답변 비교
  debate  : 두 AI가 번갈아 의견을 주고받음 (--rounds 로 횟수 지정)

예시
  python ai_bridge.py review "사주 전자책 소개문 300자로 써줘"
  python ai_bridge.py compare --file 질문.txt
  python ai_bridge.py debate "전자책 가격은 9,900원이 좋을까 14,900원이 좋을까" --rounds 2
  python ai_bridge.py review "테스트" --dry-run   # API 키 없이 흐름만 확인

API 키는 환경변수 또는 같은 폴더의 .env 파일에서 읽습니다.
  ANTHROPIC_API_KEY, OPENAI_API_KEY
  CLAUDE_MODEL (기본 claude-sonnet-5-5), OPENAI_MODEL (기본 gpt-6.2-sol)
"""

from __future__ import annotations

import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_CLAUDE_MODEL = "claude-sonnet-5-5"
DEFAULT_OPENAI_MODEL = "gpt-6.2-sol"
MAX_TOKENS = 4096


def load_dotenv(path: Path) -> None:
    """간단한 .env 로더 (이미 설정된 환경변수는 덮어쓰지 않음)."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


# ---------------------------------------------------------------- AI 호출부

class Claude:
    name = "Claude"

    def __init__(self, model: str):
        import anthropic

        self.client = anthropic.Anthropic()  # ANTHROPIC_API_KEY 사용
        self.model = model

    def ask(self, prompt: str, system: str = "") -> str:
        kwargs = {"system": system} if system else {}
        msg = self.client.messages.create(
            model=self.model,
            max_tokens=MAX_TOKENS,
            messages=[{"role": "user", "content": prompt}],
            **kwargs,
        )
        return "".join(b.text for b in msg.content if b.type == "text").strip()


class ChatGPT:
    name = "ChatGPT"

    def __init__(self, model: str):
        import openai

        self.client = openai.OpenAI()  # OPENAI_API_KEY 사용
        self.model = model

    def ask(self, prompt: str, system: str = "") -> str:
        kwargs = {"instructions": system} if system else {}
        resp = self.client.responses.create(model=self.model, input=prompt, **kwargs)
        return resp.output_text.strip()


class Fake:
    """--dry-run 용 가짜 AI: API를 부르지 않고 흐름만 확인."""

    def __init__(self, name: str):
        self.name = name

    def ask(self, prompt: str, system: str = "") -> str:
        head = prompt.replace("\n", " ")[:60]
        return f"[{self.name} 테스트 응답] 받은 요청: {head}..."


# ---------------------------------------------------------------- 모드

REVIEW_SYSTEM = (
    "당신은 꼼꼼한 한국어 편집자입니다. 다른 AI가 쓴 초안을 검토합니다. "
    "1) 사실 오류나 어색한 부분을 짚고, 2) 개선점을 3~5개로 정리한 뒤, "
    "3) 마지막에 '## 최종본' 제목 아래 고친 전체 글을 제시하세요."
)


def run_review(task: str, writer, reviewer) -> list[tuple[str, str]]:
    print(f"▶ {writer.name}가 초안을 쓰는 중...", file=sys.stderr)
    draft = writer.ask(task, system="한국어로 답하세요.")
    print(f"▶ {reviewer.name}가 검토하는 중...", file=sys.stderr)
    review = reviewer.ask(
        f"## 원래 요청\n{task}\n\n## {writer.name}의 초안\n{draft}",
        system=REVIEW_SYSTEM,
    )
    return [(f"{writer.name} 초안", draft), (f"{reviewer.name} 검토·최종본", review)]


def run_compare(task: str, a, b) -> list[tuple[str, str]]:
    print("▶ 두 AI에 동시에 질문하는 중...", file=sys.stderr)
    with ThreadPoolExecutor(max_workers=2) as pool:
        fa = pool.submit(a.ask, task, "한국어로 답하세요.")
        fb = pool.submit(b.ask, task, "한국어로 답하세요.")
        ra, rb = fa.result(), fb.result()
    print(f"▶ {a.name}가 두 답변을 비교 정리하는 중...", file=sys.stderr)
    summary = a.ask(
        f"## 질문\n{task}\n\n## 답변 A ({a.name})\n{ra}\n\n## 답변 B ({b.name})\n{rb}",
        system="두 답변의 공통점, 차이점, 각각의 장단점을 표로 정리하고 어느 쪽이 더 나은지 한 줄로 결론 내리세요. 한국어로 답하세요.",
    )
    return [(f"{a.name} 답변", ra), (f"{b.name} 답변", rb), ("비교 정리", summary)]


def run_debate(task: str, a, b, rounds: int) -> list[tuple[str, str]]:
    log: list[tuple[str, str]] = []
    transcript = ""
    speakers = [a, b]
    for turn in range(rounds * 2):
        ai = speakers[turn % 2]
        print(f"▶ {turn // 2 + 1}라운드 — {ai.name} 발언 중...", file=sys.stderr)
        prompt = (
            f"## 토론 주제\n{task}\n\n## 지금까지의 대화\n{transcript or '(아직 없음)'}\n\n"
            "상대 의견에 동의하는 점과 반박할 점을 밝히고 자신의 주장을 발전시키세요. 300자 안팎."
        )
        reply = ai.ask(prompt, system=f"당신은 토론 참가자 {ai.name}입니다. 한국어로 답하세요.")
        transcript += f"\n\n[{ai.name}] {reply}"
        log.append((f"{turn // 2 + 1}라운드 · {ai.name}", reply))
    print("▶ 최종 정리 중...", file=sys.stderr)
    log.append(("최종 정리", a.ask(
        f"## 토론 주제\n{task}\n\n## 토론 기록\n{transcript}",
        system="토론을 중립적으로 요약하고 합의점과 실행 가능한 결론을 제시하세요. 한국어로 답하세요.",
    )))
    return log


# ---------------------------------------------------------------- 실행

def save(mode: str, task: str, sections: list[tuple[str, str]]) -> Path:
    out_dir = HERE / "results"
    out_dir.mkdir(exist_ok=True)
    path = out_dir / f"{datetime.now():%Y%m%d-%H%M%S}-{mode}.md"
    body = [f"# {mode} 결과\n", f"**요청:** {task}\n"]
    body += [f"\n## {title}\n\n{text}\n" for title, text in sections]
    path.write_text("".join(body), encoding="utf-8")
    return path


def main() -> int:
    p = argparse.ArgumentParser(description="Claude ↔ ChatGPT 연결")
    p.add_argument("mode", choices=["review", "compare", "debate"])
    p.add_argument("prompt", nargs="?", help="질문·요청 (또는 --file)")
    p.add_argument("--file", help="요청을 담은 텍스트 파일")
    p.add_argument("--reverse", action="store_true", help="review: Claude 초안 → ChatGPT 검토")
    p.add_argument("--rounds", type=int, default=2, help="debate 라운드 수 (기본 2)")
    p.add_argument("--dry-run", action="store_true", help="API 호출 없이 흐름만 테스트")
    args = p.parse_args()

    task = Path(args.file).read_text(encoding="utf-8") if args.file else args.prompt
    if not task:
        p.error("질문을 입력하거나 --file 을 지정하세요.")

    load_dotenv(HERE / ".env")
    if args.dry_run:
        claude, gpt = Fake("Claude"), Fake("ChatGPT")
    else:
        missing = [k for k in ("ANTHROPIC_API_KEY", "OPENAI_API_KEY") if not os.environ.get(k)]
        if missing:
            print(f"API 키가 없습니다: {', '.join(missing)} — .env 파일을 확인하세요.", file=sys.stderr)
            return 1
        claude = Claude(os.environ.get("CLAUDE_MODEL", DEFAULT_CLAUDE_MODEL))
        gpt = ChatGPT(os.environ.get("OPENAI_MODEL", DEFAULT_OPENAI_MODEL))

    if args.mode == "review":
        writer, reviewer = (claude, gpt) if args.reverse else (gpt, claude)
        sections = run_review(task, writer, reviewer)
    elif args.mode == "compare":
        sections = run_compare(task, claude, gpt)
    else:
        sections = run_debate(task, gpt, claude, max(1, args.rounds))

    for title, text in sections:
        print(f"\n===== {title} =====\n{text}")
    print(f"\n저장됨: {save(args.mode, task, sections)}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
