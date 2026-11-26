export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success?: boolean; meta?: Record<string, unknown> }>;
  run(): Promise<{ success: boolean; meta?: Record<string, unknown> }>;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch?<T = unknown>(statements: D1PreparedStatementLike[]): Promise<Array<{ results?: T[]; success: boolean }>>;
  exec?(query: string): Promise<{ count: number; duration: number }>;
}

export interface AssetsFetcherLike {
  fetch(input: Request | string | URL, init?: RequestInit): Promise<Response>;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface WorkerEnv {
  DB?: D1DatabaseLike;
  ASSETS?: AssetsFetcherLike;
  NODE_ENV?: string;
  APP_URL?: string;
  SESSION_SECRET?: string;
  ADMIN_SETUP_TOKEN?: string;
  GEMINI_API_KEY?: string;
  QUOTE_RECIPIENT_EMAIL?: string;
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  EMAIL_FROM?: string;
  CLOUDFLARE_R2_PUBLIC_BUCKET?: string;
  CLOUDFLARE_R2_PRIVATE_BUCKET?: string;
}

export class PersistenceUnavailableError extends Error {
  statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'PersistenceUnavailableError';
  }
}

export class HttpError extends Error {
  statusCode: number;
  code?: string;
  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}
