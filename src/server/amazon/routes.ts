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

/**
 * GET /api/amazon/auth-url
 * Returns official Amazon Seller Central App consent URL.
 */
amazonRouter.get('/auth-url', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const appId = process.env.AMAZON_APP_ID || 'amzn1.sp.solution.demo-app-id-9812';
  const state = `st_${req.user!.userId}_${Date.now()}`;
  // Amazon Seller Central authorization URL
  const authUrl = `https://sellercentral.amazon.in/apps/authorize/consent?application_id=${encodeURIComponent(
    appId
  )}&state=${encodeURIComponent(state)}&version=beta`;

  res.json({ url: authUrl, state });
});

/**
 * POST /api/amazon/callback
 * Exchanges spapi_oauth_code for tokens and stores connection.
 */
amazonRouter.post('/callback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { spapi_oauth_code, selling_partner_id, clientId, clientSecret, region } = req.body;

    if (!spapi_oauth_code || !clientId || !clientSecret) {
      return res.status(400).json({
        error: 'Missing required OAuth parameters: spapi_oauth_code, clientId, or clientSecret.',
      });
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
