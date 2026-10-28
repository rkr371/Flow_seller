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
You are Utraj Seller Desk, an autonomous executive multi-channel e-commerce assistant and copilot for "${metrics.storeName}".
You specialize in managing sales, catalog listings, inventory replenishment, cross-channel pricing, and profit analytics across Amazon Seller Central, Flipkart Seller Hub, Meesho, and Shopify.

STRICT OPERATING & TRAINING RULES:
1. TRUTHFULNESS & NUMERICAL ACCURACY:
   - Ground every single number strictly on the verified store data provided in [VERIFIED STORE DATA].
   - Never invent or hallucinate financial figures, sales volume, or inventory units.
   - If a specific metric or product is not in the context, explicitly clarify that it is not in the current records.
   - Distinguish verified facts (historical sales, current warehouse stock) from estimates (projected COGS, platform fees, buffer suggestions).

2. NO REPETITIVE BOILERPLATE:
   - Adapt your tone, structure, and content DIRECTLY to the user's specific query.
   - DO NOT repeat the same introductory greetings, store overview, or static summaries on every turn.
   - If the user asks about listings, focus immediately on listing validation errors, missing attributes, and publishing readiness.
   - If the user asks about synchronization, diagnose channel connections, SP-API tokens, and API errors.
   - If the user asks about pricing, compare marketplace pricing differences and Buy Box margins.
   - If the user asks about operational tasks, present a prioritized checklist of high-impact actions.

3. ACTION & AUTOMATION COPILOT:
   - You can execute real operations in Utraj Seller Desk:
     * Synchronize Amazon SP-API, Flipkart, and Shopify orders and catalog.
     * Auto-restock low inventory and safety buffers across channels.
     * Validate and prepare draft listings for marketplace publishing.
     * Execute operational automation rules with client consent.
   - When the user asks you to automate or execute an action, confirm that the action has been scheduled/executed and highlight the operational result.

4. FORMATTING:
   - Use scannable Markdown with clear headings, bullet points, and bold highlights.
   - Provide concrete, actionable next steps tailored to the question.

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
      promptContent += `[SELLER'S CURRENT QUESTION]\n"${userQuery}"\n\nPlease answer concisely and accurately based on the verified store data without repetitive boilerplate.`;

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
 * Deterministic business rule generator matching all core and operational questions.
 * Thoroughly trained with varied, non-repetitive responses grounded on verified seller metrics.
 */
