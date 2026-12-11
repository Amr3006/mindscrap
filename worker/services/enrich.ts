// Enrichment pipeline: scrape / vision / PDF text -> AI analysis -> topics.
import { analyse } from '../ai/analyse';
import { log } from '../lib/db';
import { b64enc } from '../lib/http';
import { pdfText } from './pdf';
import { fmtHint } from './platforms';
import { scrape } from './scrape';
import { loadTopics, resolvePath, setLinks, treeText } from './topics';
import type { Env } from '../types';

export async function enrich(env: Env, id: string) {
  const it = await env.DB.prepare('SELECT * FROM items WHERE id=?').bind(id).first<any>();
  if (!it) return;
  let title = it.title || '',
    image: string | null = it.image,
    text = it.content || '',
    img: string | null = null,
    more: string[] = [];
  try {
    if (it.kind === 'link' && it.url) {
      const m = await scrape(it.url);
      title = m.title || title;
      image = m.image || image;
      text = m.text || text;
    }
    if (it.kind === 'image' && it.file) {
      const ks: string[] = JSON.parse(it.files || '[]').map((m: any) => m.key);
      if (!ks.length) ks.push(it.file);
      const urls: string[] = [];
      let tot = 0; // up to 4 images are shown to the AI
      for (const k of ks.slice(0, 4)) {
        const o = await env.FILES.get(k);
        if (o && o.size < 4e6 && tot + o.size < 9e6) {
          tot += o.size;
          urls.push(
            `data:${o.httpMetadata?.contentType || 'image/png'};base64,` + b64enc(await o.arrayBuffer()),
          );
        }
      }
      img = urls[0] || null;
      more = urls.slice(1);
    }
    if (it.kind === 'pdf') {
      if (!text && it.file) {
        const o = await env.FILES.get(it.file);
        if (o && o.size < 12e6) text = await pdfText(await o.arrayBuffer());
      }
      if (text.length < 40 && it.image?.startsWith('/api/file/')) {
        const o = await env.FILES.get(decodeURIComponent(it.image.slice(10)));
        if (o) img = 'data:image/jpeg;base64,' + b64enc(await o.arrayBuffer());
      }
      if (text.length < 40 && !img)
        await log(
          env,
          'warn',
          `PDF has no readable text yet: ${it.title} (the app extracts it on your device next time you open it)`,
        );
    }
    const ts = await loadTopics(env);
    const o = await analyse(env, {
      url: it.url,
      title: it.kind === 'note' || it.kind === 'code' ? '' : title,
      text,
      img,
      more,
      tree: treeText(ts),
    });
    const ids: string[] = [];
    for (const pth of o.paths) {
      const t = await resolvePath(env, ts, pth);
      if (t) ids.push(t);
    }
    await env.DB.prepare(
      "UPDATE items SET title=?,summary=?,tags=?,category=?,image=COALESCE(?,image),status='done',attempts=attempts+1 WHERE id=?",
    )
      .bind(o.title, o.summary, o.tags, fmtHint(it.url, it.kind) || o.category, image, id)
      .run();
    if (ids.length) await setLinks(env, id, ids);
  } catch (e: any) {
    await log(
      env,
      'error',
      `analyse ${it.kind} ${(it.url || it.title || id).slice(0, 80)}: ${e.message}${img && /image|vision|multimodal/i.test(e.message) ? ' — set a vision-capable model in Settings' : ''}`,
    );
    await env.DB.prepare(
      "UPDATE items SET status='failed',attempts=attempts+1,title=CASE WHEN title IS NULL OR title='' THEN ? ELSE title END,image=COALESCE(image,?) WHERE id=?",
    )
      .bind(title || 'Untitled', image, id)
      .run();
  }
}
