import { DbProduct, DbInventoryItem, DbOrder, DbSellerProfile, DbMarketplaceConnection } from '../storage.ts';

export interface CalculatedBusinessMetrics {
  storeName: string;
  currency: string;
  revenue: {
    totalRevenue: number;
    formattedRevenue: string;
    totalOrders: number;
    averageOrderValue: number;
    deliveredRevenue: number;
    returnedRevenue: number;
  };
  marketplaceBreakdown: Array<{
    marketplace: string;
    orderCount: number;
    revenue: number;
    formattedRevenue: string;
    returns: number;
    revenueSharePct: number;
  }>;
  topSellingProducts: Array<{
    productName: string;
    unitsSold: number;
    revenue: number;
    formattedRevenue: string;
  }>;
  inventoryStatus: {
    totalSkus: number;
    totalUnits: number;
    inStockSkus: number;
    lowStockSkus: number;
    outOfStockSkus: number;
    lowStockItems: Array<{
      product: string;
      sku: string;
      available: number;
      reorderLevel: number;
    }>;
    outOfStockItems: Array<{
      product: string;
      sku: string;
    }>;
  };
  returnsAnalysis: {
    totalReturnedOrders: number;
    overallReturnRatePct: number;
    productsWithReturns: Array<{
      product: string;
      returnCount: number;
    }>;
  };
  profitAndCosts: {
    grossRevenue: number;
    estimatedCogs: number; // Cost of goods sold
    estimatedPlatformFees: number; // Marketplace commissions
    estimatedShippingCosts: number;
    estimatedNetProfit: number;
    netProfitMarginPct: number;
    investigateCosts: Array<{
      area: string;
      detail: string;
      estimatedImpact: string;
    }>;
  };
}

/**
 * Deterministically calculate business figures on the backend.
 * Never relies on language models to do mental math or financial accounting.
 */
