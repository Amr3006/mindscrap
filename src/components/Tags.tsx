// Tag chips with inline editor.
import { useState } from 'react';

export function Tags({
  tags,
  onTag,
  onSave,
}: {
  tags: string;
  onTag: (t: string) => void;
  onSave: (v: string) => void;
}) {
  const list = tags.split(',').filter(Boolean);
  const [ed, setEd] = useState(false);
  const [sel, setSel] = useState(-1);
  const [v, setV] = useState('');
  const clean = (s: string) => s.trim().toLowerCase().replace(/[,#]/g, ' ').replace(/\s+/g, ' ').trim();
  const commit = (arr: string[]) => onSave([...new Set(arr.map(clean).filter(Boolean))].join(','));
  const addNew = () => {
    if (clean(v)) {
      commit([...list, v]);
      setV('');
    }
  };
  return (
    <div className="tagsec">
      <div className="fh">
        <label>Tags</label>
        {ed ? (
          <button
            className="donebtn"
            onClick={() => {
              addNew();
              setSel(-1);
              setEd(false);
            }}
          >
            Done
          </button>
        ) : (
          <button className="pen" onClick={() => setEd(true)} aria-label="Edit tags">
            <svg
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
            </svg>
          </button>
        )}
      </div>
      <div className="tgs">
        {!ed &&
          list.map((t) => (
            <a key={t} className="tg" onClick={() => onTag(t)}>
              #{t}
            </a>
          ))}
        {!ed && !list.length && <small className="hint">No tags yet. Tap the pencil to add some.</small>}
        {ed &&
          list.map((t, i) =>
            sel === i ? (
              <input
                key={t + i}
                autoFocus
                className="tgin"
                defaultValue={t}
                onBlur={(e) => {
                  commit(list.map((x, j) => (j === i ? e.target.value : x)));
                  setSel(-1);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
              />
            ) : (
              <span key={t} className="tg ed">
                <a onClick={() => setSel(i)}>#{t}</a>
                <button onClick={() => commit(list.filter((_, j) => j !== i))} aria-label={'Remove ' + t}>
                  ✕
                </button>
              </span>
            ),
          )}
        {ed && (
          <input
            className="tgin"
            placeholder="+ add tag"
            value={v}
            onChange={(e) => setV(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addNew();
              }
            }}
          />
        )}
      </div>
      {ed && <small className="hint">Tap a tag to rename it, ✕ to remove it.</small>}
    </div>
  );
}
