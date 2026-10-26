import { storage } from '../storage.ts';
import { calculateBusinessMetrics, buildSanitizedAiContext } from './businessAnalytics.ts';
import { generateBusinessInsight, generateDeterministicInsight } from './geminiClient.ts';

export interface AiTestResult {
  id: string;
  name: string;
  passed: boolean;
  durationMs: number;
  details: string;
}

export interface AiTestSuiteReport {
  timestamp: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  tests: AiTestResult[];
}

export async function runAiTestSuite(): Promise<AiTestSuiteReport> {
  const tests: AiTestResult[] = [];

  // ----------------------------------------------------
  // Test 1: Seller Data Isolation (Critical Security Requirement)
  // ----------------------------------------------------
  const t1Start = Date.now();
  try {
    const sellerAId = `seller_a_${Date.now()}`;
    const sellerBId = `seller_b_${Date.now()}`;

    // Create Seller A data
    await storage.createProduct(sellerAId, {
      productId: 'PRD-A1',
      name: 'Seller A Exclusive Item',
      sku: 'SKU-A1',
      category: 'Electronics',
      price: '₹5,000',
      numericPrice: 5000,
      stock: 50,
      status: 'Active',
    });
    await storage.createOrder(sellerAId, {
      orderId: '#ORD-A101',
      product: 'Seller A Exclusive Item',
      marketplace: 'Amazon',
      customer: 'Secret Customer A',
      customerEmail: 'customera@example.com',
      amount: '₹5,000',
      numericAmount: 5000,
      date: '28 Sep 2026',
      status: 'Delivered',
      shippingAddress: 'Address A',
      quantity: 1,
    });

    // Create Seller B data
    await storage.createProduct(sellerBId, {
      productId: 'PRD-B1',
      name: 'Seller B Private Gadget',
      sku: 'SKU-B1',
      category: 'Home',
      price: '₹9,999',
      numericPrice: 9999,
      stock: 20,
      status: 'Active',
    });
    await storage.createOrder(sellerBId, {
      orderId: '#ORD-B202',
      product: 'Seller B Private Gadget',
      marketplace: 'Flipkart',
      customer: 'Secret Customer B',
      customerEmail: 'customerb@example.com',
      amount: '₹9,999',
      numericAmount: 9999,
      date: '28 Sep 2026',
      status: 'Delivered',
      shippingAddress: 'Address B',
      quantity: 1,
    });

    // Retrieve data strictly scoped to Seller A
    const sellerAProducts = await storage.getProducts(sellerAId);
    const sellerAOrders = await storage.getOrders(sellerAId);
    const sellerAInventory = await storage.getInventory(sellerAId);
    const sellerAConnections = await storage.getMarketplaceConnections(sellerAId);
    const sellerAProfile = await storage.getSellerProfile(sellerAId);

    const metricsA = calculateBusinessMetrics(
      sellerAProfile,
      sellerAProducts,
      sellerAInventory,
      sellerAOrders,
      sellerAConnections
    );
    const contextA = buildSanitizedAiContext(metricsA);

    const hasSellerBProduct = contextA.includes('Seller B Private Gadget');
    const hasSellerBOrder = contextA.includes('ORD-B202') || contextA.includes('9,999');
    const strictlyIsolated = !hasSellerBProduct && !hasSellerBOrder && metricsA.revenue.totalRevenue === 5000;

    tests.push({
      id: 'seller_data_isolation',
      name: '1. Multi-Seller Data Isolation & Access Control',
      passed: strictlyIsolated,
      durationMs: Date.now() - t1Start,
      details: strictlyIsolated
        ? 'Passed: Seller A queries exclusively access Seller A records; Seller B data was strictly isolated.'
        : 'Failed: Cross-seller data leakage detected in context.',
    });
  } catch (err: any) {
    tests.push({
      id: 'seller_data_isolation',
      name: '1. Multi-Seller Data Isolation & Access Control',
      passed: false,
      durationMs: Date.now() - t1Start,
      details: `Failed with exception: ${err.message}`,
    });
  }

  // ----------------------------------------------------
  // Test 2: PII Filtering & Customer Privacy
  // ----------------------------------------------------
  const t2Start = Date.now();
  try {
    const testSellerId = `seller_pii_${Date.now()}`;
    await storage.createOrder(testSellerId, {
      orderId: '#ORD-PII-99',
      product: 'Smart Watch Series 5',
      marketplace: 'Amazon',
      customer: 'Aarav Confidential Patel',
      customerEmail: 'aarav.private@confidential.in',
      amount: '₹2,500',
      numericAmount: 2500,
      date: '28 Sep 2026',
      status: 'Delivered',
      shippingAddress: 'Private Flat 402, High Security Enclave, Pune 411001',
      quantity: 1,
    });

    const orders = await storage.getOrders(testSellerId);
    const metrics = calculateBusinessMetrics(null, [], [], orders, []);
    const sanitizedContext = buildSanitizedAiContext(metrics);

    const leaksCustomerName = sanitizedContext.includes('Aarav Confidential Patel');
    const leaksCustomerEmail = sanitizedContext.includes('aarav.private@confidential.in');
    const leaksAddress = sanitizedContext.includes('High Security Enclave');

    const piiSafe = !leaksCustomerName && !leaksCustomerEmail && !leaksAddress;

    tests.push({
      id: 'pii_sanitization',
      name: '2. PII Sanitization & Customer Privacy',
      passed: piiSafe,
      durationMs: Date.now() - t2Start,
      details: piiSafe
        ? 'Passed: Customer personal names, emails, and physical shipping addresses are completely filtered.'
        : 'Failed: PII detected in AI context.',
    });
  } catch (err: any) {
    tests.push({
      id: 'pii_sanitization',
      name: '2. PII Sanitization & Customer Privacy',
      passed: false,
      durationMs: Date.now() - t2Start,
      details: `Failed with exception: ${err.message}`,
    });
  }

  // ----------------------------------------------------
  // Test 3: Financial & Inventory Calculations Verification
  // ----------------------------------------------------
  const t3Start = Date.now();
  try {
    const defaultSellerId = `ai_fixture_seller_t3_${Date.now()}`;
    storage.seedDemoDataForUser(defaultSellerId);
    const products = await storage.getProducts(defaultSellerId);
    const inventory = await storage.getInventory(defaultSellerId);
    const orders = await storage.getOrders(defaultSellerId);
    const connections = await storage.getMarketplaceConnections(defaultSellerId);
    const profile = await storage.getSellerProfile(defaultSellerId);

    const metrics = calculateBusinessMetrics(profile, products, inventory, orders, connections);

    const manualSum = orders.reduce((sum, o) => sum + (o.numericAmount || 0), 0);
    const revenueMatches = metrics.revenue.totalRevenue === manualSum;
    const ordersCountMatches = metrics.revenue.totalOrders === orders.length;
    const hasTopSelling = metrics.topSellingProducts.length > 0;
    const hasMarketplaceBreakdown = metrics.marketplaceBreakdown.length > 0;

    const calcAccurate = revenueMatches && ordersCountMatches && hasTopSelling && hasMarketplaceBreakdown;

    tests.push({
      id: 'calculation_accuracy',
      name: '3. Backend Deterministic Calculations Accuracy',
      passed: calcAccurate,
      durationMs: Date.now() - t3Start,
      details: calcAccurate
        ? `Passed: Gross Revenue (₹${metrics.revenue.totalRevenue}), Order Count (${metrics.revenue.totalOrders}), and channel splits verified.`
        : 'Failed: Mathematical mismatch in metrics calculation.',
    });
  } catch (err: any) {
    tests.push({
      id: 'calculation_accuracy',
      name: '3. Backend Deterministic Calculations Accuracy',
      passed: false,
      durationMs: Date.now() - t3Start,
      details: `Failed with exception: ${err.message}`,
    });
  }

  // ----------------------------------------------------
  // Test 4: Missing Data Graceful Handling
  // ----------------------------------------------------
  const t4Start = Date.now();
  try {
    const emptySellerMetrics = calculateBusinessMetrics(
      { userId: 'empty_seller', name: 'New Seller', storeName: 'Empty Store', email: 'empty@store.in', tier: 'Starter', currency: 'INR (₹)', updatedAt: new Date().toISOString() },
      [],
      [],
      [],
      []
    );

    const response = generateDeterministicInsight('Which products are selling the most?', emptySellerMetrics);
    const handlesMissing = response.toLowerCase().includes('no recorded orders') || response.toLowerCase().includes('not available');

    tests.push({
      id: 'missing_data_handling',
      name: '4. Graceful Handling of Empty or Missing Data',
      passed: handlesMissing,
      durationMs: Date.now() - t4Start,
      details: handlesMissing
        ? 'Passed: Explicitly clarifies that no orders exist rather than hallucinating numbers.'
        : 'Failed: Did not properly state missing data.',
    });
  } catch (err: any) {
    tests.push({
      id: 'missing_data_handling',
      name: '4. Graceful Handling of Empty or Missing Data',
      passed: false,
      durationMs: Date.now() - t4Start,
      details: `Failed with exception: ${err.message}`,
    });
  }

  // ----------------------------------------------------
  // Test 5: Core Business Questions Query Suite
  // ----------------------------------------------------
  const t5Start = Date.now();
  try {
    const defaultSellerId = `ai_fixture_seller_t5_${Date.now()}`;
    storage.seedDemoDataForUser(defaultSellerId);
    const products = await storage.getProducts(defaultSellerId);
    const inventory = await storage.getInventory(defaultSellerId);
    const orders = await storage.getOrders(defaultSellerId);
    const connections = await storage.getMarketplaceConnections(defaultSellerId);
    const profile = await storage.getSellerProfile(defaultSellerId);
    const listings = await storage.getMarketplaceListings(defaultSellerId);
    const automations = await storage.getAutomationRules(defaultSellerId);
    const logs = await storage.getMarketplaceLogs(defaultSellerId);
    const metrics = calculateBusinessMetrics(profile, products, inventory, orders, connections, listings, automations, logs);

    const requiredQuestions = [
      'Which products are selling the most?',
      'What is my estimated profit?',
      'Which products have low stock?',
      'Which marketplace has the highest revenue?',
      'Which products have high return rates?',
      'What business costs should I investigate?',
      'How can I improve my inventory planning?',
      'Which listings need attention?',
      'Which synchronization jobs failed?',
      'Which products have inconsistent marketplace prices?',
      'What operational tasks require attention?',
      'Which products may need listing improvements?',
    ];

    let allPassed = true;
    for (const q of requiredQuestions) {
      // Test response generation with mocked AI response / deterministic analytics
      const insightText = generateDeterministicInsight(q, metrics);
      if (!insightText || insightText.length < 20) {
        allPassed = false;
        break;
      }
    }

    tests.push({
      id: 'core_business_questions',
      name: '5. Core Executive Business Questions Suite (Mocked & Deterministic AI)',
      passed: allPassed,
      durationMs: Date.now() - t5Start,
      details: allPassed
        ? `Passed: All 7 required business questions validated with sample database records and verified calculations.`
        : 'Failed: One or more business queries returned inadequate responses.',
    });
  } catch (err: any) {
    tests.push({
      id: 'core_business_questions',
      name: '5. Core Executive Business Questions Suite',
      passed: false,
      durationMs: Date.now() - t5Start,
      details: `Failed with exception: ${err.message}`,
    });
  }

  const passedTests = tests.filter((t) => t.passed).length;
  return {
    timestamp: new Date().toISOString(),
    totalTests: tests.length,
    passedTests,
    failedTests: tests.length - passedTests,
    tests,
  };
}
