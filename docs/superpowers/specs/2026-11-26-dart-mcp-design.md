# DART 공시 MCP 서버 설계

작성일 2026-11-26.

## 목표

Claude(Claude Code 또는 Claude Desktop)에 "삼성전자 이번 달 중요 공시 요약해 줘"라고 물으면, Claude가 이 서버의 도구로 회사를 찾고, 공시 목록을 보고, 본문을 읽어 요약한다. 요약은 Claude가 하고, 이 서버는 데이터만 준다. LLM API 비용은 0원이다.

## 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 언어, 실행 | TypeScript, Node.js 26 | `.ts`를 빌드 없이 바로 실행한다 |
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
  corpCodes.ts        회사 목록 zip 받기, 파일 캐시, 이름 검색
  parseCorpCodes.ts   회사 목록 XML → 배열 (순수)
  parseDocument.ts    공시 원문 XML → 텍스트, 길이 자르기 (순수)
  tools/
    searchCompany.ts
    listDisclosures.ts
    getDisclosure.ts
test/                 순수 함수 테스트, 실제 응답에서 떼어 낸 샘플
.env.example          DART_API_KEY=
```

## 도구

| 도구 | 입력 | 출력 |
|---|---|---|
| `search_company` | `name` | 후보 최대 10개: corp_code, 회사명, 종목코드. 상장사(종목코드 있음)를 앞에 둔다 |
| `list_disclosures` | `corp_code`, `from`, `to` (기본 최근 30일) | 접수번호, 보고서명, 접수일, 제출인 |
| `get_disclosure` | `rcept_no`, `max_chars` (기본 20000) | 본문 텍스트, `truncated`, 전체 길이, DART 원문 링크 |

## 오류 처리

- `DART_API_KEY`가 없으면 시작할 때 메시지를 남기고 종료한다.
- DART 응답 상태 코드(데이터 없음, 키 오류, 한도 초과 등)는 도구 오류(`isError`)로 돌려줘서 Claude가 이유를 설명하게 한다. 코드 값은 개발 가이드와 실제 호출로 확인한 뒤 넣는다.
- 회사 목록 캐시는 `.cache/` 파일이 없을 때만 받는다. 갱신은 파일을 지우면 된다.

## 구현 첫날 실제 호출로 확인할 것

1. 회사 목록 zip의 크기와 XML 형식
2. 공시 원문 zip 안의 파일 수와 형식, 본문 길이
3. 공시 목록 API의 기간 제한과 페이지 크기
4. 응답 상태 코드 값

## 알려진 단점

- 본문을 앞에서부터 자르므로 뒤쪽 내용이 요약에서 빠질 수 있다. 구간 읽기는 시연에서 실제로 문제가 될 때 추가한다.
- 웹 URL이 없어서 README와 시연 녹화로 보여 준다.

## 완료 기준

- 순수 함수 테스트 통과, `tsc --noEmit` 통과
- Claude Code에 서버를 연결하고 시연 질문으로 도구 3개가 실제로 호출되어 요약이 나온다. 이 장면을 녹화해 README에 넣는다.
- `.env`가 커밋되지 않았음을 `git ls-files`로 확인한다.
