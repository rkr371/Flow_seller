import { Router, Response } from 'express';
import { requireAuth, AuthenticatedRequest } from '../routes.ts';
import { amazonSyncService } from './syncService.ts';
import { runAmazonTestSuite } from './testSuite.ts';
import { SpApiClient } from './spApiClient.ts';
import { SP_API_REGION_ENDPOINTS } from './types.ts';

export const amazonRouter = Router();

/**
 * GET /api/amazon/status
 * Returns connection status and sync metadata for the seller.
 */
amazonRouter.get('/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const status = await amazonSyncService.getConnectionStatus(req.user!.userId);
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch Amazon connection status' });
  }
});

/**
 * POST /api/amazon/connect
 * Stores seller credentials with AES-256-GCM encryption.
 */
amazonRouter.post('/connect', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { sellerId, marketplaceId, region, clientId, clientSecret, refreshToken } = req.body;

    if (!sellerId || !clientId || !clientSecret || !refreshToken) {
      return res.status(400).json({
        error: 'Validation failed: sellerId, clientId, clientSecret, and refreshToken are required.',
      });
    }

    await amazonSyncService.connectStore(req.user!.userId, {
      sellerId,
      marketplaceId: marketplaceId || 'A21TJRUUN4KGV',
      region: region || 'fe',
      clientId,
      clientSecret,
      refreshToken,
    });

    const updatedStatus = await amazonSyncService.getConnectionStatus(req.user!.userId);
    res.json({
      success: true,
      message: 'Amazon store successfully connected with encrypted credentials.',
      status: updatedStatus,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to connect Amazon store' });
  }
});

/**
 * POST /api/amazon/disconnect
 * Clears credentials and sets status to Disconnected.
 */
amazonRouter.post('/disconnect', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await amazonSyncService.disconnectStore(req.user!.userId);
    const updatedStatus = await amazonSyncService.getConnectionStatus(req.user!.userId);
    res.json({
      success: true,
      message: 'Amazon store disconnected.',
      status: updatedStatus,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to disconnect Amazon store' });
  }
});

/**
 * POST /api/amazon/sync
 * Manual "Sync Now" endpoint: imports orders, catalog & inventory with deduplication.
 */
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

import crypto from 'crypto';

interface OAuthStateRecord {
  userId: string;
  expiresAt: number;
}
const oauthStateStore = new Map<string, OAuthStateRecord>();

export function generateOAuthState(userId: string): string {
  const nonce = crypto.randomBytes(16).toString('hex');
  const state = `st_${userId}_${nonce}`;
  oauthStateStore.set(state, {
    userId,
    expiresAt: Date.now() + 15 * 60 * 1000, // 15 minutes
  });
  return state;
}

export function validateOAuthState(state: string, expectedUserId?: string): { valid: boolean; userId?: string } {
  if (!state) return { valid: false };
  const record = oauthStateStore.get(state);
  if (!record) return { valid: false };
  oauthStateStore.delete(state); // One-time consume to prevent replay
  if (Date.now() > record.expiresAt) return { valid: false };
  if (expectedUserId && record.userId !== expectedUserId) return { valid: false };
  return { valid: true, userId: record.userId };
}

/**
 * GET /api/amazon/auth-url
 * Returns official Amazon Seller Central App consent URL with CSRF state nonce.
 */
amazonRouter.get('/auth-url', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { connectionEngine } = await import('../connections/engine.ts');
    const { STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS } = await import('../connections/oauthState.ts');
    const { url, nonce } = await connectionEngine.initiateAuthorization(req.user!.userId, 'amazon');
    res.cookie(STATE_COOKIE_NAME, nonce, { ...STATE_COOKIE_OPTIONS, maxAge: 10 * 60 * 1000 });
    res.json({ url });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Amazon OAuth is not configured on the server.' });
  }
});

/**
 * GET /api/amazon/oauth/callback
 * Legacy callback wrapper delegating to the unified popup callback handler.
 */
amazonRouter.get('/oauth/callback', async (req, res: Response) => {
  const { handleOAuthPopupCallback } = await import('../connections/routes.ts');
  await handleOAuthPopupCallback(req, res);
});

/**
 * POST /api/amazon/callback
 * Direct API endpoint to exchange spapi_oauth_code for tokens and store connection.
 */
amazonRouter.post('/callback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { spapi_oauth_code, state, selling_partner_id, clientId, clientSecret, region } = req.body;

    if (!spapi_oauth_code || !clientId || !clientSecret) {
      return res.status(400).json({
        error: 'Missing required OAuth parameters: spapi_oauth_code, clientId, or clientSecret.',
      });
    }

    // CSRF verification if state is supplied
    if (state) {
      const stateValidation = validateOAuthState(state, req.user!.userId);
      if (!stateValidation.valid) {
        return res.status(403).json({
          error: 'Invalid or expired OAuth state parameter (CSRF protection failed).',
        });
      }
    }

    const tokenData = await SpApiClient.exchangeAuthCode(
      spapi_oauth_code,
      clientId,
      clientSecret,
      region || 'fe'
    );

    await amazonSyncService.connectStore(req.user!.userId, {
      sellerId: selling_partner_id || 'AMZ_STORE',
      marketplaceId: 'A21TJRUUN4KGV',
      region: region || 'fe',
      clientId,
      clientSecret,
      refreshToken: tokenData.refreshToken,
    });

    const status = await amazonSyncService.getConnectionStatus(req.user!.userId);
    res.json({ success: true, status });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'OAuth exchange failed' });
  }
});

/**
 * POST /api/amazon/test-suite
 * Executes the automated SP-API test suite with mocked responses.
 */
amazonRouter.post('/test-suite', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const report = await runAmazonTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Test suite execution failed' });
  }
});
