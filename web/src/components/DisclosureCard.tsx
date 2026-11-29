import type { CSSProperties } from 'react';
import type { DisclosureCardView } from '../mappers.ts';

export const DisclosureCard = ({ card, order }: { card: DisclosureCardView; order: number }) => (
  <article className="card" style={{ '--i': order } as CSSProperties}>
    <div className="card-head">
      <h3>{card.title}</h3>
      <time dateTime={card.date}>{card.dateLabel}</time>
    </div>
    <p className="summary">{card.summary}</p>
    {card.highlights.length > 0 && (
      <dl className="figures">
        {card.highlights.map(({ label, value, className, hint }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={className} title={hint}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    )}
    <a className="source" href={card.url} target="_blank" rel="noreferrer">
      DART 원문 보기 ↗
    </a>
  </article>
);
