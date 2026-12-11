// Shared types and defaults.

export type Tp = { id: string; name: string; parent_id: string | null; n: number };

export type Item = {
  id: string;
  kind: string;
  title: string;
  url: string | null;
  content: string;
  summary: string;
  tags: string;
  category: string;
  platform: string | null;
  archived: number;
  image: string | null;
  file: string | null;
  fav: number;
  status: string;
  created: number;
  files: string | null;
  topics: { id: string; name: string }[];
};

export type Fac = {
  platforms: { id: string; label: string; n: number }[];
  formats: { id: string; n: number }[];
};

export type F = {
  kinds: string[];
  platforms: string[];
  formats: string[];
  topics: string[];
  tmode: 'or' | 'and';
  status: string[];
  date: string;
  from: string;
  to: string;
  tag: string;
};

export const F0: F = {
  kinds: [],
  platforms: [],
  formats: [],
  topics: [],
  tmode: 'or',
  status: [],
  date: '',
  from: '',
  to: '',
  tag: '',
};

export type ListKey = 'kinds' | 'platforms' | 'formats' | 'topics' | 'status';
