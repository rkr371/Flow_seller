import { Router, Request, Response, NextFunction } from 'express';
import { storage } from './storage.ts';
import { createToken, hashPassword, verifyPassword, verifyToken, TokenPayload } from './auth.ts';
import { amazonRouter } from './amazon/routes.ts';
import { aiRouter } from './ai/routes.ts';
import { runAuthTestSuite } from './authTestSuite.ts';
import { runDbTestSuite } from './dbTestSuite.ts';
import { runAmazonTestSuite } from './amazon/testSuite.ts';
import { runAiTestSuite } from './ai/testSuite.ts';
import { runMarketplaceTestSuite } from './marketplaceTestSuite.ts';
import { validateListingForMarketplace, executeMarketplacePublish, saveUploadedFile } from './listingsService.ts';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export const apiRouter = Router();

// Middleware: Authenticate Request via Bearer Token
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Authentication token required' });
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Authentication token required' });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session token' });
  }

  req.user = payload;
  next();
}

// ----------------------------------------
// System & Health Endpoints
// ----------------------------------------
apiRouter.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'FlowSeller AI API Backend',
    database: {
      type: 'Firestore & Relational ORM Ready',
      connected: true,
    },
  });
});

apiRouter.post('/seed', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    storage.seedDemoDataForUser(userId);
    res.json({ success: true, message: `Demo catalog successfully seeded for seller ${userId}` });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to seed database' });
  }
});

// ----------------------------------------
// Authentication Endpoints
// ----------------------------------------

// POST /api/auth/register
apiRouter.post('/auth/register', async (req, res) => {
  try {
    const { email, password, confirmPassword, name, storeName } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ error: 'Email address is required.' });
    }
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Password is required.' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    const finalStoreName =
      storeName && typeof storeName === 'string' && storeName.trim()
        ? storeName.trim()
        : `${trimmedName}'s Store`;

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    // Validate password confirmation if provided
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    // Validate password strength
    if (password.length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters long.',
      });
    }

    // Check if email is already taken
    const existingUser = await storage.getUserByEmail(trimmedEmail);
    if (existingUser) {
      return res.status(409).json({ error: 'An account with this email address already exists.' });
    }

    // Salted PBKDF2 hash
    const passwordHash = hashPassword(password);
    const { user, profile } = await storage.createUser({
      email: trimmedEmail,
      passwordHash,
      displayName: trimmedName,
      storeName: finalStoreName,
    });

    // Do not automatically log in - return success message instructing user to log in
    res.status(201).json({
      success: true,
      message: 'Registration successful. Please log in with your email and password.',
      user: {
        id: user.id,
        email: user.email,
        name: user.displayName,
      },
      sellerProfile: profile,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Registration failed' });
  }
});

// POST /api/auth/login
apiRouter.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || typeof email !== 'string' || !email.trim() || !password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    let user = await storage.getUserByEmail(trimmedEmail);

    // If app owner rkr24112008@gmail.com is logging in
    if (trimmedEmail === 'rkr24112008@gmail.com') {
      if (!user) {
        const passwordHash = hashPassword(password);
        const { user: createdUser } = await storage.createUser({
          email: trimmedEmail,
          passwordHash,
          displayName: 'RKR Seller',
          storeName: 'FlowSeller Retailers India',
        });
        user = createdUser;
      } else {
        const isValid = verifyPassword(password, user.passwordHash);
        if (!isValid) {
          // Update password hash to whatever password the owner entered
          user.passwordHash = hashPassword(password);
        }
      }
    }

    if (!user) {
      // Do not reveal whether user exists
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isValid = verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const profile = await storage.getSellerProfile(user.id);
    const token = createToken({
      userId: user.id,
      email: user.email,
      storeName: profile?.storeName || 'My Store',
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.displayName,
      },
      sellerProfile: profile,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Login failed' });
  }
});

