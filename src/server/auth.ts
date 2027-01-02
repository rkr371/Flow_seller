import crypto from 'crypto';

export interface TokenPayload {
  userId: string;
  email: string;
  storeName: string;
}

// Secure password hashing using PBKDF2 with salt
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, originalHash] = storedHash.split(':');
  if (!salt || !originalHash) return false;
  const testHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  const expectedBuf = Buffer.from(originalHash, 'utf8');
  const actualBuf = Buffer.from(testHash, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

// Lightweight stateless HMAC-SHA256 signed tokens (never use a hardcoded fallback secret)
const globalAuth = globalThis as typeof globalThis & {
  __utrajEphemeralJwtSecret?: string;
  __utrajJwtSecretWarned?: boolean;
};

export function hasPersistentJwtSecret(): boolean {
  return Boolean(process.env.JWT_SECRET?.trim());
}

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) return configured;

  if (process.env.VERCEL && !globalAuth.__utrajJwtSecretWarned) {
    console.warn(
      '[Auth Warning] JWT_SECRET is not set on Vercel. Sessions will not persist across serverless instances. Set JWT_SECRET in Vercel Environment Variables.'
    );
    globalAuth.__utrajJwtSecretWarned = true;
  }

  return (globalAuth.__utrajEphemeralJwtSecret ??= crypto.randomBytes(32).toString('hex'));
}

export function createToken(payload: TokenPayload): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      jti: crypto.randomBytes(8).toString('hex'),
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60, // 7 days
    })
  ).toString('base64url');
  
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${body}`)
    .digest('base64url');
    
  return `${header}.${body}.${signature}`;
}

// In-memory token revocation registry for session invalidation on logout
const revokedTokens = new Set<string>();

export function revokeToken(token: string): void {
  if (token) {
    revokedTokens.add(token.trim());
  }
}

export function isTokenRevoked(token: string): boolean {
  return revokedTokens.has(token.trim());
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const trimmed = token.trim();
    if (revokedTokens.has(trimmed)) {
      return null; // Session explicitly revoked via logout
    }

    const parts = trimmed.split('.');
    if (parts.length !== 3) return null;
    
    const [header, body, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', getJwtSecret())
      .update(`${header}.${body}`)
      .digest('base64url');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expectedSignature, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }
    
    return {
      userId: decoded.userId,
      email: decoded.email,
      storeName: decoded.storeName,
    };
  } catch (error) {
    return null;
  }
}

