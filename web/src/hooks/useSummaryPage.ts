import { useState, type FormEvent } from 'react';
import { DEFAULT_QUESTION } from '../constants.ts';
import {
  formatLoadingNote,
  formatModelLabel,
  formatSubmitLabel,
  toCheckView,
  toDisclosureCards,
  toTraceItems,
  type CheckView,
  type DisclosureCardView,
} from '../mappers.ts';
import { useElapsedSeconds } from './useElapsedSeconds.ts';
import { useRevealOnChange } from './useRevealOnChange.ts';
import { useSummarize, type SummarizeState } from './useSummarize.ts';

export type ResultView =
  | { kind: 'empty' }
  | { kind: 'loading'; note: string }
  | { kind: 'error'; message: string }
  | { kind: 'report'; overview: string; check: CheckView | null; cards: DisclosureCardView[] };

const resolveResultView = (state: SummarizeState, elapsedSeconds: number): ResultView => {
  if (state.status === 'idle') return { kind: 'empty' };
  if (state.status === 'loading') return { kind: 'loading', note: formatLoadingNote(elapsedSeconds) };
  if (state.status === 'error') return { kind: 'error', message: state.message };
  const { report, unverifiedNumbers } = state.data;
  return {
    kind: 'report',
    overview: report.overview,
    check: toCheckView(report, unverifiedNumbers),
    cards: toDisclosureCards(report, unverifiedNumbers),
  };
};

export const useSummaryPage = () => {
  const [question, setQuestion] = useState(DEFAULT_QUESTION);
  const { state, summarize } = useSummarize();
  const elapsedSeconds = useElapsedSeconds(state.status === 'loading' ? state.startedAt : null);
  const resultRef = useRevealOnChange<HTMLElement>(state.status);
  const isLoading = state.status === 'loading';
  const data = state.status === 'success' ? state.data : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim()) summarize(question);
  };

  const runExample = (example: string) => {
    setQuestion(example);
    summarize(example);
  };

  return {
    question,
    setQuestion,
    submit,
    runExample,
    isLoading,
    submitLabel: formatSubmitLabel(isLoading),
    result: resolveResultView(state, elapsedSeconds),
    traceItems: data ? toTraceItems(data.calls) : [],
    modelLabel: formatModelLabel(data?.model ?? null),
    resultRef,
  };
};
