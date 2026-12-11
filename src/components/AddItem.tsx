// Save sheet: links, notes, files, images.
import { useState } from 'react';
import { api } from '../lib/api';
import { isPdf } from '../lib/format';
import { readPdf } from '../lib/pdf';

export function Add({ done }: { done: () => void }) {
  const [t, setT] = useState('');
  const [fls, setFls] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const nImg = fls.filter((x) => x.type.startsWith('image/')).length;
  const go = async () => {
    setBusy(true);
    try {
      const urls = [...new Set(t.match(/https?:\/\/\S+/g) || [])];
      const imgs = fls.filter((x) => x.type.startsWith('image/')),
        others = fls.filter((x) => !x.type.startsWith('image/'));
      if (imgs.length > 30) {
        alert('Max 30 images per post');
        setBusy(false);
        return;
      }
      if (!fls.length && urls.length > 1 && t.replace(/https?:\/\/\S+/g, '').trim().length < 160) {
        for (const u of urls.slice(0, 30)) {
          const fd = new FormData();
          fd.set('url', u);
          await api('/items', { method: 'POST', body: fd });
        }
        done();
        return;
      }
      const post = async (list: File[], withText: boolean) => {
        const fd = new FormData();
        const isUrl = /^https?:\/\/\S+$/.test(t.trim());
        if (withText && t) {
          if (isUrl && !list.length) fd.set('url', t.trim());
          else fd.set('text', t);
        }
        list.forEach((x) => fd.append('file', x));
        if (list.length === 1 && isPdf(list[0])) {
          try {
            const r = await readPdf(list[0]);
            fd.set('text', ((withText && t && !isUrl ? t + '\n' : '') + r.text).trim());
            if (r.thumb) fd.set('thumb', new File([r.thumb], 'thumb.jpg', { type: 'image/jpeg' }));
          } catch {}
        }
        await api('/items', { method: 'POST', body: fd });
      };
      if (!fls.length) await post([], true);
      else {
        let first = true;
        if (imgs.length) {
          await post(imgs, true);
          first = false;
        }
        for (const o of others) {
          await post([o], first);
          first = false;
        }
      }
      done();
    } catch {
      setBusy(false);
      alert('Save failed');
    }
  };
  return (
    <>
      <h2>Save something</h2>
      <textarea
        autoFocus
        placeholder="Paste a link, several links, a note, code or text…"
        value={t}
        onChange={(e) => setT(e.target.value)}
      />
      <input
        type="file"
        multiple
        accept="image/*,application/pdf,.txt,.md,.doc,.docx"
        onChange={(e) => setFls(Array.from(e.target.files || []).slice(0, 60))}
      />
      {fls.length > 0 && (
        <small className="hint">
          {fls.length} file{fls.length > 1 ? 's' : ''} selected
          {nImg > 30 ? ' — only 30 images fit in one post' : ''}
        </small>
      )}
      <small className="hint">
        Several images become one post (max 30). Several links are saved one by one.
      </small>
      <button disabled={busy || (!t && !fls.length) || nImg > 30} onClick={go}>
        {busy ? 'Saving…' : 'Save'}
      </button>
    </>
  );
}
