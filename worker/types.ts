// Shared worker types.

export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  ASSETS: Fetcher;
  API_KEY: string;
  TEAM_DOMAIN: string;
  POLICY_AUD: string;
  OWNER_EMAIL: string;
  SERVICE_CN: string;
  AI_MODEL: string;
  AI_VISION_MODEL: string;
  AI_BASE_URL: string;
  AI_USER_AGENT: string;
}

export type TN = { id: string; name: string; parent_id: string | null };
