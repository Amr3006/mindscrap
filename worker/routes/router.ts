// Request router: authenticates, then dispatches to the route groups.
import { authorized } from '../lib/auth';
import { json } from '../lib/http';
import { itemRoutes } from './items';
import { settingsRoutes } from './settings';
import { topicRoutes } from './topics';
import type { Env } from '../types';

export async function handle(req: Request, env: Env, ctx: ExecutionContext) {
  const u = new URL(req.url),
    p = u.pathname,
    m = req.method;
  if (!(await authorized(req, env))) return json({ error: 'unauthorized' }, 401);
  return (
    (await itemRoutes(req, env, ctx, u, p, m)) ??
    (await topicRoutes(req, env, ctx, u, p, m)) ??
    (await settingsRoutes(req, env, ctx, u, p, m)) ??
    json({ error: 'not found' }, 404)
  );
}
