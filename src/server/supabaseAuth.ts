import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { storage } from './storage.ts';
import { createToken, hashPassword } from './auth.ts';
import { getAppUrl, getExpectedOrigin, isAllowedOrigin } from './connections/oauthState.ts';
import { getMongoDb } from './db/mongodb.ts';
import { COLLECTIONS } from './db/mongoSchemas.ts';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const TICKET_TTL_MS = 2 * 60 * 1000; // 2 minutes
const MAX_MAP_SIZE = 1000;

export const SUPABASE_STATE_COOKIE = 'sb_oauth_nonce';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/supabase-callback',
};

interface PendingSupabaseOAuth {
  state: string;
  nonceHash: string;
  codeVerifier: string;
  expiresAt: number;
}

interface AuthHandoffTicket {
  token: string;
  user: { id: string; email: string; name: string; emailVerified: boolean; authProvider: string };
  sellerProfile: any;
  expiresAt: number;
}

interface SupabaseUserPayload {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  app_metadata?: { provider?: string; providers?: string[] };
  user_metadata?: {
    full_name?: string;
    name?: string;
    store_name?: string;
    avatar_url?: string;
  };
}

const globalSb = globalThis as typeof globalThis & {
  __utrajSupabaseOAuthStates?: Map<string, PendingSupabaseOAuth>; // keyed by nonceHash
  __utrajSupabaseTickets?: Map<string, AuthHandoffTicket>;
  __utrajSupabaseRateLimit?: Map<string, { count: number; firstAttempt: number }>;
};

const pendingOAuthByNonce = (globalSb.__utrajSupabaseOAuthStates ??= new Map());
const handoffTickets = (globalSb.__utrajSupabaseTickets ??= new Map());
const authRateMap = (globalSb.__utrajSupabaseRateLimit ??= new Map());

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 15;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function pruneMap<T extends { expiresAt: number }>(map: Map<string, T>) {
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt <= now) map.delete(k);
  }
  while (map.size >= MAX_MAP_SIZE) {
    const oldest = map.keys().next().value;
    if (!oldest) break;
    map.delete(oldest);
  }
}

function checkRateLimit(key: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const entry = authRateMap.get(key);
  if (!entry) return { allowed: true };
  if (now - entry.firstAttempt > RATE_WINDOW_MS) {
    authRateMap.delete(key);
    return { allowed: true };
  }
  if (entry.count >= RATE_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((RATE_WINDOW_MS - (now - entry.firstAttempt)) / 1000),
    };
  }
  return { allowed: true };
}

function recordAttempt(key: string) {
  const now = Date.now();
  const entry = authRateMap.get(key);
  if (!entry || now - entry.firstAttempt > RATE_WINDOW_MS) {
    authRateMap.set(key, { count: 1, firstAttempt: now });
  } else {
    entry.count += 1;
  }
}

function clearRateLimit(key: string) {
  authRateMap.delete(key);
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'localhost';
}

export function getSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
}

export function getSupabaseAnonKey(): string {
  return (process.env.SUPABASE_ANON_KEY || '').trim();
}

export function getSupabaseCallbackUrl(): string {
  return `${getAppUrl()}/auth/supabase-callback`;
}

