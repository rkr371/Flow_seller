import { Router, Response } from 'express';
import { requireAuth, AuthenticatedRequest } from '../routes.ts';
import { hasPersistentJwtSecret } from '../auth.ts';
import {
  AMAZON_MARKETPLACE_CATALOG,
  getAmazonProductionConfig,
  getAmazonSandboxConfig,
  getConsentHostForMarketplace,
  getDefaultMarketplaceIdForRegion,
  normalizeAmazonRegion,
} from './config.ts';
import { decryptCredential, encryptCredential, hasPersistentVaultKey } from './crypto.ts';
import { amazonMongoStore, toPublicConnectionDTO } from './mongoStore.ts';
import { amazonSandboxService } from './sandboxService.ts';
import { SpApiClient } from './spApiClient.ts';
import { amazonSyncService } from './syncService.ts';
import { runAmazonTestSuite } from './testSuite.ts';
import {
  STATE_COOKIE_NAME,
  STATE_COOKIE_OPTIONS,
  getOAuthRedirectUri,
} from '../connections/oauthState.ts';
import type { AmazonMarketplaceParticipation } from '../db/mongoSchemas.ts';
import type { AmazonEnvironment } from './types.ts';

const isVercelRuntime = () => Boolean(process.env['VERCEL']);

export const amazonRouter = Router();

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

function getClientCredentialsForEnv(env: AmazonEnvironment): { clientId: string; clientSecret: string } {
  if (env === 'sandbox') {
    const cfg = getAmazonSandboxConfig();
    if (!cfg.clientId || !cfg.clientSecret) {
      throw new Error(`Amazon Sandbox credentials are not configured (${cfg.missing.join(', ')}).`);
    }
    return { clientId: cfg.clientId, clientSecret: cfg.clientSecret };
  }
  const cfg = getAmazonProductionConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    throw new Error(`Amazon Production credentials are not configured (${cfg.missing.join(', ')}).`);
  }
  return { clientId: cfg.clientId, clientSecret: cfg.clientSecret };
}

/**
 * Shared callback handler invoked from GET /auth/callback & /auth/callback/
 * whenever the incoming `state` matches a persistent multi-seller Amazon OAuth state.
 */
