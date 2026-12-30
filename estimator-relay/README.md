# 견적 앱 중계 서버

사용자가 Claude API 키 없이 견적 앱을 쓰게 해 주는 Cloudflare Workers 서버입니다. 설계와 한도의 근거는 [../docs/estimator-relay-design.md](../docs/estimator-relay-design.md)에 있습니다.

**지금 상태: 1단계.** 가짜 Claude로만 시험했습니다. 배포하지 않았고 앱과도 연결되지 않았습니다.

## 시험

계정, 키, 비용이 필요 없습니다.

```bash
npm install && npm run typecheck && npm test
```

- `ledger.test.mjs`: 횟수와 예산 규칙, 날짜가 바뀔 때
- `budget.test.mjs`: 동시 요청 50개
- `flow.test.mjs`: 세션부터 결과까지, 실패와 끊김
- `switches.test.mjs`: 멈춤 스위치, 설정 실수, 요청 횟수 제한

## 비밀키

`wrangler secret put 이름`으로만 넣습니다. 저장소에 적지 않습니다.

| 이름 | 용도 |
|---|---|
| `ANTHROPIC_API_KEY` | 전용 워크스페이스의 키 |
| `TURNSTILE_SECRET` | 로봇 확인 |
| `TOKEN_SECRET` | 세션 암호화. 긴 무작위 값. 바꾸면 열려 있던 세션만 끊김 |
| `LEDGER_SALT` | IP·이용권 코드 해시. 긴 무작위 값. **바꾸면 이용권의 남은 횟수가 처음으로 돌아가므로 바꾸지 않음** |

## 멈추기

`wrangler.jsonc`의 `RELAY_ENABLED`를 `"false"`로 바꿔 배포하면 모든 요청을 거절합니다. 더 빨리 멈추려면 Anthropic Console에서 키를 끕니다.
