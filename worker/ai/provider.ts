import { cfg } from '../lib/db';
import type { Env } from '../types';

export const pj = (s: string) => {
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('AI returned no JSON: ' + s.slice(0, 120));
  return JSON.parse(m[0]);
};

export async function chat(env: Env, model: string, prompt: string, images: string[] = []): Promise<string> {
  if (!env.API_KEY) throw new Error('API_KEY secret is not set');
  if (!/^gemini-[a-z0-9.-]+$/i.test(model)) throw new Error('Enter a Gemini model ID in Settings');
  const parts = [
    { text: prompt },
    ...images.map((url) => {
      const match = /^data:(image\/[\w.+-]+);base64,/.exec(url);
      if (!match) throw new Error('Expected a base64 image');
      return { inlineData: { mimeType: match[1], data: url.slice(match[0].length) } };
    }),
  ];
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.API_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts }] }),
    },
  );
  if (!response.ok) throw new Error(`Gemini ${response.status} (${model}): ${response.statusText}`);
  const result: { candidates?: { content?: { parts?: { thought?: boolean; text?: string }[] } }[] } =
    await response.json();
  const text = result.candidates?.[0]?.content?.parts?.filter((part) => !part.thought)
    .map((part) => part.text).join('').trim();
  if (!text) throw new Error('Gemini returned empty content');
  return text;
}

export async function textModel(env: Env) {
  return (await cfg(env, 'ai_model')) || env.AI_MODEL;
}

export async function visionModel(env: Env) {
  return (await cfg(env, 'ai_vision_model')) || env.AI_VISION_MODEL || (await textModel(env));
}
