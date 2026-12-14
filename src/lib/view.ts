// View settings: how the library looks (layout, card style, image shape, text, entrance animation, background).
// Every value is stored in localStorage (ms_v_*) and applied as data-v-* attributes on <html>; CSS in 12-view.css does the rest.
import { pref, save } from './storage';

export type V = Record<string, string>;

// Defaults reproduce the look before the View settings existed.
export const VIEW0: V = {
  style: 'card', // card | minimal | overlay | image
  cols: 'auto', // auto | 1-5
  gap: 'normal', // flush | tight | normal | airy
  img: 'mixed', // mixed | natural | square | portrait | tall | landscape
  radius: 'soft', // sharp | soft | round | extra
  corner: 'mixed', // mixed (one big corner) | diag | even
  bg: 'tones', // tones | plain | clear | peach
  line: 'hair', // hair | none | bold | accent
  shadow: 'soft', // none | soft | lifted | hard
  title: 'full', // off | 1 | 2 | full
  titlesz: 'm', // s | m | l | xl
  sumfade: 'normal', // normal | faded | ghost
  meta: 'on',
  label: 'on', // on (pill) | outline | plain | off
  tags: 'off', // off | 1 | 3 | all
  arrow: 'on', // off | on (hover) | always
  ov: 'medium', // light | medium | strong (overlay strength)
  enter: 'focus', // focus (blur-in) | rise | fade | off
  reveal: 'mid', // early | mid | late (how far up the screen a card is when it appears)
  grain: 'on', // on (animate, then settle) | live | still | off
};

// Motion/background choices are not touched by presets.
export const LOOK_KEYS = Object.keys(VIEW0).filter((k) => !['enter', 'reveal', 'grain'].includes(k));

export const readView = (): V => Object.fromEntries(Object.entries(VIEW0).map(([k, d]) => [k, pref('v_' + k, d)]));
export const writeView = (k: string, v: string) => save('v_' + k, v);
export const applyView = (v: V) => {
  const el = document.documentElement;
  for (const [k, x] of Object.entries(v)) el.setAttribute('data-v-' + k, x);
};

if (typeof document !== 'undefined') applyView(readView()); // applied as soon as the app loads, before cards mount
