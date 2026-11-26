import {
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  checkLoginLockout,
  clearFailedLogins,
  createDbSession,
  createInitialSuperAdmin,
  getAdminUserByEmail,
  getAdminUserById,
  hashPassword,
  isAdminConfigured,
  isSessionSecretConfigured,
  isSetupLocked,
  isSetupTokenConfigured,
  listPublicAdminUsers,
  listUserActiveSessions,
  recordFailedLogin,
  requireAuth,
  resolveAuthenticatedSession,
  revokeOtherSessions,
  revokeSessionById,
  validatePasswordStrength,
  verifyPassword,
  verifySetupToken,
} from './lib/auth.ts';
import { dbRun, ensureD1Ready, testD1Connection } from './lib/db.ts';
import {
  HttpError,
  PersistenceUnavailableError,
  type WorkerEnv,
  type WorkerExecutionContext,
} from './lib/env.ts';
import {
  getHttpMailerDriver,
  getRecipientEmail,
  isHttpMailerConfigured,
  sendContactNotification,
  sendQuoteNotification,
} from './lib/mailer.ts';
import {
  OFFICIAL_REALISATION_CATEGORIES,
  createContact,
  createProduct,
  createQuote,
  createRealisation,
  deleteContact,
  deleteMediaAsset,
  deleteProduct,
  deleteRealisation,
  getProductById,
  getProductStats,
  getQuoteById,
  getSiteSettings,
  listAuditLogs,
  listCategories,
  listContacts,
  listMediaAssets,
  listPoles,
  listProducts,
  listQuotes,
  listRealisations,
  makeId,
  queryProductsAdmin,
  replaceCategories,
  saveSiteSettings,
  updateContact,
  updateMediaAsset,
  updatePole,
  updateProduct,
  updateQuote,
  updateRealisation,
  writeAuditLog,
} from './lib/store.ts';
import type {
  AdminRole,
  ContactMessage,
  ContactStatus,
  MediaFolder,
  ProductItem,
  ProductSortOption,
  QuoteProductLine,
  QuoteRequest,
  QuoteStatus,
  RealisationItem,
} from './lib/types.ts';

const ALLOWED_MEDIA_FOLDERS = new Set<MediaFolder>([
  'products',
  'realisations',
  'editorial',
  'illustrations',
  'documents',
  'catalogues',
]);

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, limit = 12, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || entry.resetAt < now) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

function getClientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown'
  ).slice(0, 64);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeFolder(raw: string | undefined): MediaFolder {
  if (raw && ALLOWED_MEDIA_FOLDERS.has(raw as MediaFolder)) {
    return raw as MediaFolder;
  }
  return 'products';
}

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(data), { status, headers });
}

function adminJsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return jsonResponse(data, status, {
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
}

async function readJsonBody<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError(400, 'Corps JSON invalide.');
  }
}

function isAllowedPublicKey(key: string): boolean {
  if (!key || key.includes('..') || key.startsWith('/')) return false;
  const firstSegment = key.split('/')[0];
  return ALLOWED_MEDIA_FOLDERS.has(firstSegment as MediaFolder);
}

async function parseQuotePayload(request: Request): Promise<{
  fields: Record<string, string>;
  hasNonEmptyAttachment: boolean;
}> {
  const ct = (request.headers.get('Content-Type') || '').toLowerCase();
  if (ct.includes('multipart/form-data')) {
    const form = await request.formData();
    const fields: Record<string, string> = {};
    let hasNonEmptyAttachment = false;
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') {
        fields[key] = value;
      } else if (value && typeof value === 'object' && 'size' in value) {
        const fileLike = value as { size: number };
        if (fileLike.size > 0) {
          hasNonEmptyAttachment = true;
        }
      }
    }
    return { fields, hasNonEmptyAttachment };
  }

  const body = await readJsonBody<Record<string, unknown>>(request);
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(body)) {
    if (v !== undefined && v !== null) {
      fields[k] = typeof v === 'string' ? v : JSON.stringify(v);
    }
  }
  return { fields, hasNonEmptyAttachment: false };
}