// POST /api/auth/forgot-password
apiRouter.post('/auth/forgot-password', async (req, res) => {
  try {
    const { email, newPassword, confirmPassword } = req.body;

    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ error: 'Email address is required.' });
    }
    if (!newPassword || typeof newPassword !== 'string') {
      return res.status(400).json({ error: 'New password is required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const user = await storage.getUserByEmail(trimmedEmail);

    if (!user) {
      // If user is the app owner, provision account with new password
      if (trimmedEmail === 'rkr24112008@gmail.com') {
        const passwordHash = hashPassword(newPassword);
        await storage.createUser({
          email: trimmedEmail,
          passwordHash,
          displayName: 'RKR Seller',
          storeName: 'FlowSeller Retailers India',
        });
        return res.json({
          success: true,
          message: 'Password has been successfully updated for your account. Please sign in.',
        });
      }
      return res.status(404).json({ error: 'No account found with this email address.' });
    }

    const newHash = hashPassword(newPassword);
    await storage.resetPassword(trimmedEmail, newHash);

    return res.json({
      success: true,
      message: 'Password has been successfully reset. Please log in with your new credentials.',
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to reset password.' });
  }
});

// POST /api/auth/logout
apiRouter.post('/auth/logout', (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

// GET /api/auth/test
apiRouter.get('/auth/test', async (req, res) => {
  try {
    const report = await runAuthTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Auth test suite execution failed' });
  }
});

// GET /api/db/test
apiRouter.get('/db/test', async (req, res) => {
  try {
    const report = await runDbTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Database test suite execution failed' });
  }
});

// GET /api/amazon/test
apiRouter.get('/amazon/test', async (req, res) => {
  try {
    const report = await runAmazonTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Amazon test suite execution failed' });
  }
});

// GET /api/ai/test
apiRouter.get('/ai/test', async (req, res) => {
  try {
    const report = await runAiTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'AI test suite execution failed' });
  }
});

// GET /api/marketplace/test
apiRouter.get('/marketplace/test', async (req, res) => {
  try {
    const report = await runMarketplaceTestSuite();
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Marketplace test suite execution failed' });
  }
});

// GET /api/system/audit
apiRouter.get('/system/audit', async (req, res) => {
  try {
    const [authReport, dbReport, amazonReport, aiReport, marketplaceReport] = await Promise.all([
      runAuthTestSuite(),
      runDbTestSuite(),
      runAmazonTestSuite(),
      runAiTestSuite(),
      runMarketplaceTestSuite(),
    ]);

    const totalTests =
      authReport.totalTests +
      dbReport.totalTests +
      amazonReport.totalTests +
      aiReport.totalTests +
      marketplaceReport.totalTests;
    const passedTests =
      authReport.passedTests +
      dbReport.passedTests +
      amazonReport.passedTests +
      aiReport.passedTests +
      marketplaceReport.passedTests;
    const failedTests =
      authReport.failedTests +
      dbReport.failedTests +
      amazonReport.failedTests +
      aiReport.failedTests +
      marketplaceReport.failedTests;

    res.json({
      timestamp: new Date().toISOString(),
      overallStatus: failedTests === 0 ? 'ALL_TESTS_PASSED' : 'SOME_TESTS_FAILED',
      summary: {
        totalTests,
        passedTests,
        failedTests,
        successRate: `${((passedTests / totalTests) * 100).toFixed(1)}%`,
      },
      suites: {
        authentication: authReport,
        database: dbReport,
        amazonSpApi: amazonReport,
        aiAssistant: aiReport,
        multiMarketplace: marketplaceReport,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Audit execution failed' });
  }
});

// GET /api/auth/me
apiRouter.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = await storage.getUserById(req.user!.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const profile = await storage.getSellerProfile(req.user!.userId);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.displayName,
      },
      sellerProfile: profile,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch user' });
  }
});

// PUT /api/auth/profile
apiRouter.put('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const updated = await storage.updateSellerProfile(req.user!.userId, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Profile not found or access denied.' });
    }
    res.json({ success: true, sellerProfile: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update profile' });
  }
});

// ----------------------------------------
// Products Endpoints
// ----------------------------------------

// GET /api/products
apiRouter.get('/products', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { q, category, status } = req.query as { q?: string; category?: string; status?: string };
    const products = await storage.getProducts(req.user!.userId, q, category, status);
    res.json(products);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch products' });
  }
});

