// Small UI primitives: chips, filter group, segmented control.
import { type ReactNode } from 'react';

export const Chip = ({
  on,
  onClick,
  children,
  sub,
}: {
  on?: boolean;
  onClick: () => void;
  children: ReactNode;
  sub?: boolean;
}) => (
  <button className={`c${on ? ' on' : ''}${sub ? ' sub' : ''}`} onClick={onClick}>
    {children}
  </button>
);

export const G = ({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) => (
  <div className="fg">
    <div className="fh">
      <label>{title}</label>
      {right}
    </div>
    <div className="fc">{children}</div>
  </div>
);

export const Seg = ({ v, s, o }: { v: string; s: (x: string) => void; o: [string, string][] }) => (
  <div className="seg">
    {o.map(([k, l]) => (
      <button key={k} className={v === k ? 'on' : ''} onClick={() => s(k)}>
        {l}
      </button>
    ))}
  </div>
);