export function getSupabaseStatus() {
  const missing: string[] = [];
  const url = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!url) missing.push('SUPABASE_URL');
  if (!anonKey) missing.push('SUPABASE_ANON_KEY');
  let validUrl = false;
  if (url) {
    try {
      const parsed = new URL(url);
      validUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      validUrl = false;
      missing.push('SUPABASE_URL (invalid URL format)');
    }
  }
  return {
    configured: Boolean(url && anonKey && validUrl),
    missing,
    callbackUrl: getSupabaseCallbackUrl(),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isEmailVerified(sbUser: SupabaseUserPayload): boolean {
  return Boolean(sbUser.email_confirmed_at || sbUser.confirmed_at);
}

async function supabaseFetch(
  path: string,
  options: { method?: string; body?: unknown; accessToken?: string } = {}
): Promise<{ ok: boolean; status: number; data: any }> {
  const url = `${getSupabaseUrl()}${path}`;
  const anonKey = getSupabaseAnonKey();
  const headers: Record<string, string> = {
    apikey: anonKey,
    'Content-Type': 'application/json',
  };
  if (options.accessToken) {
    headers['Authorization'] = `Bearer ${options.accessToken}`;
  } else {
    headers['Authorization'] = `Bearer ${anonKey}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  return { ok: res.ok, status: res.status, data };
}

function extractSupabaseError(data: any, fallback: string): string {
  if (!data) return fallback;
  const raw =
    data.error_description || data.msg || data.message || data.error?.message || data.error;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  return fallback;
}

async function upsertVerifiedSellerUser(sbUser: SupabaseUserPayload) {
  const rawEmail = (sbUser.email || '').trim().toLowerCase();
  if (!rawEmail || !isValidEmail(rawEmail)) {
    throw new Error('Verified email address was not returned by Supabase.');
  }

  const displayName =
    (sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || '').trim() ||
    rawEmail.split('@')[0];
  const storeName =
    (sbUser.user_metadata?.store_name || '').trim() || `${displayName}'s Store`;
  const authProvider = sbUser.app_metadata?.provider || 'email';

  let existing = await storage.getUserByEmail(rawEmail);
  let profile = existing ? await storage.getSellerProfile(existing.id) : null;

  if (!existing) {
    const randomPassword = crypto.randomBytes(48).toString('base64url');
    const created = await storage.createUser({
      email: rawEmail,
      passwordHash: hashPassword(randomPassword),
      displayName,
      storeName,
    });
    existing = created.user;
    profile = created.profile;
  } else if (!profile) {
    profile = await storage.getSellerProfile(existing.id);
  }

  const token = createToken({
    userId: existing.id,
    email: existing.email,
    storeName: profile?.storeName || storeName,
  });

  const user = {
    id: existing.id,
    email: existing.email,
    name: existing.displayName || displayName,
    emailVerified: true,
    authProvider,
  };

  return { token, user, sellerProfile: profile };
}

async function savePendingOAuth(entry: PendingSupabaseOAuth): Promise<void> {
  const db = await getMongoDb();
  if (db) {
    await db.collection(COLLECTIONS.OAUTH_STATES).insertOne({
      stateHash: `sb_oauth_${entry.nonceHash}`,
      nonceHash: entry.nonceHash,
      provider: 'supabase_oauth',
      state: entry.state,
      codeVerifier: entry.codeVerifier,
      expiresAt: new Date(entry.expiresAt),
      createdAt: new Date(),
    });
    return;
  }
  pruneMap(pendingOAuthByNonce);
  pendingOAuthByNonce.set(entry.nonceHash, entry);
}

async function consumePendingOAuth(nonceHash: string): Promise<PendingSupabaseOAuth | null> {
  const db = await getMongoDb();
  if (db) {
    const doc = (await db.collection(COLLECTIONS.OAUTH_STATES).findOneAndDelete({
      stateHash: `sb_oauth_${nonceHash}`,
      provider: 'supabase_oauth',
    })) as any;
    if (!doc) return null;
    const exp = doc.expiresAt instanceof Date ? doc.expiresAt.getTime() : Number(doc.expiresAt);
    return {
      state: String(doc.state || ''),
      nonceHash: String(doc.nonceHash || nonceHash),
      codeVerifier: String(doc.codeVerifier || ''),
      expiresAt: exp,
    };
  }
  const entry = pendingOAuthByNonce.get(nonceHash) || null;
  pendingOAuthByNonce.delete(nonceHash);
  return entry;
}

async function createHandoffTicket(payload: Omit<AuthHandoffTicket, 'expiresAt'>): Promise<string> {
  const ticket = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + TICKET_TTL_MS;
  const db = await getMongoDb();
  if (db) {
    await db.collection(COLLECTIONS.OAUTH_STATES).insertOne({
      stateHash: `sb_ticket_${sha256Hex(ticket)}`,
      provider: 'supabase_ticket',
      ticketPayload: payload,
      expiresAt: new Date(expiresAt),
      createdAt: new Date(),
    });
    return ticket;
  }
  pruneMap(handoffTickets);
  handoffTickets.set(ticket, {
    ...payload,
    expiresAt,
  });
  return ticket;
}

async function consumeHandoffTicket(ticket: string): Promise<AuthHandoffTicket | null> {
  const db = await getMongoDb();
  if (db) {
    const doc = (await db.collection(COLLECTIONS.OAUTH_STATES).findOneAndDelete({
      stateHash: `sb_ticket_${sha256Hex(ticket)}`,
      provider: 'supabase_ticket',
    })) as any;
    if (!doc?.ticketPayload) return null;
    const exp = doc.expiresAt instanceof Date ? doc.expiresAt.getTime() : Number(doc.expiresAt);
    return {
      ...doc.ticketPayload,
      expiresAt: exp,
    };
  }
  const entry = handoffTickets.get(ticket) || null;
  handoffTickets.delete(ticket);
  return entry;
}

function renderPopupResultHtml(options: {
  ok: boolean;
  ticket?: string;
  error?: string;
  mode?: 'oauth' | 'email_verify';
  title?: string;
  message?: string;
}): string {
  const expectedOrigin = getExpectedOrigin();
  const payload = JSON.stringify({
    type: 'SUPABASE_AUTH_RESULT',
    ok: options.ok,
    mode: options.mode || 'oauth',
    ticket: options.ok ? options.ticket : undefined,
    error: options.ok ? undefined : options.error || 'Authentication failed.',
  }).replace(/</g, '\\u003c');

  const safeOrigin = JSON.stringify(expectedOrigin).replace(/</g, '\\u003c');
  const titleText = escapeHtml(
    options.title || (options.ok ? 'Account Verified' : 'Sign-In Incomplete')
  );
  const messageText = escapeHtml(
    options.message ||
      (options.ok
        ? 'You can return to Utraj Seller Desk now.'
        : options.error || 'Please close this window and try again.')
  );
  const appUrl = escapeHtml(getAppUrl());
  const accent = options.ok ? '#059669' : '#dc2626';

  const redirectWithTicket =
    options.ok && options.ticket
      ? `${getAppUrl()}/#auth_ticket=${encodeURIComponent(options.ticket)}`
      : getAppUrl();
  const safeRedirectHref = JSON.stringify(redirectWithTicket).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${titleText} — Utraj Seller Desk</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;box-sizing:border-box;">
  <div style="max-width:420px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;text-align:center;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
    <div style="width:48px;height:48px;border-radius:12px;background:${accent}15;color:${accent};display:inline-flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;margin-bottom:14px;">${options.ok ? '&#10003;' : '!'}</div>
    <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;">${titleText}</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#475569;">${messageText}</p>
    <a href="${escapeHtml(redirectWithTicket)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#4f46e5;color:#fff;text-decoration:none;font-size:14px;font-weight:600;">Open Utraj Seller Desk</a>
  </div>
  <script>
    (function () {
      var result = ${payload};
      var targetOrigin = ${safeOrigin};
      var fallbackUrl = ${safeRedirectHref};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(result, targetOrigin);
          setTimeout(function () { window.close(); }, 180);
          return;
        }
      } catch (e) {}
      if (result.ok && result.ticket) {
        setTimeout(function () { window.location.replace(fallbackUrl); }, 600);
      }
    })();
  </script>
</body>
</html>`;
}

function renderFragmentBridgeHtml(): string {
  const expectedOrigin = getExpectedOrigin();
  const safeOrigin = JSON.stringify(expectedOrigin).replace(/</g, '\\u003c');
  const appUrl = escapeHtml(getAppUrl());

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Completing Verification — Utraj Seller Desk</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;box-sizing:border-box;">
  <div id="card" style="max-width:420px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;text-align:center;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
    <h1 id="title" style="margin:0 0 8px;font-size:20px;font-weight:700;">Verifying your account...</h1>
    <p id="msg" style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#475569;">Please wait a moment while we confirm your Gmail verification.</p>
    <a href="${appUrl}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#4f46e5;color:#fff;text-decoration:none;font-size:14px;font-weight:600;">Go to Sign In</a>
  </div>
  <script>
    (function () {
      var targetOrigin = ${safeOrigin};
      var hash = window.location.hash ? window.location.hash.substring(1) : '';
      var params = new URLSearchParams(hash);
      var accessToken = params.get('access_token');
      var errDesc = params.get('error_description') || params.get('error');
      var titleEl = document.getElementById('title');
      var msgEl = document.getElementById('msg');

      if (window.location.hash && window.history && window.history.replaceState) {
        window.history.replaceState(null, document.title, window.location.pathname);
      }

      function finish(result, title, message) {
        titleEl.textContent = title;
        msgEl.textContent = message;
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(result, targetOrigin);
            setTimeout(function () { window.close(); }, 250);
            return;
          }
        } catch (e) {}
        if (result.ok && result.ticket) {
          setTimeout(function () {
            window.location.replace(${JSON.stringify(getAppUrl()).replace(/</g, '\\u003c')} + '/#auth_ticket=' + encodeURIComponent(result.ticket));
          }, 500);
        }
      }

      if (errDesc) {
        finish({ type: 'SUPABASE_AUTH_RESULT', ok: false, mode: 'email_verify', error: errDesc }, 'Verification Failed', errDesc);
        return;
      }

      if (!accessToken) {
        finish({ type: 'SUPABASE_AUTH_RESULT', ok: false, mode: 'email_verify', error: 'No verification token found.' }, 'Missing Verification Link', 'Please open the latest verification link sent to your email.');
        return;
      }

      fetch('/api/auth/supabase/exchange-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: accessToken })
      })
      .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, data: d }; }); })
      .then(function (resp) {
        if (!resp.ok || !resp.data.ticket) {
          var err = (resp.data && resp.data.error) || 'Could not verify your session.';
          finish({ type: 'SUPABASE_AUTH_RESULT', ok: false, mode: 'email_verify', error: err }, 'Verification Incomplete', err);
          return;
        }
        finish({ type: 'SUPABASE_AUTH_RESULT', ok: true, mode: 'email_verify', ticket: resp.data.ticket }, 'Email Verified', 'Your email is confirmed. Returning you to Utraj Seller Desk...');
      })
      .catch(function () {
        finish({ type: 'SUPABASE_AUTH_RESULT', ok: false, mode: 'email_verify', error: 'Network error during verification.' }, 'Verification Error', 'Please return to Utraj Seller Desk and try again.');
      });
    })();
  </script>
</body>
</html>`;
}

