# DART 공시 MCP 서버 설계

작성일 2026-11-26.

## 목표

Claude(Claude Code 또는 Claude Desktop)에 "삼성전자 이번 달 중요 공시 요약해 줘"라고 물으면, Claude가 이 서버의 도구로 회사를 찾고, 공시 목록을 보고, 본문을 읽어 요약한다. 요약은 Claude가 하고, 이 서버는 데이터만 준다. LLM API 비용은 0원이다.

## 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 언어, 실행 | TypeScript, Node.js 26, pnpm | `.ts`를 빌드 없이 바로 실행한다 |
| MCP | `@modelcontextprotocol/sdk` 1.32, stdio | 공식 SDK. Claude가 서버를 직접 띄운다 |
| 입력 검사 | zod 4 | SDK가 도구 입력 스키마를 zod로 받는다 |
| zip | fflate 0.8 | DART가 회사 목록과 원문을 zip으로 준다. Node 기본 기능에 zip 해제가 없다 |
| 테스트 | `node:test` | 추가 설치 없음 |
| 타입 검사 | typescript (dev), `tsc --noEmit` | 검사만 한다 |

쓰지 않는 것: Nest, Next, DB, 배포, LLM API 키.

## 검토한 대안

- **Python + FastMCP:** 코드는 짧지만 주력 언어가 아니라 면접 설명과 일정에 불리해서 버렸다.
- **원격 MCP 서버(Vercel), Nest:** URL로 시연할 수 있지만, 공개 서버라 남이 DART 키를 써서 호출 한도(이용약관 10조 4항)를 소진할 수 있다. 인증까지 만들면 마감을 넘긴다. Nest는 HTTP 서버가 생기는 다음 단계(공시 RAG 웹 서비스)에서 쓴다.

## 파일 구조

```
src/
  index.ts            서버 생성, 도구 3개 등록, 키 확인
  dartClient.ts       DART API 호출, 키 주입, 응답 상태 코드 확인
  corpCodes.ts        회사 목록 zip 받기, 파일 캐시
  xmlText.ts          XML 엔티티 해제 (순수)
  parseCorpCodes.ts   회사 목록 XML → 배열 (순수)
  findCorps.ts        이름 검색과 순위 (순수)
  parseDocument.ts    공시 원문 XML → 텍스트, 구간 자르기 (순수)
  tools/
    searchCompany.ts
    listDisclosures.ts
    getDisclosure.ts
test/                 순수 함수 테스트, 실제 응답에서 떼어 낸 샘플
scripts/smoke.ts      실제 키로 서버를 띄워 도구 3개 호출 확인
.env.example          DART_API_KEY=
```

## 도구

| 도구 | 입력 | 출력 |
|---|---|---|
| `search_company` | `name` | 후보 최대 10개: corp_code, 회사명, 종목코드. 상장사(종목코드 있음)를 앞에 둔다 |
| `list_disclosures` | `corp_code`, `from`, `to` (기본 최근 30일) | 접수번호, 보고서명, 접수일, 제출인 |
| `get_disclosure` | `rcept_no`, `offset` (기본 0), `max_chars` (기본 20000) | 본문(`{rcept_no}.xml`)의 `offset`부터 `max_chars`만큼의 텍스트, 전체 길이, 다음 `offset`(끝이면 없음), 첨부 문서 이름 목록, DART 원문 링크 |

## 오류 처리

- `DART_API_KEY`가 없으면 시작할 때 메시지를 남기고 종료한다.
- DART 응답 `status`가 `000`이 아니면 `status`와 `message`를 그대로 도구 오류(`isError`)로 돌려줘서 Claude가 이유를 설명하게 한다. 코드별 분기는 두지 않는다.
- 회사 목록 캐시는 `.cache/` 파일이 없을 때만 받는다. 갱신은 파일을 지우면 된다.

## 실제 호출로 확인한 사실 (2026-11-26)

1. **회사 목록** `corpCode.xml`: zip 3.6MB, 안에 `CORPCODE.xml` 하나(30MB). `<list>` 120,076개, 그중 종목코드가 있는 상장사 4,021개. 비상장사의 `stock_code`는 빈 문자열이 아니라 공백 한 칸이라 trim이 필요하다.
2. **공시 원문** `document.xml`: zip. 본문은 `{rcept_no}.xml`이고, 첨부는 `{rcept_no}_{코드}.xml`로 같이 온다(사업보고서는 감사보고서, 연결감사보고서 포함 3개). 태그를 걷어 낸 본문 길이는 작은 공시 1,475자, 삼성전자 사업보고서 724,808자(공백 정리와 스타일 제거 전에 잰 값이고, 정리 후에는 786,045자, 2026-11-26 측정). 오류일 때는 zip이 아니라 XML(`<result><status>`)로 온다.
3. **공시 목록** `list.json`: corp_code가 있으면 2020년부터의 긴 기간도 받는다. `page_count`는 1000을 넣어도 100으로 줄어든다. corp_code 없이 30일을 조회하면 시장 전체 19,104건이다.
4. **상태 코드:** `000` 정상, `010` 등록되지 않은 인증키, `013` 조회된 데이터 없음(목록), 접수번호 오류(원문). 그 밖의 코드는 확인하지 못했으므로 코드별로 나누지 않고 DART의 `message`를 그대로 도구 오류에 담는다.

## 알려진 단점

- 사업보고서처럼 긴 본문(약 79만 자)은 Claude가 `offset`을 넘기며 여러 번 읽어야 한다. 목차로 바로 가는 기능은 없다.
- 첨부(감사보고서 등)는 이름만 알려 주고 내용은 읽지 않는다.
- 웹 URL이 없어서 README와 시연 녹화로 보여 준다.

## 완료 기준

- 순수 함수 테스트 통과, `tsc --noEmit` 통과
- Claude Code에 서버를 연결하고 시연 질문으로 도구 3개가 실제로 호출되어 요약이 나온다. 이 장면을 녹화해 README에 넣는다.
- `.env`가 커밋되지 않았음을 `git ls-files`로 확인한다.