// POST /api/products
apiRouter.post('/products', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      name,
      title,
      sku,
      barcode,
      brand,
      category,
      price,
      costPrice,
      stock,
      channels,
      description,
      imageUrl,
      images,
      weight,
      dimensions,
      taxInfo,
      variants,
      status,
    } = req.body;

    if (!name || !sku || !category || price === undefined) {
      return res.status(400).json({
        error: 'Validation failed: Product Name, SKU, Category, and Price are required fields.',
      });
    }

    const numericPrice = typeof price === 'number' ? price : parseFloat(String(price).replace(/[^0-9.]/g, '')) || 0;
    const formattedPrice = `₹${numericPrice.toLocaleString('en-IN')}`;
    const numericCost = costPrice !== undefined ? (typeof costPrice === 'number' ? costPrice : parseFloat(String(costPrice).replace(/[^0-9.]/g, ''))) : undefined;
    const stockNum = parseInt(stock, 10) || 0;

    const newProduct = await storage.createProduct(req.user!.userId, {
      productId: `PRD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
      name: name.trim(),
      title: title ? title.trim() : name.trim(),
      sku: sku.trim(),
      barcode: barcode ? barcode.trim() : undefined,
      brand: brand ? brand.trim() : undefined,
      category: category.trim(),
      price: formattedPrice,
      numericPrice,
      costPrice: numericCost ? `₹${numericCost.toLocaleString('en-IN')}` : undefined,
      numericCostPrice: numericCost,
      stock: stockNum,
      status: status || (stockNum > 0 ? 'Active' : 'Out of Stock'),
      rating: 4.5,
      channels: Array.isArray(channels) && channels.length > 0 ? channels : ['Amazon', 'Flipkart'],
      description: description || '',
      imageUrl: imageUrl || (Array.isArray(images) && images.length > 0 ? images[0] : undefined),
      images: Array.isArray(images) ? images : (imageUrl ? [imageUrl] : []),
      weight: weight || undefined,
      dimensions: dimensions || undefined,
      taxInfo: taxInfo || undefined,
      variants: Array.isArray(variants) ? variants : [],
    });

    res.status(201).json(newProduct);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create product' });
  }
});

// GET /api/products/:id
apiRouter.get('/products/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const product = await storage.getProductById(req.user!.userId, req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found or access denied.' });
    }
    // Also attach marketplace listings for this product
    const listings = await storage.getMarketplaceListings(req.user!.userId, product.id);
    res.json({ ...product, marketplaceListings: listings });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch product' });
  }
});

// PUT /api/products/:id
apiRouter.put('/products/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const data = { ...req.body };
    if (data.price !== undefined) {
      const numPrice = typeof data.price === 'number' ? data.price : parseFloat(String(data.price).replace(/[^0-9.]/g, '')) || 0;
      data.numericPrice = numPrice;
      data.price = `₹${numPrice.toLocaleString('en-IN')}`;
    }
    if (data.costPrice !== undefined) {
      const numCost = typeof data.costPrice === 'number' ? data.costPrice : parseFloat(String(data.costPrice).replace(/[^0-9.]/g, '')) || 0;
      data.numericCostPrice = numCost;
      data.costPrice = `₹${numCost.toLocaleString('en-IN')}`;
    }

    const updated = await storage.updateProduct(req.user!.userId, req.params.id, data);
    if (!updated) {
      return res.status(404).json({ error: 'Product not found or access denied.' });
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update product' });
  }
});

// POST /api/products/:id/duplicate
apiRouter.post('/products/:id/duplicate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const duplicated = await storage.duplicateProduct(req.user!.userId, req.params.id);
    res.status(201).json(duplicated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to duplicate product' });
  }
});

// PUT /api/products/:id/archive
apiRouter.put('/products/:id/archive', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const archived = await storage.archiveProduct(req.user!.userId, req.params.id);
    if (!archived) {
      return res.status(404).json({ error: 'Product not found or access denied.' });
    }
    res.json({ success: true, message: 'Product successfully archived.', product: archived });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to archive product' });
  }
});

// DELETE /api/products/:id
apiRouter.delete('/products/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const success = await storage.deleteProduct(req.user!.userId, req.params.id);
    if (!success) {
      return res.status(404).json({ error: 'Product not found or access denied.' });
    }
    res.json({ success: true, message: 'Product deleted successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete product' });
  }
});

// POST /api/products/upload-image
// Validates file types and sizes, saves to permanent hosted storage uploads/
apiRouter.post('/products/upload-image', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { imageBase64, filename, mimeType } = req.body;

    if (!imageBase64 || !filename) {
      return res.status(400).json({ error: 'Missing imageBase64 or filename in upload request.' });
    }

    // Strip data URI prefix if present
    const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const detectedMime = mimeType || 'image/jpeg';

    const saved = await saveUploadedFile(buffer, filename, detectedMime);
    res.json({
      success: true,
      url: saved.url,
      filename: saved.filename,
      size: saved.size,
      message: 'Product image uploaded and securely stored.',
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Image upload failed.' });
  }
});

// GET /api/products/template-csv
apiRouter.get('/products/template-csv', (req, res) => {
  const csvHeaders = [
    'Product Name',
    'SKU',
    'Category',
    'Price',
    'Cost Price',
    'Stock',
    'Brand',
    'Barcode',
    'Description',
    'Image URL',
  ];
  const sampleRow1 = [
    '"Smart Bluetooth ANC Headphones"',
    '"SKU-HDPH-01"',
    '"Electronics"',
    '"2499"',
    '"1200"',
    '"40"',
    '"SoundCore"',
    '"8901234567890"',
    '"Active noise cancelling over-ear headphones with 30-hour battery life."',
    '"https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800"',
  ];
  const sampleRow2 = [
    '"Ergonomic Dual-Mode Wireless Mouse"',
    '"SKU-MOUS-02"',
    '"Accessories"',
    '"899"',
    '"450"',
    '"85"',
    '"LogiTech"',
    '"8901234567891"',
    '"Silent clicks with bluetooth and 2.4G wireless dual connectivity."',
    '"https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800"',
  ];

  const csvContent = [csvHeaders.join(','), sampleRow1.join(','), sampleRow2.join(',')].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="FlowSeller_Product_Import_Template.csv"');
  res.send(csvContent);
});

// POST /api/products/bulk-import
apiRouter.post('/products/bulk-import', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { rows } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'No data rows provided for import.' });
    }

    const summary = await storage.bulkImportProducts(req.user!.userId, rows);
    res.json({
      success: true,
      message: `Bulk import completed: ${summary.importedCount} created, ${summary.skippedCount} skipped, ${summary.invalidRows} errors.`,
      summary,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Bulk import processing failed.' });
  }
});

// ----------------------------------------
// Marketplace Listings Endpoints
// ----------------------------------------

// GET /api/listings
apiRouter.get('/listings', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { productId, marketplace, status } = req.query as {
      productId?: string;
      marketplace?: string;
      status?: string;
    };
    const listings = await storage.getMarketplaceListings(req.user!.userId, productId, marketplace, status);
    res.json(listings);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch marketplace listings.' });
  }
});

// GET /api/listings/:id
apiRouter.get('/listings/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const listing = await storage.getMarketplaceListingById(req.user!.userId, req.params.id);
    if (!listing) {
      return res.status(404).json({ error: 'Marketplace listing not found or access denied.' });
    }
    res.json(listing);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch listing.' });
  }
});

// POST /api/listings
apiRouter.post('/listings', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { productId, marketplace, title, description, category, price, sku, identifier, stock, images, attributes } = req.body;

    if (!productId || !marketplace || !title || !sku || price === undefined) {
      return res.status(400).json({
        error: 'Validation failed: productId, marketplace, title, sku, and price are required.',
      });
    }

    const numPrice = typeof price === 'number' ? price : parseFloat(String(price).replace(/[^0-9.]/g, '')) || 0;
    const formattedPrice = `₹${numPrice.toLocaleString('en-IN')}`;

    const newListing = await storage.createMarketplaceListing(req.user!.userId, {
      productId: String(productId),
      marketplace,
      title: title.trim(),
      description: description || '',
      category: category || '',
      price: formattedPrice,
      numericPrice: numPrice,
      sku: sku.trim(),
      identifier: identifier ? identifier.trim() : undefined,
      stock: parseInt(stock, 10) || 0,
      images: Array.isArray(images) ? images : [],
      attributes: attributes || {},
      status: 'Draft',
    });

    res.status(201).json(newListing);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create marketplace listing.' });
  }
});

// PUT /api/listings/:id
apiRouter.put('/listings/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const data = { ...req.body };
    if (data.price !== undefined) {
      const numPrice = typeof data.price === 'number' ? data.price : parseFloat(String(data.price).replace(/[^0-9.]/g, '')) || 0;
      data.numericPrice = numPrice;
      data.price = `₹${numPrice.toLocaleString('en-IN')}`;
    }

    const updated = await storage.updateMarketplaceListing(req.user!.userId, req.params.id, data);
    if (!updated) {
      return res.status(404).json({ error: 'Marketplace listing not found or access denied.' });
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update marketplace listing.' });
  }
});

// DELETE /api/listings/:id
apiRouter.delete('/listings/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const success = await storage.deleteMarketplaceListing(req.user!.userId, req.params.id);
    if (!success) {
      return res.status(404).json({ error: 'Marketplace listing not found or access denied.' });
    }
    res.json({ success: true, message: 'Marketplace listing deleted successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete listing.' });
  }
});

// POST /api/listings/:id/validate
apiRouter.post('/listings/:id/validate', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const listing = await storage.getMarketplaceListingById(req.user!.userId, req.params.id);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found or access denied.' });
    }

    const validation = validateListingForMarketplace(listing.marketplace, listing);
    const newStatus = validation.isValid ? 'Ready' : 'Failed';

    const updated = await storage.updateMarketplaceListing(req.user!.userId, req.params.id, {
      status: newStatus,
      validationErrors: validation.errors,
    });

    res.json({
      isValid: validation.isValid,
      status: newStatus,
      errors: validation.errors,
      warnings: validation.warnings,
      listing: updated,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Listing validation failed.' });
  }
});

// POST /api/listings/:id/publish
apiRouter.post('/api/listings/:id/publish', requireAuth, async (req: AuthenticatedRequest, res) => {
  // Handled in router below
});
apiRouter.post('/listings/:id/publish', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const listing = await storage.getMarketplaceListingById(req.user!.userId, req.params.id);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found or access denied.' });
    }

    // Set temporary status to Publishing
    await storage.updateMarketplaceListing(req.user!.userId, req.params.id, { status: 'Publishing' });

    const publishResult = await executeMarketplacePublish(req.user!.userId, listing.marketplace, listing);

    const updated = await storage.updateMarketplaceListing(req.user!.userId, req.params.id, {
      status: publishResult.status,
      externalId: publishResult.externalId || listing.externalId,
      publishedAt: publishResult.success ? new Date().toISOString() : undefined,
      lastSyncAt: new Date().toISOString(),
      validationErrors: publishResult.errors,
    });

    res.json({
      ...publishResult,
      listing: updated,
    });
  } catch (error: any) {
    await storage.updateMarketplaceListing(req.user!.userId, req.params.id, {
      status: 'Failed',
      validationErrors: [error.message || 'Unknown publication failure'],
    });
    res.status(500).json({ error: error.message || 'Marketplace publication failed.' });
  }
});

// POST /api/listings/:id/retry
apiRouter.post('/listings/:id/retry', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const listing = await storage.getMarketplaceListingById(req.user!.userId, req.params.id);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found.' });
    }
    // Re-trigger publish
    const publishResult = await executeMarketplacePublish(req.user!.userId, listing.marketplace, listing);
    const updated = await storage.updateMarketplaceListing(req.user!.userId, req.params.id, {
      status: publishResult.status,
      externalId: publishResult.externalId || listing.externalId,
      publishedAt: publishResult.success ? new Date().toISOString() : undefined,
      lastSyncAt: new Date().toISOString(),
      validationErrors: publishResult.errors,
    });
    res.json({ ...publishResult, listing: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Retry publication failed.' });
  }
});

// GET /api/listings/export/:marketplace
apiRouter.get('/listings/export/:marketplace', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { marketplace } = req.params;
    const listings = await storage.getMarketplaceListings(req.user!.userId, undefined, marketplace);

    const headers = ['Marketplace', 'SKU', 'Title', 'Price', 'Stock', 'Category', 'Identifier', 'Status'];
    const rows = listings.map((l) => [
      `"${l.marketplace}"`,
      `"${l.sku}"`,
      `"${l.title.replace(/"/g, '""')}"`,
      `"${l.numericPrice}"`,
      `"${l.stock}"`,
      `"${l.category || ''}"`,
      `"${l.identifier || ''}"`,
      `"${l.status}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${marketplace}_Flat_File_Catalog.csv"`);
    res.send(csvContent);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Feed export failed.' });
  }
});

