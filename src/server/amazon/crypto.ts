import crypto from 'crypto';

const globalKeyHolder = globalThis as typeof globalThis & { __flowsellerEphemeralVaultKey?: string };

export function hasPersistentVaultKey(): boolean {
  return Boolean(
    process.env['TOKEN_VAULT_KEY']?.trim() ||
      process.env['SP_API_ENCRYPTION_KEY']?.trim() ||
      process.env['JWT_SECRET']?.trim()
  );
}

function getDerivedKey(): Buffer {
  const secret =
    process.env['TOKEN_VAULT_KEY']?.trim() ||
    process.env['SP_API_ENCRYPTION_KEY']?.trim() ||
    process.env['JWT_SECRET']?.trim() ||
    (globalKeyHolder.__flowsellerEphemeralVaultKey ??= crypto.randomBytes(32).toString('hex'));

  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

/**
 * Encrypt sensitive credentials (e.g. LWA Refresh Tokens)
 * using AES-256-GCM with a fresh random 12-byte IV and 16-byte authentication tag.
 */
export function encryptCredential(plainText: string, requirePersistentKey = false): string {
  if (!plainText) return '';
  if (requirePersistentKey && !hasPersistentVaultKey()) {
    throw new Error('TOKEN_VAULT_KEY is required on the server before storing Amazon refresh tokens persistently.');
  }
  const key = getDerivedKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt credentials previously encrypted with encryptCredential.
 * Never returns malformed input as plaintext.
 */
export function decryptCredential(cipherText: string): string {
  if (!cipherText) return '';
  const parts = cipherText.split(':');
  if (parts.length !== 3) {
    throw new Error('Stored Amazon credential format is invalid.');
  }
  const [ivHex, tagHex, encryptedHex] = parts;
  if (!ivHex || !tagHex || !encryptedHex) {
    throw new Error('Stored Amazon credential format is incomplete.');
  }
  try {
    const key = getDerivedKey();
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    throw new Error('Failed to decrypt stored Amazon SP-API credentials. Verify TOKEN_VAULT_KEY matches the key used to encrypt them.');
  }
}
