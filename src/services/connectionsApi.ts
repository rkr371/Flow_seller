import { getAuthToken } from './api';

export type MarketplaceId = 'amazon' | 'shopify' | 'flipkart' | 'meesho' | 'myntra' | 'etsy';

export type ConnectionLifecycleStatus =
  | 'not_connected'
  | 'authorizing'
  | 'verifying'
  | 'syncing'
  | 'connected'
  | 'needs_attention'
  | 'expired'
  | 'configuration_required'
  | 'sandbox_preview';

export interface MarketplaceRegistryItem {
  id: MarketplaceId;
  displayName: string;
  shortName: string;
  tagline: string;
  description: string;
  regionLabel: string;
  protocol: 'oauth2_popup' | 'oauth2_pkce' | 'partner_assisted' | 'coming_soon';
  requiresShopInput: boolean;
  shopInputLabel?: string;
  shopInputPlaceholder?: string;
  shopInputSuffix?: string;
  brandColor: string;
  brandTextColor: string;
  accentBg: string;
  scopes: string[];
  developerPortalUrl: string;
  developerPortalName: string;
  requiredEnvVars: string[];
  capabilities: {
    orders: boolean;
    inventory: boolean;
    catalog: boolean;
    returns: boolean;
    webhooks: boolean;
  };
  setupSummary: string;
  supportsLegacyDetailView: boolean;
  sandboxAvailable: boolean;
  connectionNote?: string;
}

export interface MarketplaceConnectionView {
  registry: MarketplaceRegistryItem;
  isConfigured: boolean;
  missingEnvVars: string[];
  connection: {
    marketplaceId: MarketplaceId;
    status: ConnectionLifecycleStatus;
    mode: 'live' | 'sandbox' | 'none';
    accountId?: string;
    accountName?: string;
    storeUrl?: string;
    grantedPermissions: string[];
    connectedAt?: string;
    lastVerifiedAt?: string;
    lastSyncAt?: string;
    lastSyncLabel: string;
    lastSyncDurationMs?: number;
    lastSyncStats: {
      orders: number;
      products: number;
      inventory: number;
    };
    lastError?: string | null;
    errorCode?: string | null;
    updatedAt: string;
  };
  health: {
    state: 'healthy' | 'warning' | 'error' | 'idle';
    label: string;
    message: string;
    tokenExpiresInHours?: number | null;
    checkedAt: string;
  };
}

export interface SyncSnapshotResponse {
  ordersSynced: number;
  productsSynced: number;
  inventorySynced: number;
  syncedAt: string;
  durationMs: number;
  mode: 'live' | 'sandbox' | 'none';
  warnings?: string[];
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

async function connectionFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchConnectionsOverview(): Promise<{
  marketplaces: MarketplaceConnectionView[];
  callbackUrl: string;
}> {
  return connectionFetch('/api/connections');
}

export async function fetchConnectionAuthUrl(
  marketplaceId: MarketplaceId,
  shop?: string
): Promise<{ url: string }> {
  const qs = shop ? `?shop=${encodeURIComponent(shop.trim())}` : '';
  return connectionFetch(`/api/connections/${encodeURIComponent(marketplaceId)}/auth-url${qs}`);
}

export async function verifyConnectionApi(
  marketplaceId: MarketplaceId
): Promise<{ marketplace: MarketplaceConnectionView }> {
  return connectionFetch(`/api/connections/${encodeURIComponent(marketplaceId)}/verify`, {
    method: 'POST',
  });
}

export async function syncConnectionApi(
  marketplaceId: MarketplaceId
): Promise<{ snapshot: SyncSnapshotResponse }> {
  return connectionFetch(`/api/connections/${encodeURIComponent(marketplaceId)}/sync`, {
    method: 'POST',
  });
}

export async function enableSandboxPreviewApi(
  marketplaceId: MarketplaceId
): Promise<{ marketplace: MarketplaceConnectionView }> {
  return connectionFetch(`/api/connections/${encodeURIComponent(marketplaceId)}/sandbox`, {
    method: 'POST',
  });
}

export async function disconnectConnectionApi(
  marketplaceId: MarketplaceId
): Promise<{ marketplace: MarketplaceConnectionView }> {
  return connectionFetch(`/api/connections/${encodeURIComponent(marketplaceId)}/disconnect`, {
    method: 'POST',
  });
}
