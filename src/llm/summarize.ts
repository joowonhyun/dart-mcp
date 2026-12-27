import { z } from 'zod';
import { generateContent, type Content, type Generate, type Part } from './gemini.ts';
import { findUnmatchedHighlights, type DisclosureText } from './findUnmatchedHighlights.ts';
import { findUnverifiedNumbers } from './findUnverifiedNumbers.ts';
import type { Prefetched } from './prefetchDisclosures.ts';
import {
  REPORT_DECLARATION,
  REPORT_TOOL,
  reportSchema,
  toReportView,
  type Report,
  type SummaryResult,
  type ToolCallLog,
} from './report.ts';
import { formatReviewRequest, resolveBetterResult } from './reviewReport.ts';
import { SEARCH_COMPANY_DESCRIPTION, searchCompany, searchCompanyInput } from '../tools/searchCompany.ts';
import { LIST_DISCLOSURES_DESCRIPTION, listDisclosures, listDisclosuresInput } from '../tools/listDisclosures.ts';
import { GET_DISCLOSURE_DESCRIPTION, getDisclosure, getDisclosureInput } from '../tools/getDisclosure.ts';

export const MAX_STEPS = 8;
// Gemini 무료 등급의 분당 토큰 한도 때문에 MCP 기본값(20,000자)보다 줄여 8,000자씩만 준다.
const LLM_MAX_CHARS = 8000;

const searchArgs = z.object(searchCompanyInput);
const listArgs = z.object(listDisclosuresInput);
const getArgs = z.object(getDisclosureInput);

const TOOLS = {
  search_company: {
    description: SEARCH_COMPANY_DESCRIPTION,
    schema: searchArgs,
    run: (args: unknown) => searchCompany(searchArgs.parse(args)),
  },
  list_disclosures: {
    description: LIST_DISCLOSURES_DESCRIPTION,
    schema: listArgs,
    run: (args: unknown) => listDisclosures(listArgs.parse(args)),
  },
  get_disclosure: {
    description: GET_DISCLOSURE_DESCRIPTION,
    schema: getArgs,
    run: (args: unknown) => {
      const parsed = getArgs.parse(args);
      return getDisclosure({ ...parsed, max_chars: Math.min(parsed.max_chars, LLM_MAX_CHARS) });
    },
  },
};

const FUNCTION_DECLARATIONS = [
  ...Object.entries(TOOLS).map(([name, { description, schema }]) => {
    const { $schema, ...parametersJsonSchema } = z.toJSONSchema(schema, { io: 'input' });
    return { name, description, parametersJsonSchema };
  }),
  REPORT_DECLARATION,
];

const buildSystemInstruction = (now: Date): string =>
  [
    `오늘은 ${now.toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}(한국 시간)이다.`,
    '너는 DART 공시를 요약하는 도우미다. 도구로 확인한 내용만 쓰고, 수치는 공시 본문에 있는 그대로 옮긴다.',
    '숫자의 단위를 바꾸거나 다시 계산하지 않는다. 표에서 가져온 숫자는 표의 단위(예: 억원)를 그대로 붙인다.',
    // 예시까지 붙인 긴 지시문은 호출마다 약 5초를 더했다(2026-12-27, 9번 측정). 늘리면 시간을 다시 잰다.
    '회사 이름이 여러 회사에 해당하면 고르지 말고 overview에서 되묻는다.',
    `확인이 끝나면 ${REPORT_TOOL}로 결과를 제출한다. 도구가 오류를 주면 그 이유를 overview에 쓴다. 한국어로 쓴다.`,
  ].join('\n');


const runTool = async (name: string, args: Record<string, unknown>): Promise<{ result: unknown; error?: string }> => {
  const tool = TOOLS[name as keyof typeof TOOLS];
  if (!tool) return { result: { error: `없는 도구입니다: ${name}` }, error: `없는 도구: ${name}` };
  try {
    return { result: await tool.run(args) };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { result: { error: message }, error: message };
  }
};

