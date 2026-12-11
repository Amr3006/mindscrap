// localStorage preferences (ms_* keys).

export const pref = (k: string, d: string) => {
  try {
    return localStorage.getItem('ms_' + k) || d;
  } catch {
    return d;
  }
};

export const save = (k: string, v: string) => {
  try {
    localStorage.setItem('ms_' + k, v);
  } catch {}
};
