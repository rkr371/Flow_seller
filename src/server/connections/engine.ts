import { MARKETPLACE_REGISTRY, getRegistryEntry } from './registry.ts';
import { getMarketplaceAdapter } from './adapters/index.ts';
import { tokenVault } from './tokenVault.ts';
import { createOAuthState, consumeOAuthState, getOAuthRedirectUri } from './oauthState.ts';
import { storage } from '../storage.ts';
import type {
  ConnectionHealthSummary,
  MarketplaceConnectionRecord,
  MarketplaceId,
  PublicMarketplaceView,
  SyncSnapshot,
} from './types.ts';

const globalConnections = globalThis as typeof globalThis & {
  __flowsellerConnectionRecords?: Map<string, MarketplaceConnectionRecord>;
};

const connectionStore = (globalConnections.__flowsellerConnectionRecords ??= new Map());

function recordKey(userId: string, marketplaceId: MarketplaceId): string {
  return `${userId}::${marketplaceId}`;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Never';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getOrCreateRecord(userId: string, marketplaceId: MarketplaceId): MarketplaceConnectionRecord {
  const key = recordKey(userId, marketplaceId);
  let existing = connectionStore.get(key);
  if (!existing) {
    const adapter = getMarketplaceAdapter(marketplaceId);
    const registry = getRegistryEntry(marketplaceId);
    const unconfigured =
      registry?.protocol !== 'partner_assisted' && adapter && !adapter.isConfigured();
    existing = {
      userId,
      marketplaceId,
      status: unconfigured ? 'configuration_required' : 'not_connected',
      mode: 'none',
      grantedPermissions: [],
      lastSyncLabel: 'Never',
      lastSyncStats: { orders: 0, products: 0, inventory: 0 },
      lastError: null,
      errorCode: null,
      updatedAt: new Date().toISOString(),
    };
    connectionStore.set(key, existing);
  }
  return existing;
}

function evaluateHealth(
  record: MarketplaceConnectionRecord,
  isConfigured: boolean,
  expiresAt?: number
): ConnectionHealthSummary {
  const checkedAt = new Date().toISOString();

  if (record.mode === 'sandbox' && record.status === 'sandbox_preview') {
    return {
      state: 'warning',
      label: 'Preview Mode',
      message: 'Showing safe preview state only. No live store data or real orders are connected.',
      checkedAt,
    };
  }

  if (record.status === 'connected') {
    if (expiresAt) {
      const hoursLeft = Math.round((expiresAt - Date.now()) / 3_600_000);
      if (hoursLeft <= 0) {
        return {
          state: 'error',
          label: 'Sign-in Expired',
          message: 'Your authorization expired. Click Reconnect to restore automatic syncing.',
          tokenExpiresInHours: 0,
          checkedAt,
        };
      }
      if (hoursLeft < 24) {
        return {
          state: 'warning',
          label: 'Expiring Soon',
          message: 'We will refresh your access automatically before it expires.',
          tokenExpiresInHours: hoursLeft,
          checkedAt,
        };
      }
    }
    return {
      state: 'healthy',
      label: 'Healthy',
      message: 'Connected securely and ready to keep your orders and stock aligned.',
      tokenExpiresInHours: expiresAt ? Math.round((expiresAt - Date.now()) / 3_600_000) : null,
      checkedAt,
    };
  }

  if (record.status === 'syncing') {
    return {
      state: 'healthy',
      label: 'Syncing',
      message: 'Updating your latest orders, stock levels, and catalog.',
      checkedAt,
    };
  }

  if (record.status === 'needs_attention' || record.status === 'expired') {
    return {
      state: 'error',
      label: 'Needs Attention',
      message: record.lastError || 'We could not verify your shop. Click Reconnect to try again.',
      checkedAt,
    };
  }

  if (!isConfigured) {
    return {
      state: 'idle',
      label: 'Setup Needed',
      message: 'Waiting for official marketplace app keys to be enabled by your admin.',
      checkedAt,
    };
  }

  return {
    state: 'idle',
    label: 'Ready',
    message: 'Ready to connect in one click with official sign-in.',
    checkedAt,
  };
}

/**
 * Syncs the legacy storage layer so existing tabs (Overview, Listings, Detail View)
 * stay accurate whenever a connection changes via the Universal Connection Engine.
 */
async function bridgeToLegacyStorage(record: MarketplaceConnectionRecord): Promise<void> {
  const legacyCodes = ['amazon', 'flipkart', 'meesho', 'shopify'];
  if (!legacyCodes.includes(record.marketplaceId)) return;

  const statusMap: Record<string, any> = {
    connected: 'Connected',
    syncing: 'Syncing',
    authorizing: 'Authorization Pending',
    verifying: 'Authorization Pending',
    sandbox_preview: 'Demo Mode',
    needs_attention: 'Sync Failed',
    expired: 'Permission Required',
    configuration_required: 'Configuration Required',
    not_connected: 'Not Connected',
  };

  try {
    await storage.updateMarketplaceConnection(record.userId, record.marketplaceId, {
      status: statusMap[record.status] || 'Not Connected',
      isDemoMode: record.mode === 'sandbox',
      accountName: record.accountName || record.accountId,
      externalStoreId: record.accountId,
      lastSync: record.lastSyncLabel,
      lastSyncAt: record.lastSyncAt,
      lastSyncStatus: record.status === 'needs_attention' ? 'failed' : record.lastSyncAt ? 'success' : undefined,
      lastSyncError: record.lastError || undefined,
      permissions: record.grantedPermissions,
      credentialsRef: record.mode === 'live' ? `vault:${record.marketplaceId}` : undefined,
    });
  } catch {
    // Non-fatal compatibility sync
  }
}

/**
 * Universal Connection Engine Orchestrator
 * Combines Authentication Manager, Authorization Handler, Verification Manager,
 * Token Manager, Data Synchronization Engine, and Connection Health Monitor.
 */
export const connectionEngine = {
  async listMarketplaces(userId: string): Promise<PublicMarketplaceView[]> {
    const results: PublicMarketplaceView[] = [];

    for (const registry of MARKETPLACE_REGISTRY) {
      const adapter = getMarketplaceAdapter(registry.id);
      const isConfigured = adapter ? adapter.isConfigured() : false;
      const missingEnvVars = adapter ? adapter.getMissingEnvVars() : [];
      const record = getOrCreateRecord(userId, registry.id);

      // Update relative timestamp cleanly
      record.lastSyncLabel = formatRelativeTime(record.lastSyncAt);

      // Auto-sync configuration status when disconnected
      if (record.mode === 'none') {
        if (registry.protocol === 'partner_assisted') {
          record.status = 'configuration_required';
        } else {
          record.status = isConfigured ? 'not_connected' : 'configuration_required';
        }
      }

      const storedTokens = record.mode === 'live' ? await tokenVault.get(userId, registry.id) : null;
      if (record.mode === 'live' && !storedTokens && record.status === 'connected') {
        record.status = 'expired';
        record.lastError = 'Stored authorization was cleared. Please reconnect your shop.';
      }

      const { userId: _omit, ...publicConnection } = record;
      results.push({
        registry,
        isConfigured,
        missingEnvVars,
        connection: { ...publicConnection },
        health: evaluateHealth(record, isConfigured, storedTokens?.expiresAt),
      });
    }

    return results;
  },

  async initiateAuthorization(
    userId: string,
    marketplaceId: string,
    options: { shop?: string } = {}
  ): Promise<{ url: string; nonce: string; marketplaceId: MarketplaceId }> {
    const registry = getRegistryEntry(marketplaceId);
    const adapter = getMarketplaceAdapter(marketplaceId);
    if (!registry || !adapter) {
      throw new Error('This marketplace is not supported yet.');
    }

    if (!adapter.isConfigured()) {
      const missing = adapter.getMissingEnvVars();
      throw new Error(
        missing.length > 0
          ? `${registry.displayName} live sign-in is not configured on the server yet (missing ${missing.join(', ')}).`
          : registry.connectionNote || `${registry.displayName} does not support direct one-click sign-in yet.`
      );
    }

    const redirectUri = getOAuthRedirectUri('/auth/callback');
    const { state, nonce, codeChallenge } = createOAuthState({
      userId,
      marketplaceId: registry.id,
      shop: options.shop,
      withPkce: registry.protocol === 'oauth2_pkce',
    });

    const { url, shop } = await adapter.buildAuthorizationUrl({
      state,
      redirectUri,
      codeChallenge,
      shop: options.shop,
    });

    // Save normalized shop domain onto the pending state entry if adapter normalized it
    if (shop) {
      const globalOAuth = globalThis as typeof globalThis & {
        __flowsellerOAuthPendingStates?: Map<string, { shop?: string }>;
      };
      const entry = globalOAuth.__flowsellerOAuthPendingStates?.get(state);
      if (entry) entry.shop = shop;
    }

    const record = getOrCreateRecord(userId, registry.id);
    record.status = 'authorizing';
    record.lastError = null;
    record.errorCode = null;
    record.updatedAt = new Date().toISOString();
    await bridgeToLegacyStorage(record);

    return { url, nonce, marketplaceId: registry.id };
  },

  async completeOAuthCallback(params: {
    state?: string;
    code?: string;
    shop?: string;
    sellingPartnerId?: string;
    error?: string;
    cookieNonce?: string;
  }): Promise<{
    success: boolean;
    marketplaceId?: MarketplaceId;
    accountName?: string;
    error?: string;
  }> {
    const stateEntry = consumeOAuthState(params.state, params.cookieNonce);
    if (!stateEntry) {
      return {
        success: false,
        error: 'Security verification expired or did not match this browser. Please click Connect again.',
      };
    }

    const { userId, marketplaceId, shop: savedShop, codeVerifier } = stateEntry;
    const record = getOrCreateRecord(userId, marketplaceId);

    if (params.error) {
      record.status = record.mode === 'live' ? 'needs_attention' : 'not_connected';
      record.lastError = 'Sign-in was cancelled or denied on the marketplace page.';
      record.updatedAt = new Date().toISOString();
      await bridgeToLegacyStorage(record);
      return {
        success: false,
        marketplaceId,
        error: 'Sign-in was cancelled. You can reconnect whenever you are ready.',
      };
    }

    if (!params.code) {
      record.status = 'needs_attention';
      record.lastError = 'The marketplace did not return an authorization code.';
      record.updatedAt = new Date().toISOString();
      await bridgeToLegacyStorage(record);
      return {
        success: false,
        marketplaceId,
        error: 'Missing authorization code from the marketplace.',
      };
    }

    const adapter = getMarketplaceAdapter(marketplaceId);
    if (!adapter) {
      return { success: false, marketplaceId, error: 'Marketplace adapter unavailable.' };
    }

    try {
      // Step 1: Exchange authorization code on backend
      record.status = 'verifying';
      record.updatedAt = new Date().toISOString();

      const redirectUri = getOAuthRedirectUri('/auth/callback');
      const exchanged = await adapter.exchangeAuthorizationCode({
        code: params.code,
        redirectUri,
        codeVerifier,
        shop: params.shop || savedShop,
        sellingPartnerId: params.sellingPartnerId,
      });

      // Step 2: Store tokens encrypted server-side in Token Vault
      const accountId = exchanged.accountHint?.accountId || params.sellingPartnerId || marketplaceId;
      await tokenVault.save(userId, marketplaceId, accountId, exchanged.tokens);

      // Step 3: Automatically verify account ownership & permissions
      const verification = await adapter.verifyAccount(exchanged.tokens);
      if (!verification.verified) {
        record.status = 'needs_attention';
        record.lastError = verification.error || 'Could not verify your account.';
        record.errorCode = verification.errorCode || null;
        record.updatedAt = new Date().toISOString();
        await bridgeToLegacyStorage(record);
        return {
          success: false,
          marketplaceId,
          error: record.lastError,
        };
      }

      // Step 4: Mark live connected and trigger initial sync
      const now = new Date().toISOString();
      record.mode = 'live';
      record.status = 'connected';
      record.accountId = verification.accountId || accountId;
      record.accountName = verification.accountName || exchanged.accountHint?.accountName || accountId;
      record.storeUrl = verification.storeUrl || exchanged.accountHint?.storeUrl;
      record.grantedPermissions = verification.permissions || [];
      record.connectedAt = now;
      record.lastVerifiedAt = now;
      record.lastError = null;
      record.errorCode = null;
      record.updatedAt = now;
      await bridgeToLegacyStorage(record);

      // Kick off initial data sync asynchronously so popup closes instantaneously
      void this.syncConnection(userId, marketplaceId).catch(() => {});

      return {
        success: true,
        marketplaceId,
        accountName: record.accountName,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authorization failed.';
      record.status = 'needs_attention';
      record.lastError = message;
      record.updatedAt = new Date().toISOString();
      await bridgeToLegacyStorage(record);
      return {
        success: false,
        marketplaceId,
        error: message,
      };
    }
  },

  async verifyConnection(userId: string, marketplaceId: string): Promise<PublicMarketplaceView> {
    const registry = getRegistryEntry(marketplaceId);
    const adapter = getMarketplaceAdapter(marketplaceId);
    if (!registry || !adapter) throw new Error('Marketplace not found.');

    const record = getOrCreateRecord(userId, registry.id);
    if (record.mode === 'sandbox') {
      return this.getSingleView(userId, registry.id);
    }

    let tokens = await tokenVault.get(userId, registry.id);
    if (!tokens) {
      record.status = adapter.isConfigured() ? 'expired' : 'configuration_required';
      record.lastError = 'No saved authorization found. Please reconnect your shop.';
      record.updatedAt = new Date().toISOString();
      await bridgeToLegacyStorage(record);
      return this.getSingleView(userId, registry.id);
    }

    if (tokenVault.isExpired(tokens) && adapter.refreshAccessToken) {
      try {
        tokens = await adapter.refreshAccessToken(tokens);
        await tokenVault.save(userId, registry.id, record.accountId || registry.id, tokens);
      } catch (err) {
        record.status = 'expired';
        record.lastError = (err as Error).message || 'Your session expired. Please reconnect.';
        record.updatedAt = new Date().toISOString();
        await bridgeToLegacyStorage(record);
        return this.getSingleView(userId, registry.id);
      }
    }

    const result = await adapter.verifyAccount(tokens);
    const now = new Date().toISOString();
    if (result.verified) {
      record.status = 'connected';
      record.lastVerifiedAt = now;
      record.accountName = result.accountName || record.accountName;
      record.grantedPermissions = result.permissions || record.grantedPermissions;
      record.lastError = null;
      record.errorCode = null;
    } else {
      record.status = result.errorCode === 'TOKEN_EXPIRED' ? 'expired' : 'needs_attention';
      record.lastError = result.error || 'Verification failed.';
      record.errorCode = result.errorCode || null;
    }
    record.updatedAt = now;
    await bridgeToLegacyStorage(record);
    return this.getSingleView(userId, registry.id);
  },

  async syncConnection(userId: string, marketplaceId: string): Promise<SyncSnapshot> {
    const registry = getRegistryEntry(marketplaceId);
    const adapter = getMarketplaceAdapter(marketplaceId);
    if (!registry || !adapter) throw new Error('Marketplace not found.');

    const record = getOrCreateRecord(userId, registry.id);

    if (record.mode === 'sandbox') {
      const now = new Date().toISOString();
      record.lastSyncAt = now;
      record.lastSyncLabel = 'Just now';
      record.lastSyncDurationMs = 180;
      record.status = 'sandbox_preview';
      record.updatedAt = now;
      await bridgeToLegacyStorage(record);
      return {
        ordersSynced: 0,
        productsSynced: 0,
        inventorySynced: 0,
        syncedAt: now,
        durationMs: 180,
        mode: 'sandbox',
        warnings: ['Preview mode is active. Connect a live marketplace account to sync real orders and stock.'],
      };
    }

    let tokens = await tokenVault.get(userId, registry.id);
    if (!tokens) {
      throw new Error('This marketplace is not connected yet. Click Connect to sign in.');
    }

    if (tokenVault.isExpired(tokens) && adapter.refreshAccessToken) {
      tokens = await adapter.refreshAccessToken(tokens);
      await tokenVault.save(userId, registry.id, record.accountId || registry.id, tokens);
    }

    record.status = 'syncing';
    record.updatedAt = new Date().toISOString();
    await bridgeToLegacyStorage(record);

    try {
      const snapshot = await adapter.syncData(tokens, userId);
      record.status = 'connected';
      record.lastSyncAt = snapshot.syncedAt;
      record.lastSyncLabel = 'Just now';
      record.lastSyncDurationMs = snapshot.durationMs;
      record.lastSyncStats = {
        orders: snapshot.ordersSynced,
        products: snapshot.productsSynced,
        inventory: snapshot.inventorySynced,
      };
      record.lastError = null;
      record.errorCode = null;
      record.updatedAt = new Date().toISOString();
      await bridgeToLegacyStorage(record);
      return snapshot;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Synchronization failed.';
      record.status = msg.includes('TOKEN_EXPIRED') ? 'expired' : 'needs_attention';
      record.lastError = msg.replace(/^TOKEN_EXPIRED:\s*/, '');
      record.updatedAt = new Date().toISOString();
      await bridgeToLegacyStorage(record);
      throw err;
    }
  },

  async enableSandboxPreview(userId: string, marketplaceId: string): Promise<PublicMarketplaceView> {
    const registry = getRegistryEntry(marketplaceId);
    if (!registry) throw new Error('Marketplace not found.');
    if (!registry.sandboxAvailable) {
      throw new Error('Preview mode is not available for this marketplace.');
    }

    const record = getOrCreateRecord(userId, registry.id);
    // Explicitly remove any real tokens if switching to sandbox preview
    await tokenVault.remove(userId, registry.id);

    const now = new Date().toISOString();
    record.mode = 'sandbox';
    record.status = 'sandbox_preview';
    record.accountId = `${registry.id}-preview`;
    record.accountName = `${registry.displayName} Preview`;
    record.grantedPermissions = registry.scopes;
    record.connectedAt = now;
    record.lastVerifiedAt = now;
    record.lastSyncAt = now;
    record.lastSyncLabel = 'Just now';
    record.lastSyncStats = { orders: 0, products: 0, inventory: 0 };
    record.lastError = null;
    record.errorCode = null;
    record.updatedAt = now;

    await bridgeToLegacyStorage(record);
    return this.getSingleView(userId, registry.id);
  },

  async disconnectConnection(userId: string, marketplaceId: string): Promise<PublicMarketplaceView> {
    const registry = getRegistryEntry(marketplaceId);
    const adapter = getMarketplaceAdapter(marketplaceId);
    if (!registry) throw new Error('Marketplace not found.');

    const existingTokens = await tokenVault.get(userId, registry.id);
    if (existingTokens && adapter?.revokeAccess) {
      try {
        await adapter.revokeAccess(existingTokens);
      } catch {
        // Proceed with local token removal even if provider revocation fails
      }
    }

    await tokenVault.remove(userId, registry.id);

    const isConfigured = adapter ? adapter.isConfigured() : false;
    const record = getOrCreateRecord(userId, registry.id);
    record.mode = 'none';
    record.status =
      registry.protocol === 'partner_assisted'
        ? 'configuration_required'
        : isConfigured
        ? 'not_connected'
        : 'configuration_required';
    record.accountId = undefined;
    record.accountName = undefined;
    record.storeUrl = undefined;
    record.grantedPermissions = [];
    record.lastError = null;
    record.errorCode = null;
    record.updatedAt = new Date().toISOString();

    await bridgeToLegacyStorage(record);
    return this.getSingleView(userId, registry.id);
  },

  async getSingleView(userId: string, marketplaceId: MarketplaceId): Promise<PublicMarketplaceView> {
    const list = await this.listMarketplaces(userId);
    const found = list.find((item) => item.registry.id === marketplaceId);
    if (!found) throw new Error('Marketplace not found.');
    return found;
  },
};
