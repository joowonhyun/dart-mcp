import type { SummarizeError, SummarizeResponse } from '../../../src/llm/report.ts';

export const postSummarize = async (question: string): Promise<SummarizeResponse> => {
  const res = await fetch('/api/summarize', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ question }),
  });
  const body = (await res.json()) as SummarizeResponse | SummarizeError;
  if ('error' in body) throw new Error(body.error);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return body;
};
