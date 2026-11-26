# dart-mcp

OpenDART 공시를 Claude에서 조회하고 요약하게 해 주는 MCP 서버입니다. 서버는 데이터만 주고, 요약은 Claude가 합니다. LLM API 키가 필요 없습니다.

## 시연

Claude Code에서 `삼성전자 최근 한 달 공시 중 중요한 것 2개 골라서 요약해 줘`라고 물으면 `search_company` → `list_disclosures` → `get_disclosure` 순서로 도구를 불러 공시를 고르고 요약합니다.

## 도구

| 도구 | 하는 일 |
|---|---|
| `search_company` | 회사 이름으로 DART corpCode 찾기. 같은 일치 단계에서는 상장사가 먼저 |
| `list_disclosures` | 회사의 공시 목록 (기본 최근 30일, 최대 100건) |
| `get_disclosure` | 공시 본문 텍스트. 긴 보고서는 `offset`으로 이어 읽기 |

## 설치

1. [OpenDART](https://opendart.fss.or.kr)에서 개인 인증키를 발급받습니다.
2. `.env.example`을 `.env`로 복사하고 키를 넣습니다.
3. `pnpm install`
4. Claude Code에 등록합니다.

```bash
claude mcp add --scope user dart -- node --env-file=$(pwd)/.env $(pwd)/src/index.ts
```

Node.js 26에서 확인했습니다(빌드 없이 `.ts`를 직접 실행합니다).

## 설계 판단

- **로컬 stdio 서버:** 원격 서버로 열면 누구나 내 DART 키로 호출해 호출 한도를 소진할 수 있어서 로컬 실행으로 했습니다.
- **정규식으로 원문 처리:** DART 원문에는 `R&D`처럼 이스케이프되지 않은 `&`가 있어 엄격한 XML 파서로 읽을 수 없습니다.
- **긴 본문은 구간 읽기:** 삼성전자 사업보고서 본문은 약 79만 자(2026-11-26 기준 786,045자)입니다. 한 번에 넘기지 않고 `offset`, `nextOffset`으로 나눠 줍니다.
- **오류는 DART 메시지 그대로:** 상태 코드별 분기 없이 `DART 013: 조회된 데이타가 없습니다.` 같은 메시지를 도구 오류로 돌려줘 Claude가 이유를 설명하게 했습니다.
- **HTML 공시 처리:** 잠정실적, 배당 결정 같은 공시는 HTML 형식이라 `<style>`, `<script>` 블록을 내용까지 지운 뒤 텍스트로 바꿉니다.

## 한계

- 회사 목록 캐시(`.cache/corpCodes.json`)는 자동으로 갱신하지 않습니다. 지우면 다시 받습니다.
- 첨부 문서(감사보고서 등)는 이름만 알려 줍니다.

## 개발

```bash
pnpm test          # 순수 함수 테스트
pnpm typecheck
pnpm smoke         # 실제 키로 도구 3개 호출 확인
```
