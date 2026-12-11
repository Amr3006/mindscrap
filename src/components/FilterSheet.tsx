// Filter sheet (sort, type, platform, topics, format, status, date).
import { Fragment, type Dispatch, type SetStateAction } from 'react';
import { Chip, G } from './ui';
import { cap } from '../lib/format';
import { back } from '../lib/nav';
import type { F, Fac, Item, ListKey, Tp } from '../model';
import { F0 } from '../model';

export type Props = {
  f: F;
  setF: Dispatch<SetStateAction<F>>;
  sort: string;
  setSort: (s: string) => void;
  tog: (k: ListKey, v: string) => void;
  fac: Fac;
  allRows: { t: Tp; d: number }[];
  statusLab: Record<string, string>;
  shown: Item[];
  end: boolean;
};
export function FilterSheet({ f, setF, sort, setSort, tog, fac, allRows, statusLab, shown, end }: Props) {
  return (
    <div className="sheet" onClick={back}>
      <div className="panel fs" onClick={(e) => e.stopPropagation()}>
        <div className="fhead">
          <h2>Filters</h2>
          <button className="x" onClick={back} aria-label="Close">
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="fbody">
          <G title="Sort by">
            {[
              ['new', 'Newest'],
              ['old', 'Oldest'],
              ['az', 'A → Z'],
              ['za', 'Z → A'],
            ].map(([k, l]) => (
              <Chip key={k} on={sort === k} onClick={() => setSort(k)}>
                {l}
              </Chip>
            ))}
          </G>
          <G title="Content type">
            {['link', 'note', 'image', 'pdf', 'code'].map((k) => (
              <Chip key={k} on={f.kinds.includes(k)} onClick={() => tog('kinds', k)}>
                {cap(k)}
              </Chip>
            ))}
          </G>
          {fac.platforms.length > 0 && (
            <G title="Platform">
              {fac.platforms.map((p) => (
                <Chip key={p.id} on={f.platforms.includes(p.id)} onClick={() => tog('platforms', p.id)}>
                  {p.label} <em>{p.n}</em>
                </Chip>
              ))}
            </G>
          )}
          {allRows.length > 0 && (
            <G
              title="Topics"
              right={
                <div className="seg2">
                  <button
                    className={f.tmode === 'or' ? 'on' : ''}
                    onClick={() => setF((x) => ({ ...x, tmode: 'or' }))}
                  >
                    Any
                  </button>
                  <button
                    className={f.tmode === 'and' ? 'on' : ''}
                    onClick={() => setF((x) => ({ ...x, tmode: 'and' }))}
                  >
                    All
                  </button>
                </div>
              }
            >
              {allRows.map(({ t, d }, i) => (
                <Fragment key={t.id}>
                  {d === 0 && i > 0 && <span className="brk" />}
                  <Chip sub={d > 0} on={f.topics.includes(t.id)} onClick={() => tog('topics', t.id)}>
                    {d > 0 ? '› ' : ''}
                    {t.name} <em>{t.n}</em>
                  </Chip>
                </Fragment>
              ))}
            </G>
          )}
          {fac.formats.length > 0 && (
            <G title="Media format">
              {fac.formats.map((p) => (
                <Chip key={p.id} on={f.formats.includes(p.id)} onClick={() => tog('formats', p.id)}>
                  {cap(p.id)} <em>{p.n}</em>
                </Chip>
              ))}
            </G>
          )}
          <G title="Status">
            {Object.keys(statusLab).map((k) => (
              <Chip key={k} on={f.status.includes(k)} onClick={() => tog('status', k)}>
                {statusLab[k]}
              </Chip>
            ))}
          </G>
          <G title="Date added">
            {[
              ['', 'Any time'],
              ['today', 'Today'],
              ['week', 'This week'],
              ['month', 'This month'],
              ['custom', 'Custom'],
            ].map(([k, l]) => (
              <Chip key={k} on={f.date === k} onClick={() => setF((x) => ({ ...x, date: k }))}>
                {l}
              </Chip>
            ))}
            {f.date === 'custom' && (
              <div className="dates">
                <input
                  type="date"
                  value={f.from}
                  onChange={(e) => setF((x) => ({ ...x, from: e.target.value }))}
                />
                <span>to</span>
                <input
                  type="date"
                  value={f.to}
                  onChange={(e) => setF((x) => ({ ...x, to: e.target.value }))}
                />
              </div>
            )}
          </G>
          <p className="hint">
            Within a group, any selected option matches (OR). Between groups, all must match (AND). Topics:
            choose Any or All. Status flags combine with AND.
          </p>
        </div>
        <div className="frow">
          <button className="clr" onClick={() => setF(F0)}>
            Clear all
          </button>
          <button className="done" onClick={back}>
            Show {shown.length}
            {end ? '' : '+'} item{shown.length === 1 && end ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