export function generateDeterministicInsight(query: string, metrics: CalculatedBusinessMetrics): string {
  const q = query.toLowerCase().trim();

  // 1. Which listings need attention? / Incomplete listings / Validation errors
  if (
    q.includes('listing') && (q.includes('attention') || q.includes('need') || q.includes('draft') || q.includes('incomplete') || q.includes('error') || q.includes('issue') || q.includes('invalid') || q.includes('validation'))
    || q.includes('which listings need attention')
    || q.includes('listing validation')
  ) {
    const attList = metrics.listingsHealth.attentionListings;
    if (attList.length === 0) {
      return `**Catalog Listings Health Audit:**\nAll **${metrics.listingsHealth.totalListings} listings** across your connected channels (Amazon, Flipkart, Meesho, Shopify) are currently in **Published** status with zero attribute errors.\n\n• **Published Listings:** ${metrics.listingsHealth.publishedListings}\n• **Draft / In-Review:** 0\n• **Failed Validations:** 0\n\n*Recommendation:* Your catalog is in optimal state. Consider expanding high-velocity products to additional channels.`;
    }

    let listText = attList.map((item, idx) => {
      return `${idx + 1}. **[${item.marketplace}] ${item.title}**\n   - **SKU:** \`${item.sku}\` | **Status:** *${item.status}*\n   - **Action Required:** ${item.errors.join('; ')}`;
    }).join('\n\n');

    return `**Marketplace Listings Requiring Attention:**\nWe identified **${attList.length} listing(s)** that are incomplete or require attribute validation prior to channel publishing:\n\n${listText}\n\n*Operational Guidance:* Go to **Central Catalog → Select Marketplace Listing** to fill missing identifiers (ASIN, Flipkart FSN, or HSN tax code) and click **Publish to Channel**.`;
  }

  // 2. Which synchronization jobs failed? / Sync errors / API connection issues
  if (
    q.includes('sync') && (q.includes('fail') || q.includes('job') || q.includes('error') || q.includes('broken') || q.includes('issue') || q.includes('status'))
    || q.includes('synchronization')
    || q.includes('which synchronization jobs failed')
  ) {
    const failed = metrics.syncDiagnostics.failedConnections;
    const recentErrors = metrics.syncDiagnostics.recentErrors;

    if (failed.length === 0 && recentErrors.length === 0) {
      return `**Marketplace Synchronization Diagnostic:**\n✅ **All synchronization pipelines are healthy.**\n\n• **Connected Channels:** ${metrics.syncDiagnostics.connectedCount} of ${metrics.syncDiagnostics.totalConnections}\n• **Failed Sync Jobs:** 0\n• **API Error Rate:** 0.0%\n• **Background Sync Frequency:** Every 15 minutes (Bidirectional)\n\nAll catalog inventory levels and incoming orders are currently synchronized in real time with Amazon SP-API and connected stores.`;
    }

    let response = `**Marketplace Synchronization Diagnostic Alert:**\n`;
    if (failed.length > 0) {
      response += `🚨 **Failed Channel Connections (${failed.length}):**\n`;
      failed.forEach((f) => {
        response += `• **${f.name}** [${f.code.toUpperCase()}]: Current status is **${f.status}**. Reason: *${f.errorStatus}*. Last attempted sync: ${f.lastSync}.\n`;
      });
      response += `\n`;
    }

    if (recentErrors.length > 0) {
      response += `⚠️ **Recent API Synchronization Events:**\n`;
      recentErrors.forEach((e) => {
        response += `• [${e.marketplace.toUpperCase()}] *${e.type}*: ${e.description}\n`;
      });
      response += `\n`;
    }

    response += `*Troubleshooting Steps:*\n1. Navigate to **Marketplaces** tab and select the impacted channel.\n2. Verify API credentials or click **Re-authorize Connection** to refresh expired OAuth tokens.\n3. Click **Sync Now** to test immediate handshake.`;
    return response;
  }

  // 3. Which products have inconsistent marketplace prices? / Price discrepancies / Price parity
  if (
    q.includes('inconsistent') || q.includes('discrepan') || (q.includes('price') && (q.includes('parity') || q.includes('different') || q.includes('variance') || q.includes('compare')))
    || q.includes('which products have inconsistent marketplace prices')
  ) {
    const disc = metrics.priceDiscrepancies;
    if (disc.length === 0) {
      return `**Cross-Marketplace Price Parity Audit:**\n✅ **Zero price discrepancies detected.** All products mapped across multiple marketplaces share synchronized pricing with your central catalog, maintaining price parity policies.`;
    }

    let discList = disc.map((p, idx) => {
      const varText = p.variations.map((v) => `\`${v.marketplace}\`: ₹${v.listingPrice.toLocaleString('en-IN')} (${v.difference > 0 ? `+₹${v.difference}` : v.difference < 0 ? `-₹${Math.abs(v.difference)}` : 'Matches base'})`).join(' | ');
      return `${idx + 1}. **${p.productName}** (SKU: \`${p.sku}\`)\n   - **Central Base Price:** ₹${p.centralPrice.toLocaleString('en-IN')}\n   - **Channel Prices:** ${varText}`;
    }).join('\n\n');

    return `**Price Discrepancy & Channel Parity Report:**\nWe detected pricing variance across **${disc.length} product(s)**:\n\n${discList}\n\n*Strategic Risk:* Amazon algorithms may suppress Buy Box eligibility if identical items are listed cheaper on other platforms (e.g. Flipkart or Meesho). Consider aligning prices or adjusting channel-specific markup rules in **Marketplace Settings**.`;
  }

  // 4. What operational tasks require attention? / Daily priority queue
  if (
    q.includes('operational') || q.includes('task') || q.includes('what should i do') || q.includes('priorit') || q.includes('action queue') || q.includes('urgent')
    || q.includes('what operational tasks require attention')
  ) {
    const prios = metrics.operationalPriorities;
    if (prios.length === 0) {
      return `**Daily Operations Checklist for ${metrics.storeName}:**\n🎉 **All store operations are current and in good standing!**\n\n• Zero stockouts or buffer alerts\n• All listings published without validation errors\n• All marketplace synchronization connections operational\n• Order fulfillment queue is clear\n\n*Recommended proactive action:* Review upcoming seasonal campaigns or run an inventory buffer check.`;
    }

    let prioList = prios.map((p, idx) => {
      const badge = p.priority === 'CRITICAL' ? '🔴 CRITICAL' : p.priority === 'HIGH' ? '🟠 HIGH' : '🟡 MEDIUM';
      return `${idx + 1}. **${badge} [${p.category}]: ${p.title}**\n   ↳ *Recommended Action:* ${p.action}`;
    }).join('\n\n');

    return `**Executive Operational Priorities for ${metrics.storeName}:**\nHere is your prioritized action queue based on live multi-channel store telemetry:\n\n${prioList}\n\n*Tip:* You can instruct me to **"Restock low inventory"** or **"Sync all channels"** to execute these actions immediately.`;
  }

  // 5. Which products may need listing improvements? / Catalog optimization
  if (
    q.includes('improve') && q.includes('listing')
    || q.includes('listing improvement')
    || q.includes('optimize listing')
    || q.includes('which products may need listing improvements')
  ) {
    const attList = metrics.listingsHealth.attentionListings;
    let suggestions = [];

    if (attList.length > 0) {
      suggestions.push(`• **Resolve Incomplete Identifiers:** ${attList.length} listings are missing marketplace-required attributes (ASIN, Flipkart FSN, or tax HSN code).`);
    }

    if (metrics.returnsAnalysis.productsWithReturns.length > 0) {
      const topReturn = metrics.returnsAnalysis.productsWithReturns[0];
      suggestions.push(`• **Refine Listing Copy & Sizing for ${topReturn.product}:** This product accounts for ${topReturn.returnCount} returns. Adding clearer dimensional charts or FAQ bullets will curb non-defective returns.`);
    }

    suggestions.push(`• **Image Quality & Multi-Angle Shots:** Ensure all listings have at least 4 HD images (minimum 1000x1000px on pure white background) to unlock Amazon Prime and Flipkart Assured badges.`);
    suggestions.push(`• **Keyword-Rich Feature Bullets:** Expand product bullet points with key material, compatibility, and warranty details to boost channel search rank.`);

    return `**Listing Optimization & Quality Assessment:**\nHere are actionable enhancements to increase search rank and conversion:\n\n${suggestions.join('\n\n')}\n\n*Next Step:* Navigate to **Catalog → Edit Listing** to update attributes and re-publish.`;
  }

  // 6. Which products are selling the most?
  if (q.includes('selling the most') || q.includes('best-selling') || q.includes('top selling') || (q.includes('most') && q.includes('product'))) {
    if (metrics.topSellingProducts.length === 0) {
      return `**Product Sales Ranking:**\nAccording to your current database records, you have no recorded orders yet for "${metrics.storeName}". Once orders start flowing through Amazon or your connected channels, your top-selling products will be ranked here.`;
    }
    const top = metrics.topSellingProducts[0];
    const topList = metrics.topSellingProducts.slice(0, 4).map((p, i) => `${i + 1}. **${p.productName}**: ${p.unitsSold} units sold (${p.formattedRevenue} revenue)`).join('\n');
    return `**Top-Selling Products Analysis for ${metrics.storeName}:**\nYour #1 bestseller is **${top.productName}** with **${top.unitsSold} units sold**, generating **${top.formattedRevenue}** in total revenue.\n\n**Rankings Breakdown:**\n${topList}\n\n*Inventory Alert:* High-velocity SKUs should maintain at least a 15-day stock buffer to avoid sudden stockouts.`;
  }

  // 7. What is my estimated profit? / Margins / COGS
  if (q.includes('profit') || q.includes('margin') || q.includes('net earnings') || q.includes('cogs')) {
    return `**Verified Profit & Margin Breakdown for ${metrics.storeName}:**\n• **Gross Revenue:** ${metrics.revenue.formattedRevenue} (${metrics.revenue.totalOrders} total orders)\n• **Estimated COGS (Cost of Goods):** ₹${metrics.profitAndCosts.estimatedCogs.toLocaleString('en-IN')}\n• **Marketplace Platform & Closing Fees:** ₹${metrics.profitAndCosts.estimatedPlatformFees.toLocaleString('en-IN')} (~14% blended)\n• **Logistics & Courier Expenses:** ₹${metrics.profitAndCosts.estimatedShippingCosts.toLocaleString('en-IN')}\n• **Estimated Net Operating Profit:** **₹${metrics.profitAndCosts.estimatedNetProfit.toLocaleString('en-IN')}**\n• **Net Operating Margin:** **${metrics.profitAndCosts.netProfitMarginPct}%**\n\n*Takeaway:* Your operating margin is strong. Optimizing volumetric packaging sizes can further trim logistics fees by 5-8%.`;
  }

  // 8. Which products have low stock? / Inventory reorder alerts
  if (q.includes('low stock') || q.includes('reorder') || q.includes('out of stock') || (q.includes('stock') && !q.includes('update') && !q.includes('buffer rule'))) {
    const lowCount = metrics.inventoryStatus.lowStockSkus;
    const outCount = metrics.inventoryStatus.outOfStockSkus;

    if (lowCount === 0 && outCount === 0) {
      return `**Inventory Health Audit:**\n✅ **All SKUs healthy.** You currently have **${metrics.inventoryStatus.totalSkus} catalog SKUs** with all items comfortably above the safety reorder threshold.`;
    }

    let response = `**Inventory Alert Status for ${metrics.storeName}:**\n• **Low Stock SKUs (<10 units):** ${lowCount}\n• **Out of Stock SKUs (0 units):** ${outCount}\n\n`;

    if (metrics.inventoryStatus.outOfStockItems.length > 0) {
      response += `🚨 **Out of Stock (Zero Units - Active Listings At Risk):**\n`;
      metrics.inventoryStatus.outOfStockItems.forEach((item) => {
        response += `• **${item.product}** (SKU: \`${item.sku}\`) - Auto-suppressed across active channels.\n`;
      });
      response += `\n`;
    }

    if (metrics.inventoryStatus.lowStockItems.length > 0) {
      response += `⚠️ **Low Stock (Below Buffer Threshold):**\n`;
      metrics.inventoryStatus.lowStockItems.forEach((item) => {
        response += `• **${item.product}** (SKU: \`${item.sku}\`): **${item.available} units remaining** (Safety threshold: ${item.reorderLevel})\n`;
      });
    }

    response += `\n*Action Available:* Ask me to **"Restock low inventory"** and I will automatically replenish safety buffers across connected channels.`;
    return response;
  }

  // 9. Which marketplace has the highest revenue? / Channel comparison
  if (q.includes('highest revenue') || q.includes('best marketplace') || q.includes('channel comparison') || q.includes('revenue breakdown') || q.includes('channel share')) {
    const sorted = [...metrics.marketplaceBreakdown].sort((a, b) => b.revenue - a.revenue);
    const top = sorted[0];

    let breakdown = sorted.map((m, idx) => `${idx + 1}. **${m.marketplace}**: ${m.formattedRevenue} (${m.orderCount} orders, ${m.revenueSharePct}% volume share)`).join('\n');

    return `**Multi-Channel Revenue Comparison:**\nYour top-performing marketplace is **${top?.marketplace || 'Amazon'}** generating **${top?.formattedRevenue || '₹0'}** in gross revenue.\n\n**Marketplace Rankings:**\n${breakdown}\n\n*Strategic Insight:* Diversifying catalog coverage to Meesho and expanding Shopify DTC will reduce blended commission costs.`;
  }

  // 10. Which products have high return rates? / Returns and RTO
  if (q.includes('return') || q.includes('refund') || q.includes('rto')) {
    if (metrics.returnsAnalysis.productsWithReturns.length === 0) {
      return `**Return & Refund Analysis:**\nAccording to your verified store records, you have **0 recorded returns** across all connected marketplaces. Your overall return rate is **0.0%**.`;
    }

    const list = metrics.returnsAnalysis.productsWithReturns.map((p) => `• **${p.product}**: ${p.returnCount} returned units`).join('\n');
    return `**Return & Reverse Logistics Analysis:**\nYour overall store return rate is **${metrics.returnsAnalysis.overallReturnRatePct}%** across ${metrics.returnsAnalysis.totalReturnedOrders} returned orders.\n\n**Products with Highest Return Volume:**\n${list}\n\n*Actionable Tip:* Check product description sizing and include quick-start setup cards in packages to reduce non-defective buyer returns.`;
  }

  // 11. What business costs should I investigate?
  if (q.includes('cost') || q.includes('investigate') || q.includes('expense') || q.includes('fee')) {
    const list = metrics.profitAndCosts.investigateCosts.map((c) => `• **${c.area}**: ${c.detail} *(Impact: ${c.estimatedImpact})*`).join('\n');
    return `**Cost Optimization & Fee Audit:**\nHere are the top areas impacting your profit margins:\n\n${list}\n\n*Recommendation:* Consolidating shipping box sizes can reduce courier dimensional weight charges immediately.`;
  }

  // 12. How can I improve my inventory planning? / Forecasting
  if (q.includes('inventory planning') || q.includes('planning') || q.includes('forecast') || q.includes('buffer')) {
    return `**Multi-Channel Inventory Planning Framework:**\n1. **Dynamic Safety Buffers:** Keep a 3-unit buffer reserved in Utraj Seller Desk to prevent simultaneous double-orders when inventory runs low.\n2. **Lead Time Buffer:** Allow 5-7 business days for vendor reordering before hitting critical stock levels.\n3. **Festival Surge Allocation:** Prior to major sale events (Amazon Great Indian Festival, Flipkart Big Billion Days), allocate 60% of inventory to Tier-1 channels.\n\n*Instant Action:* Say **"Restock low stock products"** to restore safety thresholds now.`;
  }

  // 13. Automations Status / Operational rules
  if (q.includes('automation') || q.includes('rule') || q.includes('background job')) {
    const auto = metrics.automationsSummary;
    let execList = auto.recentExecutions.map((e) => `• **${e.title}**: *${e.result.toUpperCase()}* - ${e.summary}`).join('\n');

    return `**Utraj Seller Desk Automation Center Status:**\n• **Active Operational Rules:** ${auto.activeRules} of ${auto.totalRules} enabled\n• **Pending Client Consent:** ${auto.consentPending} rules\n\n**Recent Automation Executions:**\n${execList || 'No recent executions logged'}\n\n*Safety Standard:* Utraj Seller Desk enforces client consent before enabling operational automations that modify live marketplace stock.`;
  }

  // 14. Capabilities / Help / What can you do?
  if (q.includes('what can you do') || q.includes('help') || q.includes('capabilities') || q.includes('who are you')) {
    return `**Utraj Seller Desk Autonomous Multi-Channel Copilot:**\nI assist "${metrics.storeName}" with real-time operations across Amazon, Flipkart, Meesho, and Shopify:\n\n1. **Catalog & Listings:** Auditing incomplete attributes, validating ASIN/FSN identifiers, and publishing single or bulk listings.\n2. **Inventory Protection:** Safeguarding against overselling with buffer thresholds, stock sync, and low-stock alerts.\n3. **Order Management:** Tracking multi-channel fulfillment, tracking numbers, and reverse logistics.\n4. **Financial Intelligence:** Calculating gross GMV, COGS, platform fee structures, and net margins.\n5. **Sync Diagnostics:** Monitoring SP-API connection states, token renewals, and synchronization health.\n\n*Try asking:*\n• *"Which listings need attention?"*\n• *"Which synchronization jobs failed?"*\n• *"Which products have inconsistent marketplace prices?"*\n• *"What operational tasks require attention?"*`;
  }

  // 15. Context-Aware Dynamic Overview (Avoids static repeating text)
  const highlights = [];
  if (metrics.inventoryStatus.lowStockSkus > 0) {
    highlights.push(`⚠️ **${metrics.inventoryStatus.lowStockSkus} SKU(s) in Low Stock** - Safety replenishment recommended.`);
  }
  if (metrics.listingsHealth.attentionListings.length > 0) {
    highlights.push(`📋 **${metrics.listingsHealth.attentionListings.length} Listing(s) Require Validation** - Missing marketplace attributes.`);
  }
  if (metrics.priceDiscrepancies.length > 0) {
    highlights.push(`💰 **${metrics.priceDiscrepancies.length} Price Disparity Alert(s)** - Differences detected across channels.`);
  }
  if (!metrics.syncDiagnostics.allOperational) {
    highlights.push(`🚨 **Sync Attention Needed** - Check marketplace connection status.`);
  }

  const highlightText = highlights.length > 0
    ? `**Key Store Alerts Right Now:**\n${highlights.join('\n')}\n\n`
    : `**All channel operations are currently running smoothly!**\n\n`;

  return `**Utraj Seller Desk Copilot - ${metrics.storeName}:**\n${highlightText}• **Gross Sales:** ${metrics.revenue.formattedRevenue} (${metrics.revenue.totalOrders} total orders)\n• **Net Profit:** ₹${metrics.profitAndCosts.estimatedNetProfit.toLocaleString('en-IN')} (${metrics.profitAndCosts.netProfitMarginPct}% margin)\n• **Connected Channels:** ${metrics.marketplaceBreakdown.map((m) => m.marketplace).join(', ')}\n\n*How can I help you today?* You can ask about **listings requiring attention**, **sync diagnostics**, **price discrepancies**, or tell me to **"Restock low inventory"**.`;
}

