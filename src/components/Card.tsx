// Masonry card.
import { useRef } from 'react';
import { useReveal } from '../hooks/useReveal';
import { Img } from './Img';
import { cap, gal } from '../lib/format';
import type { Item } from '../model';

export type Props = {
  i: Item;
  n: number;
  tone: number;
  sum: string;
  plab: (id: string | null) => string;
  onOpen: () => void;
};
export function Card({ i, n, tone, sum, plab, onOpen }: Props) {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  return (
    <article ref={ref} className={`card v${n % 4} tn${tone} ${i.image ? '' : 'text'}`} onClick={onOpen}>
      {i.image && (
        <Img
          key={i.id + i.image}
          src={i.kind === 'image' && i.file ? `/api/file/${i.id}/card.jpg` : i.image}
          full={i.image}
          id={i.id}
          file={i.kind === 'image' ? i.file : null}
        />
      )}
      <span className="arw" aria-hidden="true">↗</span>
      <div className="b">
        <span className={`eb b${(i.category || i.kind).length % 5}`}>{cap(i.category || i.kind)}</span>
        <h3>{i.title || (i.content || i.url || 'Saving…').slice(0, 60)}</h3>
        {sum !== 'off' && i.summary && <p className={sum === 'clamp' ? 'clamp' : sum === 'c1' || sum === 'c3' ? 'clamp ' + sum : ''}>{i.summary}</p>}
        {i.tags && (
          <div className="ctags">
            {i.tags
              .split(',')
              .filter(Boolean)
              .slice(0, 8)
              .map((t) => (
                <span key={t}>#{t}</span>
              ))}
          </div>
        )}
        <small>
          {i.status === 'pending'
            ? 'analysing…'
            : i.status === 'failed'
              ? 'will retry…'
              : [
                  i.kind === 'pdf' ? 'PDF' : '',
                  gal(i).length > 1 ? gal(i).length + ' photos' : '',
                  i.platform && i.platform !== 'web' ? plab(i.platform) : '',
                  ...i.topics.slice(0, 2).map((t) => t.name),
                ]
                  .filter(Boolean)
                  .join(' · ')}
          {i.fav ? ' ♥' : ''}
        </small>
      </div>
    </article>
  );
}
