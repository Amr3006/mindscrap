// Save / share helpers for stored images and PDFs (uses the native share sheet when available).
import { gal } from './format';
import type { Item } from '../model';

export const openFile = async (i: Item) => {
  const b = await (await fetch('/api/file/' + i.file)).blob();
  const fl = new File([b], (i.title || 'document').replace(/[^\w .-]/g, '') + '.pdf', {
    type: b.type || 'application/pdf',
  });
  try {
    if ((navigator as any).canShare?.({ files: [fl] })) {
      await (navigator as any).share({ files: [fl], title: i.title });
      return;
    }
  } catch (e: any) {
    if (e?.name === 'AbortError') return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = fl.name;
  a.click();
};
export const saveImages = async (i: Item) => {
  const ms = gal(i).length ? gal(i) : [{ key: i.file!, name: i.title }];
  const fl: File[] = [];
  for (const m of ms) {
    const b = await (await fetch('/api/file/' + m.key)).blob();
    const ext = (b.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    fl.push(
      new File(
        [b],
        /\.\w{2,4}$/.test(m.name) ? m.name : `${(m.name || 'image').replace(/[^\w .-]/g, '')}.${ext}`,
        { type: b.type },
      ),
    );
  }
  try {
    if ((navigator as any).canShare?.({ files: fl })) {
      await (navigator as any).share({ files: fl });
      return;
    }
  } catch (e: any) {
    if (e?.name === 'AbortError') return;
  }
  fl.forEach((x) => {
    const l = document.createElement('a');
    l.href = URL.createObjectURL(x);
    l.download = x.name;
    l.click();
  });
};
