// Item detail sheet.
import { Img } from './Img';
import { Sheet } from './Sheet';
import { Tags } from './Tags';
import { api } from '../lib/api';
import { openFile, saveImages } from '../lib/files';
import { cap, gal } from '../lib/format';
import { back } from '../lib/nav';
import type { Item, ListKey, Tp } from '../model';

export type Props = {
  open: Item;
  tps: Tp[];
  plab: (id: string | null) => string;
  patch: (i: Item, d: any) => Promise<void>;
  apply: (k: ListKey, v: string) => void;
  pathOf: (id: string) => string;
  reanalyze: (i: Item) => void;
  onTag: (t: string) => void;
  onDeleted: (id: string) => void;
};
export function ItemSheet({ open, tps, plab, patch, apply, pathOf, reanalyze, onTag, onDeleted }: Props) {
  return (
    <Sheet>
      {gal(open).length > 1 ? (
        <div className="gal">
          {gal(open).map((m) => (
            <img key={m.key} src={'/api/file/' + m.key} loading="lazy" alt="" />
          ))}
        </div>
      ) : (
        open.image && <Img key={open.id + open.image} src={open.image} />
      )}
      <input
        className="t"
        key={open.id + open.title}
        defaultValue={open.title}
        onBlur={(e) => patch(open, { title: e.target.value })}
      />
      {open.url && (
        <a href={open.url} target="_blank" rel="noreferrer">
          {open.url}
        </a>
      )}
      <div className="tgs">
        {open.platform && (
          <a className="tg" onClick={() => apply('platforms', open.platform!)}>
            {plab(open.platform)}
          </a>
        )}
        {open.category && (
          <a className="tg" onClick={() => apply('formats', open.category)}>
            {cap(open.category)}
          </a>
        )}
        <a className="tg" onClick={() => apply('kinds', open.kind)}>
          {cap(open.kind)}
        </a>
      </div>
      <textarea
        key={open.id + open.summary}
        defaultValue={open.summary}
        onBlur={(e) => patch(open, { summary: e.target.value })}
        placeholder="Summary"
      />
      <label>Topics (Broad &gt; Narrow; separate several with ;)</label>
      <input
        key={open.id + open.topics.map((t) => t.id).join() + tps.length}
        defaultValue={open.topics.map((t) => pathOf(t.id) || t.name).join('; ')}
        onBlur={(e) =>
          patch(open, {
            topics: e.target.value
              .split(';')
              .map((s) => s.trim())
              .filter(Boolean),
          })
        }
        placeholder="e.g. VTubers; Gaming > Minecraft"
      />
      <Tags
        key={open.id}
        tags={open.tags}
        onTag={(t) => {
          back();
          onTag(t);
        }}
        onSave={(v) => patch(open, { tags: v })}
      />
      {open.kind === 'note' || open.kind === 'code' ? (
        <>
          <label>Your original text</label>
          <textarea
            className={open.kind === 'code' ? 'mono' : ''}
            key={open.id + open.content}
            defaultValue={open.content}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v && v !== open.content.trim()) patch(open, { content: v });
            }}
          />
          <small className="hint">
            Editing this re-analyzes the title, summary, tags and topics automatically.
          </small>
        </>
      ) : (
        open.content && (
          <pre>
            {open.kind === 'pdf' && open.content.length > 500
              ? open.content.slice(0, 500) + '…'
              : open.content}
          </pre>
        )
      )}
      {open.file &&
        (open.kind === 'image' ? (
          <button onClick={() => saveImages(open)}>
            {gal(open).length > 1 ? `Save / share ${gal(open).length} images` : 'Save / share image'}
          </button>
        ) : (
          <button onClick={() => openFile(open)}>Open / save file</button>
        ))}
      <div className="row">
        <button onClick={() => patch(open, { fav: open.fav ? 0 : 1 })}>
          {open.fav ? '♥ Unfavorite' : '♡ Favorite'}
        </button>
        <button onClick={() => patch(open, { archived: open.archived ? 0 : 1 })}>
          {open.archived ? 'Unarchive' : 'Archive'}
        </button>
        <button onClick={() => reanalyze(open)}>Re-analyze</button>
        <button
          className="del"
          onClick={async () => {
            if (confirm('Delete permanently?')) {
              await api('/items/' + open.id, { method: 'DELETE' });
              onDeleted(open.id);
              back();
            }
          }}
        >
          Delete
        </button>
      </div>
    </Sheet>
  );
}
