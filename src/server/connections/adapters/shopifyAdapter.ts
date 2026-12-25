import type {
  BuildAuthUrlParams,
  ExchangeCodeParams,
  MarketplaceAdapter,
  SyncSnapshot,
  TokenBundle,
  VerificationResult,
} from '../types.ts';

const SHOPIFY_API_VERSION = '2025-01';
const SHOPIFY_SHOP_REGEX = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;
const DEFAULT_SCOPES = 'read_products,write_products,read_orders,write_orders,read_inventory,write_inventory';

export function normalizeShopifyDomain(raw?: string): string {
  if (!raw) {
    throw new Error('Please enter your Shopify store name (for example, my-shop).');
  }
  const stripped = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  const full = stripped.endsWith('.myshopify.com') ? stripped : `${stripped}.myshopify.com`;
  if (!SHOPIFY_SHOP_REGEX.test(full)) {
    throw new Error('Please enter a valid Shopify store address (letters, numbers, and hyphens only).');
  }
  return full;
}

/**
 * Phase 3 Production Adapter: Shopify Official OAuth 2.0
 * Handles real authorization URL generation, token exchange, shop verification, and initial sync.
 */
export const shopifyAdapter: MarketplaceAdapter = {
  id: 'shopify',

  isConfigured(): boolean {
    return this.getMissingEnvVars().length === 0;
  },

  getMissingEnvVars(): string[] {
    const missing: string[] = [];
    if (!process.env['SHOPIFY_CLIENT_ID']?.trim()) missing.push('SHOPIFY_CLIENT_ID');
    if (!process.env['SHOPIFY_CLIENT_SECRET']?.trim()) missing.push('SHOPIFY_CLIENT_SECRET');
    return missing;
  },

  async buildAuthorizationUrl(params: BuildAuthUrlParams): Promise<{ url: string; shop?: string }> {
    const missing = this.getMissingEnvVars();
    if (missing.length > 0) {
      throw new Error(`Shopify sign-in is not set up on the server yet (missing ${missing.join(', ')}).`);
    }

    const cleanShop = normalizeShopifyDomain(params.shop);
    const clientId = process.env['SHOPIFY_CLIENT_ID']!.trim();
    const query = new URLSearchParams({
      client_id: clientId,
      scope: DEFAULT_SCOPES,
      redirect_uri: params.redirectUri,
      state: params.state,
    });

    return {
      url: `https://${cleanShop}/admin/oauth/authorize?${query.toString()}`,
      shop: cleanShop,
    };
  },

  async exchangeAuthorizationCode(params: ExchangeCodeParams) {
    const missing = this.getMissingEnvVars();
    if (missing.length > 0) {
      throw new Error(`Shopify credentials missing on server (${missing.join(', ')}).`);
    }

    const cleanShop = normalizeShopifyDomain(params.shop);
    const clientId = process.env['SHOPIFY_CLIENT_ID']!.trim();
    const clientSecret = process.env['SHOPIFY_CLIENT_SECRET']!.trim();

    const response = await fetch(`https://${cleanShop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code: params.code,
      }),
    });

    let data: { access_token?: string; scope?: string; error?: string; error_description?: string } = {};
    try {
      data = (await response.json()) as typeof data;
    } catch {
      throw new Error('Shopify returned an unexpected response while verifying your authorization.');
    }

    if (!response.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || 'Shopify could not complete sign-in.');
    }

    const tokens: TokenBundle = {
      accessToken: data.access_token,
      tokenType: 'bearer',
      scope: data.scope || DEFAULT_SCOPES,
      metadata: { shop: cleanShop },
    };

    return {
      tokens,
      accountHint: {
        accountId: cleanShop,
        accountName: cleanShop.replace('.myshopify.com', ''),
        storeUrl: `https://${cleanShop}`,
      },
    };
  },

  async verifyAccount(tokens: TokenBundle): Promise<VerificationResult> {
    const shop = tokens.metadata?.['shop'];
    if (!shop || !SHOPIFY_SHOP_REGEX.test(shop)) {
      return {
        verified: false,
        error: 'Stored Shopify store address is missing or invalid. Please reconnect your shop.',
        errorCode: 'INVALID_RESPONSE',
      };
    }

    try {
      const response = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/shop.json`, {
        headers: {
          'X-Shopify-Access-Token': tokens.accessToken,
          Accept: 'application/json',
        },
      });

      if (response.status === 401 || response.status === 403) {
        return {
          verified: false,
          error: 'Shopify access has expired or been revoked. Click Reconnect to approve access again.',
          errorCode: 'TOKEN_EXPIRED',
        };
      }

      if (!response.ok) {
        return {
          verified: false,
          error: `Shopify verification returned HTTP ${response.status}.`,
          errorCode: 'NETWORK_ERROR',
        };
      }

      const payload = (await response.json()) as {
        shop?: { id?: number; name?: string; myshopify_domain?: string; domain?: string; country_code?: string };
      };
      const shopInfo = payload.shop;

      return {
        verified: true,
        accountId: shopInfo?.myshopify_domain || shop,
        accountName: shopInfo?.name || shop.replace('.myshopify.com', ''),
        storeUrl: `https://${shopInfo?.domain || shop}`,
        region: shopInfo?.country_code || 'Global',
        permissions: tokens.scope ? tokens.scope.split(',').map((s) => s.trim()) : DEFAULT_SCOPES.split(','),
      };
    } catch {
      return {
        verified: false,
        error: 'Unable to reach Shopify right now. Please try verifying again shortly.',
        errorCode: 'NETWORK_ERROR',
      };
    }
  },

  async syncData(tokens: TokenBundle): Promise<SyncSnapshot> {
    const started = Date.now();
    const shop = tokens.metadata?.['shop'];
    if (!shop || !SHOPIFY_SHOP_REGEX.test(shop)) {
      throw new Error('Shopify store address is missing. Please reconnect.');
    }

    const headers = {
      'X-Shopify-Access-Token': tokens.accessToken,
      Accept: 'application/json',
    };

    const [ordersRes, productsRes] = await Promise.all([
      fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/orders/count.json?status=any`, { headers }),
      fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/products/count.json`, { headers }),
    ]);

    if (ordersRes.status === 401 || productsRes.status === 401) {
      throw new Error('TOKEN_EXPIRED: Your Shopify session expired. Please reconnect your shop.');
    }

    const ordersCount = ordersRes.ok ? (((await ordersRes.json()) as { count?: number }).count ?? 0) : 0;
    const productsCount = productsRes.ok ? (((await productsRes.json()) as { count?: number }).count ?? 0) : 0;

    return {
      ordersSynced: ordersCount,
      productsSynced: productsCount,
      inventorySynced: productsCount,
      syncedAt: new Date().toISOString(),
      durationMs: Date.now() - started,
      mode: 'live',
      warnings:
        !ordersRes.ok || !productsRes.ok
          ? ['Some Shopify permissions were unavailable; check approved scopes in your Shopify app.']
          : undefined,
    };
  },
};
