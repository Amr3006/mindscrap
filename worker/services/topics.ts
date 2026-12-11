// Taxonomy: hierarchical topics, items can belong to several.
import type { Env, TN } from '../types';

// ---- Taxonomy: hierarchical topics, items can belong to several ----
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/s$/, '') : w))
    .join(' ');

export const loadTopics = async (env: Env) =>
  (await env.DB.prepare('SELECT id,name,parent_id FROM topics').all()).results as unknown as TN[];

export const treeText = (ts: TN[], parent: string | null = null, d = 0): string =>
  d > 4
    ? ''
    : ts
        .filter((t) => t.parent_id === parent)
        .map((t) => '  '.repeat(d) + '- ' + t.name + '\n' + treeText(ts, t.id, d + 1))
        .join('');

export async function resolvePath(env: Env, ts: TN[], path: string[]): Promise<string | null> {
  let parent: string | null = null,
    made = 0;
  for (const raw of path.slice(0, 3)) {
    const name = String(raw).trim().slice(0, 40);
    if (!name) continue;
    const k = norm(name);
    let n =
      ts.find((t) => t.parent_id === parent && norm(t.name) === k) || ts.find((t) => norm(t.name) === k);
    if (!n) {
      n = { id: crypto.randomUUID().slice(0, 12), name, parent_id: parent };
      ts.push(n);
      made++;
      await env.DB.prepare('INSERT INTO topics(id,name,parent_id,created) VALUES(?,?,?,?)')
        .bind(n.id, name, parent, Date.now())
        .run();
    }
    parent = n.id;
  }
  if (made)
    await env.DB.prepare(
      "INSERT INTO settings VALUES('new_topics',?) ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+?",
    )
      .bind(String(made), made)
      .run();
  return parent;
}

export const setLinks = async (env: Env, id: string, ids: string[]) => {
  await env.DB.prepare('DELETE FROM item_topics WHERE item_id=?').bind(id).run();
  if (ids.length)
    await env.DB.batch(
      ids.map((t) => env.DB.prepare('INSERT OR IGNORE INTO item_topics VALUES(?,?)').bind(id, t)),
    );
};

export async function withTopics(env: Env, rows: any[]) {
  if (!rows.length) return rows;
  const tm: any = {};
  for (const r of (
    await env.DB.prepare(
      `SELECT it.item_id i,t.id,t.name FROM item_topics it JOIN topics t ON t.id=it.topic_id WHERE it.item_id IN (${rows.map(() => '?').join(',')})`,
    )
      .bind(...rows.map((r) => r.id))
      .all()
  ).results as any[])
    (tm[r.i] = tm[r.i] || []).push({ id: r.id, name: r.name });
  return rows.map((r) => ({ ...r, topics: tm[r.id] || [] }));
}
