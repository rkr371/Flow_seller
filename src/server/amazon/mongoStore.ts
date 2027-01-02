import crypto from 'node:crypto';
import { getMongoDb } from '../db/mongodb.ts';
import {
  COLLECTIONS,
  type AmazonConnectionDoc,
  type AmazonConnectionLifecycle,
  type AmazonEnvironment,
  type AmazonMarketplaceParticipation,
  type AmazonSyncHistoryDoc,
  type OAuthStateDoc,
} from '../db/mongoSchemas.ts';
import type { AmazonRegion, PublicAmazonConnectionDTO } from './types.ts';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(12).toString('hex')}`;
}

export function toPublicConnectionDTO(doc: AmazonConnectionDoc): PublicAmazonConnectionDTO {
  return {
    connectionId: doc.connectionId,
    environment: doc.environment,
    amazonSellerId: doc.amazonSellerId,
    accountLabel: doc.accountLabel,
    region: doc.region,
    marketplaceIds: doc.marketplaceIds || [],
    participations: doc.participations || [],
    tokenStatus: doc.tokenStatus,
    status: doc.status,
    isTestData: doc.environment === 'sandbox' ? true : Boolean(doc.isTestData),
    lastVerifiedAt: doc.lastVerifiedAt ? doc.lastVerifiedAt.toISOString() : undefined,
    lastSyncAt: doc.lastSyncAt ? doc.lastSyncAt.toISOString() : undefined,
    lastSyncStatus: doc.lastSyncStatus,
    lastSyncError: doc.lastSyncError,
    syncedOrdersCount: doc.syncedOrdersCount || 0,
    syncedInventoryCount: doc.syncedInventoryCount || 0,
    syncedProductsCount: doc.syncedProductsCount || 0,
    connectedAt: doc.connectedAt ? doc.connectedAt.toISOString() : undefined,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

// Temporary process-memory store used ONLY when MongoDB Atlas is not yet connected.
// Every API response explicitly reports persistenceMode: 'mongodb' | 'memory_unavailable'.
const globalMem = globalThis as typeof globalThis & {
  __utrajAmazonConnectionsMem?: Map<string, AmazonConnectionDoc>;
  __utrajAmazonOAuthStatesMem?: Map<string, OAuthStateDoc>;
  __utrajAmazonSyncHistoryMem?: AmazonSyncHistoryDoc[];
};
const memConnections = (globalMem.__utrajAmazonConnectionsMem ??= new Map());
const memOAuthStates = (globalMem.__utrajAmazonOAuthStatesMem ??= new Map());
const memSyncHistory = (globalMem.__utrajAmazonSyncHistoryMem ??= []);

const MAX_MEM_STATES = 500;
const MAX_MEM_HISTORY = 200;

export const amazonMongoStore = {
  async isMongoReady(): Promise<boolean> {
    const db = await getMongoDb();
    return Boolean(db);
  },

  async resolveTenantBusinessId(userId: string): Promise<string> {
    const db = await getMongoDb();
    if (db) {
      const biz = await db.collection<{ id: string; ownerId: string; memberUserIds: string[] }>(
        COLLECTIONS.BUSINESSES
      ).findOne({
        $or: [{ ownerId: userId }, { memberUserIds: userId }],
      });
      if (biz?.id) return biz.id;
    }
    return `biz_${userId}`;
  },

  // --------------------------------------------------------------------------
  // OAuth State Store (Single-Use CSRF + TTL)
  // --------------------------------------------------------------------------
  async createOAuthState(params: {
    userId: string;
    businessId: string;
    environment: AmazonEnvironment;
    region: AmazonRegion;
    marketplaceId: string;
    redirectUri: string;
    reconnectConnectionId?: string;
    ttlMs?: number;
  }): Promise<{ state: string; nonce: string; expiresAt: Date }> {
    const state = crypto.randomBytes(32).toString('hex');
    const nonce = crypto.randomBytes(32).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + (params.ttlMs || 10 * 60 * 1000));

    const doc: OAuthStateDoc = {
      stateHash: sha256Hex(state),
      nonceHash: sha256Hex(nonce),
      userId: params.userId,
      businessId: params.businessId,
      provider: 'amazon',
      environment: params.environment,
      region: params.region,
      marketplaceId: params.marketplaceId,
      reconnectConnectionId: params.reconnectConnectionId,
      redirectUri: params.redirectUri,
      expiresAt,
      createdAt: now,
    };

    const db = await getMongoDb();
    if (db) {
      await db.collection<OAuthStateDoc>(COLLECTIONS.OAUTH_STATES).insertOne(doc);
    } else {
      // Prune expired & cap size
      for (const [k, v] of memOAuthStates.entries()) {
        if (v.expiresAt.getTime() <= now.getTime()) memOAuthStates.delete(k);
      }
      while (memOAuthStates.size >= MAX_MEM_STATES) {
        const firstKey = memOAuthStates.keys().next().value;
        if (!firstKey) break;
        memOAuthStates.delete(firstKey);
      }
      memOAuthStates.set(doc.stateHash, doc);
    }

    return { state, nonce, expiresAt };
  },

  async hasOAuthState(rawState?: string): Promise<boolean> {
    if (!rawState) return false;
    const stateHash = sha256Hex(rawState);
    const db = await getMongoDb();
    if (db) {
      const found = await db.collection<OAuthStateDoc>(COLLECTIONS.OAUTH_STATES).findOne(
        { stateHash },
        { projection: { _id: 1 } }
      );
      return Boolean(found);
    }
    return memOAuthStates.has(stateHash);
  },

  async consumeOAuthState(rawState?: string, cookieNonce?: string): Promise<OAuthStateDoc | null> {
    if (!rawState || !cookieNonce) return null;
    const stateHash = sha256Hex(rawState);
    const db = await getMongoDb();

    let doc: OAuthStateDoc | null = null;
    if (db) {
      // Atomic single-use deletion prevents replay attacks across concurrent requests
      const deleted = await db
        .collection<OAuthStateDoc>(COLLECTIONS.OAUTH_STATES)
        .findOneAndDelete({ stateHash });
      doc = (deleted as unknown as OAuthStateDoc) || null;
    } else {
      doc = memOAuthStates.get(stateHash) || null;
      memOAuthStates.delete(stateHash);
    }

    if (!doc) return null;
    if (doc.expiresAt.getTime() <= Date.now()) return null;

    const expectedBuf = Buffer.from(doc.nonceHash, 'utf8');
    const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
    if (expectedBuf.length !== actualBuf.length) return null;
    if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;

    return doc;
  },

  // --------------------------------------------------------------------------
  // Multi-Seller Amazon Connections (Strictly Tenant-Isolated)
  // --------------------------------------------------------------------------
  async listConnections(
    userId: string,
    businessId: string,
    environment?: AmazonEnvironment
  ): Promise<{ connections: AmazonConnectionDoc[]; persistedInMongo: boolean }> {
    const db = await getMongoDb();
    if (db) {
      const filter: Record<string, any> = { userId, businessId };
      if (environment) filter.environment = environment;
      const docs = await db
        .collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS)
        .find(filter)
        .sort({ updatedAt: -1 })
        .toArray();
      return { connections: docs, persistedInMongo: true };
    }

    const docs = Array.from(memConnections.values())
      .filter(
        (d) =>
          d.userId === userId &&
          d.businessId === businessId &&
          (!environment || d.environment === environment)
      )
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    return { connections: docs, persistedInMongo: false };
  },

  async getConnectionById(
    userId: string,
    businessId: string,
    connectionId: string
  ): Promise<AmazonConnectionDoc | null> {
    if (!connectionId || typeof connectionId !== 'string') return null;
    const db = await getMongoDb();
    if (db) {
      return db
        .collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS)
        .findOne({ connectionId, userId, businessId });
    }
    const found = memConnections.get(connectionId);
    if (!found || found.userId !== userId || found.businessId !== businessId) return null;
    return found;
  },

  async upsertConnection(params: {
    connectionId?: string;
    userId: string;
    businessId: string;
    environment: AmazonEnvironment;
    amazonSellerId: string;
    accountLabel: string;
    region: AmazonRegion;
    marketplaceIds: string[];
    participations: AmazonMarketplaceParticipation[];
    encryptedRefreshToken: string;
    tokenStatus: 'valid' | 'expired' | 'revoked' | 'missing';
    status: AmazonConnectionLifecycle;
    lastVerifiedAt?: Date;
    lastSyncError?: string;
  }): Promise<{ connection: AmazonConnectionDoc; persistedInMongo: boolean }> {
    const now = new Date();
    const db = await getMongoDb();
    const isTestData = params.environment === 'sandbox';

    if (db) {
      const existing = params.connectionId
        ? await db.collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS).findOne({
            connectionId: params.connectionId,
            userId: params.userId,
            businessId: params.businessId,
          })
        : await db.collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS).findOne({
            businessId: params.businessId,
            amazonSellerId: params.amazonSellerId,
            environment: params.environment,
          });

      if (existing) {
        const update: Partial<AmazonConnectionDoc> = {
          amazonSellerId: params.amazonSellerId,
          accountLabel: params.accountLabel,
          region: params.region,
          marketplaceIds: params.marketplaceIds,
          participations: params.participations,
          encryptedRefreshToken: params.encryptedRefreshToken,
          tokenStatus: params.tokenStatus,
          status: params.status,
          isTestData,
          lastVerifiedAt: params.lastVerifiedAt,
          lastSyncError: params.lastSyncError,
          disconnectedAt: undefined,
          connectedAt: existing.connectedAt || (params.status === 'connected' ? now : undefined),
          updatedAt: now,
        };
        await db
          .collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS)
          .updateOne(
            { connectionId: existing.connectionId, userId: params.userId, businessId: params.businessId },
            { $set: update, $unset: { disconnectedAt: '' } }
          );
        const updated = await db
          .collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS)
          .findOne({ connectionId: existing.connectionId, userId: params.userId, businessId: params.businessId });
        return { connection: updated!, persistedInMongo: true };
      }

      const newDoc: AmazonConnectionDoc = {
        connectionId: params.connectionId || generateId('amz_conn'),
        userId: params.userId,
        businessId: params.businessId,
        environment: params.environment,
        amazonSellerId: params.amazonSellerId,
        accountLabel: params.accountLabel,
        region: params.region,
        marketplaceIds: params.marketplaceIds,
        participations: params.participations,
        encryptedRefreshToken: params.encryptedRefreshToken,
        tokenStatus: params.tokenStatus,
        status: params.status,
        isTestData,
        lastVerifiedAt: params.lastVerifiedAt,
        lastSyncError: params.lastSyncError,
        syncedOrdersCount: 0,
        syncedInventoryCount: 0,
        syncedProductsCount: 0,
        connectedAt: params.status === 'connected' ? now : undefined,
        createdAt: now,
        updatedAt: now,
      };
      await db.collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS).insertOne(newDoc);
      return { connection: newDoc, persistedInMongo: true };
    }

    // Memory fallback when MONGODB_URI is not configured yet
    let existing: AmazonConnectionDoc | undefined;
    for (const item of memConnections.values()) {
      if (
        (params.connectionId && item.connectionId === params.connectionId && item.userId === params.userId && item.businessId === params.businessId) ||
        (item.businessId === params.businessId &&
          item.amazonSellerId === params.amazonSellerId &&
          item.environment === params.environment)
      ) {
        existing = item;
        break;
      }
    }

    const doc: AmazonConnectionDoc = {
      connectionId: existing?.connectionId || params.connectionId || generateId('amz_conn'),
      userId: params.userId,
      businessId: params.businessId,
      environment: params.environment,
      amazonSellerId: params.amazonSellerId,
      accountLabel: params.accountLabel,
      region: params.region,
      marketplaceIds: params.marketplaceIds,
      participations: params.participations,
      encryptedRefreshToken: params.encryptedRefreshToken,
      tokenStatus: params.tokenStatus,
      status: params.status,
      isTestData,
      lastVerifiedAt: params.lastVerifiedAt,
      lastSyncAt: existing?.lastSyncAt,
      lastSyncStatus: existing?.lastSyncStatus,
      lastSyncError: params.lastSyncError,
      syncedOrdersCount: existing?.syncedOrdersCount || 0,
      syncedInventoryCount: existing?.syncedInventoryCount || 0,
      syncedProductsCount: existing?.syncedProductsCount || 0,
      connectedAt: existing?.connectedAt || (params.status === 'connected' ? now : undefined),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    memConnections.set(doc.connectionId, doc);
    return { connection: doc, persistedInMongo: false };
  },

  async updateConnectionFields(
    userId: string,
    businessId: string,
    connectionId: string,
    patch: Partial<AmazonConnectionDoc>
  ): Promise<AmazonConnectionDoc | null> {
    const safePatch = { ...patch, updatedAt: new Date() };
    delete (safePatch as any)._id;
    delete (safePatch as any).connectionId;
    delete (safePatch as any).userId;
    delete (safePatch as any).businessId;
    delete (safePatch as any).environment;

    const db = await getMongoDb();
    if (db) {
      await db
        .collection<AmazonConnectionDoc>(COLLECTIONS.AMAZON_CONNECTIONS)
        .updateOne({ connectionId, userId, businessId }, { $set: safePatch });
      return this.getConnectionById(userId, businessId, connectionId);
    }

    const existing = memConnections.get(connectionId);
    if (!existing || existing.userId !== userId || existing.businessId !== businessId) return null;
    const updated = { ...existing, ...safePatch };
    memConnections.set(connectionId, updated);
    return updated;
  },

  async disconnectConnection(
    userId: string,
    businessId: string,
    connectionId: string
  ): Promise<AmazonConnectionDoc | null> {
    return this.updateConnectionFields(userId, businessId, connectionId, {
      status: 'disconnected',
      tokenStatus: 'revoked',
      encryptedRefreshToken: '',
      disconnectedAt: new Date(),
    });
  },

  // --------------------------------------------------------------------------
  // Sync History Audit Log
  // --------------------------------------------------------------------------
  async recordSyncHistory(
    entry: Omit<AmazonSyncHistoryDoc, 'syncId' | '_id'>
  ): Promise<AmazonSyncHistoryDoc> {
    const doc: AmazonSyncHistoryDoc = {
      ...entry,
      syncId: generateId('amz_sync'),
    };
    const db = await getMongoDb();
    if (db) {
      await db.collection<AmazonSyncHistoryDoc>(COLLECTIONS.AMAZON_SYNC_HISTORY).insertOne(doc);
      return doc;
    }
    memSyncHistory.unshift(doc);
    if (memSyncHistory.length > MAX_MEM_HISTORY) memSyncHistory.length = MAX_MEM_HISTORY;
    return doc;
  },

  async listSyncHistory(
    userId: string,
    businessId: string,
    connectionId?: string,
    limit = 20
  ): Promise<AmazonSyncHistoryDoc[]> {
    const safeLimit = Math.min(50, Math.max(1, limit));
    const db = await getMongoDb();
    if (db) {
      const filter: Record<string, any> = { userId, businessId };
      if (connectionId) filter.connectionId = connectionId;
      return db
        .collection<AmazonSyncHistoryDoc>(COLLECTIONS.AMAZON_SYNC_HISTORY)
        .find(filter)
        .sort({ startedAt: -1 })
        .limit(safeLimit)
        .toArray();
    }
    return memSyncHistory
      .filter(
        (h) =>
          h.userId === userId &&
          h.businessId === businessId &&
          (!connectionId || h.connectionId === connectionId)
      )
      .slice(0, safeLimit);
  },
};
