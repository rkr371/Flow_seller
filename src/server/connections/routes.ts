import { Router, Request, Response } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../routes.ts';
import { connectionEngine } from './engine.ts';
import {
  STATE_COOKIE_NAME,
  STATE_COOKIE_OPTIONS,
  getOAuthRedirectUri,
  renderPopupCallbackHtml,
} from './oauthState.ts';

export const connectionsRouter = Router();

/**
 * GET /api/connections
 * Lists all registered marketplaces with live configuration, connection state, and health summary.
 * Never returns tokens, secrets, or raw credentials to the client.
 */
connectionsRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const marketplaces = await connectionEngine.listMarketplaces(req.user!.userId);
    res.json({
      marketplaces,
      callbackUrl: getOAuthRedirectUri('/auth/callback'),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Could not load marketplaces.' });
  }
});

/**
 * GET /api/connections/:id/auth-url
 * Initiates official OAuth 2.0 popup flow and sets browser-bound state nonce cookie.
 */
connectionsRouter.get('/:id/auth-url', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const marketplaceId = String(req.params['id'] || '').toLowerCase();
    const shop = typeof req.query['shop'] === 'string' ? req.query['shop'] : undefined;

    const { url, nonce } = await connectionEngine.initiateAuthorization(
      req.user!.userId,
      marketplaceId,
      { shop }
    );

    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Could not start sign-in.' });
  }
});

/**
 * POST /api/connections/:id/verify
 * Re-verifies stored token validity and account permissions on demand.
 */
connectionsRouter.post('/:id/verify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const view = await connectionEngine.verifyConnection(
      req.user!.userId,
      String(req.params['id'] || '').toLowerCase()
    );
    res.json({ marketplace: view });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Verification failed.' });
  }
});

/**
 * POST /api/connections/:id/sync
 * Runs a real data synchronization for live connections (or returns clear notice for preview mode).
 */
connectionsRouter.post('/:id/sync', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const snapshot = await connectionEngine.syncConnection(
      req.user!.userId,
      String(req.params['id'] || '').toLowerCase()
    );
    res.json({ snapshot });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Sync could not finish.' });
  }
});

/**
 * POST /api/connections/:id/sandbox
 * Explicitly activates isolated Sandbox Preview mode (never confused with a live connection).
 */
connectionsRouter.post('/:id/sandbox', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const view = await connectionEngine.enableSandboxPreview(
      req.user!.userId,
      String(req.params['id'] || '').toLowerCase()
    );
    res.json({ marketplace: view });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Could not enable preview mode.' });
  }
});

/**
 * POST /api/connections/:id/disconnect
 * Removes encrypted tokens from the backend vault while preserving historical orders/products.
 */
connectionsRouter.post('/:id/disconnect', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const view = await connectionEngine.disconnectConnection(
      req.user!.userId,
      String(req.params['id'] || '').toLowerCase()
    );
    res.json({ marketplace: view });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Could not disconnect shop.' });
  }
});

/**
 * Shared popup callback handler for GET /auth/callback and GET /auth/callback/.
 * Communicates result strictly back to window.location.origin via postMessage and closes the popup.
 */
export async function handleOAuthPopupCallback(req: Request, res: Response): Promise<void> {
  const code =
    (typeof req.query['code'] === 'string' && req.query['code']) ||
    (typeof req.query['spapi_oauth_code'] === 'string' && req.query['spapi_oauth_code']) ||
    undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const shop = typeof req.query['shop'] === 'string' ? req.query['shop'] : undefined;
  const sellingPartnerId =
    typeof req.query['selling_partner_id'] === 'string' ? req.query['selling_partner_id'] : undefined;
  const error =
    (typeof req.query['error_description'] === 'string' && req.query['error_description']) ||
    (typeof req.query['error'] === 'string' && req.query['error']) ||
    undefined;
  const cookieNonce = (req as Request & { cookies?: Record<string, string> }).cookies?.[STATE_COOKIE_NAME];

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

  try {
    // Route persistent multi-seller Amazon SP-API OAuth states through the dedicated handler
    const { amazonMongoStore } = await import('../amazon/mongoStore.ts');
    if (state && (await amazonMongoStore.hasOAuthState(state))) {
      const { completeAmazonOAuthCallback } = await import('../amazon/routes.ts');
      const amzResult = await completeAmazonOAuthCallback({
        state,
        code,
        sellingPartnerId,
        error,
        cookieNonce,
      });

      if (!amzResult.success) {
        res.status(400).type('html').send(
          renderPopupCallbackHtml({
            success: false,
            marketplaceId: 'amazon',
            error: amzResult.error,
          })
        );
        return;
      }

      res.status(200).type('html').send(
        renderPopupCallbackHtml({
          success: true,
          marketplaceId: 'amazon',
          accountName: amzResult.accountName,
        })
      );
      return;
    }

    const result = await connectionEngine.completeOAuthCallback({
      state,
      code,
      shop,
      sellingPartnerId,
      error,
      cookieNonce,
    });

    if (!result.success) {
      res.status(400).type('html').send(
        renderPopupCallbackHtml({
          success: false,
          marketplaceId: result.marketplaceId,
          error: result.error,
        })
      );
      return;
    }

    res.status(200).type('html').send(
      renderPopupCallbackHtml({
        success: true,
        marketplaceId: result.marketplaceId,
        accountName: result.accountName,
      })
    );
  } catch (err) {
    console.error('[OAuth Callback] Unexpected error:', (err as Error).message);
    // Return 500 (never 502/503/504, which Nginx replaces with warmup.html)
    res.status(500).type('html').send(
      renderPopupCallbackHtml({
        success: false,
        error: 'We hit a temporary problem completing sign-in. Please try again.',
      })
    );
  }
}
