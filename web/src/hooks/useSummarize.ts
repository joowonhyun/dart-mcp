import { useCallback, useState } from 'react';
import type { SummarizeResponse } from '../../../src/llm/report.ts';
import { postSummarize } from '../api/postSummarize.ts';

export type SummarizeState =
  | { status: 'idle' }
  | { status: 'loading'; startedAt: number }
  | { status: 'success'; data: SummarizeResponse }
  | { status: 'error'; message: string };

export const useSummarize = () => {
  const [state, setState] = useState<SummarizeState>({ status: 'idle' });

  const summarize = useCallback(async (question: string) => {
    setState({ status: 'loading', startedAt: Date.now() });
    try {
      setState({ status: 'success', data: await postSummarize(question) });
    } catch (e) {
      setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  return { state, summarize };
};
