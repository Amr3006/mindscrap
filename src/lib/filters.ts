// Date ranges and sort comparers for the client-side filter.
import type { F, Item } from '../model';

export const range = (f: F): [number, number] => {
  const n = new Date(),
    d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  if (f.date === 'today') return [d0, 0];
  if (f.date === 'week') return [d0 - 6 * 864e5, 0];
  if (f.date === 'month') return [new Date(n.getFullYear(), n.getMonth(), 1).getTime(), 0];
  if (f.date === 'custom') return [f.from ? +new Date(f.from) : 0, f.to ? +new Date(f.to) + 864e5 - 1 : 0];
  return [0, 0];
};

export const cmps: Record<string, (x: Item, y: Item) => number> = {
  new: (x, y) => y.created - x.created,
  old: (x, y) => x.created - y.created,
  az: (x, y) =>
    (x.title || '').localeCompare(y.title || '', undefined, { sensitivity: 'base', numeric: true }),
  za: (x, y) =>
    (y.title || '').localeCompare(x.title || '', undefined, { sensitivity: 'base', numeric: true }),
};
