import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_STEPS, summarize } from '../src/llm/summarize.ts';
import type { Content, GenerateRequest } from '../src/llm/gemini.ts';

const NOW = new Date('2026-11-29T00:00:00Z');
// 네트워크를 타지 않도록 없는 도구 이름으로 호출하게 한다.
const callUnknownTool: Content = {
  role: 'model',
  parts: [{ functionCall: { id: 'c1', name: 'no_such_tool', args: { a: 1 } }, thoughtSignature: 'sig' }],
};
const REPORT = {
  overview: '공시 1건입니다.',
  disclosures: [
    {
      rcept_no: '20261029000539',
      title: '자기주식 처분 결정',
      date: '2026-10-29',
      summary: '임직원 인센티브용 처분',
      highlights: [{ label: '처분예정금액', value: '9,999원' }],
    },
  ],
};
const submitReport = (args: unknown): Content => ({
  role: 'model',
  parts: [{ functionCall: { id: 'r1', name: 'report_summary', args: args as Record<string, unknown> } }],
});

test('도구 호출 뒤 report_summary가 오면 멈추고, 모델 응답과 함수 결과를 이어 보낸다', async () => {
  const requests: GenerateRequest[] = [];
  // 9,999가 원문 대조에 걸려 한 번 돌아오므로 같은 답을 두 번 낸다.
  const replies = [callUnknownTool, submitReport(REPORT), submitReport(REPORT)];
  const result = await summarize('질문', async (req) => {
    requests.push(structuredClone(req));
    return replies[requests.length - 1]!;
  }, NOW);

  assert.equal(result.report.overview, '공시 1건입니다.');
  assert.equal(result.report.disclosures[0]!.url, 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261029000539');
  assert.deepEqual(result.calls, [{ name: 'no_such_tool', args: { a: 1 }, error: '없는 도구: no_such_tool' }]);
  // 9,999는 어떤 도구 결과에도 없다. 접수번호와 날짜는 검사 대상이 아니다.
  assert.deepEqual(result.unverifiedNumbers, ['9,999']);
  assert.deepEqual(result.unmatchedHighlights, [{ rcept_no: '20261029000539', label: '처분예정금액', value: '9,999원' }]);
  assert.equal(requests[0]!.toolConfig?.functionCallingConfig.mode, 'ANY');
  const [, modelTurn, toolTurn] = requests[1]!.contents;
  assert.deepEqual(modelTurn, callUnknownTool); // thoughtSignature까지 그대로
  assert.deepEqual(toolTurn, {
    role: 'user',
    parts: [{ functionResponse: { id: 'c1', name: 'no_such_tool', response: { result: { error: '없는 도구입니다: no_such_tool' } } } }],
  });
});

test('report_summary 인자가 스키마에 안 맞으면 오류를 돌려주고 다시 받는다', async () => {
  const requests: GenerateRequest[] = [];
  const replies = [submitReport({ overview: '', disclosures: [] }), submitReport(REPORT), submitReport(REPORT)];
  const result = await summarize('질문', async (req) => {
    requests.push(structuredClone(req));
    return replies[requests.length - 1]!;
  }, NOW);

  assert.equal(result.report.overview, '공시 1건입니다.');
  const toolTurn = requests[1]!.contents[2]!;
  const response = toolTurn.parts[0]!.functionResponse as { name: string; response: { error: string } };
  assert.equal(response.name, 'report_summary');
  assert.match(response.response.error, /overview/);
});

const buildReport = (highlights: { label: string; value: string }[]) => ({
  ...REPORT,
  disclosures: [{ ...REPORT.disclosures[0]!, highlights }],
});
const FIXED = buildReport([{ label: '처분목적', value: '임직원 지급' }]);

const runReplies = async (replies: (Content | Error)[]) => {
  const requests: GenerateRequest[] = [];
  const result = await summarize('질문', async (req) => {
    requests.push(structuredClone(req));
    const reply = replies[requests.length - 1]!;
    if (reply instanceof Error) throw reply;
    return reply;
  }, NOW);
  return { result, requests };
};

test('원문 대조에 걸리면 걸린 값을 알려 주며 돌려보내고, 고친 답을 쓴다', async () => {
  const { result, requests } = await runReplies([submitReport(REPORT), submitReport(FIXED)]);
  assert.equal(requests.length, 2);
  const { response } = requests[1]!.contents[2]!.parts[0]!.functionResponse as { response: { error: string } };
  assert.match(response.error, /"처분예정금액" = "9,999원"/);
  assert.deepEqual(result.report.disclosures[0]!.highlights, FIXED.disclosures[0]!.highlights);
  assert.deepEqual(result.unmatchedHighlights, []);
});

test('걸리지 않으면 돌려보내지 않는다', async () => {
  assert.equal((await runReplies([submitReport(FIXED)])).requests.length, 1);
});

test('걸린 항목을 지운 답은 받지 않고 첫 답을 경고와 함께 쓴다', async () => {
  const { result } = await runReplies([submitReport(REPORT), submitReport(buildReport([]))]);
  assert.deepEqual(result.unverifiedNumbers, ['9,999']);
});

test('재확인 요청이 실패하면 첫 답을 경고와 함께 쓴다', async () => {
  const { result } = await runReplies([submitReport(REPORT), new Error('Gemini 429')]);
  assert.deepEqual(result.unverifiedNumbers, ['9,999']);
});

test('도구 선언은 MCP 도구 3개와 report_summary이고 $schema를 뺀다', async () => {
  let declarations: { name: string; parametersJsonSchema: Record<string, unknown> }[] = [];
  await summarize('질문', async (req) => {
    declarations = req.tools![0]!.functionDeclarations as typeof declarations;
    return submitReport(REPORT);
  }, NOW);
  assert.deepEqual(declarations.map(({ name }) => name), ['search_company', 'list_disclosures', 'get_disclosure', 'report_summary']);
  assert.ok(declarations.every(({ parametersJsonSchema }) => !('$schema' in parametersJsonSchema)));
});

test(`모델이 계속 도구만 부르면 ${MAX_STEPS}단계에서 멈춘다`, async () => {
  let count = 0;
  await assert.rejects(
    summarize('질문', async () => {
      count++;
      return callUnknownTool;
    }, NOW),
    /단계를 넘어 멈췄습니다/,
  );
  assert.equal(count, MAX_STEPS);
});
