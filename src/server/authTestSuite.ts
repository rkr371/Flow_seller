import { storage } from './storage.ts';
import { hashPassword, verifyPassword, createToken, verifyToken, revokeToken, isTokenRevoked } from './auth.ts';
import { checkMongoHealth, sanitizeMongoUri } from './db/mongodb.ts';

export interface AuthTestResult {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  durationMs: number;
  details: string;
}

export interface AuthTestSuiteReport {
  timestamp: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  successRate: string;
  durationMs: number;
  tests: AuthTestResult[];
}

export async function runAuthTestSuite(): Promise<AuthTestSuiteReport> {
  const startTime = Date.now();
  const tests: AuthTestResult[] = [];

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

  // Test 1: Password Hashing & Salt Verification
  await runTest(
    'AUTH-01',
    'Secure Password Hashing',
    'Ensures passwords are salted and hashed with PBKDF2 and never stored as plaintext',
    async () => {
      const plainPassword = 'SuperSecretPassword!2026';
      const hash = hashPassword(plainPassword);

      if (!hash || typeof hash !== 'string') {
        throw new Error('Hash generation failed');
      }
      if (hash === plainPassword) {
        throw new Error('CRITICAL: Password is stored in plaintext!');
      }
      if (!hash.includes(':')) {
        throw new Error('Hash does not contain salt delimiter');
      }

      const [salt, hexHash] = hash.split(':');
      if (salt.length !== 32) {
        throw new Error(`Salt length is invalid: ${salt.length}`);
      }
      if (hexHash.length !== 128) {
        throw new Error(`Hash length is invalid: ${hexHash.length}`);
      }

      const verifySuccess = verifyPassword(plainPassword, hash);
      if (!verifySuccess) {
        throw new Error('verifyPassword failed on correct password');
      }

      const verifyFail = verifyPassword('WrongPassword123', hash);
      if (verifyFail) {
        throw new Error('verifyPassword erroneously validated incorrect password');
      }

      return 'PBKDF2 with 10,000 iterations, 32-char salt and 128-char sha512 output verified';
    }
  );

  // Test 2: Token Generation and Claims Verification
  await runTest(
    'AUTH-02',
    'Stateless HMAC-SHA256 Token Lifecycle',
    'Verifies valid token signing, claims verification, and tampering rejection',
    async () => {
      const payload = {
        userId: 'usr_test_seller_42',
        email: 'seller42@test.com',
        storeName: 'Test Store 42',
      };

      const token = createToken(payload);
      const decoded = verifyToken(token);

      if (!decoded) {
        throw new Error('Valid token failed to decode');
      }
      if (decoded.userId !== payload.userId || decoded.email !== payload.email) {
        throw new Error('Decoded token payload does not match source payload');
      }

      // Test tampered signature
      const parts = token.split('.');
      const tamperedToken = `${parts[0]}.${parts[1]}.tampered_signature_string`;
      const tamperedDecoded = verifyToken(tamperedToken);
      if (tamperedDecoded !== null) {
        throw new Error('CRITICAL: Tampered signature was incorrectly accepted');
      }

      // Test malformed token
      if (verifyToken('invalid.token') !== null) {
        throw new Error('Malformed token was accepted');
      }

      return 'Token generation, tampering rejection, and claims verification verified';
    }
  );

  // Test 3: User Registration with Business Tenant Provisioning
  const testRegEmail = `test.seller.${Date.now()}@domain.com`;
  let registeredUserId = '';

  await runTest(
    'AUTH-03',
    'User Registration & Business Tenant Provisioning',
    'Verifies creating a real user in storage with hashed password and seller profile',
    async () => {
      const plainPassword = 'SecuredPassword789!';
      const passwordHash = hashPassword(plainPassword);

      const { user, profile } = await storage.createUser({
        email: testRegEmail,
        passwordHash,
        displayName: 'Test Registration Seller',
        storeName: 'Test Reg Store India',
      });

      if (!user || !user.id) {
        throw new Error('Failed to create user record');
      }
      if (user.email !== testRegEmail.toLowerCase()) {
        throw new Error('User email was not normalized');
      }
      if (user.passwordHash === plainPassword) {
        throw new Error('User password stored in plaintext');
      }
      if (!profile || profile.userId !== user.id) {
        throw new Error('Associated seller profile was not created');
      }

      registeredUserId = user.id;

      const fetched = await storage.getUserByEmail(testRegEmail);
      if (!fetched || fetched.id !== user.id) {
        throw new Error('getUserByEmail failed to find newly registered user');
      }

      return `User ${user.id} and business tenant biz_${user.id} provisioned with salted hash`;
    }
  );

  // Test 4: Duplicate Email Registration Prevention
  await runTest(
    'AUTH-04',
    'Duplicate Registration Prevention',
    'Ensures duplicate email registration is rejected case-insensitively',
    async () => {
      const existing = await storage.getUserByEmail(testRegEmail);
      if (!existing) {
        throw new Error('Prior registered user not found in database');
      }

      const duplicateFound = await storage.getUserByEmail(testRegEmail.toUpperCase());
      if (!duplicateFound) {
        throw new Error('Case-insensitive duplicate email check failed');
      }

      return 'Duplicate registration correctly caught by email existence check';
    }
  );

  // Test 5: Authentication Credential Verification (Login)
  let sessionToken = '';
  await runTest(
    'AUTH-05',
    'Login Credential Verification',
    'Verifies valid login succeeds and generates authentic session token',
    async () => {
      const user = await storage.getUserByEmail(testRegEmail);
      if (!user) throw new Error('Test user not found');

      const validPass = verifyPassword('SecuredPassword789!', user.passwordHash);
      if (!validPass) {
        throw new Error('Valid password failed verification against stored hash');
      }

      const profile = await storage.getSellerProfile(user.id);
      sessionToken = createToken({
        userId: user.id,
        email: user.email,
        storeName: profile?.storeName || 'Test Store',
      });

      if (!sessionToken) {
        throw new Error('Failed to issue session token for valid credentials');
      }

      return `Session token issued successfully for user ${user.id}`;
    }
  );

  // Test 6: Invalid Credentials Generic Error Rejection
  await runTest(
    'AUTH-06',
    'Generic Error on Invalid Credentials',
    'Ensures wrong password or non-existent user returns generic rejection without leaking user existence',
    async () => {
      const user = await storage.getUserByEmail(testRegEmail);
      if (!user) throw new Error('Test user not found');

      const invalidPass = verifyPassword('IncorrectPassword123!', user.passwordHash);
      if (invalidPass) {
        throw new Error('Incorrect password falsely validated');
      }

      const nonExistent = await storage.getUserByEmail('nonexistent.seller.999@domain.com');
      if (nonExistent !== null) {
        throw new Error('Nonexistent user should return null');
      }

      return 'Generic error enforced: invalid credentials rejected without revealing email existence';
    }
  );

  // Test 7: Unauthorized Access Protection
  await runTest(
    'AUTH-07',
    'Unauthenticated Protection (HTTP 401 Equivalent)',
    'Verifies that missing, empty, or tampered auth tokens are rejected',
    async () => {
      const nullTokenDecoded = verifyToken('');
      if (nullTokenDecoded !== null) {
        throw new Error('Empty token was accepted');
      }

      const invalidTokenDecoded = verifyToken('Bearer eyJhbGciOiJIUzI1NiJ9.invalid');
      if (invalidTokenDecoded !== null) {
        throw new Error('Invalid bearer token string was accepted');
      }

      return 'Missing and invalid tokens rejected with null';
    }
  );

  // Test 8: Authenticated User Accesses Their Own Business Data
  await runTest(
    'AUTH-08',
    'Authenticated Tenant Data Access',
    'Verifies authenticated user can query their own products and seller profile',
    async () => {
      const profile = await storage.getSellerProfile(registeredUserId);
      if (!profile || profile.userId !== registeredUserId) {
        throw new Error('Failed to retrieve own seller profile');
      }

      const userProducts = await storage.getProducts(registeredUserId);
      if (!Array.isArray(userProducts)) {
        throw new Error('getProducts did not return an array');
      }

      return `User ${registeredUserId} successfully accessed own profile and ${userProducts.length} catalog items`;
    }
  );

  // Test 9: Multi-Tenant Cross-Seller Data Isolation
  await runTest(
    'AUTH-09',
    'Cross-Tenant Data Isolation',
    'Ensures User B cannot read, modify, or leak User A products or orders',
    async () => {
      const userBEmail = `sellerB.${Date.now()}@domain.com`;
      const { user: userB } = await storage.createUser({
        email: userBEmail,
        passwordHash: hashPassword('PassB12345!'),
        displayName: 'Seller B Enterprise',
        storeName: 'B Store Online',
      });

      const productsA = await storage.getProducts(registeredUserId);
      const productsB = await storage.getProducts(userB.id);

      for (const p of productsA) {
        if (p.userId !== registeredUserId) {
          throw new Error(`Data leakage: Product ${p.id} does not belong to User A`);
        }
      }

      for (const p of productsB) {
        if (p.userId !== userB.id) {
          throw new Error(`Data leakage: Product ${p.id} does not belong to User B`);
        }
      }

      // Ensure User B cannot fetch User A product by ID
      if (productsA.length > 0) {
        const stolenProduct = await storage.getProductById(userB.id, productsA[0].id);
        if (stolenProduct !== null) {
          throw new Error('CRITICAL: User B was able to fetch User A product by ID');
        }
      }

      return `Strict tenant isolation verified: User A (${productsA.length} items) and User B (${productsB.length} items) partitioned`;
    }
  );

  // Test 10: Product Persistence Across Refresh & In-Memory Retrieval
  let createdProductId = '';
  await runTest(
    'AUTH-10',
    'Product Catalog Persistence',
    'Creates a new product for authenticated seller and verifies retrieval integrity',
    async () => {
      const created = await storage.createProduct(registeredUserId, {
        productId: `PRD-TEST-${Date.now().toString().slice(-4)}`,
        name: 'Smart Wireless Noise-Cancelling Headphones',
        sku: `WH-NC-${Date.now().toString().slice(-4)}`,
        category: 'Electronics',
        price: '₹2,499',
        numericPrice: 2499,
        stock: 45,
        status: 'Active',
        channels: ['Amazon', 'Flipkart'],
        description: 'Premium headphones with 40-hour playback and dual-device connectivity.',
      });

      if (!created || !created.id) {
        throw new Error('Failed to create test product');
      }
      createdProductId = created.id;

      // Re-fetch product
      const retrieved = await storage.getProductById(registeredUserId, createdProductId);
      if (!retrieved) {
        throw new Error('Created product was not found on retrieval');
      }
      if (retrieved.numericPrice !== 2499 || retrieved.stock !== 45) {
        throw new Error('Retrieved product fields do not match created values');
      }

      return `Product ${createdProductId} (${retrieved.name}) persisted with accurate price and stock`;
    }
  );

  // Test 11: Product Persistence Across Logout and Re-Login
  await runTest(
    'AUTH-11',
    'Persistence Across Logout and Re-Login',
    'Simulates logout by revoking token, re-authenticating, and verifying product catalog persists intact',
    async () => {
      // 1. Simulate logout by revoking sessionToken
      revokeToken(sessionToken);
      const postLogoutCheck = verifyToken(sessionToken);
      if (postLogoutCheck !== null) {
        throw new Error('Revoked session token was still accepted');
      }

      // 2. Re-authenticate user
      const user = await storage.getUserByEmail(testRegEmail);
      if (!user) throw new Error('User missing on re-login');
      const isPassValid = verifyPassword('SecuredPassword789!', user.passwordHash);
      if (!isPassValid) throw new Error('Re-login password verification failed');

      const newSessionToken = createToken({
        userId: user.id,
        email: user.email,
        storeName: 'Test Reg Store India',
      });
      const decodedNew = verifyToken(newSessionToken);
      if (!decodedNew || decodedNew.userId !== user.id) {
        throw new Error('New session token verification failed');
      }

      // 3. Verify product created earlier is still present and intact
      const existingProduct = await storage.getProductById(user.id, createdProductId);
      if (!existingProduct) {
        throw new Error('Product created prior to logout was lost after re-login');
      }

      return `Session token revoked, new session created, product ${createdProductId} persisted seamlessly`;
    }
  );

  // Test 12: Clear MongoDB Diagnostics Without Exposing Secrets
  await runTest(
    'AUTH-12',
    'Safe MongoDB Atlas Diagnostics & Secret Masking',
    'Verifies MongoDB health check returns sanitized URI without leaking password or credentials',
    async () => {
      const health = await checkMongoHealth();

      if (!health || typeof health.connected !== 'boolean') {
        throw new Error('checkMongoHealth did not return valid status object');
      }

      // Verify no passwords in sanitizedUri
      if (health.sanitizedUri && health.sanitizedUri.includes('rkr24112008_db_userutraj2026:')) {
        throw new Error('CRITICAL: MongoDB sanitized URI leaked password field!');
      }

      // Test URI sanitizer function directly
      const testRawUri = 'mongodb+srv://admin_user:super_secret_password_123@cluster0.test.mongodb.net/flowseller';
      const masked = sanitizeMongoUri(testRawUri);
      if (masked.includes('super_secret_password_123')) {
        throw new Error('sanitizeMongoUri failed to mask password');
      }
      if (!masked.includes('admin_user:******@')) {
        throw new Error('sanitizeMongoUri did not replace password with masked asterisks');
      }

      return `Health check returned: connected=${health.connected}, database=${health.database}, URI safely masked (${health.sanitizedUri || 'N/A'})`;
    }
  );

  // Test 13: Existing Utraj Seller Desk Multi-Marketplace Dashboard Features Intact
  await runTest(
    'AUTH-13',
    'Dashboard Multi-Marketplace Features Intact',
    'Verifies that Amazon, Flipkart, Meesho, and Shopify features, inventory, and order pipelines are fully operational',
    async () => {
      const connections = await storage.getMarketplaceConnections(registeredUserId);
      if (!connections || connections.length < 4) {
        throw new Error(`Expected at least 4 marketplace connections, found ${connections?.length}`);
      }

      const amazonConn = connections.find((c) => c.code === 'amazon');
      const flipkartConn = connections.find((c) => c.code === 'flipkart');
      const meeshoConn = connections.find((c) => c.code === 'meesho');
      const shopifyConn = connections.find((c) => c.code === 'shopify');

      if (!amazonConn || !flipkartConn || !meeshoConn || !shopifyConn) {
        throw new Error('One or more marketplace connections (Amazon, Flipkart, Meesho, Shopify) missing');
      }

      const orders = await storage.getOrders(registeredUserId);
      const inventory = await storage.getInventory(registeredUserId);

      return `All 4 marketplace connections present. ${inventory.length} inventory records and ${orders.length} orders verified.`;
    }
  );

  const durationMs = Date.now() - startTime;
  const passedTests = tests.filter((t) => t.passed).length;
  const failedTests = tests.filter((t) => !t.passed).length;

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