/**
 * Callback handler mounted at GET /auth/supabase-callback and GET /auth/supabase-callback/
 * Handles Google OAuth PKCE (?code=...), email verification (?token_hash=...&type=signup),
 * and implicit fragment fallback (#access_token=...).
 */
export async function handleSupabaseCallback(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');

  const status = getSupabaseStatus();
  if (!status.configured) {
    return res
      .status(400)
      .type('html')
      .send(
        renderPopupResultHtml({
          ok: false,
          error: 'Supabase authentication is not configured yet on the server.',
        })
      );
  }

  const errorParam = (req.query.error_description || req.query.error) as string | undefined;
  if (errorParam) {
    return res
      .status(400)
      .type('html')
      .send(
        renderPopupResultHtml({
          ok: false,
          error: String(errorParam).slice(0, 200),
        })
      );
  }

  const tokenHash = typeof req.query.token_hash === 'string' ? req.query.token_hash.trim() : '';
  const verifyType = typeof req.query.type === 'string' ? req.query.type.trim() : 'signup';
  const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
  const appState = typeof req.query.app_state === 'string' ? req.query.app_state.trim() : '';

  // 1) Email confirmation link using token_hash
  if (tokenHash) {
    try {
      const allowedTypes = new Set(['signup', 'email', 'magiclink', 'recovery', 'email_change']);
      const safeType = allowedTypes.has(verifyType) ? verifyType : 'signup';
      const verifyResp = await supabaseFetch('/auth/v1/verify', {
        method: 'POST',
        body: { token_hash: tokenHash, type: safeType },
      });

      if (!verifyResp.ok) {
        return res
          .status(400)
          .type('html')
          .send(
            renderPopupResultHtml({
              ok: false,
              mode: 'email_verify',
              title: 'Link Expired or Invalid',
              error: extractSupabaseError(
                verifyResp.data,
                'This verification link is invalid or has expired. Please request a new one.'
              ),
            })
          );
      }

      const sbUser: SupabaseUserPayload | undefined = verifyResp.data?.user;
      if (!sbUser || !sbUser.email) {
        return res
          .status(400)
          .type('html')
          .send(
            renderPopupResultHtml({
              ok: false,
              mode: 'email_verify',
              error: 'Verification succeeded, but no user profile was returned.',
            })
          );
      }

      const session = await upsertVerifiedSellerUser(sbUser);
      const ticket = await createHandoffTicket(session);

      return res
        .status(200)
        .type('html')
        .send(
          renderPopupResultHtml({
            ok: true,
            mode: 'email_verify',
            ticket,
            title: 'Gmail Verified',
            message: `Your email (${sbUser.email}) is verified! You can now sign in to Utraj Seller Desk.`,
          })
        );
    } catch (err: any) {
      return res
        .status(500)
        .type('html')
        .send(
          renderPopupResultHtml({
            ok: false,
            mode: 'email_verify',
            error: err?.message || 'Unable to verify your email right now.',
          })
        );
    }
  }

  // 2) PKCE OAuth authorization code exchange (Google / Gmail Sign-In)
  if (code) {
    const cookieNonce =
      typeof req.cookies?.[SUPABASE_STATE_COOKIE] === 'string'
        ? req.cookies[SUPABASE_STATE_COOKIE]
        : '';
    res.clearCookie(SUPABASE_STATE_COOKIE, COOKIE_OPTIONS);

    if (!cookieNonce) {
      return res
        .status(400)
        .type('html')
        .send(
          renderPopupResultHtml({
            ok: false,
            error: 'Sign-in session expired or cookies were blocked. Please click Continue with Google again.',
          })
        );
    }

    const nonceHash = sha256Hex(cookieNonce);
    const pending = await consumePendingOAuth(nonceHash);

    if (!pending || pending.expiresAt <= Date.now()) {
      return res
        .status(400)
        .type('html')
        .send(
          renderPopupResultHtml({
            ok: false,
            error: 'Sign-in request expired. Please try again.',
          })
        );
    }

    // Verify CSRF state whenever returned on redirect_to
    if (appState) {
      const expectedBuf = Buffer.from(pending.state, 'utf8');
      const actualBuf = Buffer.from(appState, 'utf8');
      if (
        expectedBuf.length !== actualBuf.length ||
        !crypto.timingSafeEqual(expectedBuf, actualBuf)
      ) {
        return res
          .status(400)
          .type('html')
          .send(
            renderPopupResultHtml({
              ok: false,
              error: 'Security verification failed (invalid state). Please try again.',
            })
          );
      }
    }

    try {
      const tokenResp = await supabaseFetch('/auth/v1/token?grant_type=pkce', {
        method: 'POST',
        body: {
          auth_code: code,
          code_verifier: pending.codeVerifier,
        },
      });

      if (!tokenResp.ok || !tokenResp.data?.access_token) {
        return res
          .status(400)
          .type('html')
          .send(
            renderPopupResultHtml({
              ok: false,
              error: extractSupabaseError(
                tokenResp.data,
                'Could not complete Google sign-in with Supabase.'
              ),
            })
          );
      }

      const sbUser: SupabaseUserPayload | undefined = tokenResp.data.user;
      if (!sbUser || !sbUser.email) {
        return res
          .status(400)
          .type('html')
          .send(
            renderPopupResultHtml({
              ok: false,
              error: 'Google account did not provide a valid email address.',
            })
          );
      }

      if (!isEmailVerified(sbUser)) {
        return res
          .status(400)
          .type('html')
          .send(
            renderPopupResultHtml({
              ok: false,
              error: 'Please verify your Gmail address before signing in.',
            })
          );
      }

      const session = await upsertVerifiedSellerUser(sbUser);
      const ticket = await createHandoffTicket(session);

      return res
        .status(200)
        .type('html')
        .send(
          renderPopupResultHtml({
            ok: true,
            mode: 'oauth',
            ticket,
            title: 'Signed In with Google',
            message: `Welcome, ${session.user.name}! Returning you to your dashboard...`,
          })
        );
    } catch (err: any) {
      return res
        .status(500)
        .type('html')
        .send(
          renderPopupResultHtml({
            ok: false,
            error: err?.message || 'Unable to finish Google sign-in.',
          })
        );
    }
  }

  // 3) No query params — serve fragment bridge to handle implicit #access_token email verification links
  return res.status(200).type('html').send(renderFragmentBridgeHtml());
}

