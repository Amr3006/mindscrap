// Image with YouTube thumbnail upgrade, and small card thumbnails for saved images.
import { useState } from 'react';
import { mkThumb } from '../lib/thumb';

// YouTube thumbnails: hqdefault has baked-in black bars, so ask for maxresdefault and fall back to mqdefault (both 16:9, no bars).
// Saved images: `src` is the small card thumbnail; if it does not exist yet we show `full` and create the thumbnail in the background.
export function Img({ src, full, id, file }: { src: string; full?: string; id?: string; file?: string | null }) {
  const [s, setS] = useState(src.replace(/\/(hq|sd)default\.jpg/, '/maxresdefault.jpg'));
  return (
    <img
      src={s}
      loading="lazy"
      decoding="async"
      alt=""
      onError={() => {
        const m = s.replace('maxresdefault', 'mqdefault');
        if (m !== s) return setS(m);
        if (full && s !== full) {
          setS(full);
          if (id && file) mkThumb(id, file).then((u) => u && setS(u));
        }
      }}
    />
  );
}
