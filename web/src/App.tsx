import { QuestionForm } from './components/QuestionForm.tsx';
import { ResultPanel } from './components/ResultPanel.tsx';
import { ToolTrace } from './components/ToolTrace.tsx';
import { useSummaryPage } from './hooks/useSummaryPage.ts';

export const App = () => {
  const page = useSummaryPage();

  return (
    <>
      <div className="layout">
        <aside className="panel">
          <h1>DART 공시 요약</h1>
          <p className="lead">
            회사 이름으로 최근 공시를 찾아 핵심 수치를 정리합니다. 요약에 나온 숫자는 공시 원문과 자동으로 대조합니다.
          </p>
          <QuestionForm
            question={page.question}
            onQuestionChange={page.setQuestion}
            onSubmit={page.submit}
            onExample={page.runExample}
            isLoading={page.isLoading}
            submitLabel={page.submitLabel}
          />
          {page.traceItems.length > 0 && <ToolTrace items={page.traceItems} />}
        </aside>
        <ResultPanel ref={page.resultRef} result={page.result} />
      </div>
      <footer className="footer">
        <span>데이터 OpenDART</span>
        <span>{page.modelLabel}</span>
      </footer>
    </>
  );
};
