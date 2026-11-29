import type { TraceItem } from '../mappers.ts';

export const ToolTrace = ({ items }: { items: TraceItem[] }) => (
  <section className="trace">
    <h2>
      도구 호출 <span>{items.length}회</span>
    </h2>
    <ol>
      {items.map(({ key, label, detail, error }) => (
        <li key={key}>
          <span>
            <span className="tool">{label}</span>
            {detail}
            {error && <span className="failed"> {error}</span>}
          </span>
        </li>
      ))}
    </ol>
  </section>
);
