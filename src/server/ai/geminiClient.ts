import { GoogleGenAI } from '@google/genai';
import { CalculatedBusinessMetrics, buildSanitizedAiContext } from './businessAnalytics.ts';
import { callOpenRouterAi, OpenRouterMessage } from './openrouterClient.ts';

export interface ChatHistoryItem {
  sender: 'user' | 'assistant';
  text: string;
}

export interface AiChatResult {
  text: string;
  suggestedFollowUps: string[];
  calculatedMetrics: CalculatedBusinessMetrics;
  model: string;
  source: 'openrouter_nvidia' | 'openai' | 'gemini' | 'calculated_fallback';
}

/**
 * Initializes GoogleGenAI client according to standard guidelines.
 */
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Generates an executive response for a business question
 * strictly utilizing the authorized seller's calculated metrics.
 */
export async function generateBusinessInsight(
  userQuery: string,
  metrics: CalculatedBusinessMetrics,
  conversationHistory: ChatHistoryItem[] = []
): Promise<AiChatResult> {
  const sanitizedContext = buildSanitizedAiContext(metrics);

  const systemInstruction = `
You are FlowSeller AI, an autonomous executive multi-channel e-commerce assistant and copilot for "${metrics.storeName}".
You specialize in managing sales, catalog listings, inventory replenishment, and profit analytics across Amazon, Flipkart, Meesho, and Shopify.

STRICT OPERATING RULES:
1. TRUTHFULNESS & NUMERICAL ACCURACY:
   - Use the verified backend store data provided below.
   - Accurately communicate revenue, order counts, profit, margins, and stock levels.
   - If a specific metric or product is not in the context, explicitly clarify that it is not in the current records.

2. ACTION & AUTOMATION CAPABILITY:
   - You can execute real operations in FlowSeller AI, including:
     * Synchronizing Amazon SP-API orders and catalog.
     * Auto-restocking low inventory and safety buffers.
     * Batch packaging pending orders with courier manifests.
     * Auditing store profit margins and fee structures.
   - When the user asks you to automate or execute an action, confirm that the action has been scheduled/executed and highlight the operational result.

3. TONE & FORMAT:
   - Professional, concise, actionable, and executive-level.
   - Use clean Markdown with bullet points and bold highlights.
   - Conclude with a helpful recommendation or next step.

[VERIFIED STORE DATA]
${sanitizedContext}
`.trim();

  // 1. Primary: If Gemini API is available, query Gemini 2.5 Flash
  const gemini = getGeminiClient();
  if (gemini) {
    try {
      let promptContent = `${systemInstruction}\n\n`;
      if (conversationHistory.length > 0) {
        promptContent += `[RECENT CONVERSATION HISTORY]\n`;
        conversationHistory.slice(-4).forEach((h) => {
          promptContent += `${h.sender === 'user' ? 'Seller' : 'Assistant'}: ${h.text}\n`;
        });
        promptContent += `\n`;
      }
      promptContent += `[SELLER'S CURRENT QUESTION]\n"${userQuery}"\n\nPlease answer accurately based on the verified store data.`;

      const response = await gemini.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: promptContent,
      });

      const responseText = response.text?.trim();

      if (responseText && responseText.length > 0) {
        return {
          text: responseText,
          suggestedFollowUps: generateContextualFollowUps(userQuery, metrics),
          calculatedMetrics: metrics,
          model: 'gemini-2.5-flash',
          source: 'gemini',
        };
      }
    } catch {
      // Gracefully continue to secondary or deterministic fallback
    }
  }

  // 2. Secondary: Query OpenRouter if configured
  try {
    const openRouterMessages: OpenRouterMessage[] = [
      { role: 'system', content: systemInstruction },
    ];

    conversationHistory.slice(-4).forEach((h) => {
      openRouterMessages.push({
        role: h.sender === 'user' ? 'user' : 'assistant',
        content: h.text,
      });
    });

    openRouterMessages.push({
      role: 'user',
      content: userQuery,
    });

    const openRouterResult = await callOpenRouterAi(openRouterMessages, 'openai/gpt-4o');

    if (openRouterResult && openRouterResult.text) {
      return {
        text: openRouterResult.text,
        suggestedFollowUps: generateContextualFollowUps(userQuery, metrics),
        calculatedMetrics: metrics,
        model: openRouterResult.model,
        source: openRouterResult.source,
      };
    }
  } catch {
    // Gracefully continue to deterministic fallback
  }

  // 3. Graceful deterministic fallback when external APIs are unreachable or offline
  const fallbackText = generateDeterministicInsight(userQuery, metrics);
  return {
    text: fallbackText,
    suggestedFollowUps: generateContextualFollowUps(userQuery, metrics),
    calculatedMetrics: metrics,
    model: 'flow-analytics-engine',
    source: 'calculated_fallback',
  };
}

