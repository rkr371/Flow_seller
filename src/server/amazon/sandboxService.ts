import { getAmazonSandboxConfig, SP_API_SANDBOX_ENDPOINTS } from './config.ts';
import { encryptCredential } from './crypto.ts';
import { amazonMongoStore, toPublicConnectionDTO } from './mongoStore.ts';
import { SpApiClient } from './spApiClient.ts';
import type { AmazonMarketplaceParticipation } from '../db/mongoSchemas.ts';
import type { PublicAmazonConnectionDTO } from './types.ts';

export interface SandboxOperationResult {
  operation: string;
  endpoint: string;
  status: 'passed' | 'failed';
  httpStatus?: number;
  durationMs: number;
  isTestData: true;
  summary: string;
  sampleCount?: number;
  dataPreview?: unknown;
  error?: string;
}

export interface SandboxRunReport {
  environment: 'sandbox';
  isTestData: true;
  region: string;
  marketplaceId: string;
  sandboxEndpoint: string;
  startedAt: string;
  completedAt: string;
  overallStatus: 'passed' | 'partial' | 'failed';
  persistedInMongo: boolean;
  connection?: PublicAmazonConnectionDTO;
  operations: SandboxOperationResult[];
}

function parseParticipations(payload: any): AmazonMarketplaceParticipation[] {
  const list = Array.isArray(payload?.payload) ? payload.payload : [];
  return list
    .map((entry: any) => {
      const m = entry?.marketplace;
      if (!m?.id) return null;
      return {
        marketplaceId: String(m.id),
        name: String(m.name || m.id),
        countryCode: String(m.countryCode || ''),
        defaultCurrencyCode: String(m.defaultCurrencyCode || ''),
        defaultLanguageCode: m.defaultLanguageCode ? String(m.defaultLanguageCode) : undefined,
        domainName: m.domainName ? String(m.domainName) : undefined,
        isParticipating: entry?.participation?.isParticipating,
        hasSuspendedListings: entry?.participation?.hasSuspendedListings,
      } as AmazonMarketplaceParticipation;
    })
    .filter(Boolean) as AmazonMarketplaceParticipation[];
}

/**
 * Isolated Amazon SP-API Sandbox Service.
 * - Uses ONLY AMAZON_SANDBOX_* credentials and official sandbox.sellingpartnerapi-*.amazon.com hosts.
 * - Never falls back to production credentials and never marks records as live production data.
 */
