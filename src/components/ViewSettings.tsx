// Settings > View: customise how the library looks without changing the app's colours or essence.
// Options live in collapsible sections; changing an option opens a live preview right above it (see ViewPreview).
import { useEffect, useState, type ReactNode } from 'react';
import { Chip, Seg } from './ui';
import { ViewPreview } from './ViewPreview';
import type { Prefs } from '../hooks/usePrefs';
import { LOOK_KEYS, VIEW0, applyView, readView, writeView, type V } from '../lib/view';

type O = [string, string][];
const ONOFF: O = [['on', 'On'], ['off', 'Off']];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Presets change the look only (not motion or background); the controls below can still be tuned afterwards.
// Ideas: Gallery/Mosaic/Moodboard (mymind, Cosmos, Savee boards), Journal (Notion gallery), Polaroid (instant-photo mats),
// Poster (full-bleed covers), Index (Raindrop-style headlines), Soft (rounded, warm), Bold (hard shadows), Editorial (magazine overlays).
const PRESETS: Record<string, { v: V; sum: string; dens: string }> = {
  classic: { v: {}, sum: 'clamp', dens: 'comfortable' },
  gallery: { v: { style: 'minimal', img: 'square', corner: 'even', label: 'off', meta: 'off', titlesz: 's' }, sum: 'off', dens: 'comfortable' },
  editorial: { v: { style: 'overlay', img: 'portrait', radius: 'round', label: 'plain', meta: 'off', shadow: 'lifted' }, sum: 'off', dens: 'comfortable' },
  mosaic: { v: { style: 'image', img: 'natural', radius: 'soft', corner: 'even', gap: 'tight', line: 'none', shadow: 'none', arrow: 'off' }, sum: 'off', dens: 'compact' },
  bold: { v: { line: 'bold', shadow: 'hard', radius: 'sharp', corner: 'even', label: 'outline', titlesz: 'l', bg: 'plain' }, sum: 'c3', dens: 'comfortable' },
  journal: { v: { img: 'landscape', corner: 'even', bg: 'plain', shadow: 'none', titlesz: 'l', label: 'plain', tags: '3' }, sum: 'full', dens: 'comfortable' },
  polaroid: { v: { style: 'minimal', img: 'square', radius: 'sharp', corner: 'even', shadow: 'lifted', gap: 'airy', titlesz: 's', label: 'off', meta: 'off' }, sum: 'off', dens: 'comfortable' },
  moodboard: { v: { style: 'image', img: 'natural', radius: 'round', corner: 'even', line: 'none', arrow: 'off' }, sum: 'off', dens: 'comfortable' },
  poster: { v: { style: 'overlay', img: 'tall', radius: 'sharp', corner: 'even', gap: 'flush', line: 'none', shadow: 'none', ov: 'strong', label: 'plain', meta: 'off', titlesz: 'l' }, sum: 'off', dens: 'comfortable' },
  soft: { v: { img: 'portrait', radius: 'extra', corner: 'even', bg: 'peach', line: 'none', shadow: 'lifted', gap: 'airy' }, sum: 'clamp', dens: 'comfortable' },
  index: { v: { img: 'landscape', corner: 'even', gap: 'tight', title: '2', titlesz: 's', label: 'off', tags: '1' }, sum: 'off', dens: 'compact' },
};
const PRESET_NAMES: [string, string][] = [...Object.keys(PRESETS).map((k): [string, string] => [k, cap(k)]), ['custom', 'Custom']];
const BASE: V = Object.fromEntries(LOOK_KEYS.map((k) => [k, VIEW0[k]]));