async function handleApiRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  // 1. HEALTH CHECK
  if (method === 'GET' && pathname === '/api/health') {
    const dbBound = Boolean(env.DB);
    const sessionSecretReady = isSessionSecretConfigured(env);
    const issues: string[] = [];
    const warnings: string[] = [
      'Cloudflare R2 temporairement reporté : téléversements et pièces jointes désactivés en production (base Cloudflare D1 active).',
    ];

    if (!dbBound) {
      issues.push('Binding Cloudflare D1 (env.DB) manquant.');
    }
    if (!sessionSecretReady) {
      issues.push('Secret SESSION_SECRET manquant ou trop court sur le Worker.');
    }

    let dbReachable = dbBound;
    if (dbReachable) {
      try {
        await ensureD1Ready(env);
      } catch (err) {
        dbReachable = false;
        issues.push(err instanceof Error ? err.message : 'Base Cloudflare D1 inaccessible.');
      }
    }

    const persistenceReady = dbReachable && sessionSecretReady;
    return jsonResponse(
      {
        status: persistenceReady ? 'ok' : 'unavailable',
        environment: 'production',
        runtime: 'cloudflare-workers',
        persistenceReady,
        fileStorageAvailable: false,
        dbDriver: dbBound ? 'd1-native' : 'unconfigured',
        storageDriver: 'unconfigured',
        mailerDriver: getHttpMailerDriver(env),
        publicBucket: env.CLOUDFLARE_R2_PUBLIC_BUCKET || null,
        privateBucket: env.CLOUDFLARE_R2_PRIVATE_BUCKET || null,
        sessionSecretConfigured: sessionSecretReady,
        issues,
        warnings,
      },
      persistenceReady ? 200 : 503,
    );
  }

  // Ensure D1 binding & tables before all DB endpoints
  await ensureD1Ready(env);

  // 2. PUBLIC ROUTES
  if (method === 'GET' && pathname === '/api/public/bootstrap') {
    const [categories, products, realisations, poles, settings] = await Promise.all([
      listCategories(env),
      listProducts(env, true),
      listRealisations(env, true),
      listPoles(env),
      getSiteSettings(env),
    ]);

    return jsonResponse({
      categories,
      realisationCategories: OFFICIAL_REALISATION_CATEGORIES,
      products,
      realisations,
      poles,
      settings,
      smtpConfigured: isHttpMailerConfigured(env),
      fileStorageAvailable: false,
    });
  }

  if (method === 'GET' && pathname.startsWith('/api/media/object/')) {
    const encodedKey = pathname.slice('/api/media/object/'.length);
    const rawKey = decodeURIComponent(encodedKey || '');
    const key = rawKey.startsWith('public/') ? rawKey.slice('public/'.length) : rawKey;
    if (!isAllowedPublicKey(key)) {
      return jsonResponse({ error: 'Accès interdit à cette ressource.' }, 403);
    }
    return jsonResponse({ error: 'Stockage média Cloudflare R2 temporairement reporté.' }, 404);
  }

  if (method === 'GET' && pathname === '/api/catalogue-pdf') {
    return jsonResponse(
      {
        available: false,
        error:
          "Le fichier PDF du Catalogue 2027 n'est pas disponible tant que Cloudflare R2 est reporté.",
      },
      404,
    );
  }

  if (method === 'POST' && pathname === '/api/quotes') {
    const ip = getClientIp(request);
    if (!checkRateLimit(`quote:${ip}`, 8, 60_000)) {
      return jsonResponse(
        { error: 'Trop de demandes envoyées. Veuillez patienter quelques instants.' },
        429,
      );
    }

    const { fields, hasNonEmptyAttachment } = await parseQuotePayload(request);
    if (fields.website && fields.website.trim().length > 0) {
      return jsonResponse({ error: 'Requête rejetée par le filtre antispam.' }, 400);
    }

    if (hasNonEmptyAttachment) {
      return jsonResponse(
        {
          error:
            "L'envoi de pièces jointes est temporairement désactivé tant que le stockage Cloudflare R2 n'est pas activé. Envoyez votre demande de devis sans fichier ou transmettez vos visuels à commercial4ever@gmail.com.",
          code: 'FILE_STORAGE_DISABLED',
        },
        503,
      );
    }

    const fullName = (fields.fullName || '').trim();
    const company = (fields.company || '').trim();
    const email = (fields.email || '').trim();
    const phone = (fields.phone || '').trim();
    const serviceOrCategory = (fields.serviceOrCategory || '').trim();
    const dimensions = (fields.dimensions || '').trim();
    const desiredMaterial = (fields.desiredMaterial || '').trim();
    const customizationType = (fields.customizationType || '').trim();
    const desiredDate = (fields.desiredDate || '').trim();
    const description = (fields.description || '').trim();

    if (!fullName || !email || !phone) {
      return jsonResponse(
        { error: 'Veuillez renseigner votre nom, adresse e-mail et numéro de téléphone / WhatsApp.' },
        400,
      );
    }
    if (!isValidEmail(email)) {
      return jsonResponse({ error: 'Adresse e-mail invalide.' }, 400);
    }

    let products: QuoteProductLine[] = [];
    if (fields.products) {
      try {
        const parsed = JSON.parse(fields.products) as Array<Partial<QuoteProductLine>>;
        if (Array.isArray(parsed)) {
          products = parsed
            .filter((item) => item && (item.name || item.code))
            .map((item) => ({
              productId: item.productId || '',
              code: String(item.code || '').trim(),
              name: String(item.name || '').trim(),
              quantity: Math.max(1, Number(item.quantity) || 1),
            }));
        }
      } catch {
        // Ignore malformed products JSON
      }
    }

    const now = new Date();
    const rand = new Uint16Array(1);
    crypto.getRandomValues(rand);
    const refNumber = `DEV-${now.getFullYear()}-${String(1000 + (rand[0] % 9000))}`;

    const quote: QuoteRequest = {
      id: makeId('quote'),
      reference: refNumber,
      fullName,
      company,
      email,
      phone,
      serviceOrCategory,
      products,
      dimensions,
      desiredMaterial,
      customizationType,
      desiredDate,
      description,
      attachmentName: '',
      attachmentKey: '',
      attachmentDriver: 'local',
      emailSent: false,
      emailDeliveryNote: '',
      status: 'Nouveau',
      adminNotes: '',
      createdAt: now.toISOString(),
    };

    const mailResult = await sendQuoteNotification(env, quote);
    quote.emailSent = mailResult.sent;
    quote.emailDeliveryNote = mailResult.note;

    await createQuote(env, quote);

    return jsonResponse(
      {
        ok: true,
        reference: quote.reference,
        emailSent: quote.emailSent,
        emailDeliveryNote: quote.emailDeliveryNote,
        recipientEmail: getRecipientEmail(env),
      },
      201,
    );
  }

  if (method === 'POST' && pathname === '/api/contact') {
    const ip = getClientIp(request);
    if (!checkRateLimit(`contact:${ip}`, 10, 60_000)) {
      return jsonResponse({ error: 'Trop de messages envoyés. Veuillez patienter.' }, 429);
    }

    const body = await readJsonBody<Record<string, string | undefined>>(request);
    if (body.website && body.website.trim().length > 0) {
      return jsonResponse({ error: 'Requête rejetée par le filtre antispam.' }, 400);
    }

    const fullName = (body.fullName || '').trim();
    const email = (body.email || '').trim();
    const phone = (body.phone || '').trim();
    const subject = (body.subject || '').trim();
    const message = (body.message || '').trim();

    if (!fullName || !email || !message) {
      return jsonResponse(
        { error: 'Veuillez remplir votre nom, adresse e-mail et message.' },
        400,
      );
    }
    if (!isValidEmail(email)) {
      return jsonResponse({ error: 'Adresse e-mail invalide.' }, 400);
    }

    const contact: ContactMessage = {
      id: makeId('msg'),
      fullName,
      email,
      phone,
      subject,
      message,
      emailSent: false,
      status: 'Nouveau',
      adminNotes: '',
      createdAt: new Date().toISOString(),
    };

    const mailResult = await sendContactNotification(env, contact);
    contact.emailSent = mailResult.sent;

    await createContact(env, contact);

    return jsonResponse(
      {
        ok: true,
        emailSent: contact.emailSent,
        note: mailResult.note,
        recipientEmail: getRecipientEmail(env),
      },
      201,
    );
  }

  // 3. ADMIN AUTH ROUTES
  if (method === 'GET' && pathname === '/api/admin/status') {
    const configured = await isAdminConfigured(env);
    const locked = await isSetupLocked(env);
    let resolved = null;
    if (isSessionSecretConfigured(env)) {
      resolved = await resolveAuthenticatedSession(env, request).catch(() => null);
    }

    return adminJsonResponse({
      configured,
      locked,
      setupTokenConfigured: isSetupTokenConfigured(env),
      authenticated: Boolean(resolved),
      adminEmail: resolved?.user.email,
      user: resolved
        ? {
            id: resolved.user.id,
            email: resolved.user.email,
            name: resolved.user.name,
            role: resolved.user.role,
            isActive: resolved.user.isActive,
            lastLoginAt: resolved.user.lastLoginAt,
            createdAt: resolved.user.createdAt,
          }
        : undefined,
      dbDriver: 'd1-native',
      storageDriver: 'unconfigured',
      fileStorageAvailable: false,
      publicBucketName: env.CLOUDFLARE_R2_PUBLIC_BUCKET || '4ever-public-media',
      privateBucketName: env.CLOUDFLARE_R2_PRIVATE_BUCKET || '4ever-private-files',
      productionMode: true,
    });
  }

  if (method === 'POST' && pathname === '/api/admin/setup') {
    const ip = getClientIp(request);
    if (!checkRateLimit(`setup:${ip}`, 5, 15 * 60_000)) {
      return adminJsonResponse(
        { error: "Trop de tentatives d'initialisation. Réessayez plus tard." },
        429,
      );
    }

    if (await isSetupLocked(env)) {
      return adminJsonResponse({ error: "L'initialisation est définitivement verrouillée." }, 403);
    }

    if (!isSetupTokenConfigured(env)) {
      return adminJsonResponse(
        {
          error:
            "Variable secret Cloudflare ADMIN_SETUP_TOKEN non configurée avant d'initialiser le compte Super Admin.",
        },
        503,
      );
    }

    const body = await readJsonBody<{
      setupToken?: string;
      email?: string;
      name?: string;
      password?: string;
    }>(request);

    if (!body.setupToken || !verifySetupToken(env, body.setupToken)) {
      await writeAuditLog(env, {
        action: 'ADMIN_SETUP_REJECTED',
        entityType: 'admin_users',
        summary: "Tentative d'initialisation avec un jeton ADMIN_SETUP_TOKEN invalide.",
        ipAddress: ip,
      });
      return adminJsonResponse(
        { error: "Jeton d'initialisation (ADMIN_SETUP_TOKEN) invalide." },
        403,
      );
    }

    const cleanEmail = (body.email || '').trim().toLowerCase();
    const cleanName = (body.name || '').trim() || 'Super Administrateur';
    const cleanPassword = body.password || '';

    if (!isValidEmail(cleanEmail)) {
      return adminJsonResponse({ error: 'Adresse e-mail administrateur invalide.' }, 400);
    }

    const strengthError = validatePasswordStrength(cleanPassword);
    if (strengthError) {
      return adminJsonResponse({ error: strengthError }, 400);
    }

    const user = await createInitialSuperAdmin(env, {
      email: cleanEmail,
      name: cleanName,
      password: cleanPassword,
      ipAddress: ip,
    });

    const { cookieValue } = await createDbSession(env, {
      userId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get('User-Agent') || '',
    });

    return adminJsonResponse(
      {
        ok: true,
        adminEmail: user.email,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      200,
      { 'Set-Cookie': buildSessionSetCookieHeader(request, cookieValue) },
    );
  }

  if (method === 'POST' && pathname === '/api/admin/login') {
    const ip = getClientIp(request);
    const body = await readJsonBody<{ email?: string; password?: string }>(request);
    const cleanEmail = (body.email || '').trim().toLowerCase();
    const cleanPassword = body.password || '';
    const lockoutKey = `${ip}::${cleanEmail}`;

    const lockStatus = await checkLoginLockout(env, lockoutKey);
    if (lockStatus.locked) {
      return adminJsonResponse(
        {
          error: `Compte temporairement verrouillé suite à plusieurs échecs. Réessayez dans ${Math.ceil(lockStatus.retryAfterSeconds / 60)} min.`,
        },
        429,
        { 'Retry-After': String(lockStatus.retryAfterSeconds) },
      );
    }

    if (!(await isAdminConfigured(env))) {
      return adminJsonResponse({ error: 'Aucun compte administrateur initialisé.' }, 400);
    }

    const user = await getAdminUserByEmail(env, cleanEmail);
    const valid =
      user && user.isActive ? await verifyPassword(cleanPassword, user.passwordHash) : false;

    if (!user || !user.isActive || !valid) {
      const attempts = await recordFailedLogin(env, lockoutKey);
      await writeAuditLog(env, {
        actorEmail: cleanEmail,
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'admin_sessions',
        summary: `Échec de connexion (${attempts} tentative(s)) pour ${cleanEmail || 'inconnu'}.`,
        ipAddress: ip,
      });
      return adminJsonResponse({ error: 'Identifiants incorrects ou compte désactivé.' }, 401);
    }

    await clearFailedLogins(env, lockoutKey);

    const { cookieValue, sessionId } = await createDbSession(env, {
      userId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get('User-Agent') || '',
    });

    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'ADMIN_LOGIN_SUCCESS',
      entityType: 'admin_sessions',
      entityId: sessionId,
      summary: `Connexion réussie (${user.role}).`,
      ipAddress: ip,
    });

    return adminJsonResponse(
      {
        ok: true,
        adminEmail: user.email,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      200,
      { 'Set-Cookie': buildSessionSetCookieHeader(request, cookieValue) },
    );
  }

  if (method === 'POST' && pathname === '/api/admin/logout') {
    if (isSessionSecretConfigured(env)) {
      const resolved = await resolveAuthenticatedSession(env, request).catch(() => null);
      if (resolved) {
        await revokeSessionById(env, resolved.session.id);
        await writeAuditLog(env, {
          actorId: resolved.user.id,
          actorEmail: resolved.user.email,
          actorRole: resolved.user.role,
          action: 'ADMIN_LOGOUT',
          entityType: 'admin_sessions',
          entityId: resolved.session.id,
          summary: 'Déconnexion manuelle.',
          ipAddress: getClientIp(request),
        });
      }
    }
    return adminJsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildClearSessionCookieHeader(request) },
    );
  }

  // 4. PROTECTED ADMIN ROUTES
  if (method === 'GET' && pathname === '/api/admin/data') {
    const { user } = await requireAuth(env, request);
    const isSuperAdmin = user.role === 'SUPER_ADMIN';

    const [
      categories,
      poles,
      products,
      productStats,
      realisations,
      mediaAssets,
      quotes,
      contacts,
      settings,
      auditLogs,
      users,
    ] = await Promise.all([
      listCategories(env),
      listPoles(env),
      listProducts(env, false),
      getProductStats(env),
      listRealisations(env, false),
      listMediaAssets(env),
      listQuotes(env),
      listContacts(env),
      getSiteSettings(env),
      isSuperAdmin ? listAuditLogs(env, 120) : Promise.resolve([]),
      isSuperAdmin ? listPublicAdminUsers(env) : Promise.resolve([]),
    ]);

    return adminJsonResponse({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
      },
      categories,
      realisationCategories: OFFICIAL_REALISATION_CATEGORIES,
      poles,
      products,
      productStats,
      realisations,
      mediaAssets,
      quotes: quotes.map((q) => ({ ...q, attachmentKey: undefined })),
      contacts,
      settings,
      auditLogs,
      users,
      smtpConfigured: isHttpMailerConfigured(env),
      geminiConfigured: Boolean(env.GEMINI_API_KEY),
      systemInfo: {
        dbDriver: 'd1-native',
        storageDriver: 'unconfigured',
        fileStorageAvailable: false,
        r2Configured: false,
        r2ConfigError: 'Cloudflare R2 temporairement reporté sur Workers Free.',
        publicBucketName: env.CLOUDFLARE_R2_PUBLIC_BUCKET || '4ever-public-media',
        privateBucketName: env.CLOUDFLARE_R2_PRIVATE_BUCKET || '4ever-private-files',
        productionMode: true,
        sessionSecretConfigured: isSessionSecretConfigured(env),
      },
    });
  }

  if (method === 'POST' && pathname === '/api/admin/security/change-password') {
    const { user, session } = await requireAuth(env, request);
    const body = await readJsonBody<{ currentPassword?: string; newPassword?: string }>(request);

    if (!body.currentPassword || !(await verifyPassword(body.currentPassword, user.passwordHash))) {
      return adminJsonResponse({ error: 'Mot de passe actuel incorrect.' }, 400);
    }

    const strengthError = validatePasswordStrength(body.newPassword || '');
    if (strengthError) {
      return adminJsonResponse({ error: strengthError }, 400);
    }

    const now = new Date().toISOString();
    await dbRun(env, 'UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?', [
      await hashPassword(body.newPassword!),
      now,
      user.id,
    ]);

    await revokeOtherSessions(env, user.id, session.id);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'admin_users',
      entityId: user.id,
      summary: 'Modification du mot de passe et révocation des autres sessions.',
      ipAddress: getClientIp(request),
    });

    return adminJsonResponse({ ok: true });
  }

  if (method === 'GET' && pathname === '/api/admin/security/sessions') {
    const { user, session } = await requireAuth(env, request);
    const sessions = await listUserActiveSessions(env, user.id);
    return adminJsonResponse({
      sessions: sessions.map((s) => ({
        id: s.id,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        createdAt: s.createdAt,
        lastSeenAt: s.lastSeenAt,
        expiresAt: s.expiresAt,
        current: s.id === session.id,
      })),
    });
  }

  if (
    method === 'POST' &&
    pathname === '/api/admin/security/sessions/revoke-all-others'
  ) {
    const { user, session } = await requireAuth(env, request);
    await revokeOtherSessions(env, user.id, session.id);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'SESSIONS_REVOKED_ALL',
      entityType: 'admin_sessions',
      summary: 'Toutes les autres sessions actives ont été révoquées.',
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ ok: true });
  }

  const revokeSessionMatch = pathname.match(/^\/api\/admin\/security\/sessions\/([^/]+)\/revoke$/);
  if (method === 'POST' && revokeSessionMatch) {
    const { user } = await requireAuth(env, request);
    const targetId = decodeURIComponent(revokeSessionMatch[1]);
    const ownerFilter = user.role === 'SUPER_ADMIN' ? undefined : user.id;
    await revokeSessionById(env, targetId, ownerFilter);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'SESSION_REVOKED',
      entityType: 'admin_sessions',
      entityId: targetId,
      summary: `Session révoquée (${targetId}).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ ok: true });
  }

  if (method === 'POST' && pathname === '/api/admin/security/users') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN']);
    const body = await readJsonBody<{
      email?: string;
      name?: string;
      role?: AdminRole;
      password?: string;
    }>(request);

    const cleanEmail = (body.email || '').trim().toLowerCase();
    const cleanName = (body.name || '').trim() || 'Collaborateur 4EVER';
    const targetRole: AdminRole = body.role === 'SALES' ? 'SALES' : 'EDITOR';

    if (!isValidEmail(cleanEmail)) {
      return adminJsonResponse({ error: 'Adresse e-mail invalide.' }, 400);
    }
    if (await getAdminUserByEmail(env, cleanEmail)) {
      return adminJsonResponse({ error: 'Un compte existe déjà avec cette adresse e-mail.' }, 409);
    }
    const strengthError = validatePasswordStrength(body.password || '');
    if (strengthError) {
      return adminJsonResponse({ error: strengthError }, 400);
    }

    const now = new Date().toISOString();
    const id = makeId('usr');
    await dbRun(
      env,
      `INSERT INTO admin_users (id, email, name, role, password_hash, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, cleanEmail, cleanName, targetRole, await hashPassword(body.password!), 1, now, now],
    );

    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'COLLABORATOR_CREATED',
      entityType: 'admin_users',
      entityId: id,
      summary: `Création collaborateur ${cleanEmail} (rôle ${targetRole}).`,
      ipAddress: getClientIp(request),
    });

    const users = await listPublicAdminUsers(env);
    return adminJsonResponse({ users }, 201);
  }

  const updateUserMatch = pathname.match(/^\/api\/admin\/security\/users\/([^/]+)$/);
  if (method === 'PUT' && updateUserMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN']);
    const targetId = decodeURIComponent(updateUserMatch[1]);
    const target = await getAdminUserById(env, targetId);
    if (!target) {
      return adminJsonResponse({ error: 'Utilisateur introuvable.' }, 404);
    }
    if (target.id === user.id) {
      return adminJsonResponse(
        { error: 'Impossible de modifier votre propre statut Super Admin ici.' },
        400,
      );
    }
    if (target.role === 'SUPER_ADMIN') {
      return adminJsonResponse(
        { error: 'Le Super Admin propriétaire ne peut pas être rétrogradé.' },
        403,
      );
    }

    const body = await readJsonBody<{
      isActive?: boolean;
      role?: AdminRole;
      name?: string;
    }>(request);

    const nextRole: AdminRole =
      body.role === 'SALES' ? 'SALES' : body.role === 'EDITOR' ? 'EDITOR' : target.role;
    const nextActive = body.isActive !== undefined ? Boolean(body.isActive) : target.isActive;
    const nextName = body.name !== undefined ? body.name.trim() || target.name : target.name;

    await dbRun(
      env,
      'UPDATE admin_users SET name = ?, role = ?, is_active = ?, updated_at = ? WHERE id = ?',
      [nextName, nextRole, nextActive ? 1 : 0, new Date().toISOString(), targetId],
    );
    if (!nextActive) {
      await revokeOtherSessions(env, targetId);
    }

    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'COLLABORATOR_UPDATED',
      entityType: 'admin_users',
      entityId: targetId,
      summary: `Mise à jour collaborateur ${target.email} (actif=${nextActive}, rôle=${nextRole}).`,
      ipAddress: getClientIp(request),
    });

    const users = await listPublicAdminUsers(env);
    return adminJsonResponse({ users });
  }

  if (method === 'POST' && pathname === '/api/admin/system/test-cloudflare') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN']);
    const dbTest = await testD1Connection(env);
    const r2Test = {
      configured: false,
      ok: false,
      skipped: true,
      driver: 'unconfigured',
      latencyMs: 0,
      message:
        'Cloudflare R2 temporairement reporté : stockage fichiers désactivé en production sans bloquer Cloudflare D1.',
    };

    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'SYSTEM_TEST_CLOUDFLARE',
      entityType: 'system',
      summary: `Test DB (${dbTest.driver}: ${dbTest.ok ? 'OK' : 'KO'}) & R2 (unconfigured: reporté).`,
      ipAddress: getClientIp(request),
    });

    return adminJsonResponse({ db: dbTest, r2: r2Test });
  }

  if (method === 'GET' && pathname === '/api/admin/backup/export') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN']);
    const [categories, poles, products, realisations, mediaAssets, quotes, contacts, settings] =
      await Promise.all([
        listCategories(env),
        listPoles(env),
        listProducts(env, false),
        listRealisations(env, false),
        listMediaAssets(env),
        listQuotes(env),
        listContacts(env),
        getSiteSettings(env),
      ]);

    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'BACKUP_EXPORTED',
      entityType: 'system',
      summary: 'Export JSON complet de sauvegarde effectué.',
      ipAddress: getClientIp(request),
    });

    const filename = `backup-4ever-${new Date().toISOString().slice(0, 10)}.json`;
    return new Response(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          dbDriver: 'd1-native',
          storageDriver: 'unconfigured',
          categories,
          poles,
          products,
          realisations,
          mediaAssets,
          quotes: quotes.map((q) => ({ ...q, attachmentKey: undefined })),
          contacts,
          settings,
        },
        null,
        2,
      ),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );
  }

  // Disabled file uploads while R2 is postponed
  if (
    method === 'POST' &&
    (pathname === '/api/admin/upload' ||
      pathname === '/api/admin/media/upload-multiple' ||
      pathname === '/api/admin/catalogue-pdf' ||
      /^\/api\/admin\/media\/[^/]+\/replace$/.test(pathname))
  ) {
    await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    return adminJsonResponse(
      {
        error:
          'Téléversement temporairement désactivé : Cloudflare R2 est reporté sur Workers Free. Conservez les illustrations N&B ou renseignez une URL existante.',
        code: 'FILE_STORAGE_DISABLED',
      },
      503,
    );
  }

  const mediaIdMatch = pathname.match(/^\/api\/admin\/media\/([^/]+)$/);
  if (method === 'PUT' && mediaIdMatch) {
    await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const id = decodeURIComponent(mediaIdMatch[1]);
    const body = await readJsonBody<{ altText?: string; folder?: MediaFolder }>(request);
    const updated = await updateMediaAsset(env, id, {
      ...(body.altText !== undefined ? { altText: body.altText.trim() } : {}),
      ...(body.folder ? { folder: normalizeFolder(body.folder) } : {}),
    });
    if (!updated) {
      return adminJsonResponse({ error: 'Média introuvable.' }, 404);
    }
    return adminJsonResponse({ asset: updated });
  }

  if (method === 'DELETE' && mediaIdMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const id = decodeURIComponent(mediaIdMatch[1]);
    const deleted = await deleteMediaAsset(env, id);
    if (!deleted) {
      return adminJsonResponse({ error: 'Média introuvable.' }, 404);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'MEDIA_DELETED',
      entityType: 'media_assets',
      entityId: deleted.id,
      summary: `Suppression média ${deleted.originalName}.`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ ok: true });
  }

  if (method === 'DELETE' && pathname === '/api/admin/catalogue-pdf') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const settings = await getSiteSettings(env);
    settings.cataloguePdfUrl = '';
    settings.cataloguePdfName = '';
    settings.cataloguePdfUpdatedAt = '';
    settings.cataloguePdfKey = '';
    await saveSiteSettings(env, settings);

    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PDF_DELETED',
      entityType: 'site_settings',
      summary: 'Catalogue PDF 2027 supprimé.',
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ ok: true, settings });
  }

  if (method === 'POST' && pathname === '/api/admin/extract-pdf') {
    await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    return adminJsonResponse(
      {
        error:
          "L'extraction PDF nécessite l'importation du fichier PDF 2027 via Cloudflare R2 (actuellement reporté).",
      },
      400,
    );
  }

  // PRODUCTS CRUD & PAGINATED ADMIN QUERY
  if (method === 'GET' && pathname === '/api/admin/products') {
    await requireAuth(env, request);
    const rawPage = Number(url.searchParams.get('page') || 1);
    const rawPageSize = Number(url.searchParams.get('pageSize') || 25);
    const pageSize: 25 | 50 | 100 =
      rawPageSize === 50 ? 50 : rawPageSize === 100 ? 100 : 25;

    const publishedParam = url.searchParams.get('published') || 'all';
    const published =
      publishedParam === 'published' || publishedParam === 'draft' ? publishedParam : 'all';

    const verificationParam = url.searchParams.get('verification') || 'all';
    const verification =
      verificationParam === 'needs_verification' || verificationParam === 'verified'
        ? verificationParam
        : 'all';

    const photoParam = url.searchParams.get('photo') || 'all';
    const photo =
      photoParam === 'with_photo' || photoParam === 'without_photo' ? photoParam : 'all';

    const sortParam = url.searchParams.get('sort') || 'created_desc';
    const allowedSorts = new Set<ProductSortOption>([
      'created_desc',
      'created_asc',
      'name_asc',
      'name_desc',
      'code_asc',
      'code_desc',
    ]);
    const sort: ProductSortOption = allowedSorts.has(sortParam as ProductSortOption)
      ? (sortParam as ProductSortOption)
      : 'created_desc';

    const result = await queryProductsAdmin(env, {
      page: Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1,
      pageSize,
      poleId: url.searchParams.get('poleId') || 'all',
      category: url.searchParams.get('category') || 'all',
      subcategory: url.searchParams.get('subcategory') || 'all',
      q: url.searchParams.get('q') || '',
      published,
      verification,
      photo,
      sort,
    });

    return adminJsonResponse(result);
  }

  if (method === 'POST' && pathname === '/api/admin/products') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const payload = await readJsonBody<Partial<ProductItem>>(request);
    const name = (payload.name || '').trim();
    const code = (payload.code || '').trim();
    const category = (payload.category || '').trim();
    if (!name || !code || !category) {
      return adminJsonResponse(
        { error: 'Le code produit, le nom et la catégorie sont requis.' },
        400,
      );
    }
    const product = await createProduct(env, payload);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PRODUCT_CREATED',
      entityType: 'products',
      entityId: product.id,
      summary: `Création produit ${product.code} — ${product.name} (${product.priceLabel}).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ product }, 201);
  }

  if (method === 'POST' && pathname === '/api/admin/products/bulk') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const { items } = await readJsonBody<{ items?: Array<Partial<ProductItem>> }>(request);
    if (!Array.isArray(items) || items.length === 0) {
      return adminJsonResponse({ error: "Liste d'articles vide." }, 400);
    }
    const created: ProductItem[] = [];
    for (const item of items) {
      if (!item.name || !item.code || !item.category) continue;
      const prod = await createProduct(env, {
        ...item,
        materials: Array.isArray(item.materials) ? item.materials.map(String).filter(Boolean) : [],
        customizationOptions: Array.isArray(item.customizationOptions)
          ? item.customizationOptions.map(String).filter(Boolean)
          : [],
      });
      created.push(prod);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PRODUCTS_BULK_IMPORTED',
      entityType: 'products',
      summary: `Import groupé de ${created.length} produit(s).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ count: created.length, products: created }, 201);
  }

  const productMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
  if (method === 'PUT' && productMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const id = decodeURIComponent(productMatch[1]);
    const patch = await readJsonBody<Partial<ProductItem>>(request);
    const updated = await updateProduct(env, id, patch);
    if (!updated) {
      return adminJsonResponse({ error: 'Produit introuvable.' }, 404);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PRODUCT_UPDATED',
      entityType: 'products',
      entityId: updated.id,
      summary: `Modification produit ${updated.code} — ${updated.name} (${updated.priceLabel}).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ product: updated });
  }

  if (method === 'DELETE' && productMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const id = decodeURIComponent(productMatch[1]);
    const existing = await getProductById(env, id);
    if (!existing) {
      return adminJsonResponse({ error: 'Produit introuvable.' }, 404);
    }
    await deleteProduct(env, id);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PRODUCT_DELETED',
      entityType: 'products',
      entityId: existing.id,
      summary: `Suppression produit ${existing.code} — ${existing.name}.`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ ok: true });
  }

  // CATEGORIES & POLES
  if (method === 'PUT' && pathname === '/api/admin/categories') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const { categories } = await readJsonBody<{
      categories?: Awaited<ReturnType<typeof listCategories>>;
    }>(request);
    if (!Array.isArray(categories)) {
      return adminJsonResponse({ error: 'Format de catégories invalide.' }, 400);
    }
    const saved = await replaceCategories(env, categories);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'CATEGORIES_UPDATED',
      entityType: 'categories',
      summary: `Mise à jour des catégories (${saved.length} catégories).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ categories: saved });
  }

  const poleMatch = pathname.match(/^\/api\/admin\/poles\/([^/]+)$/);
  if (method === 'PUT' && poleMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const id = decodeURIComponent(poleMatch[1]);
    const patch = await readJsonBody<Record<string, unknown>>(request);
    const updated = await updatePole(env, id, patch);
    if (!updated) {
      return adminJsonResponse({ error: 'Pôle introuvable.' }, 404);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'POLE_UPDATED',
      entityType: 'poles',
      entityId: updated.id,
      summary: `Mise à jour du pôle ${updated.number} — ${updated.title}.`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ pole: updated });
  }

  // REALISATIONS CRUD
  if (method === 'POST' && pathname === '/api/admin/realisations') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const payload = await readJsonBody<Partial<RealisationItem>>(request);
    if (!payload.title || !payload.category || !payload.imageUrl) {
      return adminJsonResponse(
        { error: 'Le titre, la catégorie et la photographie sont requis.' },
        400,
      );
    }
    const item = await createRealisation(env, payload);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'REALISATION_CREATED',
      entityType: 'realisations',
      entityId: item.id,
      summary: `Ajout réalisation "${item.title}".`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ realisation: item }, 201);
  }

  const realMatch = pathname.match(/^\/api\/admin\/realisations\/([^/]+)$/);
  if (method === 'PUT' && realMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const id = decodeURIComponent(realMatch[1]);
    const patch = await readJsonBody<Partial<RealisationItem>>(request);
    const updated = await updateRealisation(env, id, patch);
    if (!updated) {
      return adminJsonResponse({ error: 'Réalisation introuvable.' }, 404);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'REALISATION_UPDATED',
      entityType: 'realisations',
      entityId: updated.id,
      summary: `Modification réalisation "${updated.title}".`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ realisation: updated });
  }

  if (method === 'DELETE' && realMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const id = decodeURIComponent(realMatch[1]);
    const deleted = await deleteRealisation(env, id);
    if (!deleted) {
      return adminJsonResponse({ error: 'Réalisation introuvable.' }, 404);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'REALISATION_DELETED',
      entityType: 'realisations',
      entityId: id,
      summary: `Suppression réalisation (${id}).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ ok: true });
  }

  // QUOTES & CONTACTS
  const quoteAttachmentMatch = pathname.match(/^\/api\/admin\/quotes\/([^/]+)\/attachment$/);
  if (method === 'GET' && quoteAttachmentMatch) {
    await requireAuth(env, request);
    const id = decodeURIComponent(quoteAttachmentMatch[1]);
    const quote = await getQuoteById(env, id);
    if (!quote || !quote.attachmentKey) {
      return adminJsonResponse({ error: 'Pièce jointe introuvable.' }, 404);
    }
    return adminJsonResponse(
      { error: 'Stockage Cloudflare R2 non activé pour récupérer cette pièce jointe.' },
      404,
    );
  }

  const quoteMatch = pathname.match(/^\/api\/admin\/quotes\/([^/]+)$/);
  if (method === 'PUT' && quoteMatch) {
    const { user } = await requireAuth(env, request);
    const id = decodeURIComponent(quoteMatch[1]);
    const { status, adminNotes } = await readJsonBody<{
      status?: QuoteStatus;
      adminNotes?: string;
    }>(request);
    const allowed: QuoteStatus[] = ['Nouveau', 'En cours', 'Devis envoyé', 'Archivé'];
    if (status && !allowed.includes(status)) {
      return adminJsonResponse({ error: 'Statut de devis invalide.' }, 400);
    }
    const updated = await updateQuote(env, id, { status, adminNotes });
    if (!updated) {
      return adminJsonResponse({ error: 'Demande de devis introuvable.' }, 404);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'QUOTE_UPDATED',
      entityType: 'quotes',
      entityId: updated.id,
      summary: `Devis ${updated.reference} mis à jour (statut: ${updated.status}).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ quote: { ...updated, attachmentKey: undefined } });
  }

  const contactMatch = pathname.match(/^\/api\/admin\/contacts\/([^/]+)$/);
  if (method === 'PUT' && contactMatch) {
    await requireAuth(env, request);
    const id = decodeURIComponent(contactMatch[1]);
    const { status, adminNotes } = await readJsonBody<{
      status?: ContactStatus;
      adminNotes?: string;
    }>(request);
    const allowed: ContactStatus[] = ['Nouveau', 'Traité', 'Archivé'];
    if (status && !allowed.includes(status)) {
      return adminJsonResponse({ error: 'Statut de message invalide.' }, 400);
    }
    const updated = await updateContact(env, id, { status, adminNotes });
    if (!updated) {
      return adminJsonResponse({ error: 'Message introuvable.' }, 404);
    }
    return adminJsonResponse({ contact: updated });
  }

  if (method === 'DELETE' && contactMatch) {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN']);
    const id = decodeURIComponent(contactMatch[1]);
    const ok = await deleteContact(env, id);
    if (!ok) {
      return adminJsonResponse({ error: 'Message introuvable.' }, 404);
    }
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'CONTACT_DELETED',
      entityType: 'contact_messages',
      entityId: id,
      summary: `Suppression message client (${id}).`,
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ ok: true });
  }

  // SETTINGS
  if (method === 'PUT' && pathname === '/api/admin/settings') {
    const { user } = await requireAuth(env, request, ['SUPER_ADMIN', 'EDITOR']);
    const payload = await readJsonBody<{
      socialLinks?: Record<string, string>;
      contactInfo?: Record<string, string>;
      pageContent?: Record<string, unknown>;
    }>(request);
    const settings = await getSiteSettings(env);

    if (payload.socialLinks) {
      settings.socialLinks = {
        facebook: (payload.socialLinks.facebook || '').trim(),
        instagram: (payload.socialLinks.instagram || '').trim(),
        linkedin: (payload.socialLinks.linkedin || '').trim(),
        tiktok: (payload.socialLinks.tiktok || '').trim(),
      };
    }

    if (payload.contactInfo) {
      settings.contactInfo = {
        email: (payload.contactInfo.email || settings.contactInfo?.email || '').trim(),
        phone: (payload.contactInfo.phone || settings.contactInfo?.phone || '').trim(),
        address: (payload.contactInfo.address || settings.contactInfo?.address || '').trim(),
        hours: (payload.contactInfo.hours || settings.contactInfo?.hours || '').trim(),
      };
    }

    if (payload.pageContent) {
      settings.pageContent = {
        ...settings.pageContent,
        ...payload.pageContent,
        serviceImages: {
          ...settings.pageContent.serviceImages,
          ...((payload.pageContent.serviceImages as Record<string, string>) || {}),
        },
      };
    }

    await saveSiteSettings(env, settings);
    await writeAuditLog(env, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'SETTINGS_UPDATED',
      entityType: 'site_settings',
      summary: 'Mise à jour des contenus éditoriaux et paramètres généraux.',
      ipAddress: getClientIp(request),
    });
    return adminJsonResponse({ settings });
  }

  return jsonResponse({ error: 'Endpoint API introuvable.' }, 404);
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    _ctx: WorkerExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    try {
      if (pathname.startsWith('/api/')) {
        return await handleApiRequest(request, env);
      }

      if (method === 'GET' && pathname === '/sitemap.xml') {
        const baseUrl = (env.APP_URL || url.origin).replace(/\/+$/, '');
        const staticPaths = [
          '/',
          '/a-propos',
          '/poles',
          '/services',
          '/catalogue',
          '/realisations',
          '/devis',
          '/contact',
          '/mentions-legales',
          '/politique-confidentialite',
        ];
        let productUrls: string[] = [];
        try {
          if (env.DB) {
            await ensureD1Ready(env);
            const products = await listProducts(env, true);
            productUrls = products.map((p) => `/catalogue/${encodeURIComponent(p.id)}`);
          }
        } catch {
          productUrls = [];
        }
        const urls = [...staticPaths, ...productUrls];
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map((u) => `  <url><loc>${baseUrl}${u}</loc></url>`),
          '</urlset>',
        ].join('\n');
        return new Response(xml, {
          status: 200,
          headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        });
      }

      if (method === 'GET' && pathname === '/robots.txt') {
        return new Response(
          'User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: /sitemap.xml\n',
          {
            status: 200,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          },
        );
      }

      if (env.ASSETS) {
        return await env.ASSETS.fetch(request);
      }

      return new Response('Assets binding non configuré.', { status: 404 });
    } catch (err) {
      if (err instanceof PersistenceUnavailableError) {
        return jsonResponse({ error: err.message, code: 'PERSISTENCE_UNAVAILABLE' }, 503);
      }
      if (err instanceof HttpError) {
        return jsonResponse(
          { error: err.message, ...(err.code ? { code: err.code } : {}) },
          err.statusCode,
        );
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Erreur interne du serveur.' },
        500,
      );
    }
  },
};
