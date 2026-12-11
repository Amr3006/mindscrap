// Image with YouTube thumbnail upgrade.
import { useState } from 'react';

// YouTube thumbnails: hqdefault has baked-in black bars, so ask for maxresdefault and fall back to mqdefault (both 16:9, no bars).
export function Img({ src }: { src: string }) {
  const [s, setS] = useState(src.replace(/\/(hq|sd)default\.jpg/, '/maxresdefault.jpg'));
  return (
    <img
      src={s}
      loading="lazy"
      alt=""
      onError={() => {
        const m = s.replace('maxresdefault', 'mqdefault');
        if (m !== s) setS(m);
      }}
    />
  );
}
