import type { SummarizeResponse, ToolCallLog } from '../../src/llm/report.ts';
import { TOOL_LABELS } from './constants.ts';

export type TraceItem = { key: string; label: string; detail: string; error: string | null };
export type HighlightView = { label: string; value: string; className?: string; hint?: string };
export type DisclosureCardView = {
  key: string;
  title: string;
  date: string;
  dateLabel: string;
  summary: string;
  url: string;
  highlights: HighlightView[];
};
export type CheckView = { tone: 'ok' | 'warn'; title: string; message: string };

const isToolName = (name: string): name is keyof typeof TOOL_LABELS => Object.hasOwn(TOOL_LABELS, name);

const formatYmd = (ymd: string): string => `${ymd.slice(0, 4)}.${ymd.slice(4, 6)}.${ymd.slice(6, 8)}`;

const formatCallDetail = ({ name, args }: ToolCallLog): string => {
  if (name === 'search_company') return String(args.name);
  if (name === 'list_disclosures') {
    return typeof args.from === 'string' && typeof args.to === 'string'
      ? `${formatYmd(args.from)} ~ ${formatYmd(args.to)}`
      : '최근 30일';
  }
  if (name === 'get_disclosure') return String(args.rcept_no);
  return JSON.stringify(args);
};

export const toTraceItems = (calls: ToolCallLog[]): TraceItem[] =>
  calls.map((call, index) => ({
    key: `${index}-${call.name}`,
    label: isToolName(call.name) ? TOOL_LABELS[call.name] : call.name,
    detail: formatCallDetail(call),
    error: call.error ? `오류: ${call.error}` : null,
  }));

type CheckedReport = Pick<SummarizeResponse, 'report' | 'unverifiedNumbers' | 'unmatchedHighlights'>;

export const toDisclosureCards = ({ report, unverifiedNumbers, unmatchedHighlights }: CheckedReport): DisclosureCardView[] =>
  report.disclosures.map((d) => ({
    key: d.rcept_no,
    title: d.title,
    date: d.date,
    dateLabel: d.date.replaceAll('-', '.'),
    summary: d.summary,
    url: d.url,
    highlights: d.highlights.map(({ label, value }) => {
      const isUnmatched = unmatchedHighlights.some((u) => u.rcept_no === d.rcept_no && u.label === label && u.value === value);
      return toHighlightView(label, value, resolveHint(value, unverifiedNumbers, isUnmatched));
    }),
  }));

const UNVERIFIED_HINT = '원문에서 찾지 못한 숫자가 있습니다';
const UNMATCHED_HINT = '원문에서 이 항목의 값인지 확인하지 못했습니다';

const resolveHint = (value: string, unverifiedNumbers: string[], isUnmatched: boolean): string | null => {
  if (unverifiedNumbers.some((number) => value.includes(number))) return UNVERIFIED_HINT;
  return isUnmatched ? UNMATCHED_HINT : null;
};

const toHighlightView = (label: string, value: string, hint: string | null): HighlightView =>
  hint ? { label, value, className: 'unverified', hint } : { label, value };

export const toCheckView = ({ report, unverifiedNumbers, unmatchedHighlights }: CheckedReport): CheckView | null => {
  if (report.disclosures.length === 0) return null;
  if (unverifiedNumbers.length === 0 && unmatchedHighlights.length === 0) {
    return { tone: 'ok', title: '원문 대조 통과', message: '요약의 숫자를 공시 원문에서 찾았고, 핵심 수치는 항목명도 맞춰 봤습니다.' };
  }
  const problems = [
    ...(unverifiedNumbers.length > 0 ? [`원문에서 찾지 못한 숫자: ${unverifiedNumbers.join(', ')}.`] : []),
    ...(unmatchedHighlights.length > 0
      ? [`항목명과 짝을 확인하지 못한 값: ${unmatchedHighlights.map(({ label, value }) => `${label} ${value}`).join(', ')}.`]
      : []),
  ];
  return {
    tone: 'warn',
    title: '원문 확인 필요',
    message: `${problems.join(' ')} 아래에 표시한 값은 원문 링크에서 확인하세요.`,
  };
};

export const formatLoadingNote = (seconds: number): string => `공시를 찾아 읽는 중입니다 (${seconds}초)`;

export const formatSubmitLabel = (isLoading: boolean): string => (isLoading ? '요약 중' : '요약하기');

export const formatModelLabel = (model: string | null): string => (model ? `모델 ${model}` : '');
