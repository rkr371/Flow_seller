import { MongoClient, Db, MongoClientOptions } from 'mongodb';
import { COLLECTIONS } from './mongoSchemas.ts';

// ============================================================================
// MongoDB Atlas Connection Manager
// ============================================================================

interface MongoHealthStatus {
  connected: boolean;
  database: string;
  latencyMs?: number;
  uriConfigured: boolean;
  sanitizedUri?: string;
  error?: string;
  timestamp: string;
}

// Global cached client instance for hot-reloading preservation
declare global {
  var _mongoClientInstance: MongoClient | null | undefined;
  var _mongoDbInstance: Db | null | undefined;
  var _mongoIndexesEnsured: boolean | undefined;
}

const DEFAULT_DB_NAME = 'flowseller_ai';

/**
 * Sanitizes a MongoDB connection URI to safely mask passwords in logs.
 */
export function sanitizeMongoUri(uri?: string): string {
  if (!uri) return 'NOT_CONFIGURED';
  try {
    return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:******@');
  } catch {
    return 'MASKED_URI';
  }
}

/**
 * Retrieves the configured MongoDB URI.
 */
export function getMongoUri(): string | undefined {
  return process.env.MONGODB_URI?.trim();
}

/**
 * Retrieves the configured database name.
 */
export function getMongoDbName(): string {
  return process.env.MONGODB_DB_NAME?.trim() || DEFAULT_DB_NAME;
}

/**
 * Gets or initializes the MongoDB Atlas client singleton.
 */
export async function getMongoClient(): Promise<MongoClient | null> {
  const uri = getMongoUri();
  if (!uri) {
    return null;
  }

  if (global._mongoClientInstance) {
    return global._mongoClientInstance;
  }

  const options: MongoClientOptions = {
    maxPoolSize: 10,
    minPoolSize: 2,
    connectTimeoutMS: 10000,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    retryWrites: true,
    retryReads: true,
  };

  try {
    const client = new MongoClient(uri, options);
    await client.connect();
    global._mongoClientInstance = client;
    global._mongoDbInstance = client.db(getMongoDbName());
    console.log(`[MongoDB Atlas] Successfully connected to database: ${getMongoDbName()} (${sanitizeMongoUri(uri)})`);

    // Ensure indexes upon successful initial connection
    if (!global._mongoIndexesEnsured) {
      ensureMongoIndexes(global._mongoDbInstance).catch((idxErr) => {
        console.warn('[MongoDB Atlas] Index creation warning:', idxErr.message);
      });
      global._mongoIndexesEnsured = true;
    }

    return client;
  } catch (error: any) {
    console.error(`[MongoDB Atlas] Connection failed to ${sanitizeMongoUri(uri)}:`, error.message);
    (global as any)._mongoLastError = error.message;
    global._mongoClientInstance = null;
    global._mongoDbInstance = null;
    return null;
  }
}

/**
 * Retrieves the active Db instance, or null if not connected.
 */
export async function getMongoDb(): Promise<Db | null> {
  if (global._mongoDbInstance) {
    return global._mongoDbInstance;
  }
  const client = await getMongoClient();
  return client ? client.db(getMongoDbName()) : null;
}

/**
 * Fast synchronous check if MongoDB client is actively connected.
 */
export function isMongoConnected(): boolean {
  return !!global._mongoDbInstance && !!global._mongoClientInstance;
}

/**
 * Safe health check endpoint runner.
 */