export const supabaseAuthRouter = Router();

// GET /api/auth/supabase/status
supabaseAuthRouter.get('/status', (_req, res) => {
  res.json(getSupabaseStatus());
});

// GET /api/auth/supabase/google-url
supabaseAuthRouter.get('/google-url', async (_req, res) => {
  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({
      configured: false,
      missing: status.missing,
      error: `Supabase Auth is not configured yet. Add ${status.missing.join(' and ')} in Settings > Secrets.`,
    });
  }

  try {
    const state = crypto.randomBytes(24).toString('hex');
    const nonce = crypto.randomBytes(32).toString('hex');
    const nonceHash = sha256Hex(nonce);
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    await savePendingOAuth({
      state,
      nonceHash,
      codeVerifier,
      expiresAt: Date.now() + STATE_TTL_MS,
    });

    res.cookie(SUPABASE_STATE_COOKIE, nonce, {
      ...COOKIE_OPTIONS,
      maxAge: STATE_TTL_MS,
    });

    // Keep redirect_to clean without random query params so exact Supabase Redirect URL allowlist matches.
    const redirectTo = getSupabaseCallbackUrl();
    const authUrl = new URL(`${getSupabaseUrl()}/auth/v1/authorize`);
    authUrl.searchParams.set('provider', 'google');
    authUrl.searchParams.set('redirect_to', redirectTo);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('prompt', 'select_account');

    return res.json({ url: authUrl.toString() });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unable to start Google sign-in.' });
  }
});

