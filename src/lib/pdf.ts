// On-device PDF reading with pdf.js (text + page-1 thumbnail).
import { api } from './api';

// PDFs are read on the device with pdf.js (handles any font/encoding) and sent as text + a page-1 thumbnail.
export async function readPdf(blob: Blob): Promise<{ text: string; thumb: Blob | null }> {
  const m: any = await import('pdfjs-dist');
  const pdfjs = m.getDocument ? m : m.default;
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.js?url')).default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  let text = '';
  for (let n = 1; n <= Math.min(doc.numPages, 12) && text.length < 20000; n++) {
    const c = await (await doc.getPage(n)).getTextContent();
    text += c.items.map((i: any) => i.str).join(' ') + '\n';
  }
  let thumb: Blob | null = null;
  try {
    const pg = await doc.getPage(1),
      v0 = pg.getViewport({ scale: 1 }),
      v = pg.getViewport({ scale: 720 / v0.width }),
      cv = document.createElement('canvas');
    cv.width = v.width;
    cv.height = v.height;
    const cx = cv.getContext('2d')!;
    cx.fillStyle = '#fff';
    cx.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: cx, viewport: v }).promise;
    thumb = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/jpeg', 0.72));
  } catch {}
  return { text: text.replace(/\s+/g, ' ').trim(), thumb };
}

export async function sendPdf(i: { id: string; file: string | null }) {
  const b = await (await fetch('/api/file/' + i.file)).blob();
  const r = await readPdf(b);
  const fd = new FormData();
  fd.set('text', r.text);
  if (r.thumb) fd.set('thumb', new File([r.thumb], 'thumb.jpg', { type: 'image/jpeg' }));
  await api(`/items/${i.id}/pdf`, { method: 'POST', body: fd });
}
