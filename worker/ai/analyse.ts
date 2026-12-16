// Prompt + parsing for item analysis (title, summary, tags, format, topics).
import { cfg } from '../lib/db';
import { chat, pj, textModel, visionModel } from './provider';
import type { Env } from '../types';

export async function analyse(
  env: Env,
  a: { url: string | null; title: string; text: string; img: string | null; more?: string[]; tree: string },
) {
  const lang = (await cfg(env, 'ai_lang')) || 'English'; // chosen in Settings; applies to new analyses only
  const p =
    `You catalog items for a private knowledge library. ALWAYS write the title, summary and tags in ${lang}, translating from any language (do not answer in the language of the content unless it is ${lang}). Reuse existing topic names exactly as they are; write only NEW topic names in ${lang}.
EXISTING TOPIC TREE (subjects):
${a.tree || '(empty)'}
Return ONLY JSON: {"title":"short descriptive title, max 8 words","summary":"1-2 sentences: what it is and why it is useful","tags":["3-8 lowercase attribute tags: format (short, video, tutorial, collab), people, style, brand, price..."],"category":"MEDIA FORMAT: video|short|article|tutorial|repository|document|podcast|design|code|recipe|research|quote|product|place|other","topics":[["Broad","Narrow"]]}
Topic rules: give 1-3 paths, each root-to-leaf, max depth 3. Use SEVERAL paths when the item truly spans independent subjects (e.g. a VTuber playing Minecraft -> ["VTubers"] and ["Gaming","Minecraft"]). Platform (YouTube, Reddit...) and media format are tracked separately: never use them as topics. Topics are SUBJECTS (e.g. VTubers, Baking, Cryptography). Reuse existing names EXACTLY, but only when they truly describe THIS item's content (judge by the content itself, never by popularity or an old title). If the subject differs from the closest existing topic (e.g. caramel vs cake), pick or create the topic that matches. Add a new node only if nothing existing covers the subject; prefer a subtopic under an existing topic over a new root. Never create near-duplicates (plural/singular, "X videos" vs "X"). Formats and attributes (video, short, collab, review, tutorial) belong in tags, not topics. A meaningful sub-area of a subject may be a subtopic.
` +
    (a.img
      ? 'The attached image IS the item: describe what it shows, read visible text, product names and prices.\n'
      : '') +
    `URL: ${a.url || '-'}\nTitle: ${a.title || '-'}\nContent (may be garbled PDF text): ${a.text.slice(0, 4000) || '-'}`;
  const content: any = a.img
    ? [
        { type: 'text', text: p },
        ...[a.img, ...(a.more || [])].map((u) => ({ type: 'image_url', image_url: { url: u } })),
      ]
    : p;
  const o = pj(
    await chat(env, a.img ? await visionModel(env) : await textModel(env), [{ role: 'user', content }]),
  );
  if (!o.title || !o.summary) throw new Error('AI answer missing title/summary');
  const paths = (Array.isArray(o.topics) ? o.topics : [])
    .map((x: any) =>
      (Array.isArray(x) ? x : String(x).split('>')).map((z: any) => String(z).trim()).filter(Boolean),
    )
    .filter((x: string[]) => x.length)
    .slice(0, 3);
  return {
    title: String(o.title).slice(0, 120),
    summary: String(o.summary),
    tags: (Array.isArray(o.tags) ? o.tags : [])
      .map((t: any) => String(t).toLowerCase().replace(/,/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 8)
      .join(','),
    category: String(o.category || 'other'),
    paths,
  };
}
