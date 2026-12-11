// Fetch wrapper for the Worker API.

export const api = async (p: string, o?: RequestInit) => {
  const r = await fetch('/api' + p, o);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
