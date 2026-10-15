import { Router, Request, Response, NextFunction } from 'express';
import { storage } from './storage.ts';
import { createToken, hashPassword, verifyPassword, verifyToken, TokenPayload } from './auth.ts';
import { amazonRouter } from './amazon/routes.ts';
import { aiRouter } from './ai/routes.ts';
import { runAuthTestSuite } from './authTestSuite.ts';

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
    const { name, sku, category, price, stock, channels, description } = req.body;

    if (!name || !sku || !category || price === undefined) {
      return res.status(400).json({
        error: 'Validation failed: name, sku, category, and price are required fields.',
      });
    }

    const numericPrice = typeof price === 'number' ? price : parseFloat(String(price).replace(/[^0-9.]/g, '')) || 0;
    const formattedPrice = `₹${numericPrice.toLocaleString('en-IN')}`;
    const stockNum = parseInt(stock, 10) || 0;

    const newProduct = await storage.createProduct(req.user!.userId, {
      productId: `PRD-${Math.floor(100 + Math.random() * 900)}`,
      name,
      sku,
      category,
      price: formattedPrice,
      numericPrice,
      stock: stockNum,
      status: stockNum > 0 ? 'Active' : 'Out of Stock',
      rating: 4.5,
      channels: Array.isArray(channels) ? channels : ['Amazon', 'Flipkart'],
      description: description || '',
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
    res.json(product);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch product' });
  }
});

// PUT /api/products/:id
apiRouter.put('/products/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const updated = await storage.updateProduct(req.user!.userId, req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Product not found or access denied.' });
    }
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update product' });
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
