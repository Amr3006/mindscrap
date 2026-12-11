// AI provider (OpenAI-compatible, AgentRouter). Swap chat() to change provider.
import { cfg } from '../lib/db';
import type { Env } from '../types';

export const pj = (s: string) => {
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('AI returned no JSON: ' + s.slice(0, 120));
  return JSON.parse(m[0]);
};

// ---- AI provider (OpenAI-compatible; AgentRouter). Swap this one function to change provider. ----
export async function chat(env: Env, model: string, messages: any[]): Promise<string> {
  if (!env.API_KEY) throw new Error('API_KEY secret is not set');
  const base = env.AI_BASE_URL || 'https://agentrouter.org/v1',
    headers = {
      Authorization: 'Bearer ' + env.API_KEY,
      'User-Agent': env.AI_USER_AGENT || 'claude-cli/2.0.0 (external, cli)',
      'Content-Type': 'application/json',
    };
  const mk = 'api:' + model.replace(/[^\w.-]/g, '_'); // remembers which endpoint a model needs
  if ((await cfg(env, mk)) !== 'responses') {
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, messages, stream: false }),
    });
    const t = await r.text();
    if (r.ok) {
      const c = JSON.parse(t).choices?.[0]?.message?.content;
      if (!c) throw new Error('AI returned empty content');
      return c;
    }
    if (!(r.status === 400 && /\/v1\/responses/.test(t)))
      throw new Error(`AI ${r.status} (${model}): ${t.slice(0, 200)}`);
    await env.DB.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').bind(mk, 'responses').run();
  }
  const input = messages.map((m: any) => ({
    role: m.role,
    content: (typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content).map(
      (c: any) =>
        c.type === 'image_url'
          ? { type: 'input_image', image_url: c.image_url.url }
          : { type: 'input_text', text: c.text },
    ),
  }));
  const r = await fetch(base + '/responses', {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, input, stream: false }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`AI ${r.status} (${model}, responses): ${t.slice(0, 200)}`);
  const j = JSON.parse(t);
  const c =
    j.output_text ||
    (j.output || [])
      .flatMap((o: any) => o.content || [])
      .filter((x: any) => x.type === 'output_text')
      .map((x: any) => x.text)
      .join('');
  if (!c) throw new Error('AI returned empty content');
  return c;
}

export async function textModel(env: Env) {
  return (await cfg(env, 'ai_model')) || env.AI_MODEL;
}

export async function visionModel(env: Env) {
  return (await cfg(env, 'ai_vision_model')) || env.AI_VISION_MODEL || (await textModel(env));
}
