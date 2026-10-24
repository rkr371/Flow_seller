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
    // Fallback if legacy demo password
    return password === storedHash;
  }
  const [salt, originalHash] = storedHash.split(':');
  const testHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return testHash === originalHash;
}

// Lightweight stateless HMAC-SHA256 signed tokens
const JWT_SECRET = process.env.JWT_SECRET || 'flowseller-ai-secure-secret-key-2026';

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
    .createHmac('sha256', JWT_SECRET)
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
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${body}`)
      .digest('base64url');
      
    if (signature !== expectedSignature) return null;
    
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

