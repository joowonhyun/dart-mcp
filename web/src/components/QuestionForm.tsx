import type { FormEvent } from 'react';
import { EXAMPLE_QUESTIONS } from '../constants.ts';

type Props = {
  question: string;
  onQuestionChange: (question: string) => void;
  onSubmit: (event: FormEvent) => void;
  onExample: (example: string) => void;
  isLoading: boolean;
  submitLabel: string;
};

export const QuestionForm = ({ question, onQuestionChange, onSubmit, onExample, isLoading, submitLabel }: Props) => (
  <>
    <form className="form" onSubmit={onSubmit}>
      <label htmlFor="question">질문</label>
      <textarea
        id="question"
        rows={3}
        required
        value={question}
        onChange={(event) => onQuestionChange(event.target.value)}
      />
      <button id="submit" type="submit" disabled={isLoading}>
        {submitLabel}
      </button>
    </form>
    <div className="examples" aria-label="예시 질문">
      {EXAMPLE_QUESTIONS.map((example) => (
        <button key={example} type="button" className="example" disabled={isLoading} onClick={() => onExample(example)}>
          {example}
        </button>
      ))}
    </div>
  </>
);
