// Column-major masonry without CSS multi-column (Safari painted some multi-column cards as invisible).
// Cards flow down column 1, then column 2, and so on, exactly like CSS columns did; the layout is recalculated when the
// width changes, a card changes height (images, fonts, text size), cards are added/removed, or a view option changes.
// Cards are positioned with top/left (never transform), so card animations are unaffected.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { VIEW0 } from '../lib/view';

const num = (v: string, d: number) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : d;
};

// Split the cards into contiguous groups (one per column) so that the tallest column is as short as possible.
function split(sizes: number[], cols: number): number[][] {
  if (!sizes.length) return [];
  const groups = (max: number) => {
    const out: number[][] = [[]];
    let h = 0;
    sizes.forEach((s, i) => {
      if (h + s > max + 0.01 && out[out.length - 1].length) {
        out.push([]);
        h = 0;
      }
      out[out.length - 1].push(i);
      h += s;
    });
    return out;
  };
  let lo = Math.max(...sizes);
  let hi = sizes.reduce((a, b) => a + b, 0);
  for (let k = 0; k < 30 && hi - lo > 0.5; k++) {
    const mid = (lo + hi) / 2;
    if (groups(mid).length <= cols) hi = mid;
    else lo = mid;
  }
  return groups(hi);
}

const place = (k: HTMLElement, x: number, y: number) => {
  const l = Math.round(x * 100) / 100 + 'px';
  const t = Math.round(y * 100) / 100 + 'px';
  if (k.style.left !== l) k.style.left = l;
  if (k.style.top !== t) k.style.top = t;
};

export function Masonry({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const cardsRO = useRef<ResizeObserver | null>(null);
  const seen = useRef(new Set<Element>());
  const raf = useRef(0);
  const lastW = useRef(0);

  const schedule = () => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      layout();
    });
  };

  const layout = () => {
    const el = ref.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const pl = num(cs.paddingLeft, 0), pr = num(cs.paddingRight, 0), pt = num(cs.paddingTop, 0), pb = num(cs.paddingBottom, 0);
    const W = el.clientWidth - pl - pr;
    if (W <= 0) return;
    // column width, gaps and column count come from CSS variables (13-masonry.css and the View settings)
    const mw = num(cs.getPropertyValue('--mw'), 160);
    const gx = num(cs.getPropertyValue('--mg'), 12);
    const gy = num(cs.getPropertyValue('--mv'), 12);
    const mc = Math.round(num(cs.getPropertyValue('--mc'), 0));
    const n = mc > 0 ? mc : Math.max(1, Math.floor((W + gx) / (mw + gx)));
    const cw = (W - gx * (n - 1)) / n;
    const cwPx = Math.round(cw * 100) / 100 + 'px';
    if (el.style.getPropertyValue('--cw') !== cwPx) el.style.setProperty('--cw', cwPx);

    const kids = Array.from(el.children) as HTMLElement[];
    if (!cardsRO.current) cardsRO.current = new ResizeObserver(schedule);
    kids.forEach((k) => {
      if (!seen.current.has(k)) {
        seen.current.add(k);
        cardsRO.current!.observe(k);
      }
    });
    seen.current.forEach((k) => {
      if (k.parentElement !== el) {
        cardsRO.current!.unobserve(k);
        seen.current.delete(k);
      }
    });

    const sizes = kids.map((k) => k.offsetHeight + gy);
    let tallest = 0;
    split(sizes, n).forEach((idx, c) => {
      let y = pt;
      const left = pl + c * (cw + gx);
      idx.forEach((i) => {
        place(kids[i], left, y);
        y += sizes[i];
      });
      tallest = Math.max(tallest, y - gy);
    });
    const h = Math.round(Math.max(pt, tallest) + pb) + 'px';
    if (el.style.height !== h) el.style.height = h;
  };

  useLayoutEffect(() => {
    layout();
  });

  useEffect(() => {
    const el = ref.current!;
    const wro = new ResizeObserver(() => {
      if (el.clientWidth !== lastW.current) {
        lastW.current = el.clientWidth;
        schedule();
      }
    });
    wro.observe(el);
    const mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-font', ...Object.keys(VIEW0).map((k) => 'data-v-' + k)],
    });
    const again = () => schedule();
    el.addEventListener('load', again, true); // images finishing loading change card heights
    el.addEventListener('error', again, true);
    window.addEventListener('resize', again);
    document.fonts?.ready.then(again).catch(() => {});
    schedule();
    return () => {
      wro.disconnect();
      mo.disconnect();
      el.removeEventListener('load', again, true);
      el.removeEventListener('error', again, true);
      window.removeEventListener('resize', again);
      cardsRO.current?.disconnect();
      cardsRO.current = null;
      seen.current.clear();
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, []);

  return (
    <main ref={ref} className="masonry">
      {children}
    </main>
  );
}
