import { Router, Response } from 'express';
import { requireAuth, AuthenticatedRequest } from '../routes.ts';
import { storage } from '../storage.ts';
import { calculateBusinessMetrics } from './businessAnalytics.ts';
import { generateBusinessInsight, ChatHistoryItem } from './geminiClient.ts';
import { runAiTestSuite } from './testSuite.ts';

export const aiRouter = Router();

// ----------------------------------------------------
// POST /api/ai/chat
// Process natural language business query with Gemini 3.8 Flash
// ----------------------------------------------------
aiRouter.post('/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { message, conversationId, history } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Validation failed: "message" is required and cannot be empty.' });
    }

    const userId = req.user!.userId;

    // Strict seller data scoping: query ONLY this seller's documents
    const [products, inventory, orders, connections, profile] = await Promise.all([
      storage.getProducts(userId),
      storage.getInventory(userId),
      storage.getOrders(userId),
      storage.getMarketplaceConnections(userId),
      storage.getSellerProfile(userId),
    ]);

    // Perform business calculations on backend
    const metrics = calculateBusinessMetrics(profile, products, inventory, orders, connections);

    const chatHistory: ChatHistoryItem[] = Array.isArray(history)
      ? history.filter((h: any) => h && (h.sender === 'user' || h.sender === 'assistant') && typeof h.text === 'string')
      : [];

    const insight = await generateBusinessInsight(message.trim(), metrics, chatHistory);

    res.json({
      text: insight.text,
      suggestedFollowUps: insight.suggestedFollowUps,
      calculatedMetrics: {
        totalRevenue: metrics.revenue.formattedRevenue,
        totalOrders: metrics.revenue.totalOrders,
        netProfit: `₹${metrics.profitAndCosts.estimatedNetProfit.toLocaleString('en-IN')}`,
        profitMargin: `${metrics.profitAndCosts.netProfitMarginPct}%`,
        lowStockSkus: metrics.inventoryStatus.lowStockSkus,
        outOfStockSkus: metrics.inventoryStatus.outOfStockSkus,
      },
      conversationId: conversationId || `conv_${Date.now()}`,
      model: insight.model,
      source: insight.source,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error in /api/ai/chat:', error);
    res.status(500).json({
      error: 'Failed to process AI query',
      details: error.message || 'Internal server error',
    });
  }
});

// ----------------------------------------------------
// GET /api/ai/metrics
// Return verified calculated business metrics for current seller
// ----------------------------------------------------
aiRouter.get('/metrics', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const [products, inventory, orders, connections, profile] = await Promise.all([
      storage.getProducts(userId),
      storage.getInventory(userId),
      storage.getOrders(userId),
      storage.getMarketplaceConnections(userId),
      storage.getSellerProfile(userId),
    ]);

    const metrics = calculateBusinessMetrics(profile, products, inventory, orders, connections);
    res.json(metrics);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch business metrics' });
  }
});

// ----------------------------------------------------
// GET /api/ai/test
// Run comprehensive AI automated test suite
// ----------------------------------------------------
aiRouter.get('/test', async (req, res) => {
  try {
    const report = await runAiTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to execute AI test suite' });
  }
});