export async function completeAmazonOAuthCallback(params: {
  state?: string;
  code?: string;
  sellingPartnerId?: string;
  error?: string;
  cookieNonce?: string;
}): Promise<{
  success: boolean;
  accountName?: string;
  error?: string;
}> {
  const stateDoc = await amazonMongoStore.consumeOAuthState(params.state, params.cookieNonce);
  if (!stateDoc) {
    return {
      success: false,
      error: 'Security verification expired or did not match this browser. Please click Connect Amazon again.',
    };
  }

  if (params.error) {
    return {
      success: false,
      error: 'Amazon authorization was cancelled or denied. You can try again whenever ready.',
    };
  }

  if (!params.code) {
    return {
      success: false,
      error: 'Amazon did not return an authorization code.',
    };
  }

  const prodCfg = getAmazonProductionConfig();
  if (!prodCfg.configured || !prodCfg.clientId || !prodCfg.clientSecret) {
    return {
      success: false,
      error: `Amazon Production OAuth is not configured on the server (missing ${prodCfg.missing.join(', ')}).`,
    };
  }

  const sellerId = (params.sellingPartnerId || '').trim();
  if (!sellerId) {
    return {
      success: false,
      error: 'Amazon did not return a selling_partner_id for this authorization.',
    };
  }

  try {
    // 1. Exchange authorization code strictly on the server with exact redirect_uri
    const tokenData = await SpApiClient.exchangeAuthCode({
      authCode: params.code,
      clientId: prodCfg.clientId,
      clientSecret: prodCfg.clientSecret,
      redirectUri: stateDoc.redirectUri,
    });

    // 2. Verify authorized seller account & retrieve participations
    const client = new SpApiClient({
      environment: 'production',
      clientId: prodCfg.clientId,
      clientSecret: prodCfg.clientSecret,
      refreshToken: tokenData.refreshToken,
      region: stateDoc.region,
      marketplaceId: stateDoc.marketplaceId,
      sellerId,
    });

    let participations: AmazonMarketplaceParticipation[] = [];
    let verified = false;
    let verifyError: string | undefined;

    try {
      const partResp = await client.getMarketplaceParticipations();
      participations = parseParticipations(partResp);
      verified = true;
    } catch (err: any) {
      verifyError = err?.message || 'Unable to verify Amazon seller account participations.';
    }

    const marketplaceIds =
      participations.length > 0 ? participations.map((p) => p.marketplaceId) : [stateDoc.marketplaceId];
    const primaryLabel =
      participations[0]?.name
        ? `${participations[0].name} (${sellerId})`
        : `Amazon Seller (${sellerId})`;

    // 3. Encrypt refresh token with AES-256-GCM and persist in MongoDB scoped to tenant
    const encryptedRefreshToken = encryptCredential(
      tokenData.refreshToken,
      isVercelRuntime() || (await amazonMongoStore.isMongoReady())
    );

    const now = new Date();
    const { connection } = await amazonMongoStore.upsertConnection({
      connectionId: stateDoc.reconnectConnectionId,
      userId: stateDoc.userId,
      businessId: stateDoc.businessId,
      environment: 'production',
      amazonSellerId: sellerId,
      accountLabel: primaryLabel,
      region: stateDoc.region,
      marketplaceIds,
      participations,
      encryptedRefreshToken,
      tokenStatus: verified ? 'valid' : 'expired',
      status: verified ? 'connected' : 'error',
      lastVerifiedAt: verified ? now : undefined,
      lastSyncError: verifyError,
    });

    await amazonMongoStore.recordSyncHistory({
      connectionId: connection.connectionId,
      userId: stateDoc.userId,
      businessId: stateDoc.businessId,
      environment: 'production',
      operation: 'verify',
      status: verified ? 'success' : 'failed',
      ordersCount: 0,
      inventoryCount: 0,
      productsCount: 0,
      durationMs: 0,
      isTestData: false,
      summary: verified
        ? `Account verified via /sellers/v1/marketplaceParticipations (${marketplaceIds.length} marketplace(s)).`
        : 'Account verification failed after OAuth exchange.',
      error: verifyError,
      startedAt: now,
      completedAt: new Date(),
    });

    if (!verified) {
      return {
        success: false,
        error: verifyError || 'Connected token could not be verified with Amazon SP-API.',
      };
    }

    return {
      success: true,
      accountName: primaryLabel,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unable to finish Amazon OAuth token exchange.',
    };
  }
}

/**
 * GET /api/amazon/overview
 * Safe non-secret overview for the authenticated tenant.
 */
