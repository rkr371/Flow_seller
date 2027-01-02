import { getAuthToken } from './api';

export type AmazonEnvironment = 'sandbox' | 'production';
export type AmazonRegion = 'eu' | 'na' | 'fe';

export interface AmazonMarketplaceOption {
  marketplaceId: string;
  name: string;
  country: string;
  countryCode: string;
  currency: string;
  region: AmazonRegion;
}

export interface AmazonConnectionDTO {
  connectionId: string;
  environment: AmazonEnvironment;
  amazonSellerId: string;
  accountLabel: string;
  region: AmazonRegion;
  marketplaceIds: string[];
  participations: Array<{
    marketplaceId: string;
    name: string;
    countryCode: string;
    defaultCurrencyCode: string;
    domainName?: string;
    isParticipating?: boolean;
    hasSuspendedListings?: boolean;
  }>;
  tokenStatus: 'valid' | 'expired' | 'revoked' | 'missing';
  status:
    | 'not_connected'
    | 'authorizing'
    | 'verifying'
    | 'connected'
    | 'expired'
    | 'error'
    | 'disconnected';
  isTestData: boolean;
  lastVerifiedAt?: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'success' | 'failed' | 'in_progress';
  lastSyncError?: string;
  syncedOrdersCount: number;
  syncedInventoryCount: number;
  syncedProductsCount: number;
  connectedAt?: string;
  updatedAt: string;
}

export interface AmazonSyncHistoryItem {
  syncId: string;
  connectionId: string;
  environment: AmazonEnvironment;
  operation: string;
  status: 'success' | 'failed' | 'in_progress';
  ordersCount: number;
  inventoryCount: number;
  productsCount: number;
  durationMs: number;
  isTestData: boolean;
  summary?: string;
  error?: string;
  startedAt: string;
  completedAt?: string;
}

export interface AmazonOverviewResponse {
  sandboxConfig: {
    configured: boolean;
    missing: string[];
    region: AmazonRegion;
    regionLabel: string;
    marketplaceId: string;
    endpoint: string;
    lwaEndpoint: string;
    isTestData: true;
  };
  productionConfig: {
    configured: boolean;
    missing: string[];
    defaultRegion: AmazonRegion;
    defaultMarketplaceId: string;
    useBetaVersion: boolean;
    vaultKeyConfigured: boolean;
    jwtSecretConfigured?: boolean;
  };
  callbackUrl: string;
  persistedInMongo: boolean;
  marketplaceCatalog: AmazonMarketplaceOption[];
  connections: AmazonConnectionDTO[];
  syncHistory: AmazonSyncHistoryItem[];
}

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
  connection?: AmazonConnectionDTO;
  operations: SandboxOperationResult[];
}

async function amzFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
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
    credentials: 'same-origin',
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (HTTP ${res.status}).`);
  }

  return data as T;
}

export function fetchAmazonOverview(): Promise<AmazonOverviewResponse> {
  return amzFetch<AmazonOverviewResponse>('/api/amazon/overview');
}

export function fetchAmazonOAuthUrl(params: {
  marketplaceId: string;
  region: AmazonRegion;
  reconnectConnectionId?: string;
}): Promise<{ url: string; region: AmazonRegion; marketplaceId: string; useBetaVersion: boolean }> {
  const q = new URLSearchParams({
    marketplaceId: params.marketplaceId,
    region: params.region,
  });
  if (params.reconnectConnectionId) {
    q.set('reconnectConnectionId', params.reconnectConnectionId);
  }
  return amzFetch(`/api/amazon/oauth/url?${q.toString()}`);
}

export function runAmazonSandboxVerification(): Promise<SandboxRunReport> {
  return amzFetch<SandboxRunReport>('/api/amazon/sandbox/run-test', { method: 'POST' });
}

export function verifyAmazonConnection(connectionId: string): Promise<{ connection: AmazonConnectionDTO }> {
  return amzFetch(`/api/amazon/connections/${encodeURIComponent(connectionId)}/verify`, {
    method: 'POST',
  });
}

export function syncAmazonConnection(connectionId: string): Promise<{
  environment: AmazonEnvironment;
  isTestData: boolean;
  status: string;
  ordersCount?: number;
  inventoryCount?: number;
  report?: SandboxRunReport;
  connection?: AmazonConnectionDTO;
}> {
  return amzFetch(`/api/amazon/connections/${encodeURIComponent(connectionId)}/sync`, {
    method: 'POST',
  });
}

export function disconnectAmazonConnection(connectionId: string): Promise<{
  success: boolean;
  message: string;
  connection: AmazonConnectionDTO;
}> {
  return amzFetch(`/api/amazon/connections/${encodeURIComponent(connectionId)}/disconnect`, {
    method: 'POST',
  });
}
