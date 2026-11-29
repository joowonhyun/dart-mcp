import type { Ref } from 'react';
import type { ResultView } from '../hooks/useSummaryPage.ts';
import { DisclosureCard } from './DisclosureCard.tsx';

const SKELETON_COUNT = 2;

const EmptyState = () => (
  <div className="empty">
    <p className="empty-title">아직 요약한 공시가 없습니다</p>
    <p>왼쪽에 질문을 넣거나 예시를 고르세요. 공시 목록을 훑고, 중요한 공시의 본문을 읽은 뒤 핵심 수치를 뽑습니다.</p>
  </div>
);

const LoadingState = ({ note }: { note: string }) => (
  <>
    <p className="loading-note">{note}</p>
    {Array.from({ length: SKELETON_COUNT }, (_, i) => (
      <div key={i} className="skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    ))}
  </>
);

const ErrorState = ({ message }: { message: string }) => (
  <div className="error" role="alert">
    <p className="error-title">요약하지 못했습니다</p>
    <p>{message}</p>
  </div>
);

export const ResultPanel = ({ result, ref }: { result: ResultView; ref: Ref<HTMLElement> }) => (
  <main ref={ref} className="result" aria-live="polite">
    {result.kind === 'empty' && <EmptyState />}
    {result.kind === 'loading' && <LoadingState note={result.note} />}
    {result.kind === 'error' && <ErrorState message={result.message} />}
    {result.kind === 'report' && (
      <>
        <p className="overview">{result.overview}</p>
        {result.check && (
          <p className={`check ${result.check.tone}`}>
            <strong>{result.check.title}</strong> {result.check.message}
          </p>
        )}
        {result.cards.map((card, i) => (
          <DisclosureCard key={card.key} card={card} order={i + 2} />
        ))}
      </>
    )}
  </main>
);