amazonRouter.get('/overview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const sandboxCfg = amazonSandboxService.getConfigSummary();
    const prodCfg = getAmazonProductionConfig();
    const { connections, persistedInMongo } = await amazonMongoStore.listConnections(userId, businessId);
    const syncHistory = await amazonMongoStore.listSyncHistory(userId, businessId, undefined, 20);

    res.json({
      sandboxConfig: sandboxCfg,
      productionConfig: {
        configured: prodCfg.configured,
        missing: prodCfg.missing,
        defaultRegion: prodCfg.defaultRegion,
        defaultMarketplaceId: prodCfg.defaultMarketplaceId,
        useBetaVersion: prodCfg.useBetaVersion,
        vaultKeyConfigured: hasPersistentVaultKey(),
        jwtSecretConfigured: hasPersistentJwtSecret(),
      },
      callbackUrl: getOAuthRedirectUri('/auth/callback'),
      persistedInMongo,
      marketplaceCatalog: AMAZON_MARKETPLACE_CATALOG,
      connections: connections.map(toPublicConnectionDTO),
      syncHistory: syncHistory.map((h) => ({
        syncId: h.syncId,
        connectionId: h.connectionId,
        environment: h.environment,
        operation: h.operation,
        status: h.status,
        ordersCount: h.ordersCount,
        inventoryCount: h.inventoryCount,
        productsCount: h.productsCount,
        durationMs: h.durationMs,
        isTestData: h.isTestData,
        summary: h.summary,
        error: h.error,
        startedAt: h.startedAt instanceof Date ? h.startedAt.toISOString() : h.startedAt,
        completedAt: h.completedAt instanceof Date ? h.completedAt.toISOString() : h.completedAt,
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to load Amazon integration overview.' });
  }
});

/**
 * GET /api/amazon/connections
 * Lists all Amazon seller accounts connected to the current tenant.
 */
amazonRouter.get('/connections', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const envRaw = typeof req.query['environment'] === 'string' ? req.query['environment'] : undefined;
    const environment =
      envRaw === 'sandbox' || envRaw === 'production' ? (envRaw as AmazonEnvironment) : undefined;
    const { connections, persistedInMongo } = await amazonMongoStore.listConnections(
      userId,
      businessId,
      environment
    );
    res.json({
      persistedInMongo,
      connections: connections.map(toPublicConnectionDTO),
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to list Amazon connections.' });
  }
});

/**
 * GET /api/amazon/oauth/url
 * Official Production multi-seller OAuth URL generator with persistent CSRF state.
 */
amazonRouter.get('/oauth/url', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prodCfg = getAmazonProductionConfig();
    if (!prodCfg.configured || !prodCfg.appId) {
      return res.status(400).json({
        configured: false,
        missing: prodCfg.missing,
        error: `Amazon Production OAuth is awaiting developer approval credentials (${prodCfg.missing.join(', ')}). Use Sandbox mode for testing in the meantime.`,
      });
    }

    if (isVercelRuntime()) {
      if (!(await amazonMongoStore.isMongoReady())) {
        return res.status(503).json({
          error:
            'Persistent database connection (MONGODB_URI) is required on Vercel so OAuth state and seller tokens survive across serverless requests. Please configure MONGODB_URI in Vercel Environment Variables.',
        });
      }
      if (!hasPersistentVaultKey()) {
        return res.status(503).json({
          error:
            'TOKEN_VAULT_KEY is required on Vercel before connecting Amazon accounts so refresh tokens stay decryptable across serverless instances.',
        });
      }
    }

    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const requestedMarketplace =
      typeof req.query['marketplaceId'] === 'string' ? req.query['marketplaceId'].trim() : '';
    const requestedRegion =
      typeof req.query['region'] === 'string' ? req.query['region'].trim() : '';
    const reconnectConnectionId =
      typeof req.query['reconnectConnectionId'] === 'string'
        ? req.query['reconnectConnectionId'].trim()
        : undefined;

    if (reconnectConnectionId) {
      const existing = await amazonMongoStore.getConnectionById(
        userId,
        businessId,
        reconnectConnectionId
      );
      if (!existing || existing.environment !== 'production') {
        return res.status(404).json({ error: 'Amazon connection not found for reconnect.' });
      }
    }

    const region = normalizeAmazonRegion(requestedRegion || prodCfg.defaultRegion, requestedMarketplace);
    const marketplaceId = requestedMarketplace || getDefaultMarketplaceIdForRegion(region);
    const consentHost = getConsentHostForMarketplace(region, marketplaceId);
    const redirectUri = getOAuthRedirectUri('/auth/callback');

    const { state, nonce } = await amazonMongoStore.createOAuthState({
      userId,
      businessId,
      environment: 'production',
      region,
      marketplaceId,
      redirectUri,
      reconnectConnectionId,
    });

    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    const query = new URLSearchParams({
      application_id: prodCfg.appId,
      state,
      redirect_uri: redirectUri,
    });
    if (prodCfg.useBetaVersion) {
      query.set('version', 'beta');
    }

    res.json({
      url: `${consentHost}/apps/authorize/consent?${query.toString()}`,
      region,
      marketplaceId,
      environment: 'production',
      useBetaVersion: prodCfg.useBetaVersion,
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Could not start Amazon authorization.' });
  }
});

/**
 * POST /api/amazon/sandbox/run-test
 * Runs official isolated Amazon SP-API Sandbox verification calls (TEST DATA only).
 */
amazonRouter.post('/sandbox/run-test', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const report = await amazonSandboxService.runSandboxVerification(userId, businessId);
    res.json(report);
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Amazon Sandbox verification failed.' });
  }
});

/**
 * POST /api/amazon/connections/:connectionId/verify
 * Verifies an existing tenant-owned connection against official Amazon SP-API endpoints.
 */
amazonRouter.post(
  '/connections/:connectionId/verify',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const startedAt = new Date();
    try {
      const userId = req.user!.userId;
      const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
      const connectionId = String(req.params['connectionId'] || '').trim();
      const doc = await amazonMongoStore.getConnectionById(userId, businessId, connectionId);
      if (!doc) {
        return res.status(404).json({ error: 'Amazon connection not found.' });
      }
      if (!doc.encryptedRefreshToken || doc.status === 'disconnected') {
        return res.status(400).json({ error: 'This Amazon account is disconnected. Click Reconnect to authorize again.' });
      }

      const { clientId, clientSecret } = getClientCredentialsForEnv(doc.environment);
      const refreshToken = decryptCredential(doc.encryptedRefreshToken);

      const client = new SpApiClient({
        environment: doc.environment,
        clientId,
        clientSecret,
        refreshToken,
        region: doc.region,
        marketplaceId: doc.marketplaceIds[0] || getDefaultMarketplaceIdForRegion(doc.region),
        sellerId: doc.amazonSellerId,
      });

      const partResp = await client.getMarketplaceParticipations();
      const participations = parseParticipations(partResp);
      const marketplaceIds = participations.length > 0 ? participations.map((p) => p.marketplaceId) : doc.marketplaceIds;
      const now = new Date();

      const updated = await amazonMongoStore.updateConnectionFields(userId, businessId, connectionId, {
        status: 'connected',
        tokenStatus: 'valid',
        participations,
        marketplaceIds,
        lastVerifiedAt: now,
        lastSyncError: undefined,
      });

      await amazonMongoStore.recordSyncHistory({
        connectionId,
        userId,
        businessId,
        environment: doc.environment,
        operation: 'verify',
        status: 'success',
        ordersCount: 0,
        inventoryCount: 0,
        productsCount: 0,
        durationMs: now.getTime() - startedAt.getTime(),
        isTestData: doc.environment === 'sandbox',
        summary: `Verified ${participations.length} authorized marketplace(s)${doc.environment === 'sandbox' ? ' [TEST DATA]' : ''}.`,
        startedAt,
        completedAt: now,
      });

      res.json({ connection: updated ? toPublicConnectionDTO(updated) : null });
    } catch (err: any) {
      const msg = err?.message || 'Verification failed.';
      const isExpired = msg.includes('TOKEN_EXPIRED') || msg.includes('invalid_grant');
      try {
        const userId = req.user!.userId;
        const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
        const connectionId = String(req.params['connectionId'] || '').trim();
        await amazonMongoStore.updateConnectionFields(userId, businessId, connectionId, {
          status: isExpired ? 'expired' : 'error',
          tokenStatus: isExpired ? 'expired' : 'valid',
          lastSyncError: msg.replace(/^TOKEN_EXPIRED:\s*/, ''),
        });
      } catch {}
      res.status(isExpired ? 401 : 400).json({ error: msg.replace(/^TOKEN_EXPIRED:\s*/, '') });
    }
  }
);

