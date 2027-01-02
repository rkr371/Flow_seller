import type {
  BuildAuthUrlParams,
  ExchangeCodeParams,
  MarketplaceAdapter,
  SyncSnapshot,
  TokenBundle,
  VerificationResult,
} from '../types.ts';
import type { AmazonRegion } from '../../amazon/types.ts';
import {
  getAmazonProductionConfig,
  getConsentHostForMarketplace,
  getDefaultMarketplaceIdForRegion,
  getSpApiBaseUrl,
  normalizeAmazonRegion,
  SP_API_LWA_TOKEN_ENDPOINT,
} from '../../amazon/config.ts';
import { amazonMongoStore } from '../../amazon/mongoStore.ts';
import { SpApiClient } from '../../amazon/spApiClient.ts';

/**
 * Production Amazon Selling Partner API (SP-API) Adapter.
 * - Uses official EU/NA/FE endpoints (India amazon.in -> EU region).
 * - Uses global LWA token endpoint (https://api.amazon.com/auth/o2/token).
 * - Never falls back to sandbox keys or hardcoded secrets.
 * - Appends version=beta ONLY when AMAZON_APP_VERSION=beta (Draft apps).
 */
export const amazonAdapter: MarketplaceAdapter = {
  id: 'amazon',

  isConfigured(): boolean {
    return getAmazonProductionConfig().configured;
  },

  getMissingEnvVars(): string[] {
    return getAmazonProductionConfig().missing;
  },

  async buildAuthorizationUrl(params: BuildAuthUrlParams): Promise<{ url: string }> {
    const cfg = getAmazonProductionConfig();
    if (!cfg.configured || !cfg.appId) {
      throw new Error(
        `Amazon Seller Central sign-in is not configured on the server yet (missing ${cfg.missing.join(', ')}).`
      );
    }

    const region = normalizeAmazonRegion(cfg.defaultRegion);
    const consentHost = getConsentHostForMarketplace(region, cfg.defaultMarketplaceId);

    const query = new URLSearchParams({
      application_id: cfg.appId,
      state: params.state,
      redirect_uri: params.redirectUri,
    });
    if (cfg.useBetaVersion) {
      query.set('version', 'beta');
    }

    return {
      url: `${consentHost}/apps/authorize/consent?${query.toString()}`,
    };
  },

  async exchangeAuthorizationCode(params: ExchangeCodeParams) {
    const cfg = getAmazonProductionConfig();
    if (!cfg.configured || !cfg.clientId || !cfg.clientSecret) {
      throw new Error(`Amazon SP-API credentials missing on server (${cfg.missing.join(', ')}).`);
    }

    const region = normalizeAmazonRegion(cfg.defaultRegion);
    const tokenData = await SpApiClient.exchangeAuthCode({
      authCode: params.code,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      redirectUri: params.redirectUri,
    });

    const expiresAt = Date.now() + tokenData.expiresIn * 1000;
    const sellerId = params.sellingPartnerId?.trim() || 'AMZ_SELLER';

    return {
      tokens: {
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken,
        expiresAt,
        tokenType: 'bearer',
        metadata: {
          region,
          environment: 'production',
          sellingPartnerId: sellerId,
        },
      },
      accountHint: {
        accountId: sellerId,
        accountName: params.sellingPartnerId
          ? `Amazon Seller (${params.sellingPartnerId})`
          : 'Amazon Seller Central',
      },
    };
  },

  async refreshAccessToken(tokens: TokenBundle): Promise<TokenBundle> {
    if (!tokens.refreshToken) {
      throw new Error('TOKEN_EXPIRED: Missing Amazon refresh token. Please reconnect.');
    }
    const cfg = getAmazonProductionConfig();
    if (!cfg.clientId || !cfg.clientSecret) {
      throw new Error('UNCONFIGURED: Amazon production credentials are missing on the server.');
    }

    const response = await fetch(SP_API_LWA_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: tokens.refreshToken,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
      }),
    });

    const data = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!response.ok || !data.access_token) {
      throw new Error(data.error || 'TOKEN_EXPIRED: Could not renew Amazon access token.');
    }

    return {
      ...tokens,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || tokens.refreshToken,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    };
  },

  async verifyAccount(tokens: TokenBundle): Promise<VerificationResult> {
    const region = normalizeAmazonRegion(tokens.metadata?.['region'] as AmazonRegion);
    const baseUrl = getSpApiBaseUrl('production', region);

    try {
      const response = await fetch(`${baseUrl}/sellers/v1/marketplaceParticipations`, {
        headers: {
          'x-amz-access-token': tokens.accessToken,
          Accept: 'application/json',
        },
      });

      if (response.status === 401 || response.status === 403) {
        return {
          verified: false,
          error: 'Amazon authorization expired or lacks permission. Please reconnect.',
          errorCode: 'TOKEN_EXPIRED',
        };
      }

      if (!response.ok) {
        return {
          verified: false,
          error: `Amazon verification returned HTTP ${response.status}.`,
          errorCode: 'NETWORK_ERROR',
        };
      }

      let primaryName: string | undefined;
      try {
        const json = (await response.json()) as {
          payload?: Array<{ marketplace?: { id?: string; name?: string } }>;
        };
        primaryName = json?.payload?.[0]?.marketplace?.name;
      } catch {
        // Non-fatal parse error
      }

      const sellerId = tokens.metadata?.['sellingPartnerId'] || 'Amazon Seller';
      return {
        verified: true,
        accountId: sellerId,
        accountName: primaryName ? `${primaryName} (${sellerId})` : `Amazon Seller (${sellerId})`,
        region: region.toUpperCase(),
        permissions: ['sellers.read', 'orders.read', 'inventory.read', 'catalog.read'],
      };
    } catch {
      return {
        verified: false,
        error: 'Unable to contact Amazon Selling Partner API right now.',
        errorCode: 'NETWORK_ERROR',
      };
    }
  },

  async syncData(tokens: TokenBundle, userId: string): Promise<SyncSnapshot> {
    const started = Date.now();
    const cfg = getAmazonProductionConfig();
    const region = normalizeAmazonRegion(tokens.metadata?.['region'] as AmazonRegion);
    const marketplaceId = getDefaultMarketplaceIdForRegion(region);

    if (!cfg.clientId || !cfg.clientSecret || !tokens.refreshToken) {
      throw new Error('TOKEN_EXPIRED: Missing Amazon production credentials.');
    }

    const businessId = await amazonMongoStore.resolveTenantBusinessId(userId);
    const client = new SpApiClient({
      environment: 'production',
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      refreshToken: tokens.refreshToken,
      region,
      marketplaceId,
      sellerId: tokens.metadata?.['sellingPartnerId'] || 'AMZ_SELLER',
    });

    const createdAfter = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const ordersRes = await client.getOrders([marketplaceId], createdAfter);
    const invRes = await client.getInventorySummaries([marketplaceId]);

    const syncedAt = new Date().toISOString();
    const durationMs = Date.now() - started;

    await amazonMongoStore.recordSyncHistory({
      connectionId: `legacy_${userId}_amazon`,
      userId,
      businessId,
      environment: 'production',
      operation: 'full',
      status: 'success',
      ordersCount: ordersRes.orders.length,
      inventoryCount: invRes.inventory.length,
      productsCount: 0,
      durationMs,
      isTestData: false,
      summary: `Synced ${ordersRes.orders.length} orders and ${invRes.inventory.length} inventory records.`,
      startedAt: new Date(started),
      completedAt: new Date(),
    });

    return {
      ordersSynced: ordersRes.orders.length,
      productsSynced: 0,
      inventorySynced: invRes.inventory.length,
      syncedAt,
      durationMs,
      mode: 'live',
    };
  },
};
