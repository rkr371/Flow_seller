import { initialOrders, initialProducts, initialInventory } from '../data/mockData';

/**
 * AI Assistant Service (Modular Architecture)
 * 
 * Currently uses intelligent contextual heuristics over the local mock store data.
 * When ready to integrate Gemini or an external AI API, replace or augment
 * the mock generator in this service without changing UI components.
 */

export interface AiResponseResult {
  text: string;
  suggestedFollowUps?: string[];
}

export async function generateAssistantResponse(
  userQuery: string
): Promise<AiResponseResult> {
  // Simulate natural brief latency (300ms) for realistic UX
  await new Promise((resolve) => setTimeout(resolve, 350));

  const query = userQuery.trim().toLowerCase();

  // 1. Which product is selling the most?
  if (
    query.includes('selling the most') ||
    query.includes('best-selling') ||
    query.includes('top selling') ||
    query.includes('highest-selling') ||
    (query.includes('most') && query.includes('product'))
  ) {
    return {
      text: 'Wireless Earbuds are currently your best-selling product with 52 units sold across your connected channels (generating ₹18,360 in revenue).',
      suggestedFollowUps: [
        'Which marketplace has the highest sales?',
        'Which products are low in stock?',
        'What is my estimated profit?',
      ],
    };
  }

  // 2. Which marketplace/platform has the highest sales?
  if (
    query.includes('marketplace') ||
    query.includes('highest sales') ||
    query.includes('which platform') ||
    query.includes('platform has the highest') ||
    query.includes('channel sales')
  ) {
    return {
      text: 'Amazon currently has the highest sales in the demo dataset with ₹21,450 across 52 orders. Flipkart follows in second place with ₹15,200, Meesho with ₹7,150, and Shopify with ₹4,700.',
      suggestedFollowUps: [
        'Which product is selling the most?',
        'What is my estimated profit?',
        'Why did my sales decrease?',
      ],
    };
  }

  // 3. Which products are low in stock?
  if (
    query.includes('low in stock') ||
    query.includes('low stock') ||
    query.includes('stock level') ||
    query.includes('out of stock') ||
    query.includes('inventory alert')
  ) {
    return {
      text: `You currently have 5 products approaching low-stock levels (below 10 units):

• 10-inch LED Selfie Ring Light — 2 units available
• Fast Charging 65W GaN Charger Adapter — 3 units available
• Aluminum Foldable Laptop Stand — 4 units available
• Ergonomic Optical Mouse (Dual Mode) — 6 units available
• Heavy Duty Phone Desk Stand — 9 units available

Additionally, 2 SKUs are completely Out of Stock: HD 1080p Webcam and Pearl White Earbuds. Consider initiating replenishment to prevent lost sales.`,
      suggestedFollowUps: [
        'Why did my sales decrease?',
        'Which product is selling the most?',
        'How can I reduce my shipping cost?',
      ],
    };
  }

  // 4. How can I reduce my shipping cost?
  if (
    query.includes('reduce') && (query.includes('shipping') || query.includes('logistics') || query.includes('courier') || query.includes('freight'))
  ) {
    return {
      text: `Here are 3 actionable ways to reduce your multi-channel shipping expenses:

1. Optimize Volumetric Packaging: Re-box smaller electronics (Type-C cables, phone stands) into flat mailer envelopes to stay strictly within the 500g volumetric slab.
2. Regional Courier Allocation: Route intra-city and metro orders through surface couriers (Delhivery Surface or Shadowfax) rather than air express when delivery deadlines allow.
3. Bundle Low-Ticket Items: For products under ₹400 on Meesho and Shopify, offer 2-packs or accessory combos to distribute fixed shipping overhead across a higher cart value.`,
      suggestedFollowUps: [
        'What is my estimated profit?',
        'Which marketplace has the highest sales?',
        'Which products are low in stock?',
      ],
    };
  }

  // 5. What is my estimated profit?
  if (
    query.includes('profit') ||
    query.includes('margin') ||
    query.includes('net earnings') ||
    query.includes('revenue vs cost')
  ) {
    return {
      text: 'Your estimated net profit across all connected channels is ₹12,800 on ₹48,500 total sales, resulting in an overall profit margin of 26.4%. Your highest profit volume originates from Amazon, while your highest percentage margin per item is on Shopify (lower platform commission fees).',
      suggestedFollowUps: [
        'How can I reduce my shipping cost?',
        'Which product is selling the most?',
        'Why did my sales decrease?',
      ],
    };
  }

  // 6. Why did my sales decrease?
  if (
    query.includes('decrease') ||
    query.includes('drop') ||
    query.includes('sales down') ||
    query.includes('decline') ||
    query.includes('sales fell')
  ) {
    return {
      text: `Based on your recent channel metrics:

1. Stockout Impact: The HD 1080p Webcam and Pearl White Earbuds reached 0 inventory, causing an estimated ₹3,500 in lost revenue over the past 48 hours.
2. Mid-week Demand Cycle: Wednesday recorded lower sales (₹4,800 vs ₹6,400 Tuesday) before picking up toward the weekend peak (Saturday ₹9,300).
3. Return Deductions: 8 customer returns occurred this week (3 on Amazon, 2 on Flipkart, 2 on Meesho, 1 on Shopify).`,
      suggestedFollowUps: [
        'Which products are low in stock?',
        'Which product is selling the most?',
        'What is my estimated profit?',
      ],
    };
  }

  // 7. Orders query
  if (query.includes('orders') || query.includes('pending') || query.includes('dispatch')) {
    return {
      text: 'You have 126 total orders this week across connected marketplaces: 52 from Amazon, 41 from Flipkart, 22 from Meesho, and 11 from Shopify. 18 orders are currently in Pending status awaiting packaging and carrier allocation.',
      suggestedFollowUps: [
        'Which marketplace has the highest sales?',
        'What is my estimated profit?',
        'Which products are low in stock?',
      ],
    };
  }

  // Default Fallback
  return {
    text: `I have analyzed your connected channels (Amazon, Flipkart, Meesho, Shopify). 

You can ask me questions about your sales, product performance, low-stock warnings, shipping optimization, or estimated profits. Try one of the suggested prompts below!`,
    suggestedFollowUps: [
      'Which product is selling the most?',
      'Which marketplace has the highest sales?',
      'Which products are low in stock?',
      'How can I reduce my shipping cost?',
      'What is my estimated profit?',
      'Why did my sales decrease?',
    ],
  };
}
