import crypto from 'node:crypto';
import type { MarketplaceId } from './types.ts';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

export interface PendingOAuthState {
  nonceHash: string;
  userId: string;
  marketplaceId: MarketplaceId;
  shop?: string;
  codeVerifier?: string;
  expiresAt: number;
}

const globalOAuth = globalThis as typeof globalThis & {
  __flowsellerOAuthPendingStates?: Map<string, PendingOAuthState>;
};

const pendingStates = (globalOAuth.__flowsellerOAuthPendingStates ??= new Map());

function normalizeOriginUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed)) return `http://${trimmed}`;
  return `https://${trimmed}`;
}

/**
 * Resolves the canonical public URL of the running app without trusting request headers:
 * 1. Explicit APP_URL (injected by AI Studio; recommended on Vercel production)
 * 2. VERCEL_PROJECT_PRODUCTION_URL (Vercel production domain)
 * 3. VERCEL_URL (Vercel deployment URL)
 * 4. http://localhost:3000 (local development only)
 */
export function getAppUrl(): string {
  const explicit = process.env['APP_URL']?.trim();
  if (explicit) return normalizeOriginUrl(explicit);

  const vercelProd = process.env['VERCEL_PROJECT_PRODUCTION_URL']?.trim();
  if (vercelProd) return normalizeOriginUrl(vercelProd);

  const vercelUrl = process.env['VERCEL_URL']?.trim();
  if (vercelUrl) return normalizeOriginUrl(vercelUrl);

  return 'http://localhost:3000';
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  const candidates = [
    process.env['APP_URL'],
    process.env['VERCEL_PROJECT_PRODUCTION_URL'],
    process.env['VERCEL_URL'],
  ];
  for (const raw of candidates) {
    if (!raw?.trim()) continue;
    try {
      origins.add(new URL(normalizeOriginUrl(raw)).origin);
    } catch {
      // ignore invalid URL
    }
  }
  if (origins.size === 0) {
    origins.add('http://localhost:3000');
  }
  return origins;
}

export function isAllowedOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return getAllowedOrigins().has(originHeader);
}

export function getOAuthRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function createOAuthState(params: {
  userId: string;
  marketplaceId: MarketplaceId;
  shop?: string;
  withPkce?: boolean;
}): { state: string; nonce: string; codeChallenge?: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const pkce = params.withPkce ? generatePkcePair() : undefined;

  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    userId: params.userId,
    marketplaceId: params.marketplaceId,
    shop: params.shop,
    codeVerifier: pkce?.codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });

  return {
    state,
    nonce,
    codeChallenge: pkce?.codeChallenge,
  };
}

/**
 * Single-use constant-time lookup verifying browser-bound oauth_state_nonce cookie.
 */
export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): PendingOAuthState | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use immediately

  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;

  return entry;
}

/**
 * Minimal HTML popup response communicating strictly back to window.location.origin.
 * Never passes access tokens or secrets through postMessage.
 */
export function renderPopupCallbackHtml(options: {
  success: boolean;
  marketplaceId?: MarketplaceId;
  accountName?: string;
  error?: string;
}): string {
  const payload = options.success
    ? {
        type: 'OAUTH_AUTH_SUCCESS',
        marketplaceId: options.marketplaceId,
        accountName: options.accountName,
      }
    : {
        type: 'OAUTH_AUTH_ERROR',
        marketplaceId: options.marketplaceId,
        error: options.error || 'Authorization could not be completed. Please try again.',
      };

  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const titleText = options.success ? 'Shop Connected' : 'Connection Interrupted';
  const bodyText = options.success
    ? 'Your shop has been verified and connected. You can close this window.'
    : 'We could not finish connecting your shop. You can close this window and try again.';

  const accentColor = options.success ? '#15803d' : '#b91c1c';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${titleText} — Utraj Seller Desk</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
      .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px 32px; max-width: 380px; width: 100%; text-align: center; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06); }
      h1 { font-size: 18px; margin: 0 0 8px; color: ${accentColor}; }
      p { font-size: 14px; line-height: 1.5; color: #475569; margin: 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${titleText}</h1>
      <p>${bodyText}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(msg, window.location.origin);
            setTimeout(function () { window.close(); }, 350);
          } else {
            setTimeout(function () { window.location.href = '/#/marketplaces'; }, 1200);
          }
        } catch (e) {
          setTimeout(function () { window.location.href = '/#/marketplaces'; }, 1200);
        }
      })();
    </script>
  </body>
</html>`;
}
