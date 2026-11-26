import { scrypt as nodeScrypt } from 'node:crypto';
import { HttpError, PersistenceUnavailableError, type WorkerEnv } from './env.ts';
import { dbAll, dbGet, dbRun } from './db.ts';
import { makeId, mapAdminUserRow, writeAuditLog } from './store.ts';
import type { AdminRole, AdminSessionRecord, AdminUserRecord, PublicAdminUser } from './types.ts';

export const SESSION_COOKIE_NAME = '4ever_admin_session';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100_000;

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function fromHex(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  return timingSafeEqualBytes(encoder.encode(a), encoder.encode(b));
}

function randomHex(byteLen: number): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

function randomBase64Url(byteLen: number): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return toHex(new Uint8Array(digest));
}

async function hmacSha256Base64Url(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return toBase64Url(new Uint8Array(sig));
}

function scryptAsync(password: string, salt: string, keylen: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    nodeScrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(new Uint8Array(derivedKey));
    });
  });
}

export function isSessionSecretConfigured(env: WorkerEnv): boolean {
  return Boolean(env.SESSION_SECRET && env.SESSION_SECRET.length >= 16);
}

function getSessionSecret(env: WorkerEnv): string {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) {
    return env.SESSION_SECRET;
  }
  throw new PersistenceUnavailableError(
    'Variable secret Cloudflare SESSION_SECRET manquante ou trop courte (16 caractères min).',
  );
}

/**
 * Hache les nouveaux mots de passe avec PBKDF2-SHA256 WebCrypto (< 2 ms CPU sur Workers Free)
 * tout en préservant la compatibilité complète avec Node.js Express et les hash scrypt existants.
 */
export async function hashPassword(password: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `pbkdf2$sha256$${PBKDF2_ITERATIONS}$${toHex(saltBytes)}$${toHex(new Uint8Array(bits))}`;
}