// POST /api/auth/supabase/send-gmail-otp
// Direct passwordless Gmail sign-in / registration via Supabase email verification code & magic link
supabaseAuthRouter.post('/send-gmail-otp', async (req, res) => {
  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({
      error: `Supabase Auth is not configured yet. Add ${status.missing.join(' and ')} in Settings > Secrets.`,
    });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const storeName = typeof req.body?.storeName === 'string' ? req.body.storeName.trim() : '';

  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
  }

  const ip = getClientIp(req);
  const rateKey = `sb-send-otp:${ip}:${email}`;
  const rate = checkRateLimit(rateKey);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many code requests. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
    });
  }
  recordAttempt(rateKey);

  try {
    const metadata: Record<string, string> = {};
    if (name) metadata['full_name'] = name;
    if (storeName) metadata['store_name'] = storeName;

    const resp = await supabaseFetch(
      `/auth/v1/otp?redirect_to=${encodeURIComponent(getSupabaseCallbackUrl())}`,
      {
        method: 'POST',
        body: {
          email,
          create_user: true,
          data: Object.keys(metadata).length > 0 ? metadata : undefined,
        },
      }
    );

    if (!resp.ok) {
      return res.status(resp.status >= 400 && resp.status < 500 ? resp.status : 400).json({
        error: extractSupabaseError(
          resp.data,
          'Could not send verification email right now. Please try again shortly.'
        ),
      });
    }

    return res.json({
      success: true,
      email,
      message: `We sent a verification code and sign-in link to ${email}. Check your Gmail inbox (or Spam folder) to continue.`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to send verification email.' });
  }
});

