// D1 helpers: error log and settings lookup.
import type { Env } from '../types';

export async function log(env: Env, level: string, msg: string) {
  try {
    await env.DB.prepare('INSERT INTO logs(ts,level,msg) VALUES(?,?,?)')
      .bind(Date.now(), level, msg.slice(0, 500))
      .run();
    await env.DB.prepare('DELETE FROM logs WHERE id<(SELECT MAX(id)-200 FROM logs)').run();
  } catch {}
}

export const cfg = async (env: Env, k: string) =>
  (await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind(k).first<{ v: string }>())?.v || '';
