import { useEffect, useRef, useState } from 'react';

// Page chrome behaviour: scroll lock behind overlays, scroll-linked hero fade, iOS back-gesture close, sticky-bar detection.
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    const h = document.documentElement.style,
      b = document.body.style;
    h.overflow = b.overflow = locked ? 'hidden' : '';
    b.overscrollBehavior = locked ? 'none' : '';
  }, [locked]);
}
export function useScrollFade() {
  useEffect(() => {
    let raf = 0;
    const upd = () => {
      raf = 0;
      const H = (document.querySelector('.hero') as HTMLElement | null)?.offsetHeight || 200;
      const p = Math.min(1, Math.max(0, scrollY / H));
      document.documentElement.style.setProperty('--fade', String(1 - p * p));
    }; // ease-in
    const on = () => {
      if (!raf) raf = requestAnimationFrame(upd);
    };
    addEventListener('scroll', on, { passive: true });
    upd();
    return () => removeEventListener('scroll', on);
  }, []);
}
export function useBackClose(close: () => void) {
  useEffect(() => {
    addEventListener('popstate', close);
    return () => removeEventListener('popstate', close);
  }, []);
}
export function useStuck() {
  const [stuck, setStuck] = useState(false);
  const topMark = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = topMark.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => setStuck(!e[0].isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { stuck, topMark };
}