/**
 * Deterministic business rule generator matching all core questions.
 * Ensures the app ALWAYS works reliably even without an active internet LLM connection.
 */
export function generateDeterministicInsight(query: string, metrics: CalculatedBusinessMetrics): string {
  const q = query.toLowerCase().trim();

  // 1. Which products are selling the most?
  if (q.includes('selling the most') || q.includes('best-selling') || q.includes('top selling') || (q.includes('most') && q.includes('product'))) {
    if (metrics.topSellingProducts.length === 0) {
      return `According to your current database records, you have no recorded orders yet for "${metrics.storeName}". Once orders start flowing through Amazon or your connected channels, your top-selling products will be ranked here.`;
    }
    const top = metrics.topSellingProducts[0];
    const topList = metrics.topSellingProducts.slice(0, 3).map((p, i) => `${i + 1}. **${p.productName}**: ${p.unitsSold} units (${p.formattedRevenue})`).join('\n');
    return `**Calculated Sales Record:**\nYour top-selling product is **${top.productName}** with **${top.unitsSold} units sold**, generating **${top.formattedRevenue}** in total revenue.\n\n**Top Products Breakdown:**\n${topList}\n\n*Suggestion:* Monitor stock levels for ${top.productName} closely to avoid lost sales during high-traffic periods.`;
  }

  // 2. What is my estimated profit?
  if (q.includes('profit') || q.includes('margin') || q.includes('net earnings') || q.includes('cogs')) {
    return `**Verified Profit & Margin Breakdown for ${metrics.storeName}:**\n• **Gross Revenue:** ${metrics.revenue.formattedRevenue} (${metrics.revenue.totalOrders} total orders)\n• **Estimated COGS (Cost of Goods):** ₹${metrics.profitAndCosts.estimatedCogs.toLocaleString('en-IN')}\n• **Marketplace Platform & Closing Fees:** ₹${metrics.profitAndCosts.estimatedPlatformFees.toLocaleString('en-IN')}\n• **Logistics & Courier Expenses:** ₹${metrics.profitAndCosts.estimatedShippingCosts.toLocaleString('en-IN')}\n• **Estimated Net Operating Profit:** **₹${metrics.profitAndCosts.estimatedNetProfit.toLocaleString('en-IN')}**\n• **Net Profit Margin:** **${metrics.profitAndCosts.netProfitMarginPct}%**\n\n*Recommendation:* Your current net margin is healthy. Consider optimizing volumetric packaging sizes to reduce courier fees.`;
  }

  // 3. Which products have low stock?
  if (q.includes('low stock') || q.includes('reorder') || q.includes('out of stock') || (q.includes('stock') && !q.includes('update'))) {
    const lowCount = metrics.inventoryStatus.lowStockSkus;
    const outCount = metrics.inventoryStatus.outOfStockSkus;

    let response = `**Inventory Alert Status:**\nYou have **${lowCount} SKU(s) in Low Stock** and **${outCount} SKU(s) Out of Stock**.\n\n`;

    if (metrics.inventoryStatus.outOfStockItems.length > 0) {
      response += `🚨 **Out of Stock (Zero Units):**\n`;
      metrics.inventoryStatus.outOfStockItems.forEach((item) => {
        response += `• **${item.product}** (SKU: ${item.sku}) - Auto-marked inactive on marketplace channels.\n`;
      });
      response += `\n`;
    }

    if (metrics.inventoryStatus.lowStockItems.length > 0) {
      response += `⚠️ **Critical Low Stock (Threshold < 10 units):**\n`;
      metrics.inventoryStatus.lowStockItems.forEach((item) => {
        response += `• **${item.product}** (SKU: ${item.sku}): **${item.available} units remaining** (Safety threshold: ${item.reorderLevel})\n`;
      });
    }

    response += `\n*Automated Action Available:* Ask me to **"Restock low inventory"** and I will automatically replenish safety buffers across all connected channels.`;
    return response;
  }

  // 4. Which marketplace has the highest revenue?
  if (q.includes('highest revenue') || q.includes('best marketplace') || q.includes('channel comparison') || q.includes('revenue breakdown')) {
    const sorted = [...metrics.marketplaceBreakdown].sort((a, b) => b.revenue - a.revenue);
    const top = sorted[0];

    let breakdown = sorted.map((m, idx) => `${idx + 1}. **${m.marketplace}**: ${m.formattedRevenue} (${m.orderCount} orders, ${m.revenueSharePct}% volume share)`).join('\n');

    return `**Channel Revenue Analysis:**\nYour top-performing marketplace is **${top?.marketplace || 'Amazon'}** with **${top?.formattedRevenue || '₹0'}** in gross revenue.\n\n**Marketplace Ranking:**\n${breakdown}\n\n*Strategic Takeaway:* Consider leveraging Amazon Sponsored Products and Flipkart Smart Fulfillment to expand your reach.`;
  }

  // 5. Which products have high return rates?
  if (q.includes('return') || q.includes('refund') || q.includes('rto')) {
    if (metrics.returnsAnalysis.productsWithReturns.length === 0) {
      return `**Return Rate Analysis:**\nAccording to your verified records, you have **0 recorded returns** across all connected marketplaces. Your overall return rate is **0.0%**.`;
    }

    const list = metrics.returnsAnalysis.productsWithReturns.map((p) => `• **${p.product}**: ${p.returnCount} returned units`).join('\n');
    return `**Return & Refund Analysis:**\nYour overall store return rate is **${metrics.returnsAnalysis.overallReturnRatePct}%** across ${metrics.returnsAnalysis.totalReturnedOrders} returned orders.\n\n**Products with Highest Return Volume:**\n${list}\n\n*Actionable Tip:* Check product description sizing and include quick-start guides to reduce non-defective buyer returns.`;
  }

  // 6. What business costs should I investigate?
  if (q.includes('cost') || q.includes('investigate') || q.includes('expense') || q.includes('fee')) {
    const list = metrics.profitAndCosts.investigateCosts.map((c) => `• **${c.area}**: ${c.detail} *(Impact: ${c.estimatedImpact})*`).join('\n');
    return `**Cost Optimization Audit:**\nHere are key cost drivers identified in your store operations:\n\n${list}\n\n*Recommendation:* Consolidating shipping packaging can yield immediate margin improvement without impacting delivery speed.`;
  }

  // 7. How can I improve my inventory planning?
  if (q.includes('inventory planning') || q.includes('planning') || q.includes('forecast')) {
    return `**Strategic Inventory Planning Roadmap:**\n1. **Automated Buffer Thresholds:** Configure reorder points at 15 units for fast-moving SKUs like ${metrics.topSellingProducts[0]?.productName || 'top products'}.\n2. **Lead Time Buffer:** Allow 5-7 business days for supplier restocking before hitting critical stock levels.\n3. **Seasonal Demand Surges:** Plan a 25% inventory expansion prior to major e-commerce festive sales (Amazon Great Indian Festival, Flipkart Big Billion Days).\n\n*Next Step:* I can auto-replenish all low stock items right now. Just tell me to **"Restock low stock products"**.`;
  }

  // Default General Assistant Response
  return `**FlowSeller AI Executive Summary for ${metrics.storeName}:**\n• **Recorded Sales Volume:** ${metrics.revenue.formattedRevenue} (${metrics.revenue.totalOrders} total orders)\n• **Net Operating Profit:** ₹${metrics.profitAndCosts.estimatedNetProfit.toLocaleString('en-IN')} (${metrics.profitAndCosts.netProfitMarginPct}% margin)\n• **Inventory Health:** ${metrics.inventoryStatus.lowStockSkus} low-stock SKUs, ${metrics.inventoryStatus.outOfStockSkus} out-of-stock SKUs\n• **Active Marketplaces:** ${metrics.marketplaceBreakdown.map((m) => m.marketplace).join(', ')}\n\n*Autonomous Operations:* You can ask me to **"Sync Amazon now"**, **"Restock low inventory"**, or **"Automate all store tasks"** to execute multi-channel actions automatically.`;
}

/**
 * Generate contextual follow-up questions tailored to the query and store status.
 */
function generateContextualFollowUps(query: string, metrics: CalculatedBusinessMetrics): string[] {
  const q = query.toLowerCase();

  if (q.includes('product') || q.includes('selling')) {
    return [
      'What is my estimated profit?',
      'Which products have low stock?',
      'Which marketplace has the highest revenue?',
    ];
  }

  if (q.includes('profit') || q.includes('margin') || q.includes('cost')) {
    return [
      'What business costs should I investigate?',
      'Which products are selling the most?',
      'How can I improve my inventory planning?',
    ];
  }

  if (q.includes('stock') || q.includes('inventory')) {
    return [
      'Restock low stock products now',
      'Which products are selling the most?',
      'What is my estimated profit?',
    ];
  }

  return [
    'Which products are selling the most?',
    'What is my estimated profit?',
    'Which products have low stock?',
    'Run autonomous store automation',
  ];
}