/**
 * POST /api/amazon/connections/:connectionId/sync
 * Runs orders & inventory sync for one specific tenant-owned Amazon connection.
 */
amazonRouter.post(
  '/connections/:connectionId/sync',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const startedAt = new Date();
    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const connectionId = String(req.params['connectionId'] || '').trim();

    try {
      const doc = await amazonMongoStore.getConnectionById(userId, businessId, connectionId);
      if (!doc) {
        return res.status(404).json({ error: 'Amazon connection not found.' });
      }
      if (!doc.encryptedRefreshToken || doc.status === 'disconnected') {
        return res.status(400).json({ error: 'Connection is disconnected. Reconnect first.' });
      }

      if (doc.environment === 'sandbox') {
        const report = await amazonSandboxService.runSandboxVerification(userId, businessId);
        return res.json({
          environment: 'sandbox',
          isTestData: true,
          status: report.overallStatus === 'failed' ? 'failed' : 'success',
          report,
          connection: report.connection,
        });
      }

      const { clientId, clientSecret } = getClientCredentialsForEnv('production');
      const refreshToken = decryptCredential(doc.encryptedRefreshToken);
      const client = new SpApiClient({
        environment: 'production',
        clientId,
        clientSecret,
        refreshToken,
        region: doc.region,
        marketplaceId: doc.marketplaceIds[0] || getDefaultMarketplaceIdForRegion(doc.region),
        sellerId: doc.amazonSellerId,
      });

      const createdAfter = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const ordersRes = await client.getOrders(doc.marketplaceIds, createdAfter);
      const invRes = await client.getInventorySummaries(doc.marketplaceIds);
      const completedAt = new Date();

      const updated = await amazonMongoStore.updateConnectionFields(userId, businessId, connectionId, {
        status: 'connected',
        tokenStatus: 'valid',
        lastSyncAt: completedAt,
        lastSyncStatus: 'success',
        lastSyncError: undefined,
        syncedOrdersCount: ordersRes.orders.length,
        syncedInventoryCount: invRes.inventory.length,
      });

      await amazonMongoStore.recordSyncHistory({
        connectionId,
        userId,
        businessId,
        environment: 'production',
        operation: 'full',
        status: 'success',
        ordersCount: ordersRes.orders.length,
        inventoryCount: invRes.inventory.length,
        productsCount: 0,
        durationMs: completedAt.getTime() - startedAt.getTime(),
        isTestData: false,
        summary: `Synced ${ordersRes.orders.length} order(s) and ${invRes.inventory.length} inventory summary record(s).`,
        startedAt,
        completedAt,
      });

      return res.json({
        environment: 'production',
        isTestData: false,
        status: 'success',
        ordersCount: ordersRes.orders.length,
        inventoryCount: invRes.inventory.length,
        connection: updated ? toPublicConnectionDTO(updated) : null,
      });
    } catch (err: any) {
      const msg = err?.message || 'Synchronization failed.';
      const isExpired = msg.includes('TOKEN_EXPIRED') || msg.includes('invalid_grant');
      const completedAt = new Date();

      try {
        await amazonMongoStore.updateConnectionFields(userId, businessId, connectionId, {
          status: isExpired ? 'expired' : 'error',
          tokenStatus: isExpired ? 'expired' : 'valid',
          lastSyncAt: completedAt,
          lastSyncStatus: 'failed',
          lastSyncError: msg.replace(/^TOKEN_EXPIRED:\s*/, ''),
        });
        await amazonMongoStore.recordSyncHistory({
          connectionId,
          userId,
          businessId,
          environment: 'production',
          operation: 'full',
          status: 'failed',
          ordersCount: 0,
          inventoryCount: 0,
          productsCount: 0,
          durationMs: completedAt.getTime() - startedAt.getTime(),
          isTestData: false,
          error: msg.replace(/^TOKEN_EXPIRED:\s*/, ''),
          startedAt,
          completedAt,
        });
      } catch {}

      return res.status(isExpired ? 401 : 400).json({
        status: 'failed',
        error: msg.replace(/^TOKEN_EXPIRED:\s*/, ''),
      });
    }
  }
);

