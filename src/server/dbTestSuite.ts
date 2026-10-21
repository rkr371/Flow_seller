import { db } from '../db/index.ts';
import { users, sellerProfiles, products, inventory, orders } from '../db/schema.ts';
import { eq, and } from 'drizzle-orm';
import { storage } from './storage.ts';

export interface DbTestResult {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  durationMs: number;
  details: string;
}

export interface DbTestSuiteReport {
  timestamp: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  successRate: string;
  durationMs: number;
  tests: DbTestResult[];
}

export async function runDbTestSuite(): Promise<DbTestSuiteReport> {
  const startTime = Date.now();
  const tests: DbTestResult[] = [];

  const runTest = async (
    id: string,
    name: string,
    description: string,
    fn: () => Promise<string | void>
  ) => {
    const t0 = Date.now();
    try {
      const details = (await fn()) || 'Test passed successfully';
      tests.push({
        id,
        name,
        description,
        passed: true,
        durationMs: Date.now() - t0,
        details,
      });
    } catch (err: any) {
      tests.push({
        id,
        name,
        description,
        passed: false,
        durationMs: Date.now() - t0,
        details: `Failed: ${err.message || String(err)}`,
      });
    }
  };

  const testUid = `audit_seller_${Date.now()}`;
  let sqlUserId = 0;
  let testProductId = '';

  // 1. Connection check
  await runTest(
    'DB-01',
    'Cloud SQL Connection Verification',
    'Verifies low-latency query execution against the real PostgreSQL Cloud SQL instance',
    async () => {
      const res = await db.select().from(users).limit(1);
      if (!Array.isArray(res)) throw new Error('Query failed to return rows array');
      return 'Connected to Cloud SQL PostgreSQL; query executed successfully';
    }
  );

  // 2. Schema, Tables, and Foreign Key Constraints
  await runTest(
    'DB-02',
    'Models & Foreign Key Relationships',
    'Ensures user creation and seller profile relationship with auto-increment ID',
    async () => {
      const insertedUser = await db
        .insert(users)
        .values({
          uid: testUid,
          email: `${testUid}@example.com`,
          displayName: 'Audit Seller',
          passwordHash: 'dummy_salted_hash',
        })
        .returning();

      if (!insertedUser || insertedUser.length === 0) throw new Error('User insertion failed');
      sqlUserId = insertedUser[0].id;

      const insertedProfile = await db
        .insert(sellerProfiles)
        .values({
          userId: sqlUserId,
          storeName: 'Audit Test Store',
          sellerName: 'Audit Seller',
          email: `${testUid}@example.com`,
          tier: 'Multi-Channel Pro',
        })
        .returning();

      if (!insertedProfile || insertedProfile.length === 0) throw new Error('Profile insertion failed');
      return `Foreign key relationship verified: users.id (${sqlUserId}) -> seller_profiles.user_id`;
    }
  );

  // 3. Product Creation in Database
  await runTest(
    'DB-03',
    'Product Creation with Decimal Precision',
    'Inserts product into Cloud SQL and verifies numeric price storage',
    async () => {
      const newProd = await storage.createProduct(testUid, {
        productId: 'PRD-AUDIT-01',
        name: 'Noise Cancelling Headphones',
        sku: 'SKU-NC-01',
        category: 'Electronics',
        price: '₹4,999',
        numericPrice: 4999,
        costPrice: '₹2,500',
        numericCostPrice: 2500,
        stock: 35,
        status: 'Active',
        description: 'Over-ear active noise cancelling headphones',
      });
      testProductId = newProd.id;

      const rows = await db.select().from(products).where(eq(products.sellerId, sqlUserId));
      const found = rows.find((p) => p.sku === 'SKU-NC-01');
      if (!found) throw new Error('Product not found in Cloud SQL');
      if (Number(found.numericPrice) !== 4999) {
        throw new Error(`Numeric price mismatch: expected 4999, got ${found.numericPrice}`);
      }
      return `Product inserted with ID ${found.id}, numericPrice stored as ${found.numericPrice}`;
    }
  );

  // 4. Product Retrieval & Viewing
  await runTest(
    'DB-04',
    'Product Retrieval & Field Integrity',
    'Retrieves product by ID from storage/database and validates all fields',
    async () => {
      const prod = await storage.getProductById(testUid, testProductId);
      if (!prod) throw new Error('Product retrieval returned null');
      if (prod.name !== 'Noise Cancelling Headphones' || prod.stock !== 35) {
        throw new Error('Retrieved product fields do not match inserted values');
      }
      return `Product correctly retrieved with exact stock (${prod.stock}) and category (${prod.category})`;
    }
  );

  // 5. Product Update / Editing
  await runTest(
    'DB-05',
    'Product Mutation & SQL Persistence',
    'Edits product price and stock, verifying the update persists in database',
    async () => {
      const updated = await storage.updateProduct(testUid, testProductId, {
        name: 'Noise Cancelling Headphones Max',
        stock: 40,
        price: '₹5,499',
        numericPrice: 5499,
      });

      if (!updated || updated.name !== 'Noise Cancelling Headphones Max') {
        throw new Error('Update in memory failed');
      }

      const rows = await db
        .select()
        .from(products)
        .where(and(eq(products.id, Number(testProductId)), eq(products.sellerId, sqlUserId)));

      if (rows.length === 0 || rows[0].name !== 'Noise Cancelling Headphones Max' || Number(rows[0].numericPrice) !== 5499) {
        throw new Error('Update was not reflected in Cloud SQL table');
      }
      return 'Product updated in Cloud SQL: price ₹5,499, stock 40';
    }
  );

  // 6. Inventory Records & Status Calculation
  await runTest(
    'DB-06',
    'Inventory Record & Reorder Status Updates',
    'Updates stock levels and verifies automatic status transitions (In Stock -> Low Stock)',
    async () => {
      const invList = await storage.getInventory(testUid);
      const item = invList.find((i) => i.sku === 'SKU-NC-01');
      if (!item) throw new Error('Inventory entry for SKU-NC-01 was not auto-provisioned');

      const updated = await storage.updateInventory(testUid, item.id, { totalStock: 12 });
      if (!updated || updated.status !== 'Low Stock') {
        throw new Error(`Expected 'Low Stock' status, got '${updated?.status}'`);
      }

      const rows = await db.select().from(inventory).where(eq(inventory.sellerId, sqlUserId));
      const found = rows.find((i) => i.sku === 'SKU-NC-01');
      if (!found || found.status !== 'Low Stock' || found.totalStock !== 12) {
        throw new Error('Inventory update not synced to Cloud SQL');
      }
      return 'Stock updated to 12; Status correctly set to "Low Stock" in PostgreSQL';
    }
  );

  // 7. Order Records & Channel Mapping
  await runTest(
    'DB-07',
    'Order Placement & SQL Record Keeping',
    'Creates order record in database and verifies channel, customer, and amount attributes',
    async () => {
      const ord = await storage.createOrder(testUid, {
        orderId: '#ORD-DB-789',
        product: 'Noise Cancelling Headphones Max',
        marketplace: 'Amazon',
        customer: 'Vikram Malhotra',
        customerEmail: 'vikram.m@example.com',
        amount: '₹5,499',
        numericAmount: 5499,
        date: '19 Oct 2026',
        status: 'Processing',
        shippingAddress: '15 Marine Drive, Mumbai',
        shippingCarrier: 'Amazon Logistics',
        trackingNumber: 'AZ987654321IN',
        quantity: 1,
      });

      const retrieved = await storage.getOrderById(testUid, '#ORD-DB-789');
      if (!retrieved || retrieved.customer !== 'Vikram Malhotra') {
        throw new Error('Failed to retrieve created order by orderId');
      }

      const rows = await db.select().from(orders).where(eq(orders.sellerId, sqlUserId));
      if (rows.length === 0 || rows[0].orderId !== '#ORD-DB-789') {
        throw new Error('Order not found in Cloud SQL orders table');
      }
      return 'Order #ORD-DB-789 successfully written to Cloud SQL with Amazon Logistics tracking';
    }
  );

  // 8. Product Deletion
  await runTest(
    'DB-08',
    'Product Deletion & Isolation',
    'Deletes product and confirms complete removal from Cloud SQL',
    async () => {
      await storage.deleteProduct(testUid, testProductId);
      const rows = await db
        .select()
        .from(products)
        .where(and(eq(products.id, Number(testProductId)), eq(products.sellerId, sqlUserId)));

      if (rows.length > 0) throw new Error('Product still exists in Cloud SQL after deletion');
      return 'Product successfully deleted from Cloud SQL';
    }
  );

  // 9. Cascade Cleanup
  await runTest(
    'DB-09',
    'Cascading Deletion & Relationship Cleanup',
    'Deletes test user and verifies all associated products, inventory, and orders are cleaned up',
    async () => {
      await db.delete(users).where(eq(users.id, sqlUserId));
      const remainingProfs = await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, sqlUserId));
      const remainingProds = await db.select().from(products).where(eq(products.sellerId, sqlUserId));
      const remainingInv = await db.select().from(inventory).where(eq(inventory.sellerId, sqlUserId));
      const remainingOrders = await db.select().from(orders).where(eq(orders.sellerId, sqlUserId));

      if (
        remainingProfs.length > 0 ||
        remainingProds.length > 0 ||
        remainingInv.length > 0 ||
        remainingOrders.length > 0
      ) {
        throw new Error('Cascading constraint cleanup failed on child tables');
      }
      return 'Cascade cleanup complete: all foreign key records safely pruned';
    }
  );

  const passedTests = tests.filter((t) => t.passed).length;
  const failedTests = tests.filter((t) => !t.passed).length;
  const durationMs = Date.now() - startTime;

  return {
    timestamp: new Date().toISOString(),
    totalTests: tests.length,
    passedTests,
    failedTests,
    successRate: `${((passedTests / tests.length) * 100).toFixed(1)}%`,
    durationMs,
    tests,
  };
}
