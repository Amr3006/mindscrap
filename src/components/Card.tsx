// Masonry card.
import { Img } from './Img';
import { gal } from '../lib/format';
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
  return (
    <article className={`card v${n % 4} tn${tone} ${i.image ? '' : 'text'}`} onClick={onOpen}>
      {i.image && <Img key={i.id + i.image} src={i.image} />}
      <div className="b">
        <h3>{i.title || (i.content || i.url || 'Saving…').slice(0, 60)}</h3>
        {sum !== 'off' && i.summary && <p className={sum === 'clamp' ? 'clamp' : ''}>{i.summary}</p>}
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