function Section({ id, title, hint, open, onToggle, children }: { id: string; title: string; hint?: string; open: boolean; onToggle: (id: string) => void; children: ReactNode }) {
  return (
    <section className={'vsec' + (open ? ' open' : '')}>
      <button type="button" className="vsec-h" aria-expanded={open} onClick={() => onToggle(id)}>
        <span className="vsec-t">{title}</span>
        <span className="vsec-s">{hint}</span>
        <svg className="vsec-c" viewBox="0 0 24 24" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div className="vsec-b">
        <div className="vsec-in">
          <div className="vsec-pad">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function ViewSettings({ prefs }: { prefs: Prefs }) {
  const [v, setV] = useState<V>(readView);
  const [openSec, setOpenSec] = useState<string | null>('presets');
  const [act, setAct] = useState<{ k: string; rev: number } | null>(null); // the option whose preview is open
  useEffect(() => applyView(v), [v]);
  const touch = (k: string) => setAct((a) => ({ k, rev: (a?.rev ?? 0) + 1 }));
  const set = (k: string, x: string) => {
    writeView(k, x);
    setV((o) => ({ ...o, [k]: x }));
    touch(k);
  };
  const many = (p: V) => {
    Object.entries(p).forEach(([k, x]) => writeView(k, x));
    setV((o) => ({ ...o, ...p }));
  };
  // which preset matches the current configuration (look options + summary + card size); otherwise "custom"
  const cur =
    Object.entries(PRESETS).find(([, p]) => {
      const want = { ...BASE, ...p.v };
      return LOOK_KEYS.every((k) => v[k] === want[k]) && prefs.sum === p.sum && prefs.dens === p.dens;
    })?.[0] ?? 'custom';
  const Row = (k: string, label: string, control: ReactNode, kind = 'grid') => (
    <div className="vrow" key={k}>
      <label>{label}</label>
      <ViewPreview open={act?.k === k} rev={act?.rev ?? 0} kind={kind} v={v} prefs={prefs} />
      {control}
    </div>
  );
  const R = (k: string, label: string, o: O, kind = 'grid') => Row(k, label, <Seg v={v[k]} s={(x) => set(k, x)} o={o} />, kind);
  const P = (k: string, label: string, val: string, fn: (x: string) => void, o: O) =>
    Row(k, label, <Seg v={val} s={(x) => { fn(x); touch(k); }} o={o} />);
  const preset = (name: string) => {
    const p = PRESETS[name];
    if (!p) return; // "Custom" is only an indicator
    many({ ...BASE, ...p.v });
    prefs.setSum(p.sum);
    prefs.setDens(p.dens);
    touch('presets');
  };
  const toggle = (id: string) => setOpenSec((o) => (o === id ? null : id));
  const cols = v.cols === 'auto' ? 'Auto columns' : v.cols + (v.cols === '1' ? ' column' : ' columns');
  const sec = (id: string, title: string, hint: string, kids: ReactNode) => (
    <Section id={id} title={title} hint={hint} open={openSec === id} onToggle={toggle}>
      {kids}
    </Section>
  );
  return (
    <>
      <small className="hint">Change how the library looks. Colours stay in theme; only layout, shapes and details change. Change any option to see a preview.</small>
      <div className="vsecs">
        {sec('presets', 'Presets', `${cap(cur)} look`, Row('presets', 'Pick a look', (
          <div className="vchips">
            {PRESET_NAMES.map(([k, l]) => (
              <Chip key={k} on={cur === k} onClick={() => preset(k)}>
                {l}
              </Chip>
            ))}
          </div>
        )))}
        {sec('layout', 'Layout', `${cols} · ${prefs.dens === 'compact' ? 'Compact' : 'Roomy'}`, <>
          {R('cols', 'Columns', [['auto', 'Auto'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']])}
          {P('dens', 'Card size', prefs.dens, prefs.setDens, [['comfortable', 'Roomy'], ['compact', 'Compact']])}
          {R('gap', 'Spacing', [['flush', 'Flush'], ['tight', 'Tight'], ['normal', 'Normal'], ['airy', 'Airy']])}
        </>)}
        {sec('cards', 'Cards', `${v.style === 'image' ? 'Image only' : cap(v.style)} · ${v.radius} corners`, <>
          {R('style', 'Card style', [['card', 'Card'], ['minimal', 'Minimal'], ['overlay', 'Overlay'], ['image', 'Image only']])}
          {R('ov', 'Overlay strength (Overlay style)', [['light', 'Light'], ['medium', 'Medium'], ['strong', 'Strong']])}
          {R('bg', 'Card colour', [['tones', 'Tones'], ['plain', 'Plain'], ['peach', 'Peach'], ['clear', 'Clear']])}
          {R('radius', 'Corner size', [['sharp', 'Sharp'], ['soft', 'Soft'], ['round', 'Round'], ['extra', 'Extra']])}
          {R('corner', 'Corner shape', [['mixed', 'One big'], ['diag', 'Diagonal'], ['even', 'Even']])}
          {R('line', 'Border', [['none', 'None'], ['hair', 'Hairline'], ['bold', 'Bold'], ['accent', 'Accent']])}
          {R('shadow', 'Shadow', [['none', 'None'], ['soft', 'Soft'], ['lifted', 'Lifted'], ['hard', 'Hard']])}
        </>)}
        {sec('images', 'Images', `${cap(v.img === 'landscape' ? 'wide' : v.img)} shape`, <>
          {R('img', 'Image shape', [['mixed', 'Mixed'], ['natural', 'Natural'], ['square', 'Square'], ['portrait', 'Portrait'], ['tall', 'Tall'], ['landscape', 'Wide']])}
        </>)}
        {sec('text', 'Text', `Title ${v.title === 'off' ? 'hidden' : v.title} · summary ${prefs.sum === 'off' ? 'hidden' : prefs.sum}`, <>
          {P('fnt', 'Font', prefs.fnt, prefs.setFnt, [['editorial', 'Editorial'], ['sans', 'Sans'], ['serif', 'Serif'], ['system', 'System']])}
          {P('fsz', 'Text size', prefs.fsz, prefs.setFsz, [['0.9', 'Small'], ['1', 'Default'], ['1.12', 'Large'], ['1.25', 'XL']])}
          {R('title', 'Title', [['off', 'Hide'], ['1', '1 line'], ['2', '2 lines'], ['full', 'Full']])}
          {R('titlesz', 'Title size', [['s', 'Small'], ['m', 'Default'], ['l', 'Large'], ['xl', 'XL']])}
          {P('sum', 'Summary', prefs.sum, prefs.setSum, [['off', 'Hide'], ['c1', '1 line'], ['clamp', '2 lines'], ['c3', '3 lines'], ['full', 'Full']])}
          {R('sumfade', 'Summary tone', [['normal', 'Normal'], ['faded', 'Faded'], ['ghost', 'Ghost']])}
          {R('label', 'Format label', [['on', 'Pill'], ['outline', 'Outline'], ['plain', 'Plain'], ['off', 'Off']])}
          {R('meta', 'Platform and topics line', ONOFF)}
          {R('tags', 'Tags on cards', [['off', 'Off'], ['1', '1'], ['3', '3'], ['all', 'All']])}
          {R('arrow', 'Open arrow (desktop)', [['off', 'Off'], ['on', 'On hover'], ['always', 'Always']])}
        </>)}
        {sec('motion', 'Motion & background', `Entrance ${v.enter} · background ${v.grain}`, <>
          {R('enter', 'Card entrance', [['focus', 'Blur in'], ['rise', 'Rise'], ['fade', 'Fade'], ['off', 'Off']], 'enter')}
          {R('reveal', 'Cards appear when', [['early', 'Early'], ['mid', 'Middle'], ['late', 'Late']], 'reveal')}
          {R('grain', 'Grainy background', [['on', 'Settle'], ['live', 'Live'], ['still', 'Still'], ['off', 'Off']], 'grain')}
          <small className="hint">Settle = moves for a few seconds, then stays still. Live = keeps drifting and reacts to scrolling (uses more battery).</small>
        </>)}
      </div>
      <button
        onClick={() => {
          many({ ...VIEW0 });
          prefs.setSum('clamp');
          prefs.setDens('comfortable');
          setAct(null);
        }}
      >
        Reset view to default
      </button>
    </>
  );
}
