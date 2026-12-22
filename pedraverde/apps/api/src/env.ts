export interface Env {
  DB: D1Database;
  TIMEZONE: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  /** Só no computador (.dev.vars): endereço do front em desenvolvimento. */
  APP_URL?: string;
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });
