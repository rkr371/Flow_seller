export type MarketplaceId =
  | 'amazon'
  | 'shopify'
  | 'flipkart'
  | 'meesho'
  | 'myntra'
  | 'etsy';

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

export type ConnectionMode = 'live' | 'sandbox' | 'none';

export type AuthProtocol =
  | 'oauth2_popup'
  | 'oauth2_pkce'
  | 'partner_assisted'
  | 'coming_soon';

export interface MarketplaceCapability {
  orders: boolean;
  inventory: boolean;
  catalog: boolean;
  returns: boolean;
  webhooks: boolean;
}

export interface MarketplaceRegistryEntry {
  id: MarketplaceId;
  displayName: string;
  shortName: string;
  tagline: string;
  description: string;
  regionLabel: string;
  protocol: AuthProtocol;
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
  capabilities: MarketplaceCapability;
  setupSummary: string;
  supportsLegacyDetailView: boolean;
  sandboxAvailable: boolean;
  connectionNote?: string;
}

export interface TokenBundle {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number; // epoch ms
  tokenType?: string;
  scope?: string;
  metadata?: Record<string, string>;
}

export interface EncryptedTokenRecord {
  userId: string;
  marketplaceId: MarketplaceId;
  accountId: string;
  encryptedPayload: string;
  expiresAt?: number;
  updatedAt: string;
}

export interface VerificationResult {
  verified: boolean;
  accountId?: string;
  accountName?: string;
  storeUrl?: string;
  region?: string;
  permissions?: string[];
  error?: string;
  errorCode?: 'TOKEN_EXPIRED' | 'PERMISSION_DENIED' | 'NETWORK_ERROR' | 'UNCONFIGURED' | 'INVALID_RESPONSE';
}

export interface SyncSnapshot {
  ordersSynced: number;
  productsSynced: number;
  inventorySynced: number;
  syncedAt: string;
  durationMs: number;
  mode: ConnectionMode;
  warnings?: string[];
  error?: string;
}

export interface ConnectionHealthSummary {
  state: 'healthy' | 'warning' | 'error' | 'idle';
  label: string;
  message: string;
  tokenExpiresInHours?: number | null;
  checkedAt: string;
}

export interface MarketplaceConnectionRecord {
  userId: string;
  marketplaceId: MarketplaceId;
  status: ConnectionLifecycleStatus;
  mode: ConnectionMode;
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
}

export interface PublicMarketplaceView {
  registry: MarketplaceRegistryEntry;
  isConfigured: boolean;
  missingEnvVars: string[];
  connection: Omit<MarketplaceConnectionRecord, 'userId'>;
  health: ConnectionHealthSummary;
}

export interface OAuthCallbackPayload {
  marketplaceId: MarketplaceId;
  code?: string;
  state?: string;
  shop?: string;
  sellingPartnerId?: string;
  error?: string;
  errorDescription?: string;
}

export interface BuildAuthUrlParams {
  state: string;
  redirectUri: string;
  codeChallenge?: string;
  shop?: string;
}

export interface ExchangeCodeParams {
  code: string;
  redirectUri: string;
  codeVerifier?: string;
  shop?: string;
  sellingPartnerId?: string;
}

export interface MarketplaceAdapter {
  readonly id: MarketplaceId;
  isConfigured(): boolean;
  getMissingEnvVars(): string[];
  buildAuthorizationUrl(params: BuildAuthUrlParams): Promise<{ url: string; shop?: string }>;
  exchangeAuthorizationCode(params: ExchangeCodeParams): Promise<{
    tokens: TokenBundle;
    accountHint?: { accountId?: string; accountName?: string; storeUrl?: string };
  }>;
  refreshAccessToken?(tokens: TokenBundle): Promise<TokenBundle>;
  verifyAccount(tokens: TokenBundle): Promise<VerificationResult>;
  syncData(tokens: TokenBundle, userId: string): Promise<SyncSnapshot>;
  revokeAccess?(tokens: TokenBundle): Promise<void>;
}
