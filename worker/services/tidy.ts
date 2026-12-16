// AI curator that merges, groups and renames topics.
import { chat, pj, textModel } from '../ai/provider';
import { log } from '../lib/db';
import { loadTopics, resolvePath } from './topics';
import type { Env } from '../types';

// AI curator: merges redundant topics, groups related ones under broader parents, fixes names.
export async function tidy(env: Env) {
  let ts = await loadTopics(env);
  let merged = 0,
    groups = 0;
  if (ts.length >= 2) {
    const cnt = new Map(
      (
        await env.DB.prepare('SELECT topic_id,COUNT(*) n FROM item_topics GROUP BY topic_id').all()
      ).results.map((r: any) => [r.topic_id, r.n]),
    );
    const out = pj(
      await chat(env, await textModel(env), [
        {
          role: 'user',
          content: `You curate the topic taxonomy of a personal knowledge library. Keep every topic name in the language it is already written in (never translate names). Topics are SUBJECTS in a tree. Lines: id|parent_id|name|item_count.
${ts.map((t) => [t.id, t.parent_id || '-', t.name, cnt.get(t.id) || 0].join('|')).join('\n')}
Fix problems:
1. merges: redundant or overlapping topics (plural/singular, "X videos"/"X shorts"/"X", synonyms) -> merge "from" into the best "into" (prefer the broader or most used). If the dropped name is a meaningful format/attribute, list it in add_tags (lowercase).
2. groups: 2+ clearly related ROOT topics that deserve a broader parent (e.g. Baking + Recipes -> Food): {"name","children":[ids]}. Do not over-group.
3. renames: fix ugly or inconsistent names (Title Case, singular).
Keep meaningful distinctions as subtopics. Be conservative: if unsure, leave it. Return ONLY JSON {"merges":[{"from":"id","into":"id","add_tags":[]}],"groups":[{"name":"","children":["id"]}],"renames":[{"id":"","name":""}]}`,
        },
      ]),
    );
    const ids = new Set(ts.map((t) => t.id));
    for (const m of out.merges || []) {
      if (!ids.has(m.from) || !ids.has(m.into) || m.from === m.into) continue;
      const moved = (
        await env.DB.prepare('SELECT item_id FROM item_topics WHERE topic_id=?').bind(m.from).all()
      ).results as any[];
      await env.DB.batch([
        env.DB.prepare(
          'INSERT OR IGNORE INTO item_topics SELECT item_id,? FROM item_topics WHERE topic_id=?',
        ).bind(m.into, m.from),
        env.DB.prepare('DELETE FROM item_topics WHERE topic_id=?').bind(m.from),
        env.DB.prepare(
          'UPDATE topics SET parent_id=(SELECT parent_id FROM topics WHERE id=?) WHERE id=? AND parent_id=?',
        ).bind(m.from, m.into, m.from),
        env.DB.prepare('UPDATE topics SET parent_id=? WHERE parent_id=?').bind(m.into, m.from),
        env.DB.prepare('DELETE FROM topics WHERE id=?').bind(m.from),
      ]);
      ids.delete(m.from);
      merged++;
      const tg: string[] = (m.add_tags || [])
        .map((x: any) => String(x).toLowerCase().replace(/,/g, ' ').trim())
        .filter(Boolean);
      if (tg.length)
        for (const r of moved) {
          const it = await env.DB.prepare('SELECT tags FROM items WHERE id=?').bind(r.item_id).first<any>();
          if (!it) continue;
          const set = new Set(
            String(it.tags || '')
              .split(',')
              .filter(Boolean),
          );
          tg.forEach((x) => set.add(x));
          await env.DB.prepare('UPDATE items SET tags=? WHERE id=?')
            .bind([...set].join(','), r.item_id)
            .run();
        }
    }
    ts = await loadTopics(env);
    for (const g of out.groups || []) {
      const ch = (g.children || []).filter((c: string) => ts.some((t) => t.id === c && !t.parent_id));
      if (ch.length < 2 || !g.name) continue;
      const pid = await resolvePath(env, ts, [String(g.name)]);
      if (!pid || ch.includes(pid)) continue;
      await env.DB.batch(
        ch.map((c: string) =>
          env.DB.prepare('UPDATE topics SET parent_id=? WHERE id=? AND parent_id IS NULL').bind(pid, c),
        ),
      );
      ts = await loadTopics(env);
      groups++;
    }
    for (const r of out.renames || [])
      if (ids.has(r.id) && r.name)
        await env.DB.prepare('UPDATE topics SET name=? WHERE id=?')
          .bind(String(r.name).trim().slice(0, 40), r.id)
          .run();
  }
  const rm = await env.DB.prepare(
    'DELETE FROM topics WHERE id NOT IN (SELECT topic_id FROM item_topics) AND id NOT IN (SELECT parent_id FROM topics WHERE parent_id IS NOT NULL)',
  ).run();
  await env.DB.prepare("INSERT OR REPLACE INTO settings VALUES('tidy_due','0')").run();
  await env.DB.prepare("INSERT OR REPLACE INTO settings VALUES('new_topics','0')").run();
  await log(env, 'info', `tidy: merged ${merged}, grouped ${groups}, removed ${rm.meta?.changes || 0} empty`);
  return { merged, groups, removed: rm.meta?.changes || 0 };
}
