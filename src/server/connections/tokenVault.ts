import crypto from 'node:crypto';
import type { MarketplaceId, TokenBundle, EncryptedTokenRecord } from './types.ts';
import { getMongoDb, isMongoConnected } from '../db/mongodb.ts';

const VAULT_COLLECTION = 'marketplace_token_vault';

const globalVault = globalThis as typeof globalThis & {
  __flowsellerTokenVault?: Map<string, EncryptedTokenRecord>;
  __flowsellerVaultEphemeralKey?: string;
};

const memoryVault = (globalVault.__flowsellerTokenVault ??= new Map());

/**
 * Derives a 256-bit AES encryption key strictly from server environment secrets
 * with an in-memory CSPRNG fallback (never a hardcoded string).
 */
function getEncryptionKey(): Buffer {
  const secret =
    process.env['TOKEN_VAULT_KEY'] ||
    process.env['SP_API_ENCRYPTION_KEY'] ||
    process.env['JWT_SECRET'] ||
    (globalVault.__flowsellerVaultEphemeralKey ??= crypto.randomBytes(32).toString('hex'));

  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

function vaultKey(userId: string, marketplaceId: MarketplaceId): string {
  return `${userId}::${marketplaceId}`;
}

export function encryptTokenPayload(bundle: TokenBundle): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const serialized = JSON.stringify(bundle);
  let encrypted = cipher.update(serialized, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${authTag.toString('base64')}.${encrypted}`;
}

export function decryptTokenPayload(cipherText: string): TokenBundle {
  const parts = cipherText.split('.');
  if (parts.length !== 3) {
    throw new Error('Stored token payload has an invalid format.');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  let decrypted = decipher.update(dataB64, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted) as TokenBundle;
}

/**
 * Server-side encrypted Token Manager.
 * Tokens never leave the backend and are always encrypted at rest using AES-256-GCM.
 */
export const tokenVault = {
  async save(
    userId: string,
    marketplaceId: MarketplaceId,
    accountId: string,
    tokens: TokenBundle
  ): Promise<void> {
    const record: EncryptedTokenRecord = {
      userId,
      marketplaceId,
      accountId,
      encryptedPayload: encryptTokenPayload(tokens),
      expiresAt: tokens.expiresAt,
      updatedAt: new Date().toISOString(),
    };

    memoryVault.set(vaultKey(userId, marketplaceId), record);

    if (isMongoConnected()) {
      try {
        const db = await getMongoDb();
        if (db) {
          await db.collection<EncryptedTokenRecord>(VAULT_COLLECTION).updateOne(
            { userId, marketplaceId },
            { $set: record },
            { upsert: true }
          );
        }
      } catch (err) {
        console.warn('[TokenVault] MongoDB write skipped (using memory vault):', (err as Error).message);
      }
    }
  },

  async get(userId: string, marketplaceId: MarketplaceId): Promise<TokenBundle | null> {
    let record = memoryVault.get(vaultKey(userId, marketplaceId)) || null;

    if (!record && isMongoConnected()) {
      try {
        const db = await getMongoDb();
        if (db) {
          const found = await db
            .collection<EncryptedTokenRecord>(VAULT_COLLECTION)
            .findOne({ userId, marketplaceId });
          if (found) {
            record = found;
            memoryVault.set(vaultKey(userId, marketplaceId), found);
          }
        }
      } catch (err) {
        console.warn('[TokenVault] MongoDB read skipped:', (err as Error).message);
      }
    }

    if (!record) return null;

    try {
      return decryptTokenPayload(record.encryptedPayload);
    } catch {
      return null;
    }
  },

  async remove(userId: string, marketplaceId: MarketplaceId): Promise<void> {
    memoryVault.delete(vaultKey(userId, marketplaceId));

    if (isMongoConnected()) {
      try {
        const db = await getMongoDb();
        if (db) {
          await db.collection(VAULT_COLLECTION).deleteOne({ userId, marketplaceId });
        }
      } catch (err) {
        console.warn('[TokenVault] MongoDB delete skipped:', (err as Error).message);
      }
    }
  },

  async hasValidRecord(userId: string, marketplaceId: MarketplaceId): Promise<boolean> {
    const tokens = await this.get(userId, marketplaceId);
    return Boolean(tokens && (tokens.accessToken || tokens.refreshToken));
  },

  isExpired(tokens: TokenBundle, skewMs = 60_000): boolean {
    if (!tokens.expiresAt) return false;
    return Date.now() >= tokens.expiresAt - skewMs;
  },
};
