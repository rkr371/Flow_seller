import type {
  BuildAuthUrlParams,
  ExchangeCodeParams,
  MarketplaceAdapter,
  SyncSnapshot,
  TokenBundle,
  VerificationResult,
} from '../types.ts';
import { SP_API_REGION_ENDPOINTS, type AmazonRegion } from '../../amazon/types.ts';
import { amazonSyncService } from '../../amazon/syncService.ts';

const SELLER_CENTRAL_CONSENT_HOSTS: Record<AmazonRegion, string> = {
  fe: 'https://sellercentral.amazon.in',
  na: 'https://sellercentral.amazon.com',
  eu: 'https://sellercentral-europe.amazon.com',
};

function getAmazonRegion(): AmazonRegion {
  const raw = (process.env['AMAZON_REGION'] || 'fe').toLowerCase();
  if (raw === 'na' || raw === 'eu' || raw === 'fe') return raw;
  return 'fe';
}

/**
 * Phase 3/4 Adapter: Amazon Selling Partner API (SP-API) Official OAuth 2.0 (LWA)
 * Never uses hardcoded client IDs or client secrets.
 */
export const amazonAdapter: MarketplaceAdapter = {
  id: 'amazon',

  isConfigured(): boolean {
    return this.getMissingEnvVars().length === 0;
  },

  getMissingEnvVars(): string[] {
    const missing: string[] = [];
    if (!process.env['AMAZON_APP_ID']?.trim()) missing.push('AMAZON_APP_ID');
    if (!process.env['AMAZON_CLIENT_ID']?.trim()) missing.push('AMAZON_CLIENT_ID');
    if (!process.env['AMAZON_CLIENT_SECRET']?.trim()) missing.push('AMAZON_CLIENT_SECRET');
    return missing;
  },

  async buildAuthorizationUrl(params: BuildAuthUrlParams): Promise<{ url: string }> {
    const missing = this.getMissingEnvVars();
    if (missing.length > 0) {
      throw new Error(`Amazon Seller Central sign-in is not set up on the server yet (missing ${missing.join(', ')}).`);
    }

    const region = getAmazonRegion();
    const consentHost = SELLER_CENTRAL_CONSENT_HOSTS[region];
    const appId = process.env['AMAZON_APP_ID']!.trim();

    const query = new URLSearchParams({
      application_id: appId,
      state: params.state,
      redirect_uri: params.redirectUri,
      version: 'beta',
    });

    return {
      url: `${consentHost}/apps/authorize/consent?${query.toString()}`,
    };
  },

  async exchangeAuthorizationCode(params: ExchangeCodeParams) {
    const missing = this.getMissingEnvVars();
    if (missing.length > 0) {
      throw new Error(`Amazon SP-API credentials missing on server (${missing.join(', ')}).`);
    }

    const region = getAmazonRegion();
    const endpoints = SP_API_REGION_ENDPOINTS[region];
    const clientId = process.env['AMAZON_CLIENT_ID']!.trim();
    const clientSecret = process.env['AMAZON_CLIENT_SECRET']!.trim();

    const response = await fetch(endpoints.lwaEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: params.redirectUri,
      }),
    });

    let data: {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      token_type?: string;
      error?: string;
      error_description?: string;
    } = {};

    try {
      data = (await response.json()) as typeof data;
    } catch {
      throw new Error('Amazon returned an unexpected response during sign-in verification.');
    }

    if (!response.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || 'Amazon authorization could not be completed.');
    }

    const expiresAt = data.expires_in ? Date.now() + data.expires_in * 1000 : Date.now() + 3600 * 1000;

    return {
      tokens: {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt,
        tokenType: data.token_type || 'bearer',
        metadata: {
          region,
          sellingPartnerId: params.sellingPartnerId || 'AMZ_SELLER',
        },
      },
      accountHint: {
        accountId: params.sellingPartnerId || 'AMZ_SELLER',
        accountName: params.sellingPartnerId ? `Amazon Seller (${params.sellingPartnerId})` : 'Amazon Seller Central',
      },
    };
  },

  async refreshAccessToken(tokens: TokenBundle): Promise<TokenBundle> {
    if (!tokens.refreshToken) {
      throw new Error('TOKEN_EXPIRED: Missing Amazon refresh token. Please reconnect.');
    }
    const clientId = process.env['AMAZON_CLIENT_ID']?.trim();
    const clientSecret = process.env['AMAZON_CLIENT_SECRET']?.trim();
    if (!clientId || !clientSecret) {
      throw new Error('UNCONFIGURED: Amazon server credentials are missing.');
    }

    const region = (tokens.metadata?.['region'] as AmazonRegion) || getAmazonRegion();
    const endpoints = SP_API_REGION_ENDPOINTS[region];

    const response = await fetch(endpoints.lwaEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: tokens.refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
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
    const region = (tokens.metadata?.['region'] as AmazonRegion) || getAmazonRegion();
    const endpoints = SP_API_REGION_ENDPOINTS[region];

    try {
      const response = await fetch(`${endpoints.endpoint}/sellers/v1/marketplaceParticipations`, {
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

      const sellerId = tokens.metadata?.['sellingPartnerId'] || 'Amazon Seller';
      return {
        verified: true,
        accountId: sellerId,
        accountName: `Amazon Seller (${sellerId})`,
        region: region.toUpperCase(),
        permissions: ['orders.read', 'inventory.read', 'catalog.write', 'pricing.read'],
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
    // Delegate full order/inventory/product import to the existing Amazon SP-API sync service
    // when credentials are linked, keeping full compatibility with legacy views.
    const existing = await amazonSyncService.getConnectionStatus(userId);
    if (existing.status === 'Connected' || existing.status === 'Syncing') {
      const result = await amazonSyncService.runSync(userId);
      if (result.status === 'failed') {
        throw new Error(result.errors?.[0] || 'Amazon synchronization encountered an error.');
      }
      return {
        ordersSynced: result.importedOrders,
        productsSynced: result.importedProducts,
        inventorySynced: result.importedInventory,
        syncedAt: result.timestamp || new Date().toISOString(),
        durationMs: result.executionTimeMs || Date.now() - started,
        mode: result.isDemoMode ? 'sandbox' : 'live',
      };
    }

    // Minimal verification ping for OAuth-only linked accounts
    const check = await this.verifyAccount(tokens);
    if (!check.verified) {
      throw new Error(check.error || 'Amazon account could not be verified.');
    }

    return {
      ordersSynced: 0,
      productsSynced: 0,
      inventorySynced: 0,
      syncedAt: new Date().toISOString(),
      durationMs: Date.now() - started,
      mode: 'live',
      warnings: ['Amazon account verified. Initial full order import will run on next scheduled cycle.'],
    };
  },
};
