import type { SummaryResult } from './report.ts';

const countProblems = ({ unverifiedNumbers, unmatchedHighlights }: SummaryResult): number =>
  unverifiedNumbers.length + unmatchedHighlights.length;

const countHighlights = ({ report }: SummaryResult): number =>
  report.disclosures.reduce((sum, { highlights }) => sum + highlights.length, 0);

// 원문 대조에서 걸린 값을 모델에게 돌려보낼 문장. 고칠 것이 없으면 null이다.
export const formatReviewRequest = (result: SummaryResult): string | null => {
  if (result.report.disclosures.length === 0 || countProblems(result) === 0) return null;
  return [
    '원문 대조에서 아래 값을 확인하지 못했다. 이미 읽은 공시 본문에서 다시 찾아 고친 뒤 전체 요약을 다시 제출한다.',
    ...result.unverifiedNumbers.map((number) => `- ${number}: 원문에 없는 숫자다. 원문 표기 그대로 옮긴다.`),
    ...result.unmatchedHighlights.map(
      ({ rcept_no, label, value }) => `- 공시 ${rcept_no}의 "${label}" = "${value}": 원문에서 이 항목의 값이 아니거나 항목 이름이 원문과 다르다.`,
    ),
    '값이 틀렸으면 값을 고치고, 값이 맞으면 항목 이름을 원문 표의 행과 열 이름 그대로 쓴다. 항목을 빼지 않고, 걸리지 않은 값은 바꾸지 않는다.',
  ].join('\n');
};

// 걸린 항목을 지워서 경고만 없앤 답은 고친 것이 아니므로 받지 않는다.
export const resolveBetterResult = (draft: SummaryResult, revised: SummaryResult): SummaryResult => {
  const isKept = countHighlights(revised) >= countHighlights(draft);
  return isKept && countProblems(revised) < countProblems(draft) ? revised : draft;
};
