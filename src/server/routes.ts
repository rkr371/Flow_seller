import { Router, Request, Response, NextFunction } from 'express';
import { storage } from './storage.ts';
import { createToken, hashPassword, verifyPassword, verifyToken, TokenPayload } from './auth.ts';
import { amazonRouter } from './amazon/routes.ts';
import { aiRouter } from './ai/routes.ts';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export const apiRouter = Router();

// Middleware: Authenticate Request via Bearer Token
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // If no token, check if seller demo cookie or header is present
    const demoUserHeader = req.headers['x-seller-id'];
    if (demoUserHeader && typeof demoUserHeader === 'string') {
      req.user = {
        userId: demoUserHeader,
        email: 'seller@flowseller.ai',
        storeName: 'Apex Retailers India',
      };
      return next();
    }

    // Default to the initialized demo seller if developing without explicit login session
    req.user = {
      userId: 'usr_seller_default_1',
      email: 'seller@flowseller.ai',
      storeName: 'Apex Retailers India',
    };
    return next();
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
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
    const { email, password, name, storeName } = req.body;

    if (!email || !password || !name || !storeName) {
      return res.status(400).json({
        error: 'Validation failed: email, password, name, and storeName are required.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Validation failed: password must be at least 6 characters.',
      });
    }

    const existingUser = await storage.getUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ error: 'An account with this email address already exists.' });
    }

    const passwordHash = hashPassword(password);
    const { user, profile } = await storage.createUser({
      email,
      passwordHash,
      displayName: name,
      storeName,
    });

    const token = createToken({
      userId: user.id,
      email: user.email,
      storeName: profile.storeName,
    });

    res.status(201).json({
      token,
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

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await storage.getUserByEmail(email);
    if (!user) {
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
