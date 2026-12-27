import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrefetched } from '../src/llm/prefetchDisclosures.ts';
import { summarize } from '../src/llm/summarize.ts';
import type { GenerateRequest } from '../src/llm/gemini.ts';

const CORP = { corpCode: '00126380', corpName: '삼성전자', stockCode: '005930' };
const LIST = {
  total_count: 1,
  shown: 1,
  items: [{ rcept_no: '20261029000539', report_nm: '자기주식 처분 결정', rcept_dt: '20261029', flr_nm: '삼성전자' }],
};

test('미리 조회한 목록을 첫 요청에 붙이고, 서버가 한 호출도 기록에 남긴다', async () => {
  const requests: GenerateRequest[] = [];
  const result = await summarize(
    '삼성전자 공시',
    async (req) => {
      requests.push(structuredClone(req));
      return { role: 'model', parts: [{ functionCall: { name: 'report_summary', args: { overview: '요약', disclosures: [] } } }] };
    },
    new Date('2026-11-29T00:00:00Z'),
    buildPrefetched(CORP, LIST),
  );

  const [question, hint] = requests[0]!.contents[0]!.parts;
  assert.equal(question!.text, '삼성전자 공시');
  assert.match(hint!.text!, /20261029000539/);
  assert.match(hint!.text!, /회사가 다르거나 확실하지 않으면 무시하고 search_company/);
  assert.deepEqual(result.calls, [
    { name: 'search_company', args: { name: '삼성전자' } },
    { name: 'list_disclosures', args: { corp_code: '00126380' } },
  ]);
});

test('미리 조회한 목록에 있는 숫자는 원문에 없는 숫자로 보지 않는다', async () => {
  const reply = { role: 'model' as const, parts: [{ functionCall: { name: 'report_summary', args: { overview: '접수 20261029000539', disclosures: [] } } }] };
  const run = (prefetched: ReturnType<typeof buildPrefetched> | null) =>
    summarize('질문', async () => reply, new Date('2026-11-29T00:00:00Z'), prefetched);
  assert.deepEqual((await run(null)).unverifiedNumbers, ['20261029000539']);
  assert.deepEqual((await run(buildPrefetched(CORP, LIST))).unverifiedNumbers, []);
});
