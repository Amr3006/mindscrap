// Small formatting / data helpers.

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const isPdf = (f: { type?: string; name?: string }) =>
  f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');

export const gal = (i: { files: string | null }): { key: string; name: string }[] => {
  try {
    return i.files ? JSON.parse(i.files) : [];
  } catch {
    return [];
  }
};
