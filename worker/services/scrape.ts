// Page metadata scraping (YouTube oEmbed, OG tags, readable text).

// ---- Page metadata ----
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

const dec = (s: string) =>
  s.replace(/&(#x?[\da-f]+|amp|lt|gt|quot|apos|copy|nbsp);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    const t: any = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", copy: '©', nbsp: ' ' };
    if (t[k]) return t[k];
    try {
      return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : +k.slice(1));
    } catch {
      return m;
    }
  });

const meta = (h: string, k: string) =>
  dec(
    (h.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*?content=["']([^"']*)["']`, 'i')) ||
      h.match(
        new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*?(?:property|name)=["']${k}["']`, 'i'),
      ))?.[1] || '',
  );

export async function scrape(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:shorts\/|watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
    if (r.ok) {
      const j = await r.json<any>();
      return {
        title: j.title as string,
        image: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`,
        text: `YouTube video "${j.title}" by ${j.author_name}`,
      };
    }
  }
  const r = await fetch(url, {
    redirect: 'follow',
    headers: {
      'user-agent': UA,
      'accept-language': 'en-US,en;q=0.9',
      accept: 'text/html,application/xhtml+xml,*/*',
    },
  });
  if (!r.ok) throw new Error(`page fetch ${r.status} for ${url}`);
  const h = (await r.text()).slice(0, 400000);
  const title = (
    meta(h, 'og:title') ||
    meta(h, 'twitter:title') ||
    dec(h.match(/<title[^>]*>([^<]*)/i)?.[1] || '')
  ).trim();
  let image = meta(h, 'og:image') || meta(h, 'twitter:image');
  if (image)
    try {
      image = new URL(image, url).href;
    } catch {
      image = '';
    }
  const desc = meta(h, 'og:description') || meta(h, 'description');
  const body = dec(
    h
      .replace(/<(script|style|nav|footer|header|svg|noscript)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' '),
  ).slice(0, 5000);
  if (!title && !desc && body.length < 80) throw new Error('page had no readable content (blocked?) ' + url);
  return { title, image, text: (desc + ' ' + body).trim() };
}