/**
 * POST /api/amazon/connections/:connectionId/disconnect
 * Clears encrypted refresh token while preserving historical records & audit log.
 */
amazonRouter.post(
  '/connections/:connectionId/disconnect',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
      const connectionId = String(req.params['connectionId'] || '').trim();
      const updated = await amazonMongoStore.disconnectConnection(userId, businessId, connectionId);
      if (!updated) {
        return res.status(404).json({ error: 'Amazon connection not found.' });
      }
      res.json({
        success: true,
        message: 'Amazon account disconnected and stored authorization cleared.',
        connection: toPublicConnectionDTO(updated),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to disconnect Amazon account.' });
    }
  }
);

/**
 * GET /api/amazon/connections/:connectionId/history
 */
amazonRouter.get(
  '/connections/:connectionId/history',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user!.userId;
      const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
      const connectionId = String(req.params['connectionId'] || '').trim();
      const existing = await amazonMongoStore.getConnectionById(userId, businessId, connectionId);
      if (!existing) {
        return res.status(404).json({ error: 'Amazon connection not found.' });
      }
      const history = await amazonMongoStore.listSyncHistory(userId, businessId, connectionId, 30);
      res.json({ history });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load sync history.' });
    }
  }
);

// ----------------------------------------------------------------------------
// Legacy Route Wrappers (Safe & Non-Secret)
// ----------------------------------------------------------------------------