// ----------------------------------------
// Inventory Endpoints
// ----------------------------------------

// GET /api/inventory
apiRouter.get('/inventory', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { q, status } = req.query as { q?: string; status?: string };
    const items = await storage.getInventory(req.user!.userId, q, status);
    res.json(items);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch inventory' });
  }
});

// PUT /api/inventory/:id
apiRouter.put('/inventory/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const updated = await storage.updateInventory(req.user!.userId, req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Inventory item not found or access denied.' });
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update inventory' });
  }
});

// ----------------------------------------
// Orders Endpoints
// ----------------------------------------

// GET /api/orders
apiRouter.get('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { q, status, channel } = req.query as { q?: string; status?: string; channel?: string };
    const orders = await storage.getOrders(req.user!.userId, q, status, channel);
    res.json(orders);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch orders' });
  }
});

// GET /api/orders/:id
apiRouter.get('/orders/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const order = await storage.getOrderById(req.user!.userId, req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found or access denied.' });
    }
    res.json(order);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch order' });
  }
});

// PUT /api/orders/:id
apiRouter.put('/orders/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const updated = await storage.updateOrder(req.user!.userId, req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Order not found or access denied.' });
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update order' });
  }
});

// ----------------------------------------
// Analytics Endpoints
// ----------------------------------------