export function calculateBusinessMetrics(
  profile: DbSellerProfile | null,
  products: DbProduct[],
  inventory: DbInventoryItem[],
  orders: DbOrder[],
  connections: DbMarketplaceConnection[]
): CalculatedBusinessMetrics {
  const storeName = profile?.storeName || 'FlowSeller Store';
  const currency = profile?.currency || 'INR (₹)';

  // 1. Revenue & Orders calculation
  let totalRevenue = 0;
  let deliveredRevenue = 0;
  let returnedRevenue = 0;
  let totalUnitsOrdered = 0;

  const productUnitsMap = new Map<string, { units: number; revenue: number }>();
  const productReturnsMap = new Map<string, number>();
  const marketplaceOrdersMap = new Map<string, { count: number; revenue: number; returns: number }>();

  // Initialize known marketplaces
  ['Amazon', 'Flipkart', 'Meesho', 'Shopify'].forEach((m) => {
    marketplaceOrdersMap.set(m, { count: 0, revenue: 0, returns: 0 });
  });

  orders.forEach((ord) => {
    const amt = ord.numericAmount || 0;
    const qty = ord.quantity || 1;
    totalRevenue += amt;
    totalUnitsOrdered += qty;

    if (ord.status === 'Delivered') {
      deliveredRevenue += amt;
    } else if (ord.status === 'Returned') {
      returnedRevenue += amt;
      productReturnsMap.set(ord.product, (productReturnsMap.get(ord.product) || 0) + 1);
    }

    // Product breakdown
    const existingProd = productUnitsMap.get(ord.product) || { units: 0, revenue: 0 };
    existingProd.units += qty;
    existingProd.revenue += amt;
    productUnitsMap.set(ord.product, existingProd);

    // Marketplace breakdown
    const mkt = ord.marketplace || 'Other';
    const mktData = marketplaceOrdersMap.get(mkt) || { count: 0, revenue: 0, returns: 0 };
    mktData.count += 1;
    mktData.revenue += amt;
    if (ord.status === 'Returned') {
      mktData.returns += 1;
    }
    marketplaceOrdersMap.set(mkt, mktData);
  });

  const averageOrderValue = orders.length > 0 ? Math.round(totalRevenue / orders.length) : 0;

  // Top selling products sorted descending
  const topSellingProducts = Array.from(productUnitsMap.entries())
    .map(([productName, data]) => ({
      productName,
      unitsSold: data.units,
      revenue: data.revenue,
      formattedRevenue: `₹${data.revenue.toLocaleString('en-IN')}`,
    }))
    .sort((a, b) => b.unitsSold - a.unitsSold);

  // Marketplace breakdown sorted descending by revenue
  const marketplaceBreakdown = Array.from(marketplaceOrdersMap.entries())
    .map(([marketplace, data]) => ({
      marketplace,
      orderCount: data.count,
      revenue: data.revenue,
      formattedRevenue: `₹${data.revenue.toLocaleString('en-IN')}`,
      returns: data.returns,
      revenueSharePct: totalRevenue > 0 ? Number(((data.revenue / totalRevenue) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 2. Inventory calculations
  let totalUnits = 0;
  let inStockSkus = 0;
  let lowStockSkus = 0;
  let outOfStockSkus = 0;
  const lowStockItems: Array<{ product: string; sku: string; available: number; reorderLevel: number }> = [];
  const outOfStockItems: Array<{ product: string; sku: string }> = [];

  inventory.forEach((item) => {
    totalUnits += item.totalStock || 0;
    const avail = item.available !== undefined ? item.available : item.totalStock;
    const reorder = item.reorderLevel || 10;

    if (avail <= 0 || item.status === 'Out of Stock') {
      outOfStockSkus += 1;
      outOfStockItems.push({ product: item.product, sku: item.sku });
    } else if (avail < 10 || item.status === 'Low Stock') {
      lowStockSkus += 1;
      lowStockItems.push({ product: item.product, sku: item.sku, available: avail, reorderLevel: reorder });
    } else {
      inStockSkus += 1;
    }
  });

  // 3. Returns analysis
  const totalReturnedOrders = orders.filter((o) => o.status === 'Returned').length;
  const overallReturnRatePct = orders.length > 0
    ? Number(((totalReturnedOrders / orders.length) * 100).toFixed(1))
    : 0;

  const productsWithReturns = Array.from(productReturnsMap.entries())
    .map(([product, returnCount]) => ({ product, returnCount }))
    .sort((a, b) => b.returnCount - a.returnCount);

  // 4. Profit & Cost calculations
  // Product Cost Price mapping
  const costMap = new Map<string, number>();
  products.forEach((p) => {
    const cost = p.numericCostPrice || (p.numericPrice ? Math.round(p.numericPrice * 0.45) : 0);
    costMap.set(p.name, cost);
  });

  let estimatedCogs = 0;
  orders.forEach((ord) => {
    const unitCost = costMap.get(ord.product) || Math.round((ord.numericAmount || 0) * 0.45);
    estimatedCogs += unitCost * (ord.quantity || 1);
  });

  // Estimated platform commission & payment gateway fees (~14% average across Indian marketplaces)
  const estimatedPlatformFees = Math.round(totalRevenue * 0.14);
  // Estimated logistics/shipping cost (~₹70 per shipped order)
  const estimatedShippingCosts = Math.round(orders.length * 75);

  const estimatedTotalExpenses = estimatedCogs + estimatedPlatformFees + estimatedShippingCosts;
  const estimatedNetProfit = Math.max(0, totalRevenue - estimatedTotalExpenses);
  const netProfitMarginPct = totalRevenue > 0
    ? Number(((estimatedNetProfit / totalRevenue) * 100).toFixed(1))
    : 0;

  // Specific cost investigation alerts
  const investigateCosts: Array<{ area: string; detail: string; estimatedImpact: string }> = [];

  if (overallReturnRatePct > 5) {
    investigateCosts.push({
      area: 'Customer Return Deductions & Reverse Logistics',
      detail: `${totalReturnedOrders} returned orders are causing 2-way courier charges and unsellable packaging costs.`,
      estimatedImpact: `~₹${(totalReturnedOrders * 180).toLocaleString('en-IN')} in reverse fees`,
    });
  }

  if (outOfStockSkus > 0) {
    investigateCosts.push({
      area: 'Stockout Opportunity Loss',
      detail: `${outOfStockSkus} SKUs are currently out of stock, leading to lost daily sales velocity and search ranking dips.`,
      estimatedImpact: `Estimated ₹3,500 - ₹7,000 lost weekly revenue`,
    });
  }

  if (estimatedPlatformFees > 0) {
    investigateCosts.push({
      area: 'Marketplace Referral & Commission Disparity',
      detail: `Shopify has negligible percentage commission (~2%) compared to Amazon/Flipkart (~12-18%). Routing repeat buyers to DTC can cut fees.`,
      estimatedImpact: `Up to ₹${Math.round(totalRevenue * 0.08).toLocaleString('en-IN')} potential savings`,
    });
  }

  return {
    storeName,
    currency,
    revenue: {
      totalRevenue,
      formattedRevenue: `₹${totalRevenue.toLocaleString('en-IN')}`,
      totalOrders: orders.length,
      averageOrderValue,
      deliveredRevenue,
      returnedRevenue,
    },
    marketplaceBreakdown,
    topSellingProducts,
    inventoryStatus: {
      totalSkus: inventory.length,
      totalUnits,
      inStockSkus,
      lowStockSkus,
      outOfStockSkus,
      lowStockItems,
      outOfStockItems,
    },
    returnsAnalysis: {
      totalReturnedOrders,
      overallReturnRatePct,
      productsWithReturns,
    },
    profitAndCosts: {
      grossRevenue: totalRevenue,
      estimatedCogs,
      estimatedPlatformFees,
      estimatedShippingCosts,
      estimatedNetProfit,
      netProfitMarginPct,
      investigateCosts,
    },
  };
}

/**
 * Builds a strict, privacy-sanitized prompt context for Gemini.
 * NO customer names, NO phone numbers, NO customer emails, NO shipping addresses are passed.
 */
export function buildSanitizedAiContext(metrics: CalculatedBusinessMetrics): string {
  const topProductsSummary = metrics.topSellingProducts.slice(0, 5)
    .map((p, idx) => `${idx + 1}. ${p.productName}: ${p.unitsSold} units sold, total revenue ${p.formattedRevenue}`)
    .join('\n');

  const marketplaceSummary = metrics.marketplaceBreakdown
    .map((m) => `• ${m.marketplace}: ${m.formattedRevenue} (${m.orderCount} orders, ${m.revenueSharePct}% share, ${m.returns} returns)`)
    .join('\n');

  const lowStockSummary = metrics.inventoryStatus.lowStockItems.length > 0
    ? metrics.inventoryStatus.lowStockItems.map((i) => `• ${i.product} (SKU: ${i.sku}): ${i.available} units left (reorder threshold: ${i.reorderLevel})`).join('\n')
    : 'None (all active products have >= 10 units)';

  const outOfStockSummary = metrics.inventoryStatus.outOfStockItems.length > 0
    ? metrics.inventoryStatus.outOfStockItems.map((i) => `• ${i.product} (SKU: ${i.sku})`).join('\n')
    : 'None (no SKUs at 0 stock)';

  const returnsSummary = metrics.returnsAnalysis.productsWithReturns.length > 0
    ? metrics.returnsAnalysis.productsWithReturns.map((r) => `• ${r.product}: ${r.returnCount} returns`).join('\n')
    : 'No recorded product returns';

  const costsSummary = metrics.profitAndCosts.investigateCosts
    .map((c) => `• ${c.area}: ${c.detail} [Impact: ${c.estimatedImpact}]`)
    .join('\n');

  return `
[STORE PROFILE]
Store Name: ${metrics.storeName}
Currency: ${metrics.currency}

[VERIFIED FINANCIAL & SALES TOTALS (CALCULATED BY BACKEND)]
- Gross Total Revenue: ${metrics.revenue.formattedRevenue}
- Total Orders Count: ${metrics.revenue.totalOrders}
- Average Order Value (AOV): ₹${metrics.revenue.averageOrderValue.toLocaleString('en-IN')}
- Estimated Cost of Goods (COGS): ₹${metrics.profitAndCosts.estimatedCogs.toLocaleString('en-IN')}
- Estimated Marketplace Commission & Fees: ₹${metrics.profitAndCosts.estimatedPlatformFees.toLocaleString('en-IN')}
- Estimated Logistics & Packaging Expenses: ₹${metrics.profitAndCosts.estimatedShippingCosts.toLocaleString('en-IN')}
- Estimated Net Profit: ₹${metrics.profitAndCosts.estimatedNetProfit.toLocaleString('en-IN')}
- Estimated Net Profit Margin: ${metrics.profitAndCosts.netProfitMarginPct}%

[MARKETPLACE PERFORMANCE BREAKDOWN]
${marketplaceSummary}

[TOP-SELLING PRODUCTS]
${topProductsSummary || 'No orders recorded yet'}

[INVENTORY & STOCK STATUS]
- Total Catalog SKUs: ${metrics.inventoryStatus.totalSkus}
- In-Stock SKUs: ${metrics.inventoryStatus.inStockSkus}
- Low-Stock SKUs (<10 units): ${metrics.inventoryStatus.lowStockSkus}
- Out-of-Stock SKUs (0 units): ${metrics.inventoryStatus.outOfStockSkus}
Low Stock List:
${lowStockSummary}
Out of Stock List:
${outOfStockSummary}

[RETURNS & RETURN RATES]
- Total Returned Orders: ${metrics.returnsAnalysis.totalReturnedOrders}
- Overall Return Rate: ${metrics.returnsAnalysis.overallReturnRatePct}%
Products with Returns:
${returnsSummary}

[BUSINESS COSTS TO INVESTIGATE]
${costsSummary}
`.trim();
}