amazonRouter.get('/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const { connections } = await amazonMongoStore.listConnections(userId, businessId);
    const active =
      connections.find((c) => c.environment === 'production' && c.status === 'connected') ||
      connections.find((c) => c.environment === 'sandbox' && c.status === 'connected') ||
      connections[0];

    if (!active) {
      const status = await amazonSyncService.getConnectionStatus(userId);
      return res.json(status);
    }

    return res.json({
      status:
        active.status === 'connected'
          ? 'Connected'
          : active.status === 'expired'
          ? 'Connection Expired'
          : active.status === 'disconnected'
          ? 'Disconnected'
          : active.status === 'verifying'
          ? 'Verifying'
          : active.status === 'authorizing'
          ? 'Authorizing'
          : 'Not Connected',
      sellerId: active.amazonSellerId,
      marketplaceId: active.marketplaceIds[0],
      region: active.region,
      lastSyncTime: active.lastSyncAt ? active.lastSyncAt.toISOString() : undefined,
      lastSyncStatus: active.lastSyncStatus === 'in_progress' ? undefined : active.lastSyncStatus,
      lastSyncError: active.lastSyncError,
      syncedOrdersCount: active.syncedOrdersCount,
      syncedInventoryCount: active.syncedInventoryCount,
      syncedProductsCount: active.syncedProductsCount,
      isDemoMode: active.environment === 'sandbox',
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch Amazon connection status' });
  }
});

// Manual credential submission is intentionally disabled for security.
amazonRouter.post('/connect', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
  res.status(410).json({
    error: 'Manual API credential entry is disabled. Sellers must connect via official Amazon Seller Central OAuth authorization.',
  });
});

amazonRouter.post('/callback', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
  res.status(410).json({
    error: 'Direct client OAuth exchange is disabled. Use GET /api/amazon/oauth/url and the registered /auth/callback endpoint.',
  });
});

amazonRouter.get('/auth-url', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const prodCfg = getAmazonProductionConfig();
    if (!prodCfg.configured || !prodCfg.appId) {
      return res.status(400).json({
        error: `Amazon OAuth is not configured on the server (missing ${prodCfg.missing.join(', ')}).`,
      });
    }
    if (isVercelRuntime() && (!(await amazonMongoStore.isMongoReady()) || !hasPersistentVaultKey())) {
      return res.status(503).json({
        error:
          'MONGODB_URI and TOKEN_VAULT_KEY must be configured on Vercel before starting Amazon Seller OAuth.',
      });
    }
    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const region = normalizeAmazonRegion(prodCfg.defaultRegion);
    const marketplaceId = getDefaultMarketplaceIdForRegion(region);
    const redirectUri = getOAuthRedirectUri('/auth/callback');

    const { state, nonce } = await amazonMongoStore.createOAuthState({
      userId,
      businessId,
      environment: 'production',
      region,
      marketplaceId,
      redirectUri,
    });
    res.cookie(STATE_COOKIE_NAME, nonce, { ...STATE_COOKIE_OPTIONS, maxAge: 10 * 60 * 1000 });

    const query = new URLSearchParams({
      application_id: prodCfg.appId,
      state,
      redirect_uri: redirectUri,
    });
    if (prodCfg.useBetaVersion) query.set('version', 'beta');

    res.json({ url: `${getConsentHostForMarketplace(region, marketplaceId)}/apps/authorize/consent?${query.toString()}` });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Amazon OAuth is not configured on the server.' });
  }
});

amazonRouter.get('/oauth/callback', async (req, res: Response) => {
  const { handleOAuthPopupCallback } = await import('../connections/routes.ts');
  await handleOAuthPopupCallback(req, res);
});

amazonRouter.post('/disconnect', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const { connections } = await amazonMongoStore.listConnections(userId, businessId);
    for (const c of connections) {
      if (c.status !== 'disconnected') {
        await amazonMongoStore.disconnectConnection(userId, businessId, c.connectionId);
      }
    }
    await amazonSyncService.disconnectStore(userId);
    res.json({ success: true, message: 'Amazon store(s) disconnected.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to disconnect Amazon store' });
  }
});

amazonRouter.post('/sync', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await amazonSyncService.runSync(req.user!.userId);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({
      status: 'failed',
      error: error.message || 'Synchronization failed',
    });
  }
});

amazonRouter.post('/test-suite', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const report = await runAmazonTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Test suite execution failed' });
  }
});
