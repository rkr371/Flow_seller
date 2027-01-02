import {
  AmazonEnvironment,
  AmazonRegion,
  AmazonOrder,
  AmazonOrderItem,
  AmazonInventorySummary,
  AmazonCatalogItem,
} from './types.ts';
import { getSpApiBaseUrl, SP_API_LWA_TOKEN_ENDPOINT } from './config.ts';

export interface SpApiClientConfig {
  environment: AmazonEnvironment;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  region: AmazonRegion;
  marketplaceId: string;
  sellerId: string;
}

export class SpApiClient {
  private config: SpApiClientConfig;
  private accessToken: string | null = null;
  private accessTokenExpiresAt: number = 0;

  constructor(config: SpApiClientConfig) {
    this.config = config;
  }

  public getEnvironment(): AmazonEnvironment {
    return this.config.environment;
  }

  public getBaseUrl(): string {
    return getSpApiBaseUrl(this.config.environment, this.config.region);
  }

  /**
   * Sanitized log output removing sensitive tokens, secrets, or keys.
   */
  private log(message: string, meta?: Record<string, unknown>) {
    const timestamp = new Date().toISOString();
    const envTag = this.config.environment.toUpperCase();
    if (meta) {
      const sanitized = { ...meta };
      delete sanitized['clientId'];
      delete sanitized['clientSecret'];
      delete sanitized['refreshToken'];
      delete sanitized['accessToken'];
      delete sanitized['encryptedRefreshToken'];
      console.log(`[Amazon SP-API:${envTag} ${timestamp}] ${message}`, JSON.stringify(sanitized));
    } else {
      console.log(`[Amazon SP-API:${envTag} ${timestamp}] ${message}`);
    }
  }