const toReadableText = ({ overview, disclosures }: Report): string =>
  [overview, ...disclosures.flatMap(({ summary, highlights }) => [summary, ...highlights.map(({ value }) => value)])].join('\n');

const disclosureResultSchema = z.object({ text: z.string() });

// 오류로 끝난 호출과 다른 도구의 결과는 본문이 아니므로 null이다.
const parseDisclosureText = (name: string, args: Record<string, unknown>, result: unknown): DisclosureText | null => {
  if (name !== 'get_disclosure' || typeof args.rcept_no !== 'string') return null;
  const parsed = disclosureResultSchema.safeParse(result);
  return parsed.success ? { rcept_no: args.rcept_no, text: parsed.data.text } : null;
};

const toResult = (report: Report, calls: ToolCallLog[], sources: string[], texts: DisclosureText[]): SummaryResult => ({
  report: toReportView(report),
  calls,
  unverifiedNumbers: findUnverifiedNumbers(toReadableText(report), sources),
  unmatchedHighlights: findUnmatchedHighlights(report.disclosures, texts),
});

export const summarize = async (
  question: string,
  generate: Generate = generateContent,
  now: Date = new Date(),
  prefetched: Prefetched | null = null,
): Promise<SummaryResult> => {
  const sources: string[] = prefetched ? [question, prefetched.hint] : [question];
  const contents: Content[] = [{ role: 'user', parts: sources.map((text) => ({ text })) }];
  const calls: ToolCallLog[] = [...(prefetched?.calls ?? [])];
  const texts: DisclosureText[] = [];

  // 원문 대조에 걸려 한 번 돌려보낸 답. 다시 받지 못하면 이 답을 경고와 함께 보여 준다.
  let draft: SummaryResult | null = null;

  for (let step = 0; step < MAX_STEPS; step++) {
    let reply: Content;
    try {
      reply = await generate({
        contents,
        systemInstruction: { parts: [{ text: buildSystemInstruction(now) }] },
        tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
        // 줄글로 끝내지 않고 반드시 report_summary로 구조화된 답을 내게 한다.
        toolConfig: { functionCallingConfig: { mode: 'ANY' } },
      });
    } catch (e) {
      if (!draft) throw e;
      console.error('재확인 요청 실패, 첫 답을 보여 준다:', e);
      return draft;
    }
    // thoughtSignature를 잃지 않도록 모델 응답을 그대로 이어 붙인다.
    contents.push(reply);

    const functionCalls = reply.parts.flatMap(({ functionCall }) => (functionCall ? [functionCall] : []));
    if (functionCalls.length === 0) {
      if (draft) return draft;
      const text = reply.parts.map(({ text }) => text ?? '').join('').trim();
      return toResult({ overview: text || '답을 만들지 못했습니다.', disclosures: [] }, calls, sources, texts);
    }

    const responses: Part[] = [];
    for (const { id, name, args = {} } of functionCalls) {
      const callId = id ? { id } : {};
      if (name === REPORT_TOOL) {
        const parsed = reportSchema.safeParse(args);
        if (!parsed.success) {
          responses.push({ functionResponse: { ...callId, name, response: { error: z.prettifyError(parsed.error) } } });
          continue;
        }
        const result = toResult(parsed.data, calls, sources, texts);
        if (draft) return resolveBetterResult(draft, result);
        const reviewRequest = formatReviewRequest(result);
        if (!reviewRequest) return result;
        draft = result;
        responses.push({ functionResponse: { ...callId, name, response: { error: reviewRequest } } });
        continue;
      }
      const { result, error } = await runTool(name, args);
      calls.push({ name, args, ...(error ? { error } : {}) });
      sources.push(JSON.stringify(result));
      const text = parseDisclosureText(name, args, result);
      if (text) texts.push(text);
      responses.push({ functionResponse: { ...callId, name, response: { result } } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  if (draft) return draft;
  throw new Error(`도구 호출이 ${MAX_STEPS}단계를 넘어 멈췄습니다. 질문을 좁혀 다시 물어 주세요.`);
};