// POST /api/auth/supabase/redeem
// Single-use ticket redemption so raw tokens never travel through postMessage
supabaseAuthRouter.post('/redeem', async (req, res) => {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ error: 'Forbidden: invalid request origin.' });
  }

  const ticket = typeof req.body?.ticket === 'string' ? req.body.ticket.trim() : '';
  if (!ticket) {
    return res.status(400).json({ error: 'Authentication ticket is required.' });
  }

  const entry = await consumeHandoffTicket(ticket);

  if (!entry || entry.expiresAt <= Date.now()) {
    return res.status(401).json({ error: 'Authentication ticket expired. Please sign in again.' });
  }

  return res.json({
    success: true,
    token: entry.token,
    user: entry.user,
    sellerProfile: entry.sellerProfile,
  });
});

// POST /api/auth/supabase/exchange-token
// Used strictly by the same-origin fragment bridge when Supabase returns #access_token
supabaseAuthRouter.post('/exchange-token', async (req, res) => {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ error: 'Forbidden: invalid request origin.' });
  }

  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({ error: 'Supabase Auth is not configured.' });
  }

  const accessToken =
    typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
  if (!accessToken) {
    return res.status(400).json({ error: 'Access token is required.' });
  }

  try {
    const userResp = await supabaseFetch('/auth/v1/user', {
      method: 'GET',
      accessToken,
    });
    if (!userResp.ok || !userResp.data?.email) {
      return res.status(401).json({
        error: extractSupabaseError(userResp.data, 'Invalid or expired verification token.'),
      });
    }

    const sbUser = userResp.data as SupabaseUserPayload;
    if (!isEmailVerified(sbUser)) {
      return res.status(403).json({
        error: 'Please verify your email address before signing in.',
      });
    }

    const session = await upsertVerifiedSellerUser(sbUser);
    const ticket = await createHandoffTicket(session);

    return res.json({ success: true, ticket });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to verify session.' });
  }
});