  /**
   * Refresh Login with Amazon (LWA) access token using refresh token.
   * Never uses hardcoded demo/test bypasses.
   */
  public async getValidAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.accessToken && this.accessTokenExpiresAt > now + 120 * 1000) {
      return this.accessToken;
    }

    const response = await fetch(SP_API_LWA_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.config.refreshToken,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
      }).toString(),
    });

    let data: any = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok || !data?.access_token) {
      const errorCode = data?.error || '';
      const errorDesc = data?.error_description || '';
      if (response.status === 400 && (errorCode === 'invalid_grant' || errorDesc.includes('invalid'))) {
        throw new Error('TOKEN_EXPIRED: Amazon authorization has expired or was revoked. Please reconnect your store.');
      }
      throw new Error(
        `Failed to refresh Amazon LWA token (${this.config.environment}): HTTP ${response.status}${errorDesc ? ` — ${errorDesc}` : ''}`
      );
    }

    this.accessToken = String(data.access_token);
    this.accessTokenExpiresAt = now + (Number(data.expires_in) || 3600) * 1000;
    this.log('LWA access token refreshed and cached.');
    return this.accessToken;
  }

  /**
   * Exchange an OAuth authorization code for LWA access and refresh tokens.
   * Always passes the exact APP_URL-derived redirect_uri.
   */
  public static async exchangeAuthCode(params: {
    authCode: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const response = await fetch(SP_API_LWA_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.authCode,
        client_id: params.clientId,
        client_secret: params.clientSecret,
        redirect_uri: params.redirectUri,
      }).toString(),
    });

    let data: any = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok || !data?.access_token || !data?.refresh_token) {
      const message =
        data?.error_description || data?.error || `HTTP ${response.status}: ${response.statusText}`;
      throw new Error(`Failed to exchange Amazon authorization code: ${message}`);
    }

    return {
      accessToken: String(data.access_token),
      refreshToken: String(data.refresh_token),
      expiresIn: Number(data.expires_in) || 3600,
    };
  }

  /**
   * Execute SP-API request with rate-limiting backoff and auto-retry.
   * Always uses the official host for the configured environment & region.
   */
  public async request<T>(path: string, options: RequestInit = {}, retryCount = 0): Promise<T> {
    const token = await this.getValidAccessToken();
    const url = `${this.getBaseUrl()}${path}`;
    const startTime = Date.now();
    const method = options.method || 'GET';

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'x-amz-access-token': token,
          'User-Agent': 'FlowSellerAI-UtrajSellerDesk/1.0 (Language=TypeScript; Platform=NodeJS)',
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...((options.headers as Record<string, string>) || {}),
        },
      });

      const duration = Date.now() - startTime;
      this.log(`${method} ${path} -> HTTP ${response.status} (${duration}ms)`);

      if (response.status === 429 && retryCount < 3) {
        const backoffMs = Math.pow(2, retryCount) * 1000 + Math.random() * 500;
        this.log(`Rate limit 429 hit. Backing off ${Math.round(backoffMs)}ms (retry ${retryCount + 1}).`);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        return this.request<T>(path, options, retryCount + 1);
      }

      if (response.status === 401 || response.status === 403) {
        let errorDetails = `HTTP ${response.status}`;
        try {
          const jsonErr = await response.json();
          if (jsonErr?.errors && Array.isArray(jsonErr.errors)) {
            errorDetails = jsonErr.errors.map((e: any) => `${e.code}: ${e.message}`).join('; ');
          }
        } catch {}
        throw new Error(`TOKEN_EXPIRED: Amazon SP-API denied access on ${path} (${errorDetails}).`);
      }

      if (!response.ok) {
        let errorDetails = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const jsonErr = await response.json();
          if (jsonErr?.errors && Array.isArray(jsonErr.errors)) {
            errorDetails = jsonErr.errors.map((e: any) => `${e.code}: ${e.message}`).join('; ');
          }
        } catch {}
        throw new Error(`Amazon SP-API error on ${path}: ${errorDetails}`);
      }

      return (await response.json()) as T;
    } catch (err: any) {
      this.log(`Request failure on ${method} ${path}`, { error: err?.message });
      throw err;
    }
  }

  // ----------------------------------------
  // Official SP-API Read-Only Operations
  // ----------------------------------------

  /**
   * Sellers API v1: Retrieve authorized marketplaces for this seller.
   * GET /sellers/v1/marketplaceParticipations
   */
  public async getMarketplaceParticipations(): Promise<any> {
    return this.request<any>('/sellers/v1/marketplaceParticipations');
  }

  /**
   * Orders API v0: Retrieve orders.
   * GET /orders/v0/orders
   */
  public async getOrders(
    marketplaceIds: string[] = [this.config.marketplaceId],
    createdAfter?: string,
    nextToken?: string
  ): Promise<{ orders: AmazonOrder[]; nextToken?: string }> {
    const params = new URLSearchParams();
    params.set('MarketplaceIds', marketplaceIds.join(','));

    if (nextToken) {
      params.set('NextToken', nextToken);
    } else if (createdAfter) {
      params.set('CreatedAfter', createdAfter);
    }

    const data = await this.request<any>(`/orders/v0/orders?${params.toString()}`);
    return {
      orders: data.payload?.Orders || [],
      nextToken: data.payload?.NextToken,
    };
  }

  /**
   * Orders API v0: Retrieve items for a specific order.
   * GET /orders/v0/orders/{orderId}/orderItems
   */
  public async getOrderItems(orderId: string): Promise<AmazonOrderItem[]> {
    const data = await this.request<any>(`/orders/v0/orders/${encodeURIComponent(orderId)}/orderItems`);
    return data.payload?.OrderItems || [];
  }

  /**
   * FBA Inventory API v1: Retrieve inventory summaries.
   * GET /fba/inventory/v1/summaries
   */
  public async getInventorySummaries(
    marketplaceIds: string[] = [this.config.marketplaceId],
    nextToken?: string
  ): Promise<{ inventory: AmazonInventorySummary[]; nextToken?: string }> {
    const params = new URLSearchParams({
      details: 'true',
      granularityType: 'Marketplace',
      granularityId: marketplaceIds[0],
      marketplaceIds: marketplaceIds.join(','),
    });

    if (nextToken) {
      params.set('nextToken', nextToken);
    }

    const data = await this.request<any>(`/fba/inventory/v1/summaries?${params.toString()}`);
    return {
      inventory: data.payload?.inventorySummaries || [],
      nextToken: data.pagination?.nextToken,
    };
  }

  /**
   * Catalog Items API 2022-04-01: Retrieve item metadata by ASIN.
   * GET /catalog/2022-04-01/items/{asin}
   */
  public async getCatalogItem(
    asin: string,
    marketplaceIds: string[] = [this.config.marketplaceId]
  ): Promise<AmazonCatalogItem | null> {
    try {
      const params = new URLSearchParams({
        marketplaceIds: marketplaceIds.join(','),
        includedData: 'attributes,summaries',
      });
      return await this.request<any>(
        `/catalog/2022-04-01/items/${encodeURIComponent(asin)}?${params.toString()}`
      );
    } catch {
      this.log(`Catalog item lookup skipped for ASIN ${asin}`);
      return null;
    }
  }
}