export async function checkMongoHealth(): Promise<MongoHealthStatus> {
  const uri = getMongoUri();
  const dbName = getMongoDbName();
  const timestamp = new Date().toISOString();

  if (!uri) {
    return {
      connected: false,
      database: dbName,
      uriConfigured: false,
      sanitizedUri: 'NONE (Set MONGODB_URI in environment)',
      error: 'MONGODB_URI environment variable is not configured',
      timestamp,
    };
  }

  const startTime = Date.now();
  try {
    const db = await getMongoDb();
    if (!db) {
      return {
        connected: false,
        database: dbName,
        uriConfigured: true,
        sanitizedUri: sanitizeMongoUri(uri),
        error: (global as any)._mongoLastError || 'MongoClient could not establish connection to Atlas',
        timestamp,
      };
    }

    // Ping admin or database
    await db.command({ ping: 1 });
    const latencyMs = Date.now() - startTime;

    return {
      connected: true,
      database: dbName,
      latencyMs,
      uriConfigured: true,
      sanitizedUri: sanitizeMongoUri(uri),
      timestamp,
    };
  } catch (err: any) {
    return {
      connected: false,
      database: dbName,
      latencyMs: Date.now() - startTime,
      uriConfigured: true,
      sanitizedUri: sanitizeMongoUri(uri),
      error: err.message || 'Database ping command failed',
      timestamp,
    };
  }
}

/**
 * Ensures optimal schema validation & compound indexes across all 16 collections.
 */
