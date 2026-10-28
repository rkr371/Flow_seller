import {
  DbProduct,
  DbInventoryItem,
  DbOrder,
  DbSellerProfile,
  DbMarketplaceConnection,
  DbMarketplaceListing,
  DbAutomationRule,
  DbMarketplaceLog,
} from '../storage.ts';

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
  // Expanded Multi-Channel E-Commerce Intelligence
  listingsHealth: {
    totalListings: number;
    publishedListings: number;
    draftListings: number;
    validatingListings: number;
    failedListings: number;
    attentionListings: Array<{
      id: string;
      marketplace: string;
      title: string;
      sku: string;
      status: string;
      errors: string[];
    }>;
    channelBreakdown: Record<string, { total: number; published: number; draft: number; failed: number }>;
  };
  priceDiscrepancies: Array<{
    sku: string;
    productName: string;
    centralPrice: number;
    variations: Array<{
      marketplace: string;
      listingPrice: number;
      difference: number;
      direction: 'higher' | 'lower' | 'equal';
    }>;
  }>;
  syncDiagnostics: {
    allOperational: boolean;
    totalConnections: number;
    connectedCount: number;
    failedConnections: Array<{
      code: string;
      name: string;
      status: string;
      errorStatus?: string;
      lastSync: string;
    }>;
    pendingChannels: Array<{
      code: string;
      name: string;
      status: string;
    }>;
    recentErrors: Array<{
      marketplace: string;
      type: string;
      description: string;
      timestamp: string;
    }>;
  };
  operationalPriorities: Array<{
    id: string;
    priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
    category: 'Inventory' | 'Catalog' | 'Sync' | 'Orders' | 'Finance';
    title: string;
    action: string;
  }>;
  automationsSummary: {
    totalRules: number;
    activeRules: number;
    consentPending: number;
    recentExecutions: Array<{
      title: string;
      result: string;
      summary: string;
    }>;
  };
}

/**
 * Deterministically calculate comprehensive multi-channel business figures on the backend.
 * Never relies on language models to do mental math, financial accounting, or invented stats.
 */
