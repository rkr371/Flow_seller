import crypto from 'crypto';

// Encryption key derived from environment variable (never hardcoded)
const globalKeyHolder = globalThis as typeof globalThis & { __flowsellerEphemeralVaultKey?: string };
const ENCRYPTION_SECRET =
  process.env['TOKEN_VAULT_KEY'] ||
  process.env['SP_API_ENCRYPTION_KEY'] ||
  process.env['JWT_SECRET'] ||
  (globalKeyHolder.__flowsellerEphemeralVaultKey ??= crypto.randomBytes(32).toString('hex'));
// Derive 32-byte key for AES-256
const KEY = crypto.createHash('sha256').update(ENCRYPTION_SECRET).digest();

/**
 * Encrypt sensitive credentials (e.g. LWA Refresh Tokens, Client Secrets)
 * using AES-256-GCM with a fresh random 12-byte IV and 16-byte authentication tag.
 */
export function encryptCredential(plainText: string): string {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();
  // Format: iv:tag:encryptedData
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt credentials previously encrypted with encryptCredential.
 */
export function decryptCredential(cipherText: string): string {
  if (!cipherText || !cipherText.includes(':')) return cipherText;
  try {
    const [ivHex, tagHex, encryptedHex] = cipherText.split(':');
    if (!ivHex || !tagHex || !encryptedHex) return cipherText;

    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    throw new Error('Failed to decrypt stored Amazon SP-API credentials');
  }
}