export async function ensureMongoIndexes(db: Db): Promise<void> {
  try {
    // 1. users: unique email (lowercase)
    await db.collection(COLLECTIONS.USERS).createIndex(
      { email: 1 },
      { unique: true, background: true, name: 'idx_users_email_unique' }
    );
    await db.collection(COLLECTIONS.USERS).createIndex(
      { id: 1 },
      { unique: true, background: true, name: 'idx_users_id_unique' }
    );

    // 2. businesses: unique business id, owner search
    await db.collection(COLLECTIONS.BUSINESSES).createIndex(
      { id: 1 },
      { unique: true, background: true, name: 'idx_businesses_id_unique' }
    );
    await db.collection(COLLECTIONS.BUSINESSES).createIndex(
      { ownerId: 1 },
      { background: true, name: 'idx_businesses_owner' }
    );
    await db.collection(COLLECTIONS.BUSINESSES).createIndex(
      { memberUserIds: 1 },
      { background: true, name: 'idx_businesses_members' }
    );

    // 3. marketplaceConnections: compound businessId + code
    await db.collection(COLLECTIONS.MARKETPLACE_CONNECTIONS).createIndex(
      { businessId: 1, code: 1 },
      { unique: true, background: true, name: 'idx_marketplace_biz_code_unique' }
    );

    // 4. products: compound businessId + sku (unique), plus category & status
    await db.collection(COLLECTIONS.PRODUCTS).createIndex(
      { businessId: 1, sku: 1 },
      { unique: true, background: true, name: 'idx_products_biz_sku_unique' }
    );
    await db.collection(COLLECTIONS.PRODUCTS).createIndex(
      { businessId: 1, id: 1 },
      { unique: true, background: true, name: 'idx_products_biz_id_unique' }
    );
    await db.collection(COLLECTIONS.PRODUCTS).createIndex(
      { businessId: 1, status: 1 },
      { background: true, name: 'idx_products_biz_status' }
    );
    await db.collection(COLLECTIONS.PRODUCTS).createIndex(
      { businessId: 1, category: 1 },
      { background: true, name: 'idx_products_biz_category' }
    );
    // Text search on name, title, description
    await db.collection(COLLECTIONS.PRODUCTS).createIndex(
      { name: 'text', title: 'text', description: 'text' },
      { background: true, name: 'idx_products_text_search' }
    );

    // 5. productImages: businessId + productId
    await db.collection(COLLECTIONS.PRODUCT_IMAGES).createIndex(
      { businessId: 1, productId: 1 },
      { background: true, name: 'idx_images_biz_product' }
    );
    await db.collection(COLLECTIONS.PRODUCT_IMAGES).createIndex(
      { id: 1 },
      { unique: true, background: true, name: 'idx_images_id_unique' }
    );

    // 6. marketplaceListings: businessId + productId, businessId + marketplace + sku
    await db.collection(COLLECTIONS.MARKETPLACE_LISTINGS).createIndex(
      { businessId: 1, productId: 1 },
      { background: true, name: 'idx_listings_biz_product' }
    );
    await db.collection(COLLECTIONS.MARKETPLACE_LISTINGS).createIndex(
      { businessId: 1, marketplace: 1, sku: 1 },
      { background: true, name: 'idx_listings_biz_mkt_sku' }
    );

    // 7. inventory: compound businessId + sku (unique)
    await db.collection(COLLECTIONS.INVENTORY).createIndex(
      { businessId: 1, sku: 1 },
      { unique: true, background: true, name: 'idx_inventory_biz_sku_unique' }
    );
    await db.collection(COLLECTIONS.INVENTORY).createIndex(
      { businessId: 1, status: 1 },
      { background: true, name: 'idx_inventory_biz_status' }
    );

    // 8. orders: unique compound businessId + marketplace + externalOrderId
    await db.collection(COLLECTIONS.ORDERS).createIndex(
      { businessId: 1, marketplace: 1, externalOrderId: 1 },
      { unique: true, background: true, name: 'idx_orders_biz_mkt_extid_unique' }
    );
    await db.collection(COLLECTIONS.ORDERS).createIndex(
      { businessId: 1, orderId: 1 },
      { background: true, name: 'idx_orders_biz_orderid' }
    );
    await db.collection(COLLECTIONS.ORDERS).createIndex(
      { businessId: 1, status: 1 },
      { background: true, name: 'idx_orders_biz_status' }
    );

    // 9. orderItems: businessId + orderId
    await db.collection(COLLECTIONS.ORDER_ITEMS).createIndex(
      { businessId: 1, orderId: 1 },
      { background: true, name: 'idx_orderitems_biz_order' }
    );

    // 10. syncJobs: businessId + status + createdAt
    await db.collection(COLLECTIONS.SYNC_JOBS).createIndex(
      { businessId: 1, status: 1, createdAt: -1 },
      { background: true, name: 'idx_syncjobs_biz_status_date' }
    );

    // 11. automationRules: unique compound businessId + ruleKey
    await db.collection(COLLECTIONS.AUTOMATION_RULES).createIndex(
      { businessId: 1, ruleKey: 1 },
      { unique: true, background: true, name: 'idx_automation_biz_rule_unique' }
    );

    // 12. notifications: businessId + isRead + createdAt
    await db.collection(COLLECTIONS.NOTIFICATIONS).createIndex(
      { businessId: 1, isRead: 1, createdAt: -1 },
      { background: true, name: 'idx_notifs_biz_read_date' }
    );

    // 13. businessExpenses: businessId + date
    await db.collection(COLLECTIONS.BUSINESS_EXPENSES).createIndex(
      { businessId: 1, date: -1 },
      { background: true, name: 'idx_expenses_biz_date' }
    );

    // 14. aiInsights: businessId + createdAt
    await db.collection(COLLECTIONS.AI_INSIGHTS).createIndex(
      { businessId: 1, createdAt: -1 },
      { background: true, name: 'idx_ai_biz_date' }
    );

    // 15. activityLogs: businessId + timestamp
    await db.collection(COLLECTIONS.ACTIVITY_LOGS).createIndex(
      { businessId: 1, timestamp: -1 },
      { background: true, name: 'idx_logs_biz_time' }
    );

    // 16. subscriptions: businessId
    await db.collection(COLLECTIONS.SUBSCRIPTIONS).createIndex(
      { businessId: 1 },
      { background: true, name: 'idx_subscriptions_biz' }
    );

    console.log('[MongoDB Atlas] Verified indexes across all 16 collections successfully.');
  } catch (error: any) {
    console.warn('[MongoDB Atlas] Notice while ensuring indexes:', error.message);
  }
}

/**
 * Gracefully closes the MongoDB client connection.
 */
export async function closeMongoConnection(): Promise<void> {
  if (global._mongoClientInstance) {
    try {
      await global._mongoClientInstance.close();
      console.log('[MongoDB Atlas] Connection closed cleanly.');
    } catch (e: any) {
      console.error('[MongoDB Atlas] Error closing connection:', e.message);
    } finally {
      global._mongoClientInstance = null;
      global._mongoDbInstance = null;
    }
  }
}