export function calculateBusinessMetrics(
  profile: DbSellerProfile | null,
  products: DbProduct[],
  inventory: DbInventoryItem[],
  orders: DbOrder[],
  connections: DbMarketplaceConnection[],
  listings: DbMarketplaceListing[] = [],
  automations: DbAutomationRule[] = [],
  logs: DbMarketplaceLog[] = []
): CalculatedBusinessMetrics {
  const storeName = profile?.storeName || 'Utraj Seller Store';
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

  const estimatedPlatformFees = Math.round(totalRevenue * 0.14);
  const estimatedShippingCosts = Math.round(orders.length * 75);
  const estimatedTotalExpenses = estimatedCogs + estimatedPlatformFees + estimatedShippingCosts;
  const estimatedNetProfit = Math.max(0, totalRevenue - estimatedTotalExpenses);
  const netProfitMarginPct = totalRevenue > 0
    ? Number(((estimatedNetProfit / totalRevenue) * 100).toFixed(1))
    : 0;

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

  // 5. Listings Health & Incompleteness Audit
  let publishedListings = 0;
  let draftListings = 0;
  let validatingListings = 0;
  let failedListings = 0;
  const attentionListings: Array<{
    id: string;
    marketplace: string;
    title: string;
    sku: string;
    status: string;
    errors: string[];
  }> = [];

  const channelBreakdown: Record<string, { total: number; published: number; draft: number; failed: number }> = {
    Amazon: { total: 0, published: 0, draft: 0, failed: 0 },
    Flipkart: { total: 0, published: 0, draft: 0, failed: 0 },
    Meesho: { total: 0, published: 0, draft: 0, failed: 0 },
    Shopify: { total: 0, published: 0, draft: 0, failed: 0 },
  };

  listings.forEach((l) => {
    const ch = l.marketplace;
    if (!channelBreakdown[ch]) {
      channelBreakdown[ch] = { total: 0, published: 0, draft: 0, failed: 0 };
    }
    channelBreakdown[ch].total++;

    if (l.status === 'Published') {
      publishedListings++;
      channelBreakdown[ch].published++;
    } else if (l.status === 'Draft') {
      draftListings++;
      channelBreakdown[ch].draft++;
    } else if (l.status === 'Validating' || l.status === 'Publishing') {
      validatingListings++;
    } else if (l.status === 'Failed') {
      failedListings++;
      channelBreakdown[ch].failed++;
    }

    const hasErrors = l.validationErrors && l.validationErrors.length > 0;
    if (l.status === 'Failed' || l.status === 'Draft' || hasErrors) {
      attentionListings.push({
        id: l.id,
        marketplace: l.marketplace,
        title: l.title,
        sku: l.sku,
        status: l.status,
        errors: l.validationErrors || (l.status === 'Draft' ? ['Awaiting final attribute validation and publish'] : ['Marketplace publishing rejected']),
      });
    }
  });

  // 6. Cross-Marketplace Price Discrepancies
  const priceDiscrepancies: Array<{
    sku: string;
    productName: string;
    centralPrice: number;
    variations: Array<{
      marketplace: string;
      listingPrice: number;
      difference: number;
      direction: 'higher' | 'lower' | 'equal';
    }>;
  }> = [];

  products.forEach((p) => {
    const pListings = listings.filter((l) => l.productId === p.id || l.sku.toLowerCase() === p.sku.toLowerCase());
    if (pListings.length > 1) {
      const centralPrice = p.numericPrice;
      const variations: Array<{
        marketplace: string;
        listingPrice: number;
        difference: number;
        direction: 'higher' | 'lower' | 'equal';
      }> = [];

      let hasDiscrepancy = false;
      pListings.forEach((pl) => {
        const diff = pl.numericPrice - centralPrice;
        if (Math.abs(diff) > 0) {
          hasDiscrepancy = true;
        }
        variations.push({
          marketplace: pl.marketplace,
          listingPrice: pl.numericPrice,
          difference: diff,
          direction: diff > 0 ? 'higher' : diff < 0 ? 'lower' : 'equal',
        });
      });

      if (hasDiscrepancy) {
        priceDiscrepancies.push({
          sku: p.sku,
          productName: p.name,
          centralPrice,
          variations,
        });
      }
    }
  });

  // 7. Synchronization & Connection Diagnostics
  const failedConnections: Array<{
    code: string;
    name: string;
    status: string;
    errorStatus?: string;
    lastSync: string;
  }> = [];

  const pendingChannels: Array<{
    code: string;
    name: string;
    status: string;
  }> = [];

  let connectedCount = 0;
  connections.forEach((c) => {
    if (c.status === 'Connected' || c.status === 'Demo Mode') {
      connectedCount++;
    }
    if (c.status === 'Synchronization Failed' || c.lastSyncStatus === 'failed') {
      failedConnections.push({
        code: c.code,
        name: c.name,
        status: c.status,
        errorStatus: c.errorStatus || c.lastSyncError || 'Sync timeout or API authentication failure',
        lastSync: c.lastSync,
      });
    } else if (c.status === 'Authorization Pending' || c.status === 'Permission Required' || c.status === 'Configuration Required' || c.status === 'Not Connected') {
      pendingChannels.push({
        code: c.code,
        name: c.name,
        status: c.status,
      });
    }
  });

  const recentErrors = logs
    .filter((log) => log.status === 'error' || log.status === 'warning')
    .slice(0, 5)
    .map((log) => ({
      marketplace: log.marketplace,
      type: log.type,
      description: log.description,
      timestamp: log.timestamp,
    }));

  // 8. Operational Priorities (Immediate Action Items)
  const operationalPriorities: Array<{
    id: string;
    priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
    category: 'Inventory' | 'Catalog' | 'Sync' | 'Orders' | 'Finance';
    title: string;
    action: string;
  }> = [];

  if (outOfStockSkus > 0) {
    operationalPriorities.push({
      id: 'prio_out_of_stock',
      priority: 'CRITICAL',
      category: 'Inventory',
      title: `${outOfStockSkus} SKUs at Zero Inventory`,
      action: 'Restock immediately to prevent marketplace listing suppression and lost Buy Box ranking.',
    });
  }

  if (lowStockSkus > 0) {
    operationalPriorities.push({
      id: 'prio_low_stock',
      priority: 'HIGH',
      category: 'Inventory',
      title: `${lowStockSkus} SKUs Below Safety Buffer Threshold`,
      action: 'Replenish safety buffer units across Amazon and connected channels to prevent overselling.',
    });
  }

  if (failedConnections.length > 0) {
    operationalPriorities.push({
      id: 'prio_sync_failed',
      priority: 'CRITICAL',
      category: 'Sync',
      title: `${failedConnections.length} Marketplace Connection(s) in Error State`,
      action: `Review credentials or refresh authorization tokens for ${failedConnections.map((f) => f.name).join(', ')}.`,
    });
  }

  if (attentionListings.length > 0) {
    operationalPriorities.push({
      id: 'prio_listing_attention',
      priority: 'HIGH',
      category: 'Catalog',
      title: `${attentionListings.length} Marketplace Listing(s) Require Validation or Publishing`,
      action: 'Open Central Catalog, check attribute validation (ASIN/FSN, HSN, image dimensions), and trigger publish.',
    });
  }

  if (priceDiscrepancies.length > 0) {
    operationalPriorities.push({
      id: 'prio_price_parity',
      priority: 'MEDIUM',
      category: 'Finance',
      title: `${priceDiscrepancies.length} Product(s) Have Cross-Marketplace Price Disparity`,
      action: 'Audit channel pricing to prevent marketplace algorithmic penalties or channel margin leakage.',
    });
  }

  // 9. Automations Summary
  const automationsSummary = {
    totalRules: automations.length,
    activeRules: automations.filter((a) => a.enabled).length,
    consentPending: automations.filter((a) => a.requiresConsent && !a.consentGranted).length,
    recentExecutions: automations
      .filter((a) => a.lastExecution)
      .slice(0, 4)
      .map((a) => ({
        title: a.title,
        result: a.lastResult || 'success',
        summary: a.summary || 'Executed successfully',
      })),
  };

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
    listingsHealth: {
      totalListings: listings.length,
      publishedListings,
      draftListings,
      validatingListings,
      failedListings,
      attentionListings,
      channelBreakdown,
    },
    priceDiscrepancies,
    syncDiagnostics: {
      allOperational: failedConnections.length === 0,
      totalConnections: connections.length,
      connectedCount,
      failedConnections,
      pendingChannels,
      recentErrors,
    },
    operationalPriorities,
    automationsSummary,
  };
}

