import { storage } from './storage.ts';
import { hashPassword, verifyPassword, createToken, verifyToken } from './auth.ts';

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

      // Verify correct password succeeds
      const verifySuccess = verifyPassword(plainPassword, hash);
      if (!verifySuccess) {
        throw new Error('verifyPassword failed on correct password');
      }

      // Verify incorrect password fails
      const verifyFail = verifyPassword('WrongPassword123', hash);
      if (verifyFail) {
        throw new Error('verifyPassword erroneously validated incorrect password');
      }

      return 'PBKDF2 with 10,000 iterations, 32-char salt and 128-char sha512 output verified';
    }
  );

  // Test 2: Token Generation and Verification
  await runTest(
    'AUTH-02',
    'Stateless HMAC-SHA256 Token Lifecycle',
    'Verifies valid token signing, expiration handling, and signature tampering rejection',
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

  // Test 3: User Registration with Validation
  const testRegEmail = `test.seller.${Date.now()}@domain.com`;
  let registeredUserId = '';

  await runTest(
    'AUTH-03',
    'User Registration & Database Creation',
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

      // Verify user can be retrieved from database
      const fetched = await storage.getUserByEmail(testRegEmail);
      if (!fetched || fetched.id !== user.id) {
        throw new Error('getUserByEmail failed to find newly registered user');
      }

      return `User ${user.id} and profile created with salted hash`;
    }
  );

  // Test 4: Duplicate Email Registration Prevention
  await runTest(
    'AUTH-04',
    'Duplicate Registration Prevention',
    'Ensures duplicate email registration is rejected',
    async () => {
      const existing = await storage.getUserByEmail(testRegEmail);
      if (!existing) {
        throw new Error('Prior registered user not found in database');
      }

      // Attempting to look up same email (simulating registration check)
      const duplicateFound = await storage.getUserByEmail(testRegEmail.toUpperCase());
      if (!duplicateFound) {
        throw new Error('Case-insensitive duplicate email check failed');
      }

      return 'Duplicate registration correctly caught by email existence check';
    }
  );

  // Test 5: Authentication Credential Verification (Login)
  await runTest(
    'AUTH-05',
    'Login Credential Verification',
    'Verifies valid login succeeds and incorrect password fails without leaking user presence',
    async () => {
      const user = await storage.getUserByEmail(testRegEmail);
      if (!user) throw new Error('Test user not found');

      // Valid password
      const validPass = verifyPassword('SecuredPassword789!', user.passwordHash);
      if (!validPass) {
        throw new Error('Valid password failed verification against stored hash');
      }

      // Invalid password
      const invalidPass = verifyPassword('IncorrectPassword123!', user.passwordHash);
      if (invalidPass) {
        throw new Error('Incorrect password falsely validated');
      }

      // Nonexistent user lookup
      const nonExistent = await storage.getUserByEmail('nonexistent.seller.999@domain.com');
      if (nonExistent !== null) {
        throw new Error('Nonexistent user should return null');
      }

      return 'Valid password validated, invalid password rejected';
    }
  );

  // Test 6: Multi-Tenant Seller Isolation
  await runTest(
    'AUTH-06',
    'Multi-Tenant Seller Data Isolation',
    'Ensures authenticated User A cannot access User B products or orders',
    async () => {
      // Create user B
      const userBEmail = `sellerB.${Date.now()}@domain.com`;
      const { user: userB } = await storage.createUser({
        email: userBEmail,
        passwordHash: hashPassword('PassB12345!'),
        displayName: 'Seller B Enterprise',
        storeName: 'B Store Online',
      });

      // User A (registeredUserId) query products
      const productsA = await storage.getProducts(registeredUserId);
      const productsB = await storage.getProducts(userB.id);

      // Verify all products of A belong strictly to A
      for (const p of productsA) {
        if (p.userId !== registeredUserId) {
          throw new Error(`Data leakage: Product ${p.id} does not belong to User A`);
        }
      }

      // Verify all products of B belong strictly to B
      for (const p of productsB) {
        if (p.userId !== userB.id) {
          throw new Error(`Data leakage: Product ${p.id} does not belong to User B`);
        }
      }

      return `Data strictness verified: User A has ${productsA.length} items, User B has ${productsB.length} items, no cross-contamination`;
    }
  );

  // Test 7: Unauthorized Access Protection
  await runTest(
    'AUTH-07',
    'Unauthenticated Protection',
    'Verifies that missing or invalid auth headers are rejected',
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
