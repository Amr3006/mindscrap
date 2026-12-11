// Worker entry: fetch handler and cron (retry failed analysis, scheduled topic tidy).
import { cfg, log } from './lib/db';
import { json } from './lib/http';
import { handle } from './routes/router';
import { enrich } from './services/enrich';
import { tidy } from './services/tidy';
import type { Env } from './types';

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext) {
    try {
      return await handle(req, env, ctx);
    } catch (e: any) {
      await log(env, 'error', `${req.method} ${new URL(req.url).pathname}: ${e?.message}`);
      return json({ error: 'server error', message: String(e?.message) }, 500);
    }
  },
  async scheduled(_e: any, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        const rows = (
          await env.DB.prepare(
            "SELECT id FROM items WHERE status!='done' AND attempts<6 ORDER BY attempts,created DESC LIMIT 5",
          ).all()
        ).results as any[];
        for (const r of rows) await enrich(env, r.id);
        if ((await cfg(env, 'tidy_due')) === '1' || +((await cfg(env, 'new_topics')) || 0) >= 4)
          await tidy(env).catch(async (e: any) => {
            await log(env, 'error', 'tidy: ' + e.message);
          });
      })(),
    );
  },
};
