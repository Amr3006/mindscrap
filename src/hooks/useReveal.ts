import { useLayoutEffect, type RefObject } from 'react';
import '../lib/view'; // makes sure data-v-enter / data-v-reveal are set before cards mount

// Card entrance inspired by React Bits "Masonry": cards start hidden and, when they have risen far enough up the screen
// (View > Reveal point: early 10%, middle 25%, late 40%), they spring up (blur to focus), staggered by position. They stay revealed.
// Cards are never left hidden: a timer reveals any card that is already inside the revealing zone even if the observer missed it.
let queue: HTMLElement[] = [];
let raf = 0;
const observers: Record<string, IntersectionObserver> = {};
const MARGIN: Record<string, string> = { early: '0px 0px -10% 0px', mid: '0px 0px -25% 0px', late: '0px 0px -40% 0px' };
const LINE: Record<string, number> = { early: 0.9, mid: 0.75, late: 0.6 };
const attr = (k: string, d: string) => document.documentElement.getAttribute('data-v-' + k) || d;
const still = () => attr('enter', 'focus') === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;

function play(el: HTMLElement, rank: number) {
  el.style.opacity = '';
  if (still()) return;
  const m = attr('enter', 'focus');
  const from: Keyframe = {
    opacity: 0,
    transform: m === 'fade' ? 'none' : 'translateY(56px) scale(.96)',
    filter: m === 'focus' ? 'blur(10px)' : 'none',
  };
  const to: Keyframe = { opacity: 1, transform: 'none', filter: 'none' };
  el.animate([from, to], { duration: 650, delay: Math.min(rank, 12) * 45, easing: 'cubic-bezier(.2,.9,.25,1.08)', fill: 'backwards' });
}

function flush() {
  raf = 0;
  const batch = queue.filter((e) => e.isConnected);
  queue = [];
  batch.sort((a, b) => {
    const x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
    return Math.round(x.top / 40) - Math.round(y.top / 40) || x.left - y.left;
  });
  batch.forEach((e, i) => play(e, i));
}

function observerFor(p: string) {
  if (!observers[p])
    observers[p] = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting) {
            observers[p].unobserve(e.target);
            queue.push(e.target as HTMLElement);
          }
        if (queue.length && !raf) raf = requestAnimationFrame(flush);
      },
      { rootMargin: MARGIN[p] || MARGIN.mid },
    );
  return observers[p];
}

export function useReveal(ref: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || still()) return;
    const p = attr('reveal', 'mid');
    const io = observerFor(p);
    el.style.opacity = '0';
    io.observe(el);
    let timer = 0;
    const check = () => {
      if (!el.isConnected || el.style.opacity !== '0') return;
      if (el.getBoundingClientRect().top < window.innerHeight * (LINE[p] || 0.75)) {
        io.unobserve(el);
        play(el, 0);
      } else timer = window.setTimeout(check, 1500);
    };
    timer = window.setTimeout(check, 2500);
    return () => {
      clearTimeout(timer);
      io.unobserve(el);
      el.style.opacity = '';
    };
  }, []);
}
