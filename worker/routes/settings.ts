// Settings, AI test and log routes.
import { chat, textModel } from '../ai/provider';
import { cfg, log } from '../lib/db';
import { json } from '../lib/http';
import type { Env } from '../types';

export async function settingsRoutes(
  req: Request,
  env: Env,
  ctx: ExecutionContext,
  u: URL,
  p: string,
  m: string,
): Promise<Response | null> {
  if (p === '/api/settings' && m === 'GET')
    return json({
      ai_model: await cfg(env, 'ai_model'),
      ai_vision_model: await cfg(env, 'ai_vision_model'),
      model_default: env.AI_MODEL,
      vision_default: env.AI_VISION_MODEL || '',
      key_set: !!env.API_KEY,
      ai_lang: (await cfg(env, 'ai_lang')) || 'English',
    });
  if (p === '/api/settings' && m === 'PUT') {
    const j = await req.json<any>();
    for (const k of ['ai_model', 'ai_vision_model', 'ai_lang'])
      if (k in j)
        await env.DB.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)')
          .bind(k, String(j[k]).trim().slice(0, 100))
          .run();
    return json({ ok: true });
  }
  if (p === '/api/ai-test' && m === 'POST') {
    try {
      return json({
        ok: true,
        model: await textModel(env),
        reply: (await chat(env, await textModel(env), [{ role: 'user', content: 'Reply with: OK' }])).slice(
          0,
          80,
        ),
      });
    } catch (e: any) {
      await log(env, 'error', 'ai-test: ' + e.message);
      return json({ ok: false, error: e.message });
    }
  }
  if (p === '/api/logs' && m === 'GET')
    return json((await env.DB.prepare('SELECT * FROM logs ORDER BY id DESC LIMIT 60').all()).results);
  if (p === '/api/logs' && m === 'DELETE') {
    await env.DB.prepare('DELETE FROM logs').run();
    return json({ ok: true });
  }
  return null;
}