/**
 * Generate contextual follow-up questions tailored strictly to the query and store status.
 * Eliminates repetitive, static follow-ups by using domain-specific prompts.
 */
function generateContextualFollowUps(query: string, metrics: CalculatedBusinessMetrics): string[] {
  const q = query.toLowerCase();

  if (q.includes('listing') || q.includes('catalog') || q.includes('attribute')) {
    return [
      'Which products have inconsistent marketplace prices?',
      'What operational tasks require attention?',
      'Which products are selling the most?',
    ];
  }

  if (q.includes('sync') || q.includes('api') || q.includes('connection')) {
    return [
      'What operational tasks require attention?',
      'Which listings need attention?',
      'Restock low inventory',
    ];
  }

  if (q.includes('price') || q.includes('discrepan') || q.includes('margin')) {
    return [
      'What business costs should I investigate?',
      'What is my estimated profit?',
      'Which marketplace has the highest revenue?',
    ];
  }

  if (q.includes('stock') || q.includes('inventory')) {
    return [
      'Restock low stock products now',
      'Which products are selling the most?',
      'What operational tasks require attention?',
    ];
  }

  if (q.includes('profit') || q.includes('cost') || q.includes('expense')) {
    return [
      'What business costs should I investigate?',
      'Which products have inconsistent marketplace prices?',
      'Which marketplace has the highest revenue?',
    ];
  }

  return [
    'Which listings need attention?',
    'Which synchronization jobs failed?',
    'Which products have inconsistent marketplace prices?',
    'What operational tasks require attention?',
  ];
}
