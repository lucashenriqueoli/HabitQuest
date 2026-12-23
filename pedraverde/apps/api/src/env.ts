export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  DB: D1Database;
  TIMEZONE: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  /** Só no computador (.dev.vars): endereço do front em desenvolvimento. */
  APP_URL?: string;
  LOGIN_LIMIT: RateLimiter;
  API_LIMIT: RateLimiter;
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });
