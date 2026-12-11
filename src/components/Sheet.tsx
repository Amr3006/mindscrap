// Bottom sheet with swipe-down close.
import { useRef, type ReactNode } from 'react';
import { back } from '../lib/nav';

export function Sheet({ children }: { children: ReactNode }) {
  const y = useRef(0);
  return (
    <div className="sheet" onClick={back}>
      <div
        className="panel"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          y.current = e.touches[0].clientY;
        }}
        onTouchEnd={(e) => {
          if (e.changedTouches[0].clientY - y.current > 110 && e.currentTarget.scrollTop === 0) back();
        }}
      >
        <button className="x" onClick={back} aria-label="Close">
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}
