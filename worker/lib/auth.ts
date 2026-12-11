// Cloudflare Access JWT verification (RS256, certs fetched from the team domain).
import type { Env } from '../types';

const b64 = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

let jwks: any;

export async function authorized(req: Request, env: Env) {
  const t = req.headers.get('Cf-Access-Jwt-Assertion');
  if (!t) return false;
  const [h, p, s] = t.split('.');
  if (!s) return false;
  try {
    const hd = JSON.parse(atob(h.replace(/-/g, '+').replace(/_/g, '/')));
    if (!jwks) jwks = await (await fetch(`https://${env.TEAM_DOMAIN}/cdn-cgi/access/certs`)).json();
    const jwk = jwks.keys.find((k: any) => k.kid === hd.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    if (
      !(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(s), new TextEncoder().encode(h + '.' + p)))
    )
      return false;
    const c = JSON.parse(new TextDecoder().decode(b64(p)));
    if (
      ![].concat(c.aud).includes(env.POLICY_AUD as never) ||
      c.exp * 1000 < Date.now() ||
      c.iss !== `https://${env.TEAM_DOMAIN}`
    )
      return false;
    return c.email
      ? env.OWNER_EMAIL.toLowerCase()
          .split(',')
          .map((x: string) => x.trim())
          .includes(c.email.toLowerCase())
      : !!env.SERVICE_CN && c.common_name === env.SERVICE_CN;
  } catch {
    return false;
  }
}
