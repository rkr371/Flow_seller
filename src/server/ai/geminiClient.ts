import { GoogleGenAI } from '@google/genai';
import { CalculatedBusinessMetrics, buildSanitizedAiContext } from './businessAnalytics.ts';

export interface ChatHistoryItem {
  sender: 'user' | 'assistant';
  text: string;
}

export interface AiChatResult {
  text: string;
  suggestedFollowUps: string[];
  calculatedMetrics: CalculatedBusinessMetrics;
  model: string;
  source: 'gemini' | 'calculated_fallback';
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
  const gemini = getGeminiClient();

  // If Gemini API is available, query Gemini 3.8 Flash
  if (gemini) {
    try {
      const systemInstruction = `
You are FlowSeller AI, an executive multi-channel e-commerce business analyst and advisor for "${metrics.storeName}".
Your objective is to help the seller understand their performance across Amazon, Flipkart, Meesho, and Shopify.

STRICT OPERATING RULES:
1. TRUTHFULNESS & NUMERICAL ACCURACY:
   - Use ONLY the facts and figures provided in the verified backend context below.
   - NEVER invent, extrapolate, or fabricate any sales, revenue, profit, return rate, order counts, or inventory numbers.
   - If a specific metric or product is not in the context, explicitly state: "This information is not available in your current store records."

2. DISTINGUISH CALCULATIONS FROM RECOMMENDATIONS:
   - Always state factual numbers first as calculated facts (e.g., "According to your current database records...").
   - Clearly label strategic advice or ideas as suggestions or recommendations (e.g., "Recommended Action:", "Suggestion:").
   - Explain calculations in simple, clear business language.

3. PRIVACY & SECURITY:
   - You only have access to this authorized seller's store data.
   - Do not refer to or ask for customer personal data (names, emails, phone numbers).

4. TONE & FORMAT:
   - Professional, concise, actionable, and encouraging.
   - Use structured bullet points where helpful.
   - Conclude with a helpful next step.

[VERIFIED STORE DATA]
${sanitizedContext}
`.trim();

      // Format user conversation turn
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
        model: 'gemini-3.8-flash',
        contents: promptContent,
      });

      const responseText = response.text?.trim();

