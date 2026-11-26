# dart-mcp

OpenDART 공시를 Claude에서 조회하고 요약하게 해 주는 MCP 서버입니다. 서버는 데이터만 주고, 요약은 Claude가 합니다. LLM API 키가 필요 없습니다.

## 시연

Claude Code에서 `삼성전자 최근 한 달 공시 중 중요한 것 2개 골라서 요약해 줘`라고 물으면 `search_company` → `list_disclosures` → `get_disclosure` 순서로 도구를 불러 공시를 고르고 요약합니다.

![Claude Code 시연](docs/demo.gif)

2026-11-27 화면 녹화(약 3배속, 답이 끝날 때까지 40초). 화면의 `Called dart 6 times`가 이 서버의 도구 호출입니다.

같은 날 따로 돌린 실행 기록(`claude -p`, 도구 호출 순서):

```
search_company   {"name":"삼성전자"}                       → 00126380 삼성전자 (005930)
list_disclosures {"corp_code":"00126380"}                  → 최근 30일 41건
get_disclosure   {"rcept_no":"20261029000539", ...}        → 자기주식 처분 결정
get_disclosure   {"rcept_no":"20261116001482", ...}        → 분기보고서
get_disclosure   {"rcept_no":"20261029800099", ...}        → 영업(잠정)실적
get_disclosure   {"rcept_no":"20261030000586", ...}        → 특수관계인으로부터 주식 취득
get_disclosure   {"rcept_no":"20261029800101", ...}        → 현금ㆍ현물 배당 결정
```

Claude 응답 일부(수치는 원문과 대조함):

> **1. 2026년 3분기 연결 영업(잠정)실적 [기재정정]** (2026-10-29)
> - 3분기 매출 195.25조원, 영업이익 107.44조원
> - 원문: https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261029800099
>
> **2. 현금ㆍ현물배당 결정 (3분기 분기배당)** (2026-10-29)
> - 1주당 4,601원, 시가배당률 보통주 1.7%, 우선주 2.2%, 지급 예정일 11월 27일
> - 원문: https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261029800101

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
- **HTML 공시 처리:** 잠정실적, 배당 결정 같은 공시는 HTML 형식이라 `<style>`, `<script>` 블록을 내용까지 지운 뒤 텍스트로 바꿉니다. 처음에는 본문 앞에 CSS 976자가 섞여 나왔습니다.
- **원문 줄바꿈 정리:** 원문 XML 안의 줄바꿈이 표 한 행을 칸마다 다른 줄로 쪼갰습니다(사업보고서 49,554줄 중 13,606줄이 3자 이하). 공백을 먼저 합치고 문단과 표 행 끝에서만 줄을 나눠 `DX 부문 | TV, 모니터, ...`처럼 한 행이 한 줄로 나오게 했습니다.

## 한계

- 회사 목록 캐시(`.cache/corpCodes.json`)는 자동으로 갱신하지 않습니다. 지우면 다시 받습니다.
- 첨부 문서(감사보고서 등)는 이름만 알려 줍니다.

## 개발

```bash
pnpm test          # 순수 함수 테스트
pnpm typecheck
pnpm smoke         # 실제 키로 도구 3개 호출 확인
```
