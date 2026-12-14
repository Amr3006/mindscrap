// Topic routes: tree and AI tidy.
import { log } from '../lib/db';
import { json } from '../lib/http';
import { tidy } from '../services/tidy';
import { loadTopics } from '../services/topics';
import type { Env } from '../types';

export async function topicRoutes(
  req: Request,
  env: Env,
  ctx: ExecutionContext,
  u: URL,
  p: string,
  m: string,
): Promise<Response | null> {
  if (p === '/api/topics' && m === 'GET') {
    const ts = await loadTopics(env),
      direct = new Map<string, Set<string>>();
    for (const l of (await env.DB.prepare('SELECT it.topic_id t,it.item_id i FROM item_topics it JOIN items x ON x.id=it.item_id WHERE COALESCE(x.archived,0)=0').all())
      .results as any[]) {
      if (!direct.has(l.t)) direct.set(l.t, new Set());
      direct.get(l.t)!.add(l.i);
    }
    const sub = (id: string, d = 0): Set<string> => {
      const r = new Set(direct.get(id) || []);
      if (d < 5) for (const t of ts) if (t.parent_id === id) sub(t.id, d + 1).forEach((v) => r.add(v));
      return r;
    };
    return json(ts.map((t) => ({ ...t, n: sub(t.id).size })).filter((t) => t.n > 0));
  }
  if (p === '/api/topics/tidy' && m === 'POST') {
    try {
      return json(await tidy(env));
    } catch (e: any) {
      await log(env, 'error', 'tidy: ' + e.message);
      return json({ error: e.message }, 502);
    }
  }
  return null;
}