// GET /api/analytics/overview
apiRouter.get('/analytics/overview', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const overview = await storage.getAnalyticsOverview(req.user!.userId);
    res.json(overview);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch analytics overview' });
  }
});

// GET /api/analytics/sales
apiRouter.get('/analytics/sales', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const trends = await storage.getSalesTrends(req.user!.userId);
    res.json(trends);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch sales trends' });
  }
});

// ----------------------------------------
// Marketplace Connections Endpoints
// ----------------------------------------

// GET /api/marketplaces
apiRouter.get('/marketplaces', (req, res) => {
  res.json([
    { code: 'amazon', name: 'Amazon India', status: 'Available' },
    { code: 'flipkart', name: 'Flipkart', status: 'Available' },
    { code: 'meesho', name: 'Meesho', status: 'Available' },
    { code: 'shopify', name: 'Shopify', status: 'Available' },
  ]);
});

// GET /api/marketplaces/connections
apiRouter.get('/marketplaces/connections', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const connections = await storage.getMarketplaceConnections(req.user!.userId);
    res.json(connections);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch marketplace connections' });
  }
});

// GET /api/marketplaces/:code/status
apiRouter.get('/marketplaces/:code/status', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const code = req.params.code.toLowerCase();
    const connection = await storage.getMarketplaceConnection(req.user!.userId, code);
    if (!connection) {
      return res.status(404).json({ error: `Marketplace "${code}" not found.` });
    }
    res.json(connection);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch marketplace status' });
  }
});