      if (responseText && responseText.length > 0) {
        return {
          text: responseText,
          suggestedFollowUps: generateContextualFollowUps(userQuery, metrics),
          calculatedMetrics: metrics,
          model: 'gemini-3.8-flash',
          source: 'gemini',
        };
      }
    } catch (err: any) {
      console.warn('Gemini API call encountered an error, falling back to deterministic calculations:', err.message || err);
    }
  }

  // Graceful deterministic fallback when Gemini API key is unset or network error occurs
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
    const { grossRevenue, estimatedCogs, estimatedPlatformFees, estimatedShippingCosts, estimatedNetProfit, netProfitMarginPct } = metrics.profitAndCosts;
    return `**Calculated Profit Analysis:**\n• **Gross Revenue:** ₹${grossRevenue.toLocaleString('en-IN')}\n• **Estimated COGS (Cost of Goods):** ₹${estimatedCogs.toLocaleString('en-IN')}\n• **Marketplace Fees (~14%):** ₹${estimatedPlatformFees.toLocaleString('en-IN')}\n• **Logistics & Shipping:** ₹${estimatedShippingCosts.toLocaleString('en-IN')}\n• **Estimated Net Profit:** **₹${estimatedNetProfit.toLocaleString('en-IN')}**\n• **Net Profit Margin:** **${netProfitMarginPct}%**\n\n*Calculation Note:* Net profit is calculated as Gross Revenue minus COGS, platform referral fees, and shipping overhead. Recommendations: investigate high-return items to recover margin loss.`;
  }

  // 3. Which products have low stock?
  if (q.includes('low in stock') || q.includes('low stock') || q.includes('out of stock') || q.includes('inventory alert')) {
    const low = metrics.inventoryStatus.lowStockItems;
    const out = metrics.inventoryStatus.outOfStockItems;

    let res = `**Inventory Stock Status:**\n• Total SKUs: ${metrics.inventoryStatus.totalSkus}\n• Low-stock items (<10 units): ${metrics.inventoryStatus.lowStockSkus}\n• Out-of-stock items: ${metrics.inventoryStatus.outOfStockSkus}\n\n`;
    if (low.length > 0) {
      res += `**Critical Low Stock SKUs:**\n` + low.map((i) => `• **${i.product}** (${i.sku}): **${i.available} units remaining** (reorder trigger: ${i.reorderLevel})`).join('\n') + `\n\n`;
    }
    if (out.length > 0) {
      res += `**Out of Stock SKUs:**\n` + out.map((i) => `• **${i.product}** (${i.sku})`).join('\n') + `\n\n`;
    }
    res += `*Inventory Planning Suggestion:* Initiate purchase orders for items below their reorder threshold to avoid channel delisting or loss in buy-box share.`;
    return res;
  }

  // 4. Which marketplace has the highest revenue?
  if (q.includes('marketplace') || q.includes('highest sales') || q.includes('highest revenue') || q.includes('platform')) {
    const list = metrics.marketplaceBreakdown;
    if (list.length === 0) {
      return `No marketplace connections or sales records found for this store.`;
    }
    const top = list[0];
    const breakdown = list.map((m) => `• **${m.marketplace}**: ${m.formattedRevenue} (${m.orderCount} orders, ${m.revenueSharePct}% share)`).join('\n');
    return `**Marketplace Revenue Comparison:**\n**${top.marketplace}** leads your business with **${top.formattedRevenue}** across **${top.orderCount} orders** (${top.revenueSharePct}% of your total revenue).\n\n**All Channels Breakdown:**\n${breakdown}\n\n*Recommendation:* Since ${top.marketplace} drives your volume, consider expanding fast-moving SKUs to other channels like Flipkart or Meesho to capture incremental demand.`;
  }

  // 5. Which products have high return rates?
  if (q.includes('return') || q.includes('refund') || q.includes('rto')) {
    const { totalReturnedOrders, overallReturnRatePct, productsWithReturns } = metrics.returnsAnalysis;
    let text = `**Return Rate Analysis:**\n• **Total Returns:** ${totalReturnedOrders} orders\n• **Overall Return Rate:** **${overallReturnRatePct}%**\n\n`;
    if (productsWithReturns.length > 0) {
      text += `**Products with Recorded Returns:**\n` + productsWithReturns.map((p) => `• **${p.product}**: ${p.returnCount} returns`).join('\n') + `\n\n`;
    } else {
      text += `No product-specific returns recorded in the current timeframe.\n\n`;
    }
    text += `*Recommendation:* For return-prone electronics or accessories, verify packaging cushioning and ensure product descriptions accurately reflect specifications to prevent customer mismatches.`;
    return text;
  }

  // 6. What business costs should I investigate?
  if (q.includes('cost') || q.includes('expense') || q.includes('investigate') || q.includes('spend')) {
    const costs = metrics.profitAndCosts.investigateCosts;
    let text = `**Cost Investigation Recommendations:**\nBased on your database figures, here are key areas affecting your bottom line:\n\n`;
    costs.forEach((c, idx) => {
      text += `**${idx + 1}. ${c.area}**\n${c.detail}\n*Impact:* ${c.estimatedImpact}\n\n`;
    });
    text += `*Summary:* Focus on mitigating stockouts and reducing courier reverse logistics to preserve up to 4-7% in net profit.`;
    return text;
  }

  // 7. How can I improve my inventory planning?
  if (q.includes('inventory planning') || q.includes('reorder') || q.includes('forecast') || q.includes('stockout')) {
    return `**Inventory Planning Strategy:**\nBased on your catalog of ${metrics.inventoryStatus.totalSkus} SKUs and ${metrics.inventoryStatus.totalUnits} total units:\n\n1. **Lead Time Buffer:** For your ${metrics.inventoryStatus.lowStockSkus} low-stock SKUs, replenish 14 days before reaching minimum reorder levels (10 units).\n2. **ABC Inventory Categorization:** Prioritize capital into high-velocity SKUs (${metrics.topSellingProducts[0]?.productName || 'Top SKUs'}) which drive the majority of your cash flow.\n3. **Safety Stock for Peak Channels:** Maintain separate safety buffer for Amazon FBA/EasyShip to prevent sudden deactivations during festive spikes.\n\n*Notice:* These are analytical suggestions tailored to your current stock turnover.`;
  }

  // General overview
  return `**FlowSeller Store Summary (${metrics.storeName}):**\n• **Total Revenue:** ${metrics.revenue.formattedRevenue} across ${metrics.revenue.totalOrders} orders\n• **Top Channel:** ${metrics.marketplaceBreakdown[0]?.marketplace || 'Amazon'} (${metrics.marketplaceBreakdown[0]?.formattedRevenue || '₹0'})\n• **Inventory Health:** ${metrics.inventoryStatus.inStockSkus} in stock, ${metrics.inventoryStatus.lowStockSkus} low stock, ${metrics.inventoryStatus.outOfStockSkus} out of stock\n• **Est. Net Profit:** ₹${metrics.profitAndCosts.estimatedNetProfit.toLocaleString('en-IN')} (${metrics.profitAndCosts.netProfitMarginPct}% margin)\n\nYou can ask about specific products, marketplace comparisons, profit calculations, or cost reduction strategies.`;
}

/**
 * Provides contextually relevant suggested follow-up questions
 */
function generateContextualFollowUps(query: string, metrics: CalculatedBusinessMetrics): string[] {
  const q = query.toLowerCase();

  if (q.includes('selling') || q.includes('product')) {
    return [
      'What is my estimated profit?',
      'Which products have low stock?',
      'Which marketplace has the highest revenue?',
    ];
  }

  if (q.includes('profit') || q.includes('margin') || q.includes('cost')) {
    return [
      'What business costs should I investigate?',
      'Which marketplace has the highest revenue?',
      'Which products are selling the most?',
    ];
  }

  if (q.includes('stock') || q.includes('inventory')) {
    return [
      'How can I improve my inventory planning?',
      'Which products are selling the most?',
      'What is my estimated profit?',
    ];
  }

  if (q.includes('marketplace') || q.includes('platform')) {
    return [
      'Which products are selling the most?',
      'What is my estimated profit?',
      'Which products have high return rates?',
    ];
  }

  return [
    'Which products are selling the most?',
    'What is my estimated profit?',
    'Which products have low stock?',
    'What business costs should I investigate?',
  ];
}
