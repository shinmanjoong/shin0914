#!/bin/bash
# PreToolUse(Bash) 훅: 공개 저장소 shin0914에 유료 원고, API 키, 서명 키가 올라가는 것을 막는다.
# git commit 은 스테이징된 변경을, git push 는 아직 원격에 없는 커밋을 검사한다.
# 막을 때는 종료 코드 2와 이유(stderr)를 돌려준다. Claude Code가 그 명령을 실행하지 않는다.
set -u
cmd=$(jq -r '.tool_input.command // ""' 2>/dev/null)
case "$cmd" in *"git commit"*|*"git push"*) ;; *) exit 0 ;; esac

root=$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0

if [[ "$cmd" == *"git push"* ]]; then
  base=$(git rev-parse --verify -q '@{u}' 2>/dev/null || git rev-parse --verify -q origin/main 2>/dev/null) || exit 0
  files=$(git diff --name-only "$base"..HEAD)
  diff=$(git diff "$base"..HEAD)
  what="푸시할 커밋"
else
  # "git commit -a" 는 추적 중인 수정 파일도 함께 올린다
  if [[ "$cmd" =~ (^|[[:space:]])-[a-zA-Z]*a ]]; then range="HEAD"; else range="--cached"; fi
  files=$(git diff $range --name-only)
  diff=$(git diff $range)
  what="커밋할 변경"
fi

problems=()
bad_files=$(printf '%s\n' "$files" | grep -E '^ebook/|your-saju-decoded|(^|/)src/full/|\.(jks|keystore|p12|pem)$|(^|/)\.env($|\.)|(^|/)(key|local)\.properties$|(^|/)google-services\.json$' || true)
[ -n "$bad_files" ] && problems+=("올리면 안 되는 파일:"$'\n'"$bad_files")
added=$(printf '%s\n' "$diff" | grep -E '^\+' | grep -v '^+++' || true)
keys=$(printf '%s\n' "$added" | grep -oE 'sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|AIza[0-9A-Za-z_-]{35}|gh[pousr]_[A-Za-z0-9]{36,}|-----BEGIN [A-Z ]*PRIVATE KEY-----' | sed -E 's/^(.{8}).*/\1…/' | sort -u || true)
[ -n "$keys" ] && problems+=("API 키나 비밀 키로 보이는 값: $keys")

if [ ${#problems[@]} -gt 0 ]; then
  {
    echo "공개 저장소 보호 훅이 이 명령을 막았습니다. ${what}에 다음이 들어 있습니다."
    printf '%s\n' "${problems[@]}"
    echo "유료 원고는 비공개 저장소 shinmanjoong/saju-ebook 에만 둡니다. 키는 커밋하지 말고 빼 주세요."
    echo "잘못 막은 경우라면 사용자에게 알리고, 사용자가 직접 확인해 처리하게 하세요."
  } >&2
  exit 2
fi
exit 0