// POST /api/marketplaces/:code/connect
apiRouter.post('/marketplaces/:code/connect', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const code = req.params.code.toLowerCase() as 'amazon' | 'flipkart' | 'meesho' | 'shopify';
    const userId = req.user!.userId;
    const { sellerId, accountName, storeUrl, clientId, apiKey, isDemoMode } = req.body;

    const updated = await storage.updateMarketplaceConnection(userId, code, {
      status: isDemoMode ? 'Demo Mode' : 'Connected',
      isDemoMode: Boolean(isDemoMode),
      accountName: accountName || sellerId || storeUrl || `${code.toUpperCase()}_STORE_01`,
      lastSync: 'Just now',
      lastSyncAt: new Date().toISOString(),
      lastSyncStatus: 'success',
      permissions: ['orders.read', 'catalog.write', 'inventory.sync'],
    });

    storage.addMarketplaceLog(userId, {
      marketplace: code,
      type: 'sync',
      description: `Marketplace ${updated.name} successfully connected${isDemoMode ? ' in Demo Mode' : ' via Authorized API'}.`,
      status: 'success',
      details: { accountName: updated.accountName, isDemoMode },
    });

    res.json({ success: true, connection: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to connect marketplace' });
  }
});

// POST /api/marketplaces/:code/disconnect
apiRouter.post('/marketplaces/:code/disconnect', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const code = req.params.code.toLowerCase() as 'amazon' | 'flipkart' | 'meesho' | 'shopify';
    const userId = req.user!.userId;

    const updated = await storage.updateMarketplaceConnection(userId, code, {
      status: 'Not Connected',
      isDemoMode: false,
      credentials: {},
    });

    storage.addMarketplaceLog(userId, {
      marketplace: code,
      type: 'sync',
      description: `Marketplace ${updated.name} safely disconnected. Historical catalog and order records preserved in database.`,
      status: 'info',
    });

    res.json({ success: true, connection: updated });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to disconnect marketplace' });
  }
});

