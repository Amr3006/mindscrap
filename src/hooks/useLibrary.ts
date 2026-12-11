import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { cmps, range } from '../lib/filters';
import { sendPdf } from '../lib/pdf';
import { pref, save } from '../lib/storage';
import type { F, Fac, Item, ListKey, Tp } from '../model';
import { F0 } from '../model';

// Library data: cached items, paging, filtering, polling, PDF backfill and pull-to-refresh.
export function useLibrary(q: string, f: F, sort: string) {
  const [all, setAll] = useState<Item[]>(() => {
    try {
      return JSON.parse(pref('cache', '[]'));
    } catch {
      return [];
    }
  });
  const [tps, setTps] = useState<Tp[]>([]);
  const [fac, setFac] = useState<Fac>({ platforms: [], formats: [] });
  const [end, setEnd] = useState(false);
  const [spin, setSpin] = useState(false);
  const [err, setErr] = useState('');
  const doneRef = useRef(new Set<string>());
  const fkey = JSON.stringify([q, f, sort]);
  const cursor = useRef({ key: '', before: 0, off: 0, done: false });
  const inflight = useRef('');
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => save('cache', JSON.stringify(all.slice(0, 40))), [all]);
  const merge = (rows: Item[]) =>
    setAll((a) => {
      const m = new Map(a.map((i) => [i.id, i]));
      rows.forEach((r) => m.set(r.id, r));
      return [...m.values()].sort((x, y) => y.created - x.created);
    });
  const loadMeta = useCallback(
    () => Promise.all([api('/topics').then(setTps), api('/facets').then(setFac)]).catch(() => {}),
    [],
  );
  const refresh = useCallback(
    async (quiet = false) => {
      if (!quiet) setSpin(true);
      try {
        merge(await api('/items?limit=30'));
        await loadMeta();
        setErr('');
      } catch {
        if (!quiet) setErr('Could not load — check Access login.');
      }
      setSpin(false);
    },
    [loadMeta],
  );
  // subtree sets: selecting a topic also matches all its subtopics
  const subs = useMemo(() => {
    const kid = new Map<string | null, Tp[]>();
    tps.forEach((t) => kid.set(t.parent_id, [...(kid.get(t.parent_id) || []), t]));
    const g = (id: string, d = 0): Set<string> => {
      const s = new Set([id]);
      if (d < 6) for (const c of kid.get(id) || []) g(c.id, d + 1).forEach((v) => s.add(v));
      return s;
    };
    const m = new Map<string, Set<string>>();
    tps.forEach((t) => m.set(t.id, g(t.id)));
    return m;
  }, [tps]);
  const tsets = useMemo(() => f.topics.map((id) => subs.get(id) || new Set([id])), [f.topics, subs]);
  const shown = useMemo(() => {
    const ql = q.toLowerCase(),
      [d1, d2] = range(f);
    return all
      .filter(
        (i) =>
          (!f.kinds.length || f.kinds.includes(i.kind)) &&
          (!f.platforms.length || f.platforms.includes(i.platform || '')) &&
          (!f.formats.length || f.formats.includes(i.category)) &&
          (f.status.includes('archived') ? !!i.archived : !i.archived) &&
          (!f.status.includes('fav') || !!i.fav) &&
          (!f.status.includes('uncat') || !i.topics.length) &&
          (!tsets.length ||
            (f.tmode === 'and'
              ? tsets.every((s) => i.topics.some((t) => s.has(t.id)))
              : tsets.some((s) => i.topics.some((t) => s.has(t.id))))) &&
          (!d1 || i.created >= d1) &&
          (!d2 || i.created <= d2) &&
          (!f.tag || (',' + i.tags + ',').includes(',' + f.tag + ',')) &&
          (!ql ||
            (
              i.title +
              ' ' +
              i.summary +
              ' ' +
              i.tags +
              ' ' +
              i.content +
              ' ' +
              (i.url || '') +
              ' ' +
              i.topics.map((t) => t.name).join(' ')
            )
              .toLowerCase()
              .includes(ql)),
      )
      .sort(cmps[sort] || cmps.new);
  }, [all, q, f, tsets, sort]);
  const tones = useMemo(() => {
    const out: number[] = [];
    shown.forEach((i) => {
      let h = 0;
      for (const ch of i.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      let t = [0, 1, 0, 2, 0, 0, 1][h % 7];
      const z = out[out.length - 1],
        y = out[out.length - 2],
        x = out[out.length - 3];
      if (t && z && y) t = 0;
      else if (!t && z === 0 && y === 0 && x === 0) t = 1 + ((h >> 3) % 2); // no long runs of one tone
      if (x !== undefined && x === z && y === t && x !== y) t = z; // never a strict A,B,A,B checker
      out.push(t);
    });
    return out;
  }, [shown]);
  const page = useCallback(
    async (reset: boolean) => {
      const c = cursor.current;
      if (reset || c.key !== fkey) {
        c.key = fkey;
        c.before = 0;
        c.off = 0;
        c.done = false;
        setEnd(false);
      }
      if (c.done) return;
      const tok = fkey + ':' + c.before + ':' + c.off;
      if (inflight.current === tok) return;
      inflight.current = tok;
      try {
        const P = new URLSearchParams({ limit: '30' });
        if (q) P.set('q', q);
        (['kinds', 'platforms', 'formats', 'topics', 'status'] as ListKey[]).forEach(
          (k) => f[k].length && P.set(k, f[k].join(',')),
        );
        if (f.topics.length > 1) P.set('tmode', f.tmode);
        if (f.tag) P.set('tag', f.tag);
        const [d1, d2] = range(f);
        if (d1) P.set('from', String(d1));
        if (d2) P.set('to', String(d2));
        if (sort === 'new') {
          if (c.before) P.set('before', String(c.before));
        } else P.set('offset', String(c.off));
        P.set('sort', sort);
        const rows: Item[] = await api('/items?' + P);
        if (!c.before && !q && fkey === JSON.stringify([q, F0, 'new'])) {
          const ids = new Set(rows.map((r) => r.id)),
            lo = rows.length < 30 ? 0 : rows[rows.length - 1].created;
          setAll((a) => a.filter((i) => ids.has(i.id) || i.created < lo));
        } // drop cached items deleted on the server
        merge(rows);
        if (c.key === fkey) {
          if (rows.length < 30) {
            c.done = true;
            setEnd(true);
          } else {
            c.before = rows[rows.length - 1].created;
            c.off += rows.length;
          }
        }
        setErr('');
      } catch {
        setErr('Could not load — check Access login.');
      } finally {
        if (inflight.current === tok) inflight.current = '';
      }
    },
    [fkey],
  );
  useEffect(() => {
    const t = setTimeout(() => page(true), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [fkey]);
  useEffect(() => {
    loadMeta();
  }, []);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (e) => {
        if (e[0].isIntersecting) page(false);
      },
      { rootMargin: '900px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [page, shown.length]);
  useEffect(() => {
    const t = setInterval(() => {
      const pend = all.filter((i) => i.status === 'pending');
      if (!pend.length) return;
      Promise.all(pend.slice(0, 6).map((i) => api('/items/' + i.id).catch(() => null))).then((r) => {
        const ok = r.filter(Boolean) as Item[];
        if (ok.length) {
          merge(ok);
          if (ok.some((n) => n.status !== 'pending')) loadMeta();
        }
      });
    }, 5000);
    return () => clearInterval(t);
  }, [all, loadMeta]);
  useEffect(() => {
    const todo = all.filter(
      (i) => i.kind === 'pdf' && i.file && !i.content && !i.image && !doneRef.current.has(i.id),
    );
    if (!todo.length) return;
    todo.forEach((i) => doneRef.current.add(i.id));
    (async () => {
      for (const i of todo) {
        try {
          await sendPdf(i);
        } catch {}
      }
      setTimeout(() => refresh(true), 2000);
    })();
  }, [all]);
  useEffect(() => {
    let y = -1;
    const s = (e: TouchEvent) => {
      y = window.scrollY <= 0 ? e.touches[0].clientY : -1;
    };
    const m = (e: TouchEvent) => {
      if (y >= 0 && e.touches[0].clientY - y > 120) {
        y = -1;
        refresh();
      }
    };
    addEventListener('touchstart', s, { passive: true });
    addEventListener('touchmove', m, { passive: true });
    return () => {
      removeEventListener('touchstart', s);
      removeEventListener('touchmove', m);
    };
  }, [refresh]);
  return { all, setAll, tps, fac, end, spin, err, merge, loadMeta, refresh, shown, tones, subs, sentinel };
}
