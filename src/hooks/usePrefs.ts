// Appearance preferences persisted in localStorage.
import { useEffect, useState } from 'react';
import { pref, save } from '../lib/storage';

export function usePrefs() {
  const [theme, setTheme] = useState(pref('theme', 'system'));
  const [dens, setDens] = useState(pref('dens', 'comfortable'));
  const [sum, setSum] = useState<string>(() => {
    const v = pref('sum', 'full');
    return v === '1' ? 'full' : v === '0' ? 'off' : v;
  });
  const [fsz, setFsz] = useState(pref('fsz', '1'));
  const [fnt, setFnt] = useState(pref('fnt', 'editorial'));
  const [sort, setSort] = useState(pref('sort', 'new'));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    save('theme', theme);
  }, [theme]);
  useEffect(() => save('dens', dens), [dens]);
  useEffect(() => save('sort', sort), [sort]);
  useEffect(() => {
    document.documentElement.style.setProperty('--fs', fsz);
    save('fsz', fsz);
  }, [fsz]);
  useEffect(() => {
    document.documentElement.dataset.font = fnt;
    save('fnt', fnt);
  }, [fnt]);
  useEffect(() => save('sum', sum), [sum]);
  return { theme, setTheme, dens, setDens, sum, setSum, fsz, setFsz, fnt, setFnt, sort, setSort };
}
export type Prefs = ReturnType<typeof usePrefs>;