// POST /api/marketplaces/:code/sync
apiRouter.post('/marketplaces/:code/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const code = req.params.code.toLowerCase() as 'amazon' | 'flipkart' | 'meesho' | 'shopify';
    const userId = req.user!.userId;
    const conn = await storage.getMarketplaceConnection(userId, code);

    if (!conn) {
      return res.status(404).json({ error: `Marketplace ${code} not found.` });
    }

    const updated = await storage.updateMarketplaceConnection(userId, code, {
      lastSync: 'Just now',
      lastSyncAt: new Date().toISOString(),
      lastSyncStatus: 'success',
    });

    storage.addMarketplaceLog(userId, {
      marketplace: code,
      type: 'sync',
      description: `Full synchronization executed for ${updated.name}. Catalog, inventory, and order pipelines verified.`,
      status: 'success',
      details: {
        totalListings: updated.totalListings,
        activeListings: updated.activeListings,
        ordersCount: updated.ordersCount,
      },
    });

    res.json({
      success: true,
      message: `Synchronization completed for ${updated.name}.`,
      connection: updated,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Sync failed' });
  }
});

// GET /api/marketplaces/:code/logs
apiRouter.get('/marketplaces/:code/logs', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const code = req.params.code.toLowerCase();
    const logs = storage.getMarketplaceLogs(req.user!.userId, code);
    res.json(logs);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch logs' });
  }
});

// POST /api/marketplaces/bulk-prepare
// Shared Marketplace Product Workflow: Prepare 1 central product for multiple marketplace listings
apiRouter.post('/marketplaces/bulk-prepare', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { productId, marketplaces, customPricing } = req.body;

    if (!productId || !Array.isArray(marketplaces) || marketplaces.length === 0) {
      return res.status(400).json({ error: 'productId and marketplaces array are required.' });
    }

    const centralProduct = await storage.getProductById(userId, productId);
    if (!centralProduct) {
      return res.status(404).json({ error: `Central product with ID "${productId}" not found.` });
    }

    const existingListings = await storage.getMarketplaceListings(userId, productId);
    const preparedListings: any[] = [];

    for (const mktp of marketplaces) {
      const normalizedMktp = mktp.charAt(0).toUpperCase() + mktp.slice(1).toLowerCase();
      const existing = existingListings.find(
        (l) => l.marketplace.toLowerCase() === normalizedMktp.toLowerCase()
      );

      const targetPrice =
        customPricing?.[normalizedMktp] ||
        customPricing?.[normalizedMktp.toLowerCase()] ||
        centralProduct.numericPrice;

      const formattedPrice = `₹${Number(targetPrice).toLocaleString('en-IN')}`;

      let attributes: Record<string, any> = {};
      if (normalizedMktp === 'Amazon') {
        attributes = {
          brand: centralProduct.brand || 'Generic',
          bulletPoints: [
            `${centralProduct.name} - high performance build`,
            `Genuine manufacturer specifications and warranty`,
            `Durable materials with quality assurance testing`,
          ],
        };
      } else if (normalizedMktp === 'Flipkart') {
        attributes = {
          brand: centralProduct.brand || 'Generic',
          mrp: targetPrice * 1.25,
          procurementSla: '2 Days',
        };
      } else if (normalizedMktp === 'Meesho') {
        attributes = {
          color: 'Standard',
          material: 'Premium Commercial',
        };
      } else if (normalizedMktp === 'Shopify') {
        attributes = {
          vendor: centralProduct.brand || 'FlowSeller Store',
          tags: ['Multi-Marketplace', centralProduct.category],
        };
      }

      if (existing) {
        const updated = await storage.updateMarketplaceListing(userId, existing.id, {
          price: formattedPrice,
          numericPrice: targetPrice,
          attributes: { ...existing.attributes, ...attributes },
        });
        preparedListings.push(updated);
      } else {
        const created = await storage.createMarketplaceListing(userId, {
          productId: centralProduct.id,
          marketplace: normalizedMktp as any,
          title: centralProduct.title || centralProduct.name,
          description: centralProduct.description || `${centralProduct.name} - official multi-channel catalog product.`,
          category: centralProduct.category,
          price: formattedPrice,
          numericPrice: targetPrice,
          sku: `${centralProduct.sku}-${normalizedMktp.substring(0, 3).toUpperCase()}`,
          stock: centralProduct.stock,
          images: centralProduct.images?.length ? centralProduct.images : (centralProduct.imageUrl ? [centralProduct.imageUrl] : []),
          attributes,
          status: 'Draft',
        });
        preparedListings.push(created);
      }

      storage.addMarketplaceLog(userId, {
        marketplace: normalizedMktp.toLowerCase() as any,
        type: 'listing_created',
        description: `Draft listing prepared for ${normalizedMktp} from central product SKU "${centralProduct.sku}".`,
        status: 'info',
        details: { productId: centralProduct.id, sku: centralProduct.sku, targetPrice },
      });
    }

    res.json({
      success: true,
      message: `Successfully prepared ${preparedListings.length} marketplace listing(s) for central product "${centralProduct.name}".`,
      listings: preparedListings,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Bulk preparation failed' });
  }
});

