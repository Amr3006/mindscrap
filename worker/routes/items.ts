// Item routes: list, facets, create/import, item CRUD, retry, PDF text upload, file download.
import { json } from '../lib/http';
import { create } from '../services/create';
import { enrich } from '../services/enrich';
import { PLATFORMS } from '../services/platforms';
import { loadTopics, resolvePath, setLinks, withTopics } from '../services/topics';
import type { Env } from '../types';

export async function itemRoutes(
  req: Request,
  env: Env,
  ctx: ExecutionContext,
  u: URL,
  p: string,
  m: string,
): Promise<Response | null> {
  if (p === '/api/items' && m === 'GET') {
    const q = u.searchParams,
      w: string[] = [],
      a: any[] = [];
    const csv = (k: string) => (q.get(k) || '').split(',').filter(Boolean);
    const sortSql: any =
      {
        new: 'created DESC',
        old: 'created ASC',
        az: 'title COLLATE NOCASE ASC',
        za: 'title COLLATE NOCASE DESC',
      }[q.get('sort') || 'new'] || 'created DESC';
    const inl = (col: string, v: string[]) => {
      if (v.length) {
        w.push(`${col} IN (${v.map(() => '?').join(',')})`);
        a.push(...v);
      }
    };
    if (q.get('q')) {
      const l = `%${q.get('q')}%`;
      w.push(
        '(title LIKE ? OR summary LIKE ? OR tags LIKE ? OR content LIKE ? OR url LIKE ? OR id IN (SELECT it.item_id FROM item_topics it JOIN topics t ON t.id=it.topic_id WHERE t.name LIKE ?))',
      );
      a.push(l, l, l, l, l, l);
    }
    inl('kind', csv('kinds'));
    inl('platform', csv('platforms'));
    inl('category', csv('formats')); // OR within a dimension, AND between dimensions
    const st = csv('status');
    if (st.includes('fav')) w.push('fav=1');
    w.push(st.includes('archived') ? 'archived=1' : 'COALESCE(archived,0)=0');
    if (st.includes('uncat')) w.push('id NOT IN (SELECT item_id FROM item_topics)');
    if (q.get('tag')) {
      w.push("(','||tags||',') LIKE ?");
      a.push(`%,${q.get('tag')},%`);
    }
    const tp = csv('topics');
    if (tp.length) {
      const ts = await loadTopics(env);
      const sub = (id: string) => {
        const ds = [id];
        for (let i = 0; i < ds.length; i++)
          for (const t of ts) if (t.parent_id === ds[i] && !ds.includes(t.id)) ds.push(t.id);
        return ds;
      };
      const cl = (ds: string[]) =>
        `id IN (SELECT item_id FROM item_topics WHERE topic_id IN (${ds.map(() => '?').join(',')}))`;
      const sets = tp.map(sub);
      if (q.get('tmode') === 'and')
        for (const ds of sets) {
          w.push(cl(ds));
          a.push(...ds);
        }
      else {
        const un = [...new Set(sets.flat())];
        w.push(cl(un));
        a.push(...un);
      }
    }
    if (+(q.get('from') || 0)) {
      w.push('created>=?');
      a.push(+q.get('from')!);
    }
    if (+(q.get('to') || 0)) {
      w.push('created<=?');
      a.push(+q.get('to')!);
    }
    if (q.get('before') && (q.get('sort') || 'new') === 'new') {
      w.push('created<?');
      a.push(+q.get('before')!);
    }
    const rows = (
      await env.DB.prepare(
        `SELECT * FROM items WHERE ${w.join(' AND ')} ORDER BY ${sortSql},id LIMIT ? OFFSET ?`,
      )
        .bind(...a, Math.min(+(q.get('limit') || 30), 60), +(q.get('offset') || 0))
        .all()
    ).results as any[];
    return json(await withTopics(env, rows));
  }
  if (p === '/api/facets' && m === 'GET') {
    const lab: any = Object.fromEntries(PLATFORMS.map((x) => [x[0], x[1]]));
    const pl = (
      await env.DB.prepare(
        'SELECT platform id,COUNT(*) n FROM items WHERE platform IS NOT NULL AND COALESCE(archived,0)=0 GROUP BY platform ORDER BY n DESC',
      ).all()
    ).results as any[];
    const fm = (
      await env.DB.prepare(
        "SELECT category id,COUNT(*) n FROM items WHERE category IS NOT NULL AND category!='' AND COALESCE(archived,0)=0 GROUP BY category ORDER BY n DESC",
      ).all()
    ).results;
    return json({ platforms: pl.map((x) => ({ ...x, label: lab[x.id] || 'Website' })), formats: fm });
  }
  if ((p === '/api/items' || p === '/api/import') && m === 'POST') return create(req, env, ctx);
  let x = p.match(/^\/api\/items\/([\w-]+)$/);
  if (x && m === 'GET') {
    const r = await env.DB.prepare('SELECT * FROM items WHERE id=?').bind(x[1]).first<any>();
    if (!r) return json({ error: 'not found' }, 404);
    return json((await withTopics(env, [r]))[0]);
  }
  if (x && m === 'PATCH') {
    const j = await req.json<any>();
    if ('tags' in j)
      j.tags = String(j.tags)
        .split(',')
        .map((z: string) => z.trim().toLowerCase())
        .filter(Boolean)
        .join(',');
    const ks = ['title', 'summary', 'tags', 'category', 'fav', 'content', 'archived'].filter((k) => k in j);
    if (ks.length)
      await env.DB.prepare(`UPDATE items SET ${ks.map((k) => k + '=?').join(',')} WHERE id=?`)
        .bind(...ks.map((k) => j[k]), x[1])
        .run();
    if ('content' in j) {
      await env.DB.prepare("UPDATE items SET status='pending',attempts=0 WHERE id=?").bind(x[1]).run();
      ctx.waitUntil(enrich(env, x[1]));
    } // edited text => re-analyze
    if (Array.isArray(j.topics)) {
      const ts = await loadTopics(env),
        ids: string[] = [];
      for (const z of j.topics) {
        const t = await resolvePath(env, ts, String(z).split('>'));
        if (t) ids.push(t);
      }
      await setLinks(env, x[1], ids);
    }
    return json(
      (
        await withTopics(env, [
          await env.DB.prepare('SELECT * FROM items WHERE id=?').bind(x[1]).first<any>(),
        ])
      )[0],
    );
  }
  if (x && m === 'DELETE') {
    const it = await env.DB.prepare('SELECT file,files FROM items WHERE id=?').bind(x[1]).first<any>();
    if (it?.file) {
      for (const m of JSON.parse(it.files || '[]')) await env.FILES.delete(m.key);
      await env.FILES.delete(it.file);
      await env.FILES.delete(`${x[1]}/thumb.jpg`);
      await env.FILES.delete(`${x[1]}/card.jpg`);
    }
    await env.DB.prepare('DELETE FROM items WHERE id=?').bind(x[1]).run();
    await env.DB.prepare('DELETE FROM item_topics WHERE item_id=?').bind(x[1]).run();
    return json({ ok: true });
  }
  x = p.match(/^\/api\/items\/([\w-]+)\/retry$/);
  if (x && m === 'POST') {
    await env.DB.prepare("UPDATE items SET status='pending',attempts=0 WHERE id=?").bind(x[1]).run();
    ctx.waitUntil(enrich(env, x[1]));
    return json({ ok: true });
  }
  x = p.match(/^\/api\/items\/([\w-]+)\/pdf$/);
  if (x && m === 'POST') {
    const fd = await req.formData(),
      text = String(fd.get('text') || ''),
      th = fd.get('thumb') as any; // text + page-1 thumbnail extracted on the device
    if (th && typeof th !== 'string') {
      await env.FILES.put(`${x[1]}/thumb.jpg`, th.stream(), { httpMetadata: { contentType: 'image/jpeg' } });
      await env.DB.prepare('UPDATE items SET image=? WHERE id=?')
        .bind(`/api/file/${x[1]}/thumb.jpg`, x[1])
        .run();
    }
    await env.DB.prepare("UPDATE items SET content=?,status='pending',attempts=0 WHERE id=?")
      .bind(text.slice(0, 20000), x[1])
      .run();
    ctx.waitUntil(enrich(env, x[1]));
    return json({ ok: true });
  }
  x = p.match(/^\/api\/items\/([\w-]+)\/cardthumb$/);
  if (x && m === 'POST') {
    const th = (await req.formData()).get('thumb') as any; // small JPEG for cards, made on the device
    if (!th || typeof th === 'string') return json({ error: 'no thumb' }, 400);
    await env.FILES.put(`${x[1]}/card.jpg`, th.stream(), { httpMetadata: { contentType: 'image/jpeg' } });
    return json({ ok: true });
  }
  x = p.match(/^\/api\/file\/(.+)$/);
  if (x && m === 'GET') {
    const o = await env.FILES.get(decodeURIComponent(x[1]));
    if (!o) return json({ error: 'not found' }, 404);
    return new Response(o.body, {
      headers: {
        'content-type': o.httpMetadata?.contentType || 'application/octet-stream',
        'cache-control': 'private, max-age=3600',
        'content-disposition': 'inline',
      },
    });
  }
  return null;
}