// POST /api/auth/supabase/register
supabaseAuthRouter.post('/register', async (req, res) => {
  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({
      error: `Supabase Auth is not configured yet. Add ${status.missing.join(' and ')} in Settings > Secrets.`,
    });
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(`sb-reg:${ip}`);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many requests. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
    });
  }
  recordAttempt(`sb-reg:${ip}`);

  const { name, storeName, email, password, confirmPassword } = req.body || {};
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const trimmedStore = typeof storeName === 'string' ? storeName.trim() : '';
  const trimmedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!trimmedName) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  try {
    const signupResp = await supabaseFetch(
      `/auth/v1/signup?redirect_to=${encodeURIComponent(getSupabaseCallbackUrl())}`,
      {
        method: 'POST',
        body: {
          email: trimmedEmail,
          password,
          data: {
            full_name: trimmedName,
            store_name: trimmedStore || `${trimmedName}'s Store`,
          },
        },
      }
    );

    if (!signupResp.ok) {
      return res.status(signupResp.status >= 400 && signupResp.status < 500 ? signupResp.status : 400).json({
        error: extractSupabaseError(signupResp.data, 'Unable to create account with Supabase.'),
      });
    }

    const sbUser: SupabaseUserPayload | undefined = signupResp.data?.user || signupResp.data;
    const identities = (signupResp.data?.user?.identities || signupResp.data?.identities) as
      | unknown[]
      | undefined;

    if (Array.isArray(identities) && identities.length === 0) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please sign in or use Google Sign-In.',
      });
    }

    const alreadyConfirmed = sbUser && isEmailVerified(sbUser) && Boolean(signupResp.data?.access_token);
    if (alreadyConfirmed) {
      const session = await upsertVerifiedSellerUser(sbUser);
      return res.status(201).json({
        success: true,
        requiresVerification: false,
        email: trimmedEmail,
        message: 'Account created and signed in.',
        token: session.token,
        user: session.user,
        sellerProfile: session.sellerProfile,
      });
    }

    return res.status(201).json({
      success: true,
      requiresVerification: true,
      email: trimmedEmail,
      message: `We sent a verification email to ${trimmedEmail}. Click the link in your inbox or enter the verification code below.`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Registration failed.' });
  }
});