export const amazonSandboxService = {
  getConfigSummary() {
    const cfg = getAmazonSandboxConfig();
    return {
      configured: cfg.configured,
      missing: cfg.missing,
      region: cfg.region,
      regionLabel: SP_API_SANDBOX_ENDPOINTS[cfg.region].label,
      marketplaceId: cfg.marketplaceId,
      endpoint: cfg.endpoint,
      lwaEndpoint: cfg.lwaEndpoint,
      isTestData: true as const,
    };
  },

  /**
   * Executes documented SP-API Sandbox calls using ONLY sandbox env credentials.
   * Also records a clearly-labeled TEST DATA sandbox connection & sync history entry.
   */
  async runSandboxVerification(userId: string, businessId: string): Promise<SandboxRunReport> {
    const cfg = getAmazonSandboxConfig();
    const startedAt = new Date();

    if (!cfg.configured || !cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
      throw new Error(
        `Amazon Sandbox is not configured on the server yet. Add ${cfg.missing.join(', ')} in Settings > Secrets.`
      );
    }

    const client = new SpApiClient({
      environment: 'sandbox',
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      refreshToken: cfg.refreshToken,
      region: cfg.region,
      marketplaceId: cfg.marketplaceId,
      sellerId: 'SANDBOX_TEST_SELLER',
    });

    const operations: SandboxOperationResult[] = [];
    let participations: AmazonMarketplaceParticipation[] = [];
    let ordersCount = 0;
    let inventoryCount = 0;

    // 1. Sellers API v1: Marketplace Participations (verifies sandbox auth)
    const op1Start = Date.now();
    try {
      const resp = await client.getMarketplaceParticipations();
      participations = parseParticipations(resp);
      operations.push({
        operation: 'GET /sellers/v1/marketplaceParticipations',
        endpoint: `${cfg.endpoint}/sellers/v1/marketplaceParticipations`,
        status: 'passed',
        httpStatus: 200,
        durationMs: Date.now() - op1Start,
        isTestData: true,
        summary: `Received ${participations.length} sandbox marketplace participation record(s) [TEST DATA].`,
        sampleCount: participations.length,
        dataPreview: participations.slice(0, 3),
      });
    } catch (err: any) {
      operations.push({
        operation: 'GET /sellers/v1/marketplaceParticipations',
        endpoint: `${cfg.endpoint}/sellers/v1/marketplaceParticipations`,
        status: 'failed',
        durationMs: Date.now() - op1Start,
        isTestData: true,
        summary: 'Sandbox marketplace participation check failed.',
        error: err?.message || 'Unknown sandbox error',
      });
    }

    // 2. Orders API v0: Official static sandbox test case (CreatedAfter=TEST_CASE_200)
    const op2Start = Date.now();
    try {
      const orderResp = await client.getOrders([cfg.marketplaceId], 'TEST_CASE_200');
      ordersCount = orderResp.orders.length;
      operations.push({
        operation: 'GET /orders/v0/orders?CreatedAfter=TEST_CASE_200',
        endpoint: `${cfg.endpoint}/orders/v0/orders`,
        status: 'passed',
        httpStatus: 200,
        durationMs: Date.now() - op2Start,
        isTestData: true,
        summary: `Received ${ordersCount} documented mock sandbox order(s) [TEST DATA].`,
        sampleCount: ordersCount,
        dataPreview: orderResp.orders.slice(0, 2).map((o) => ({
          AmazonOrderId: o.AmazonOrderId,
          OrderStatus: o.OrderStatus,
          PurchaseDate: o.PurchaseDate,
          OrderTotal: o.OrderTotal,
        })),
      });
    } catch (err: any) {
      operations.push({
        operation: 'GET /orders/v0/orders?CreatedAfter=TEST_CASE_200',
        endpoint: `${cfg.endpoint}/orders/v0/orders`,
        status: 'failed',
        durationMs: Date.now() - op2Start,
        isTestData: true,
        summary: 'Sandbox Orders API check failed.',
        error: err?.message || 'Unknown sandbox error',
      });
    }

    // 3. FBA Inventory API v1: Documented sandbox inventory summaries
    const op3Start = Date.now();
    try {
      const invResp = await client.getInventorySummaries([cfg.marketplaceId]);
      inventoryCount = invResp.inventory.length;
      operations.push({
        operation: 'GET /fba/inventory/v1/summaries',
        endpoint: `${cfg.endpoint}/fba/inventory/v1/summaries`,
        status: 'passed',
        httpStatus: 200,
        durationMs: Date.now() - op3Start,
        isTestData: true,
        summary: `Received ${inventoryCount} documented mock inventory summary record(s) [TEST DATA].`,
        sampleCount: inventoryCount,
        dataPreview: invResp.inventory.slice(0, 2).map((i) => ({
          asin: i.asin,
          sellerSku: i.sellerSku,
          productName: i.productName,
          totalQuantity: i.totalQuantity,
        })),
      });
    } catch (err: any) {
      operations.push({
        operation: 'GET /fba/inventory/v1/summaries',
        endpoint: `${cfg.endpoint}/fba/inventory/v1/summaries`,
        status: 'failed',
        durationMs: Date.now() - op3Start,
        isTestData: true,
        summary: 'Sandbox FBA Inventory API check failed.',
        error: err?.message || 'Unknown sandbox error',
      });
    }

    const passedCount = operations.filter((o) => o.status === 'passed').length;
    const overallStatus: SandboxRunReport['overallStatus'] =
      passedCount === operations.length ? 'passed' : passedCount > 0 ? 'partial' : 'failed';

    const marketplaceIds =
      participations.length > 0 ? participations.map((p) => p.marketplaceId) : [cfg.marketplaceId];

    const completedAt = new Date();
    const durationMs = completedAt.getTime() - startedAt.getTime();

    // Persist a clearly-labeled SANDBOX connection record (never mixed with production)
    const { connection, persistedInMongo } = await amazonMongoStore.upsertConnection({
      userId,
      businessId,
      environment: 'sandbox',
      amazonSellerId: `SANDBOX_${cfg.region.toUpperCase()}_${cfg.marketplaceId}`,
      accountLabel: `Amazon Sandbox (${cfg.region.toUpperCase()}) — TEST DATA`,
      region: cfg.region,
      marketplaceIds,
      participations,
      encryptedRefreshToken: encryptCredential(cfg.refreshToken),
      tokenStatus: overallStatus === 'failed' ? 'expired' : 'valid',
      status: overallStatus === 'failed' ? 'error' : 'connected',
      lastVerifiedAt: completedAt,
      lastSyncError: overallStatus === 'failed' ? operations.find((o) => o.error)?.error : undefined,
    });

    await amazonMongoStore.updateConnectionFields(userId, businessId, connection.connectionId, {
      lastSyncAt: completedAt,
      lastSyncStatus: overallStatus === 'failed' ? 'failed' : 'success',
      lastSyncError: overallStatus === 'failed' ? operations.find((o) => o.error)?.error : undefined,
      syncedOrdersCount: ordersCount,
      syncedInventoryCount: inventoryCount,
    });

    await amazonMongoStore.recordSyncHistory({
      connectionId: connection.connectionId,
      userId,
      businessId,
      environment: 'sandbox',
      operation: 'sandbox_test',
      status: overallStatus === 'failed' ? 'failed' : 'success',
      ordersCount,
      inventoryCount,
      productsCount: 0,
      durationMs,
      isTestData: true,
      summary: `Sandbox verification ${overallStatus}: ${passedCount}/${operations.length} official endpoints succeeded [TEST DATA].`,
      error: overallStatus === 'failed' ? operations.find((o) => o.error)?.error : undefined,
      startedAt,
      completedAt,
    });

    const refreshed = await amazonMongoStore.getConnectionById(userId, businessId, connection.connectionId);

    return {
      environment: 'sandbox',
      isTestData: true,
      region: cfg.region,
      marketplaceId: cfg.marketplaceId,
      sandboxEndpoint: cfg.endpoint,
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
      overallStatus,
      persistedInMongo,
      connection: refreshed ? toPublicConnectionDTO(refreshed) : toPublicConnectionDTO(connection),
      operations,
    };
  },
};