/**
 * Vérifie aussi bien :
 * - les mots de passe existants dans D1 hachés avec Node scrypt (`${salt}:${hex64}`)
 * - les mots de passe WebCrypto (`pbkdf2$sha256$...`)
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith('pbkdf2$sha256$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 5) return false;
    const iterations = Number(parts[2]);
    const salt = fromHex(parts[3]);
    const original = fromHex(parts[4]);
    if (!iterations || !salt || !original) return false;
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations, hash: 'SHA-256' },
      keyMaterial,
      original.length * 8,
    );
    return timingSafeEqualBytes(new Uint8Array(bits), original);
  }

  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const original = fromHex(originalHex);
  if (!salt || !original) return false;
  const derived = await scryptAsync(password, salt, original.length);
  return timingSafeEqualBytes(derived, original);
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 10) {
    return 'Le mot de passe doit contenir au moins 10 caractères.';
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  }
  return null;
}

export function isSetupTokenConfigured(env: WorkerEnv): boolean {
  return Boolean((env.ADMIN_SETUP_TOKEN || '').trim());
}

export function verifySetupToken(env: WorkerEnv, candidate: string): boolean {
  const expected = (env.ADMIN_SETUP_TOKEN || '').trim();
  if (!expected) return false;
  return timingSafeEqualStrings(candidate.trim(), expected);
}

export async function isAdminConfigured(env: WorkerEnv): Promise<boolean> {
  const row = await dbGet<{ count: number }>(env, 'SELECT COUNT(*) AS count FROM admin_users');
  return Number(row?.count || 0) > 0;
}

export async function isSetupLocked(env: WorkerEnv): Promise<boolean> {
  if (await isAdminConfigured(env)) return true;
  const lockRow = await dbGet<{ value_json: string }>(
    env,
    'SELECT value_json FROM site_settings WHERE key = ?',
    ['_admin_setup_locked'],
  );
  return Boolean(lockRow);
}

export async function createInitialSuperAdmin(
  env: WorkerEnv,
  params: {
    email: string;
    name: string;
    password: string;
    ipAddress: string;
  },
): Promise<AdminUserRecord> {
  if (await isSetupLocked(env)) {
    throw new HttpError(403, 'Initialisation déjà effectuée et verrouillée.');
  }

  const now = new Date().toISOString();
  const user: AdminUserRecord = {
    id: makeId('usr'),
    email: params.email.trim().toLowerCase(),
    name: params.name.trim() || 'Super Administrateur',
    role: 'SUPER_ADMIN',
    passwordHash: await hashPassword(params.password),
    isActive: true,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
  };

  await dbRun(
    env,
    `INSERT INTO admin_users (id, email, name, role, password_hash, is_active, last_login_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      user.email,
      user.name,
      user.role,
      user.passwordHash,
      1,
      user.lastLoginAt,
      user.createdAt,
      user.updatedAt,
    ],
  );

  await dbRun(
    env,
    'INSERT OR IGNORE INTO site_settings (key, value_json, updated_at) VALUES (?, ?, ?)',
    ['_admin_setup_locked', JSON.stringify({ lockedAt: now, superAdminId: user.id }), now],
  );

  await writeAuditLog(env, {
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'ADMIN_SETUP',
    entityType: 'admin_users',
    entityId: user.id,
    summary: `Initialisation unique du compte Super Admin (${user.email}).`,
    ipAddress: params.ipAddress,
  });

  return user;
}

export async function getAdminUserByEmail(
  env: WorkerEnv,
  email: string,
): Promise<AdminUserRecord | null> {
  const row = await dbGet<Record<string, unknown>>(
    env,
    'SELECT * FROM admin_users WHERE email = ?',
    [email.trim().toLowerCase()],
  );
  return row ? mapAdminUserRow(row) : null;
}

export async function getAdminUserById(
  env: WorkerEnv,
  id: string,
): Promise<AdminUserRecord | null> {
  const row = await dbGet<Record<string, unknown>>(
    env,
    'SELECT * FROM admin_users WHERE id = ?',
    [id],
  );
  return row ? mapAdminUserRow(row) : null;
}

export async function listPublicAdminUsers(env: WorkerEnv): Promise<PublicAdminUser[]> {
  const rows = await dbAll<Record<string, unknown>>(
    env,
    'SELECT id, email, name, role, is_active, last_login_at, created_at FROM admin_users ORDER BY created_at ASC',
  );
  return rows.map((r) => ({
    id: String(r.id),
    email: String(r.email),
    name: String(r.name || 'Collaborateur'),
    role: String(r.role || 'EDITOR') as AdminRole,
    isActive: Boolean(r.is_active),
    lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
    createdAt: String(r.created_at),
  }));
}

// ---------- BRUTE-FORCE PROTECTION ----------

export async function checkLoginLockout(
  env: WorkerEnv,
  identifier: string,
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const row = await dbGet<{ attempts: number; locked_until: string | null }>(
    env,
    'SELECT attempts, locked_until FROM login_attempts WHERE identifier = ?',
    [identifier],
  );
  if (!row || !row.locked_until) return { locked: false, retryAfterSeconds: 0 };
  const lockedUntilMs = Date.parse(row.locked_until);
  if (Number.isNaN(lockedUntilMs) || lockedUntilMs <= Date.now()) {
    await dbRun(env, 'DELETE FROM login_attempts WHERE identifier = ?', [identifier]);
    return { locked: false, retryAfterSeconds: 0 };
  }
  return {
    locked: true,
    retryAfterSeconds: Math.ceil((lockedUntilMs - Date.now()) / 1000),
  };
}

export async function recordFailedLogin(env: WorkerEnv, identifier: string): Promise<number> {
  const row = await dbGet<{ attempts: number }>(
    env,
    'SELECT attempts FROM login_attempts WHERE identifier = ?',
    [identifier],
  );
  const attempts = Number(row?.attempts || 0) + 1;
  const now = new Date().toISOString();
  const lockedUntil =
    attempts >= MAX_FAILED_LOGIN_ATTEMPTS
      ? new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString()
      : null;

  await dbRun(
    env,
    `INSERT INTO login_attempts (identifier, attempts, locked_until, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(identifier) DO UPDATE SET
       attempts = excluded.attempts,
       locked_until = excluded.locked_until,
       updated_at = excluded.updated_at`,
    [identifier, attempts, lockedUntil, now],
  );
  return attempts;
}

export async function clearFailedLogins(env: WorkerEnv, identifier: string): Promise<void> {
  await dbRun(env, 'DELETE FROM login_attempts WHERE identifier = ?', [identifier]);
}

// ---------- REVOCABLE SESSIONS ----------

async function signSessionIdAndSecret(
  env: WorkerEnv,
  sessionId: string,
  rawSecret: string,
): Promise<string> {
  const payload = `${sessionId}.${rawSecret}`;
  const sig = await hmacSha256Base64Url(getSessionSecret(env), payload);
  return `${payload}.${sig}`;
}

async function parseSignedCookie(
  env: WorkerEnv,
  cookieValue: string | undefined,
): Promise<{ sessionId: string; rawSecret: string } | null> {
  if (!cookieValue) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 3) return null;
  const [sessionId, rawSecret, sig] = parts;
  if (!sessionId || !rawSecret || !sig) return null;

  const expected = await hmacSha256Base64Url(
    getSessionSecret(env),
    `${sessionId}.${rawSecret}`,
  );
  if (!timingSafeEqualStrings(sig, expected)) return null;
  return { sessionId, rawSecret };
}

export async function createDbSession(
  env: WorkerEnv,
  params: {
    userId: string;
    ipAddress: string;
    userAgent: string;
  },
): Promise<{ cookieValue: string; sessionId: string }> {
  const sessionId = makeId('ses');
  const rawSecret = randomBase64Url(32);
  const tokenHash = await sha256Hex(rawSecret);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  await dbRun(
    env,
    `INSERT INTO admin_sessions (id, user_id, token_hash, ip_address, user_agent, created_at, last_seen_at, expires_at, revoked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      sessionId,
      params.userId,
      tokenHash,
      params.ipAddress.slice(0, 64),
      params.userAgent.slice(0, 240),
      now,
      now,
      expiresAt,
    ],
  );

  await dbRun(env, 'UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?', [
    now,
    now,
    params.userId,
  ]);

  return {
    cookieValue: await signSessionIdAndSecret(env, sessionId, rawSecret),
    sessionId,
  };
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export async function resolveAuthenticatedSession(
  env: WorkerEnv,
  request: Request,
): Promise<{ user: AdminUserRecord; session: AdminSessionRecord } | null> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const parsed = await parseSignedCookie(env, cookies[SESSION_COOKIE_NAME]);
  if (!parsed) return null;

  const sessionRow = await dbGet<Record<string, unknown>>(
    env,
    'SELECT * FROM admin_sessions WHERE id = ? AND revoked_at IS NULL',
    [parsed.sessionId],
  );
  if (!sessionRow) return null;

  const session: AdminSessionRecord = {
    id: String(sessionRow.id),
    userId: String(sessionRow.user_id),
    tokenHash: String(sessionRow.token_hash),
    ipAddress: String(sessionRow.ip_address || ''),
    userAgent: String(sessionRow.user_agent || ''),
    createdAt: String(sessionRow.created_at),
    lastSeenAt: String(sessionRow.last_seen_at),
    expiresAt: String(sessionRow.expires_at),
    revokedAt: sessionRow.revoked_at ? String(sessionRow.revoked_at) : null,
  };

  if (Date.parse(session.expiresAt) <= Date.now()) {
    return null;
  }

  const candidateHash = await sha256Hex(parsed.rawSecret);
  if (!timingSafeEqualStrings(candidateHash, session.tokenHash)) {
    return null;
  }

  const user = await getAdminUserById(env, session.userId);
  if (!user || !user.isActive) return null;

  if (Date.now() - Date.parse(session.lastSeenAt) > 120_000) {
    await dbRun(env, 'UPDATE admin_sessions SET last_seen_at = ? WHERE id = ?', [
      new Date().toISOString(),
      session.id,
    ]);
  }

  return { user, session };
}

export async function requireAuth(
  env: WorkerEnv,
  request: Request,
  allowedRoles?: AdminRole[],
): Promise<{ user: AdminUserRecord; session: AdminSessionRecord }> {
  const resolved = await resolveAuthenticatedSession(env, request);
  if (!resolved) {
    throw new HttpError(401, 'Authentification administrateur requise.');
  }
  if (allowedRoles && !allowedRoles.includes(resolved.user.role)) {
    throw new HttpError(
      403,
      'Droits insuffisants : action réservée au Super Administrateur ou rôle autorisé.',
    );
  }
  return resolved;
}

export async function revokeSessionById(
  env: WorkerEnv,
  sessionId: string,
  ownerUserId?: string,
): Promise<void> {
  if (ownerUserId) {
    await dbRun(
      env,
      'UPDATE admin_sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL',
      [new Date().toISOString(), sessionId, ownerUserId],
    );
    return;
  }
  await dbRun(
    env,
    'UPDATE admin_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
    [new Date().toISOString(), sessionId],
  );
}

export async function revokeOtherSessions(
  env: WorkerEnv,
  userId: string,
  currentSessionId?: string,
): Promise<void> {
  const now = new Date().toISOString();
  if (currentSessionId) {
    await dbRun(
      env,
      'UPDATE admin_sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL',
      [now, userId, currentSessionId],
    );
  } else {
    await dbRun(
      env,
      'UPDATE admin_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL',
      [now, userId],
    );
  }
}

export async function listUserActiveSessions(
  env: WorkerEnv,
  userId: string,
): Promise<AdminSessionRecord[]> {
  const now = new Date().toISOString();
  const rows = await dbAll<Record<string, unknown>>(
    env,
    'SELECT * FROM admin_sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_seen_at DESC',
    [userId, now],
  );
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    tokenHash: '',
    ipAddress: String(r.ip_address || ''),
    userAgent: String(r.user_agent || ''),
    createdAt: String(r.created_at),
    lastSeenAt: String(r.last_seen_at),
    expiresAt: String(r.expires_at),
    revokedAt: null,
  }));
}

export function buildSessionSetCookieHeader(request: Request, cookieValue: string): string {
  const url = new URL(request.url);
  const isHttps =
    url.protocol === 'https:' || request.headers.get('X-Forwarded-Proto') === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(cookieValue)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(request: Request): string {
  const url = new URL(request.url);
  const isHttps =
    url.protocol === 'https:' || request.headers.get('X-Forwarded-Proto') === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export { randomHex };