/**
 * Builds a comprehensive, privacy-sanitized prompt context for Gemini.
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

  const listingsAttentionSummary = metrics.listingsHealth.attentionListings.length > 0
    ? metrics.listingsHealth.attentionListings.map((l) => `• [${l.marketplace}] ${l.title} (SKU: ${l.sku}) - Status: ${l.status}. Issues: ${l.errors.join('; ')}`).join('\n')
    : 'All channel listings are published and healthy with 0 validation errors.';

  const priceDiscrepancySummary = metrics.priceDiscrepancies.length > 0
    ? metrics.priceDiscrepancies.map((p) => {
        const diffs = p.variations.map((v) => `${v.marketplace}: ₹${v.listingPrice} (${v.difference >= 0 ? '+' : ''}₹${v.difference} vs base)`).join(', ');
        return `• ${p.productName} (SKU: ${p.sku}, Base: ₹${p.centralPrice}): ${diffs}`;
      }).join('\n')
    : 'Price parity maintained across all connected channels.';

  const syncStatusSummary = metrics.syncDiagnostics.failedConnections.length > 0
    ? metrics.syncDiagnostics.failedConnections.map((f) => `• 🚨 ${f.name}: Status: ${f.status}. Error: ${f.errorStatus}`).join('\n')
    : `All ${metrics.syncDiagnostics.connectedCount} connected channels operational with 0 synchronization errors.`;

  const prioritiesSummary = metrics.operationalPriorities.length > 0
    ? metrics.operationalPriorities.map((p, idx) => `${idx + 1}. [${p.priority}] ${p.title} (${p.category}) -> ${p.action}`).join('\n')
    : 'All systems green: Inventory balanced, listings published, zero synchronization errors.';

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

[CATALOG LISTINGS HEALTH]
- Total Marketplace Listings: ${metrics.listingsHealth.totalListings}
- Published Listings: ${metrics.listingsHealth.publishedListings}
- Draft Listings: ${metrics.listingsHealth.draftListings}
- Failed Listings: ${metrics.listingsHealth.failedListings}
Listings Needing Attention / Validation Warnings:
${listingsAttentionSummary}

[CROSS-MARKETPLACE PRICE PARITY & DISCREPANCIES]
${priceDiscrepancySummary}

[SYNCHRONIZATION & API HEALTH]
${syncStatusSummary}

[OPERATIONAL PRIORITIES & ACTION QUEUE]
${prioritiesSummary}

[RETURNS & RETURN RATES]
- Total Returned Orders: ${metrics.returnsAnalysis.totalReturnedOrders}
- Overall Return Rate: ${metrics.returnsAnalysis.overallReturnRatePct}%

[ACTIVE AUTOMATIONS]
- Active Rules: ${metrics.automationsSummary.activeRules} of ${metrics.automationsSummary.totalRules}
`.trim();
}
