import { summarize } from './llm/summarize.ts';
import { createGemini } from './llm/gemini.ts';
import { prefetchDisclosures } from './llm/prefetchDisclosures.ts';
import type { SummarizeError, SummarizeResponse } from './llm/report.ts';

export const MAX_BODY = 4096;

type Reply = { status: number; data: SummarizeResponse | SummarizeError };

const parseQuestion = (body: string): string => {
  if (body.length > MAX_BODY) throw new Error('요청이 너무 깁니다.');
  const question = (JSON.parse(body) as { question?: unknown }).question;
  if (typeof question !== 'string' || !question.trim()) throw new Error('질문을 입력하세요.');
  return question.trim();
};

const toMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export const handleSummarize = async (body: string): Promise<Reply> => {
  let question: string;
  try {
    question = parseQuestion(body);
  } catch (e) {
    return { status: 400, data: { error: toMessage(e) } };
  }
  try {
    const gemini = createGemini();
    const result = await summarize(question, gemini.generate, new Date(), await prefetchDisclosures(question));
    return { status: 200, data: { ...result, model: gemini.readModel() } };
  } catch (e) {
    return { status: 502, data: { error: toMessage(e) } };
  }
};
