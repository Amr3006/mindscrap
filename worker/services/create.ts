// Item creation from multipart, urlencoded, JSON, text or raw file bodies.
import { log } from '../lib/db';
import { json } from '../lib/http';
import { enrich } from './enrich';
import { platformOf } from './platforms';
import type { Env } from '../types';

// Debounced analysis for grouped uploads: only the LAST upload of a group triggers the AI after `ms` of quiet.
const later = (ctx: ExecutionContext, env: Env, id: string, ms: number) =>
  ctx.waitUntil(
    (async () => {
      await new Promise((r) => setTimeout(r, ms));
      const r = await env.DB.prepare('SELECT grp_at FROM items WHERE id=?').bind(id).first<any>();
      if (r && Date.now() - (r.grp_at || 0) >= ms - 500) await enrich(env, id);
    })(),
  );

// ---- Create (accepts multipart, urlencoded, JSON, or plain text from Shortcuts) ----
export async function create(req: Request, env: Env, ctx: ExecutionContext) {
  const id = crypto.randomUUID(),
    ct = req.headers.get('content-type') || '';
  let f: any = {},
    thumb: File | null = null,
    files: File[] = [],
    filesJson: string | null = null;
  if (ct.includes('multipart') || ct.includes('urlencoded')) {
    for (const [k, v] of (await req.formData()).entries()) {
      if (typeof v === 'string') f[k] = v;
      else if (k === 'thumb') thumb = v as unknown as File;
      else files.push(v as unknown as File);
    }
  } else if (/^(image\/|application\/pdf|application\/octet-stream)/.test(ct)) {
    const b = await req.blob(),
      mime = ct.split(';')[0]; // raw file body (Shortcuts: Request Body = File)
    files.push(
      new File(
        [b],
        req.headers.get('x-filename') || `shared.${(mime.split('/')[1] || 'bin').replace('jpeg', 'jpg')}`,
        { type: mime },
      ),
    );
  } else {
    const raw = await req.text();
    try {
      f = JSON.parse(raw);
      if (typeof f !== 'object' || !f) f = { text: raw };
    } catch {
      f = { text: raw };
    }
  }
  let url: string | null = f.url || null,
    content: string = String(f.text || f.content || '').trim(),
    kind = 'note',
    title = String(f.title || ''),
    file: string | null = null,
    image: string | null = null;
  const grp = new URL(req.url).searchParams.get('group') || req.headers.get('x-group') || null; // same group id => same post
  const urls = [...new Set(content.match(/https?:\/\/\S+/g) || [])]; // several pasted links => one item each
  if (
    !files.length &&
    !f.url &&
    urls.length > 1 &&
    content.replace(/https?:\/\/\S+/g, '').trim().length < 160
  ) {
    const ids: string[] = [];
    for (const u of urls.slice(0, 30)) {
      const r = await (
        await create(
          new Request(req.url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ url: u }),
          }),
          env,
          ctx,
        )
      ).json<any>();
      ids.push(r.id);
    }
    return json({ ok: true, ids }, 201);
  }
  const fl = files.filter((x) => x.size).slice(0, 30); // several images => ONE item (max 30)
  if (fl.length) {
    const meta: { key: string; name: string; type: string }[] = [];
    let n = 0;
    for (const x of fl) {
      const nm = (x.name || 'upload').replace(/[^\w.-]/g, '_'),
        t = x.type || '',
        key = `${id}/${n++}-${nm}`;
      await env.FILES.put(key, x.stream(), {
        httpMetadata: { contentType: t || 'application/octet-stream' },
      });
      meta.push({ key, name: nm, type: t });
    }
    const isImg = (m: any) => m.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(m.name);
    file = meta[0].key;
    title = title || meta[0].name;
    kind = isImg(meta[0])
      ? 'image'
      : meta[0].type === 'application/pdf' || /\.pdf$/i.test(meta[0].name)
        ? 'pdf'
        : 'file';
    if (kind === 'image') {
      image = `/api/file/${file}`;
      filesJson = JSON.stringify(meta.filter(isImg));
      if (grp) {
        const ex = await env.DB.prepare(
          'SELECT id,files FROM items WHERE grp=? ORDER BY created DESC LIMIT 1',
        )
          .bind(grp)
          .first<any>();
        if (ex) {
          const all = [...JSON.parse(ex.files || '[]'), ...meta.filter(isImg)].slice(0, 30);
          await env.DB.prepare("UPDATE items SET files=?,grp_at=?,status='pending' WHERE id=?")
            .bind(JSON.stringify(all), Date.now(), ex.id)
            .run();
          later(ctx, env, ex.id, 20000);
          return json({ ok: true, id: ex.id, images: all.length });
        }
      }
    }
  } else if (f.kind === 'code') kind = 'code';
  else {
    const mm = content.match(/https?:\/\/\S+/);
    if (!url && mm && content.length < 400) {
      url = mm[0];
      content = content.replace(mm[0], '').trim();
    }
    if (url) kind = 'link';
  }
  if (thumb && thumb.size && file) {
    await env.FILES.put(`${id}/thumb.jpg`, thumb.stream(), { httpMetadata: { contentType: 'image/jpeg' } });
    image = `/api/file/${id}/thumb.jpg`;
  }
  if (!url && !content && !file) {
    await log(env, 'warn', 'import with empty body (' + ct + ')');
    return json({ error: 'empty' }, 400);
  }
  await env.DB.prepare(
    "INSERT INTO items(id,kind,title,url,content,image,file,created,status,attempts,platform,files,grp,grp_at) VALUES(?,?,?,?,?,?,?,?,'pending',0,?,?,?,?)",
  )
    .bind(
      id,
      kind,
      title,
      url,
      content,
      image,
      file,
      Date.now(),
      platformOf(url),
      filesJson,
      grp,
      grp ? Date.now() : null,
    )
    .run();
  if (grp) later(ctx, env, id, 20000);
  else ctx.waitUntil(enrich(env, id));
  return json({ ok: true, id }, 201);
}
