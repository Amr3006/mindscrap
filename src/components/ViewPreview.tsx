// Small preview shown above the option you just changed in Settings > View.
// It reuses the real card markup, CSS and masonry layout, so it always shows exactly what the current settings do. It opens
// with a haze-in, closes when you change another option, and only animates changes that happen while it is already open.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Masonry } from './Masonry';
import type { Prefs } from '../hooks/usePrefs';
import type { V } from '../lib/view';

const CARDS = [
  { img: 1, eb: 'Design', t: 'Sunlit window study', s: 'A warm pencil study of afternoon light falling across a sill.', m: 'Illustration', tags: ['sketch', 'warm', 'light'], tone: 0, b: 1 },
  { img: 0, eb: 'Note', t: 'Reading list for winter', s: 'Slow books, long evenings and a pot of tea.', m: 'Literature', tags: ['books', 'winter'], tone: 1, b: 0 },
  { img: 2, eb: 'Short', t: 'A deliberately long title that shows how wrapping and clamping behave inside a card', s: 'A longer summary that runs over a few lines so the line settings are easy to see in this little preview card.', m: 'YouTube · Craft', tags: ['craft', 'diy', 'video', 'tools'], tone: 0, b: 2 },
  { img: 3, eb: 'Product', t: 'Ceramic pour-over set', s: 'Matte glaze, soft terracotta, fits one mug.', m: 'Kitchen', tags: ['ceramic', 'coffee'], tone: 2, b: 3 },
  { img: 4, eb: 'Place', t: 'Terrace garden', s: 'Herbs, a small table and the last light of the day.', m: 'Home', tags: ['garden', 'evening', 'plants'], tone: 1, b: 4 },
  { img: 0, eb: 'Quote', t: 'Keep what moves you', s: 'A short line saved for later, with room to breathe.', m: 'Words', tags: ['quote'], tone: 0, b: 2 },
  { img: 2, eb: 'Article', t: 'Why slow mornings help you think', s: 'Notes on routines, light and the first hour of the day, with a few ideas to try this week.', m: 'Essays', tags: ['habits', 'mornings', 'focus'], tone: 0, b: 1 },
  { img: 1, eb: 'Recipe', t: 'Winter citrus salad', s: 'Blood orange, fennel and a pinch of flaky salt.', m: 'Food', tags: ['recipe', 'citrus'], tone: 2, b: 3 },
  { img: 0, eb: 'Note', t: 'Ideas for the shelf', s: 'Reclaimed wood, three levels, space for plants and a lamp.', m: 'Home', tags: ['diy', 'wood', 'plants'], tone: 1, b: 4 },
  { img: 3, eb: 'Design', t: 'Palette of warm neutrals', s: 'Cream, peach, terracotta and charcoal, with one soft blue.', m: 'Colour', tags: ['palette', 'warm'], tone: 0, b: 0 },
];

// The preview lays its cards out at the REAL width of the app (so it has the same number of columns and the same card size as
// the library) and scales that picture down to fit the box, so whole cards, several columns and several rows are visible at once.
function Fit({ className = '', mode, children }: { className?: string; mode?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ v: 358, z: 0.6, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    const inn = inner.current;
    if (!el || !inn) return;
    const calc = () => {
      const v = Math.max(280, Math.min(document.documentElement.clientWidth, 1400) - 32); // width of the real card area
      const p = el.clientWidth - 20;
      const z = Math.min(1, p / v);
      const h = Math.round(inn.offsetHeight * z);
      setM((o) => (o.v === v && o.z === z && o.h === h ? o : { v, z, h }));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(inn);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={('pvbox ' + className).trim()} data-mode={mode}>
      <div className="pvfit" style={{ width: m.v * m.z, height: m.h }}>
        <div ref={inner} className="pvin" style={{ width: m.v, transform: `scale(${m.z})` }}>
          {children}
        </div>
      </div>
    </div>
  );
}

const REVEAL: Record<string, number> = { early: 0.9, mid: 0.75, late: 0.6 };

export function ViewPreview({ open, rev, kind, v, prefs }: { open: boolean; rev: number; kind: string; v: V; prefs: Prefs }) {
  const [mounted, setMounted] = useState(open);
  const [anim, setAnim] = useState(false);
  useEffect(() => {
    let t = 0;
    if (open) {
      setMounted(true);
      setAnim(false); // opening shows the new state straight away: no change animation
      t = window.setTimeout(() => setAnim(true), 560);
    } else {
      setAnim(false);
      t = window.setTimeout(() => setMounted(false), 560);
    }
    return () => clearTimeout(t);
  }, [open]);

  const sc = prefs.sum === 'clamp' ? 'clamp' : prefs.sum === 'c1' || prefs.sum === 'c3' ? 'clamp ' + prefs.sum : '';
  const card = (c: (typeof CARDS)[number], i: number, extra?: CSSProperties) => (
    <article key={i} className={`card v${i % 4} tn${c.tone} ${c.img ? '' : 'text'}`} style={extra}>
      {c.img > 0 && (
        <>
          <img className="pv-l" src={`/preview/p${c.img}-light.svg`} alt="" />
          <img className="pv-d" src={`/preview/p${c.img}-dark.svg`} alt="" />
        </>
      )}
      <span className="arw" aria-hidden="true">↗</span>
      <div className="b">
        <span className={`eb b${c.b}`}>{c.eb}</span>
        <h3>{c.t}</h3>
        {prefs.sum !== 'off' && <p className={sc}>{c.s}</p>}
        <div className="ctags">
          {c.tags.map((t) => (
            <span key={t}>#{t}</span>
          ))}
        </div>
        <small>{c.m}</small>
      </div>
    </article>
  );

  let body = null;
  if (mounted) {
    if (kind === 'enter') {
      body = (
        <Fit className="pv2 en" mode={v.enter} key={rev}>
            <Masonry>{CARDS.slice(0, 6).map((c, i) => card(c, i, { animationDelay: i * 110 + 'ms' }))}</Masonry>
          </Fit>
      );
    } else if (kind === 'reveal') {
      const line = REVEAL[v.reveal] ?? 0.75;
      body = (
        <div className="pvreveal">
          <div className="pvscr">
            {[8, 38, 66, 90].map((top) => (
              <div key={top} className="pc" style={{ top: top + '%', opacity: top / 100 < line ? 1 : 0.22 }} />
            ))}
            <div className="pl" style={{ top: line * 100 + '%' }} />
          </div>
          <small className="hint">Cards appear once they reach the dashed line.</small>
        </div>
      );
    } else if (kind === 'grain') {
      body = <div className={`pvgrain g-${v.grain}`} key={rev} />;
    } else {
      body = (
        <Fit>
            <Masonry>{CARDS.map((c, i) => card(c, i))}</Masonry>
          </Fit>
      );
    }
  }
  return (
    <div className={'pvwrap' + (open ? ' open' : '')} aria-hidden={!open}>
      <div className="pvclip">{mounted && <div className="pv" data-anim={anim ? 1 : 0}>{body}</div>}</div>
    </div>
  );
}