// POST /api/auth/supabase/verify-otp
supabaseAuthRouter.post('/verify-otp', async (req, res) => {
  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({ error: 'Supabase Auth is not configured.' });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';

  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Valid email address is required.' });
  }
  if (!token || token.length < 4 || token.length > 12) {
    return res.status(400).json({ error: 'Please enter the verification code from your email.' });
  }

  const ip = getClientIp(req);
  const rateKey = `sb-otp:${ip}:${email}`;
  const rate = checkRateLimit(rateKey);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many verification attempts. Please wait ${rate.retryAfterSeconds} seconds.`,
    });
  }

  try {
    let verifyResp = await supabaseFetch('/auth/v1/verify', {
      method: 'POST',
      body: { email, token, type: 'email' },
    });

    if (!verifyResp.ok) {
      verifyResp = await supabaseFetch('/auth/v1/verify', {
        method: 'POST',
        body: { email, token, type: 'signup' },
      });
    }

    if (!verifyResp.ok) {
      verifyResp = await supabaseFetch('/auth/v1/verify', {
        method: 'POST',
        body: { email, token, type: 'magiclink' },
      });
    }

    if (!verifyResp.ok) {
      recordAttempt(rateKey);
      return res.status(400).json({
        error: extractSupabaseError(
          verifyResp.data,
          'Invalid or expired verification code. Please check your inbox or resend.'
        ),
      });
    }

    clearRateLimit(rateKey);

    const sbUser: SupabaseUserPayload | undefined = verifyResp.data?.user;
    if (!sbUser || !sbUser.email) {
      return res.status(400).json({ error: 'Verification succeeded, but profile could not be loaded.' });
    }

    const session = await upsertVerifiedSellerUser(sbUser);
    return res.json({
      success: true,
      message: 'Email verified successfully!',
      token: session.token,
      user: session.user,
      sellerProfile: session.sellerProfile,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unable to verify code.' });
  }
});

// POST /api/auth/supabase/resend-verification
supabaseAuthRouter.post('/resend-verification', async (req, res) => {
  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({ error: 'Supabase Auth is not configured.' });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const ip = getClientIp(req);
  const rateKey = `sb-resend:${ip}:${email}`;
  const rate = checkRateLimit(rateKey);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Please wait ${rate.retryAfterSeconds} seconds before requesting another email.`,
    });
  }
  recordAttempt(rateKey);

  try {
    const resp = await supabaseFetch(
      `/auth/v1/resend?redirect_to=${encodeURIComponent(getSupabaseCallbackUrl())}`,
      {
        method: 'POST',
        body: { type: 'signup', email },
      }
    );

    if (!resp.ok) {
      return res.status(400).json({
        error: extractSupabaseError(resp.data, 'Unable to resend verification email.'),
      });
    }

    return res.json({
      success: true,
      message: `A new verification email has been sent to ${email}. Check your inbox and spam folder.`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to resend verification email.' });
  }
});

// POST /api/auth/supabase/login
supabaseAuthRouter.post('/login', async (req, res) => {
  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({
      error: `Supabase Auth is not configured yet. Add ${status.missing.join(' and ')} in Settings > Secrets.`,
    });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !isValidEmail(email) || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const ip = getClientIp(req);
  const rateKey = `sb-login:${ip}:${email}`;
  const rate = checkRateLimit(rateKey);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many login attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
    });
  }

  try {
    const resp = await supabaseFetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email, password },
    });

    if (!resp.ok) {
      recordAttempt(rateKey);
      const errText = extractSupabaseError(resp.data, 'Invalid email or password.');
      if (/email not confirmed/i.test(errText) || resp.data?.error_code === 'email_not_confirmed') {
        return res.status(403).json({
          code: 'EMAIL_NOT_VERIFIED',
          email,
          error: 'Please verify your Gmail/email address before signing in.',
        });
      }
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const sbUser: SupabaseUserPayload | undefined = resp.data?.user;
    if (!sbUser || !sbUser.email) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!isEmailVerified(sbUser)) {
      return res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        email: sbUser.email,
        error: 'Please verify your Gmail/email address before signing in.',
      });
    }

    clearRateLimit(rateKey);

    const session = await upsertVerifiedSellerUser(sbUser);
    return res.json({
      success: true,
      token: session.token,
      user: session.user,
      sellerProfile: session.sellerProfile,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unable to sign in.' });
  }
});

// POST /api/auth/supabase/recover
supabaseAuthRouter.post('/recover', async (req, res) => {
  const status = getSupabaseStatus();
  if (!status.configured) {
    return res.status(400).json({ error: 'Supabase Auth is not configured.' });
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const ip = getClientIp(req);
  const rateKey = `sb-recover:${ip}:${email}`;
  const rate = checkRateLimit(rateKey);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many requests. Please wait ${rate.retryAfterSeconds} seconds.`,
    });
  }
  recordAttempt(rateKey);

  try {
    await supabaseFetch(
      `/auth/v1/recover?redirect_to=${encodeURIComponent(getSupabaseCallbackUrl())}`,
      {
        method: 'POST',
        body: { email },
      }
    );
    // Generic message so we don't reveal whether an email exists
    return res.json({
      success: true,
      message: 'If an account matches this email, a password reset link has been sent to your inbox.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to send reset email.' });
  }
});
