// Root component: layout, filters state and overlays.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Add } from './components/AddItem';
import { Card } from './components/Card';
import { GrainBackground } from './components/GrainBackground';
import { Masonry } from './components/Masonry';
import { FilterSheet } from './components/FilterSheet';
import { ItemSheet } from './components/ItemSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { Sheet } from './components/Sheet';
import { Chip } from './components/ui';
import { useBackClose, useScrollFade, useScrollLock, useStuck } from './hooks/useChrome';
import { useLibrary } from './hooks/useLibrary';
import { usePrefs } from './hooks/usePrefs';
import { api } from './lib/api';
import { cap } from './lib/format';
import { back, push } from './lib/nav';
import { sendPdf } from './lib/pdf';
import type { F, Item, ListKey, Tp } from './model';
import { F0 } from './model';

export default function App() {
  const [q, setQ] = useState('');
  const [f, setF] = useState<F>(F0);
  const [fp, setFp] = useState(false);
  const [open, setOpen] = useState<Item | null>(null);
  const [add, setAdd] = useState(false);
  const [set, setSet] = useState(false);
  const prefs = usePrefs();
  const { dens, sum, sort, setSort } = prefs;
  const { all, setAll, tps, fac, end, spin, err, merge, loadMeta, refresh, shown, tones, subs, sentinel } =
    useLibrary(q, f, sort);
  const { stuck, topMark } = useStuck();
  const searchEl = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  useScrollLock(fp || !!open || add || set); // freeze the page behind any overlay
  useScrollFade();
  useBackClose(() => {
    setOpen(null);
    setAdd(false);
    setSet(false);
    setFp(false);
  });
  useEffect(() => {
    if (!open) return;
    const n = all.find((i) => i.id === open.id);
    if (n && n !== open) setOpen(n);
  }, [all]);
  const tog = (k: ListKey, v: string) =>
    setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const nAct =
    f.kinds.length +
    f.platforms.length +
    f.formats.length +
    f.topics.length +
    f.status.length +
    (f.date ? 1 : 0) +
    (f.tag ? 1 : 0);
  const plab = (id: string | null) => (id ? fac.platforms.find((p) => p.id === id)?.label || cap(id) : '');
  const nm = (id: string) => tps.find((t) => t.id === id)?.name || '?';
  const statusLab: any = { fav: 'Favorites', archived: 'Archived', uncat: 'Uncategorised' };
  const dateLab: any = { today: 'Today', week: 'This week', month: 'This month', custom: 'Custom range' };
  const strip: { k: string; l: string; rm: () => void }[] = [
    ...f.kinds.map((v) => ({ k: 'k' + v, l: cap(v), rm: () => tog('kinds', v) })),
    ...f.platforms.map((v) => ({ k: 'p' + v, l: plab(v), rm: () => tog('platforms', v) })),
    ...f.formats.map((v) => ({ k: 'f' + v, l: cap(v), rm: () => tog('formats', v) })),
    ...f.topics.map((v) => ({ k: 't' + v, l: nm(v), rm: () => tog('topics', v) })),
    ...f.status.map((v) => ({ k: 's' + v, l: statusLab[v], rm: () => tog('status', v) })),
    ...(f.date
      ? [{ k: 'd', l: dateLab[f.date], rm: () => setF((x) => ({ ...x, date: '', from: '', to: '' })) }]
      : []),
    ...(f.tag ? [{ k: 'g', l: '#' + f.tag, rm: () => setF((x) => ({ ...x, tag: '' })) }] : []),
  ];
  const rows = useMemo(() => {
    const out: { t: Tp; d: number }[] = [];
    const walk = (pid: string | null, d: number) => {
      for (const t of tps.filter((x) => x.parent_id === pid)) {
        out.push({ t, d });
        if (d < 3 && f.topics.some((id) => subs.get(t.id)?.has(id))) walk(t.id, d + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [tps, f.topics, subs]);
  const allRows = useMemo(() => {
    const out: { t: Tp; d: number }[] = [];
    const walk = (pid: string | null, d: number) => {
      for (const t of tps.filter((x) => x.parent_id === pid)) {
        out.push({ t, d });
        if (d < 3) walk(t.id, d + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [tps]);
  const patch = async (i: Item, d: any) => {
    const n: Item = await api('/items/' + i.id, { method: 'PATCH', body: JSON.stringify(d) });
    merge([n]);
    setOpen(n);
    if ('topics' in d) loadMeta();
  };
  const pathOf = (id: string) => {
    const o: string[] = [];
    let t = tps.find((x) => x.id === id),
      g = 0;
    while (t && g++ < 5) {
      o.unshift(t.name);
      const pid: string | null = t.parent_id;
      t = pid ? tps.find((x) => x.id === pid) : undefined;
    }
    return o.join(' > ');
  };
  const apply = (k: ListKey, v: string) => {
    back();
    setF({ ...F0, [k]: [v] });
  };
  const openSettings = () => {
    push();
    setSet(true);
  };
  const openFilters = () => {
    push();
    setFp(true);
  };
  const reanalyze = async (i: Item) => {
    try {
      if (i.kind === 'pdf' && i.file) await sendPdf(i);
      else await api(`/items/${i.id}/retry`, { method: 'POST' });
    } catch {}
    back();
    setTimeout(() => refresh(), 500);
  };
  const toTop = () => {
    scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => searchEl.current?.focus(), 350);
  };
  return (
    <div className={`app d-${dens}`}>
      <GrainBackground />
      {spin && <div className="pull">Refreshing…</div>}
      <div className="hero">
        <div className="wrap">
          <div className="top">
            <h1>
              Mind<i>scrap</i>
            </h1>
            <div className="acts">
              <button className="gear" onClick={() => location.reload()} aria-label="Reload app">
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" />
                </svg>
              </button>
              <button className="gear" onClick={openSettings} aria-label="Settings">
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                >
                  <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
                  <circle cx="16" cy="7" r="2.3" />
                  <circle cx="8" cy="17" r="2.3" />
                </svg>
              </button>
            </div>
          </div>
          <input
            ref={searchEl}
            className="search"
            placeholder="Search my mind…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      <div
        ref={topMark}
        style={{ height: 1, position: 'relative', top: 'calc(-1 * env(safe-area-inset-top))' }}
      />
      <div ref={barRef} className={`bar${stuck ? ' stuck' : ''}`}>
        <div className="wrap bar-in">
          <nav className="topics">
            <Chip on={!f.topics.length} onClick={() => setF((x) => ({ ...x, topics: [] }))}>
              All
            </Chip>
            {rows.map(({ t, d }) => (
              <Chip key={t.id} sub={d > 0} on={f.topics.includes(t.id)} onClick={() => tog('topics', t.id)}>
                {d > 0 ? '› ' : ''}
                {t.name} <em>{t.n}</em>
              </Chip>
            ))}
          </nav>
          {stuck && (
            <button className="ibtn" onClick={toTop} aria-label="Search">
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4 4" />
              </svg>
            </button>
          )}
          <button className={`fbtn${nAct ? ' on' : ''}`} onClick={openFilters} aria-expanded={fp}>
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            <span>Filters</span>
            {nAct > 0 && <b>{nAct}</b>}
          </button>
        </div>
        {nAct > 0 && (
          <div className="wrap strip">
            {strip.map((a) => (
              <button key={a.k} className="pill" onClick={a.rm}>
                {a.l} ✕
              </button>
            ))}
            <button className="clr" onClick={() => setF(F0)}>
              Clear all
            </button>
          </div>
        )}
      </div>
      <div className="wrap">
        {err && <p className="err">{err}</p>}
        <Masonry>
          {shown.map((i, n) => (
            <Card
              key={i.id}
              i={i}
              n={n}
              tone={tones[n] || 0}
              sum={sum}
              plab={plab}
              onOpen={() => {
                push();
                setOpen(i);
              }}
            />
          ))}
        </Masonry>
        {!shown.length && !err && (
          <p className="empty">
            {end
              ? nAct
                ? 'No items match these filters.'
                : 'Nothing here yet. Tap + to save something.'
              : 'Loading…'}
          </p>
        )}
        <div ref={sentinel} style={{ height: 1 }} />
        <div style={{ height: 120 }} />
      </div>
      <button
        className="fab"
        onClick={() => {
          push();
          setAdd(true);
        }}
        aria-label="Add"
      >
        <svg
          viewBox="0 0 24 24"
          width="26"
          height="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      {fp && (
        <FilterSheet
          f={f}
          setF={setF}
          sort={sort}
          setSort={setSort}
          tog={tog}
          fac={fac}
          allRows={allRows}
          statusLab={statusLab}
          shown={shown}
          end={end}
        />
      )}
      {add && (
        <Sheet>
          <Add
            done={() => {
              back();
              setTimeout(() => refresh(), 400);
            }}
          />
        </Sheet>
      )}
      {set && <SettingsSheet prefs={prefs} onTidied={loadMeta} />}
      {open && (
        <ItemSheet
          open={open}
          tps={tps}
          plab={plab}
          patch={patch}
          apply={apply}
          pathOf={pathOf}
          reanalyze={reanalyze}
          onTag={(t) => setF({ ...F0, tag: t })}
          onDeleted={(id) => setAll((a) => a.filter((x) => x.id !== id))}
        />
      )}
    </div>
  );
}
