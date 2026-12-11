// Weak server-side PDF text fallback (the app extracts text on-device with pdf.js).

// ---- PDF text (Flate streams + text operators; works for most text PDFs, not scans) ----
export async function pdfText(buf: ArrayBuffer): Promise<string> {
  const b = new Uint8Array(buf),
    s = new TextDecoder('latin1').decode(b);
  let out = '';
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s)) && out.length < 20000) {
    const st = m.index + m[0].length,
      en = s.indexOf('endstream', st);
    if (en < 0) break;
    re.lastIndex = en;
    let chunk: Uint8Array = b.subarray(st, en);
    try {
      const ds = new DecompressionStream('deflate'),
        w = ds.writable.getWriter();
      w.write(chunk).catch(() => {});
      w.close().catch(() => {});
      chunk = new Uint8Array(await new Response(ds.readable).arrayBuffer());
    } catch {
      continue;
    }
    const t = new TextDecoder('latin1').decode(chunk);
    if (!/\bBT\b/.test(t)) continue;
    for (const mm of t.matchAll(/\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^)\\]|\\.)*)\)\s*Tj/g)) {
      const part = mm[1] ?? mm[2] ?? '';
      out += ([...part.matchAll(/\(((?:[^)\\]|\\.)*)\)/g)].map((x) => x[1]).join('') || part) + ' ';
    }
  }
  return out
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\\d{3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