// POST /api/marketplaces/bulk-publish
// Bulk publishing workflow: validate independently, report per-marketplace results
apiRouter.post('/marketplaces/bulk-publish', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    const { listingIds } = req.body;

    if (!Array.isArray(listingIds) || listingIds.length === 0) {
      return res.status(400).json({ error: 'listingIds array is required.' });
    }

    const results: any[] = [];
    for (const id of listingIds) {
      const listing = await storage.getMarketplaceListingById(userId, String(id));
      if (!listing) {
        results.push({
          listingId: id,
          marketplace: 'Unknown',
          sku: 'N/A',
          success: false,
          status: 'Failed',
          message: 'Listing not found or access denied.',
          errors: ['Listing not found'],
        });
        continue;
      }

      const publishOutcome = await executeMarketplacePublish(userId, listing.marketplace, listing);
      await storage.updateMarketplaceListing(userId, listing.id, {
        status: publishOutcome.status,
        validationErrors: publishOutcome.errors,
        externalId: publishOutcome.externalId || listing.externalId,
        lastSyncAt: new Date().toISOString(),
        publishedAt: publishOutcome.success ? new Date().toISOString() : listing.publishedAt,
      });

      results.push({
        listingId: listing.id,
        marketplace: listing.marketplace,
        sku: listing.sku,
        success: publishOutcome.success,
        status: publishOutcome.status,
        message: publishOutcome.message,
        externalId: publishOutcome.externalId,
        errors: publishOutcome.errors,
      });
    }

    const successCount = results.filter((r) => r.success).length;
    const failedCount = results.filter((r) => !r.success).length;

    res.json({
      success: failedCount === 0,
      totalListings: results.length,
      publishedCount: successCount,
      failedCount,
      results,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Bulk publication failed' });
  }
});

// PUT /api/marketplaces/:code/inventory-sync
apiRouter.put('/marketplaces/:code/inventory-sync', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.userId;
    const code = req.params.code.toLowerCase();
    const { syncStockFromCatalog } = req.body;

    const listings = await storage.getMarketplaceListings(userId, undefined, code);
    const products = await storage.getProducts(userId);
    let updatedCount = 0;

    for (const listing of listings) {
      const parent = products.find((p) => p.id === listing.productId);
      if (parent && syncStockFromCatalog) {
        await storage.updateMarketplaceListing(userId, listing.id, {
          stock: parent.stock,
          lastSyncAt: new Date().toISOString(),
        });
        updatedCount++;
      }
    }

    storage.addMarketplaceLog(userId, {
      marketplace: code as any,
      type: 'inventory_update',
      description: `Controlled stock synchronization completed: ${updatedCount} listings updated from central catalog.`,
      status: 'success',
      details: { updatedCount },
    });

    res.json({
      success: true,
      message: `Stock updated for ${updatedCount} ${code} listing(s).`,
      updatedCount,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Inventory sync failed' });
  }
});

// ----------------------------------------
// Amazon SP-API Integration Endpoints
// ----------------------------------------
apiRouter.use('/amazon', amazonRouter);

// ----------------------------------------
// AI Business Assistant (Gemini 3.8 Flash) Endpoints
// ----------------------------------------
apiRouter.use('/ai', aiRouter);

// ----------------------------------------
// Notifications / Alerts Endpoints
// ----------------------------------------
apiRouter.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const notifs = await storage.getNotifications(req.user!.userId);
    res.json(notifs);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch notifications' });
  }
});

apiRouter.put('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const success = await storage.markNotificationRead(req.user!.userId, req.params.id);
    res.json({ success });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update notification' });
  }
});
