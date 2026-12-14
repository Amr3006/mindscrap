// Small JPEG thumbnails for saved images. Cards show these (about 720 px wide) instead of the multi-megabyte originals,
// which are only used in the item sheet. A thumbnail is created the first time a card cannot find one, then uploaded once.
import { api } from './api';

const tried = new Set<string>();
let chain: Promise<unknown> = Promise.resolve();

export function mkThumb(id: string, file: string): Promise<string | null> {
  if (tried.has(id)) return Promise.resolve(null);
  tried.add(id);
  const job = chain.then(async () => {
    try {
      const blob = await (await fetch('/api/file/' + file)).blob();
      const bmp = await createImageBitmap(blob);
      const w = Math.min(720, bmp.width);
      const h = Math.max(1, Math.round((bmp.height * w) / bmp.width));
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.fillStyle = '#fff';
      cx.fillRect(0, 0, w, h);
      cx.drawImage(bmp, 0, 0, w, h);
      bmp.close?.();
      const out = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/jpeg', 0.8));
      if (!out) return null;
      const fd = new FormData();
      fd.set('thumb', new File([out], 'card.jpg', { type: 'image/jpeg' }));
      await api(`/items/${id}/cardthumb`, { method: 'POST', body: fd });
      return `/api/file/${id}/card.jpg?v=1`;
    } catch {
      return null;
    }
  });
  chain = job;
  return job;
}
