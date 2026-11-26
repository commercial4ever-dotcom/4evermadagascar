import { PersistenceUnavailableError, type D1DatabaseLike, type WorkerEnv } from './env.ts';

type SqlParam = string | number | null | Uint8Array;

function normalizeParams(params: unknown[]): SqlParam[] {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (typeof p === 'string' || typeof p === 'number' || p instanceof Uint8Array) return p;
    return String(p);
  });
}

export function getD1Binding(env: WorkerEnv): D1DatabaseLike {
  if (!env.DB) {
    throw new PersistenceUnavailableError(
      'Binding natif Cloudflare D1 (env.DB) absent. Vérifiez [[d1_databases]] dans wrangler.toml.',
    );
  }
  return env.DB;
}

export async function dbAll<T = Record<string, unknown>>(
  env: WorkerEnv,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const db = getD1Binding(env);
  const cleanParams = normalizeParams(params);
  try {
    const stmt = db.prepare(sql);
    const bound = cleanParams.length > 0 ? stmt.bind(...cleanParams) : stmt;
    const res = await bound.all<T>();
    return Array.isArray(res.results) ? res.results : [];
  } catch (err) {
    throw new PersistenceUnavailableError(
      `Erreur Cloudflare D1 : ${err instanceof Error ? err.message : 'requête impossible'}`,
    );
  }
}

export async function dbGet<T = Record<string, unknown>>(
  env: WorkerEnv,
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await dbAll<T>(env, sql, params);
  return rows[0] ?? null;
}

export async function dbRun(
  env: WorkerEnv,
  sql: string,
  params: unknown[] = [],
): Promise<void> {
  const db = getD1Binding(env);
  const cleanParams = normalizeParams(params);
  try {
    const stmt = db.prepare(sql);
    const bound = cleanParams.length > 0 ? stmt.bind(...cleanParams) : stmt;
    await bound.run();
  } catch (err) {
    throw new PersistenceUnavailableError(
      `Erreur Cloudflare D1 : ${err instanceof Error ? err.message : 'écriture impossible'}`,
    );
  }
}

let verifiedSchema = false;

/**
 * Vérifie de manière ultra-légère (1 requête mise en cache par isolate) que les tables principales existent
 * dans la base D1 existante (`forever-madagascar-db`) sans recréer ni modifier les données.
 */
export async function ensureD1Ready(env: WorkerEnv): Promise<void> {
  getD1Binding(env);
  if (verifiedSchema) return;
  const row = await dbGet<{ name: string }>(
    env,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'admin_users' LIMIT 1",
  );
  if (!row) {
    throw new PersistenceUnavailableError(
      'Les tables D1 ne sont pas encore initialisées. Exécutez les migrations 0001 et 0002 sur forever-madagascar-db.',
    );
  }
  verifiedSchema = true;
}

export async function testD1Connection(env: WorkerEnv): Promise<{
  ok: boolean;
  configured: boolean;
  driver: string;
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  if (!env.DB) {
    return {
      ok: false,
      configured: false,
      driver: 'unconfigured',
      latencyMs: Date.now() - started,
      message: 'Binding natif Cloudflare D1 (DB) manquant.',
    };
  }

  try {
    await ensureD1Ready(env);
    const token = `check_${Date.now()}`;
    await dbRun(
      env,
      'INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
      ['_healthcheck_d1', JSON.stringify({ token }), new Date().toISOString()],
    );
    const row = await dbGet<{ value_json: string }>(
      env,
      'SELECT value_json FROM site_settings WHERE key = ?',
      ['_healthcheck_d1'],
    );
    await dbRun(env, 'DELETE FROM site_settings WHERE key = ?', ['_healthcheck_d1']);

    const valid = Boolean(row && row.value_json.includes(token));
    return {
      ok: valid,
      configured: true,
      driver: 'd1-native',
      latencyMs: Date.now() - started,
      message: valid
        ? 'Test lecture/écriture et persistance Cloudflare D1 (binding natif Workers) réussi.'
        : 'Vérification lecture/écriture incohérente.',
    };
  } catch (err) {
    return {
      ok: false,
      configured: Boolean(env.DB),
      driver: 'd1-native',
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message : 'Erreur inconnue Cloudflare D1.',
    };
  }
}
