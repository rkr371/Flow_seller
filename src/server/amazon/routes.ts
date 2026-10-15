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
amazonRouter.get('/auth-url', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const appId = process.env.AMAZON_APP_ID || 'amzn1.sp.solution.demo-app-id-9812';
  const state = generateOAuthState(req.user!.userId);
  // Amazon Seller Central authorization URL
  const authUrl = `https://sellercentral.amazon.in/apps/authorize/consent?application_id=${encodeURIComponent(
    appId
  )}&state=${encodeURIComponent(state)}&version=beta`;

  res.json({ url: authUrl, state });
});

/**
 * GET /api/amazon/oauth/callback
 * Browser redirect endpoint called by Amazon Seller Central after seller approves application.
 */
amazonRouter.get('/oauth/callback', async (req, res: Response) => {
  try {
    const { spapi_oauth_code, state, selling_partner_id } = req.query as Record<string, string>;

    if (!spapi_oauth_code || !state) {
      return res.redirect('/?tab=Marketplaces&amazon_error=Missing+OAuth+code+or+state');
    }

    const validation = validateOAuthState(state);
    if (!validation.valid || !validation.userId) {
      return res.redirect('/?tab=Marketplaces&amazon_error=Invalid+or+expired+authorization+state');
    }

    const clientId = process.env.AMAZON_CLIENT_ID || 'amzn1.application-oa2-client.sp-api-client-id';
    const clientSecret = process.env.AMAZON_CLIENT_SECRET || 'amzn1.oa2-cs.v1.sp-api-client-secret-key';
    const region = (process.env.AMAZON_REGION as any) || 'fe';

    const tokenData = await SpApiClient.exchangeAuthCode(
      spapi_oauth_code,
      clientId,
      clientSecret,
      region
    );

    await amazonSyncService.connectStore(validation.userId, {
      sellerId: selling_partner_id || 'AMZ_STORE',
      marketplaceId: 'A21TJRUUN4KGV',
      region,
      clientId,
      clientSecret,
      refreshToken: tokenData.refreshToken,
    });

    res.redirect('/?tab=Marketplaces&amazon_connected=true');
  } catch (error: any) {
    res.redirect(`/?tab=Marketplaces&amazon_error=${encodeURIComponent(error.message || 'Authorization exchange failed')}`);
  }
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
