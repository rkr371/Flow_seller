import { getMongoDb, isMongoConnected } from './mongodb.ts';
import {
  COLLECTIONS,
  UserDoc,
  BusinessDoc,
  ProductDoc,
  ProductImageDoc,
  InventoryDoc,
  OrderDoc,
  OrderItemDoc,
  MarketplaceConnectionDoc,
  MarketplaceListingDoc,
  SyncJobDoc,
  AutomationRuleDoc,
  NotificationDoc,
  BusinessExpenseDoc,
  AiInsightDoc,
  ActivityLogDoc,
  SubscriptionDoc,
} from './mongoSchemas.ts';

// ============================================================================
// MongoDB Data Access Layer (Multi-Tenant Scoped)
// ============================================================================

export class MongoStorage {
  // --------------------------------------------------------------------------
  // Users & Multi-Tenant Business Membership
  // --------------------------------------------------------------------------

  async getUserByEmail(email: string): Promise<UserDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    const normalized = email.toLowerCase().trim();
    return db.collection<UserDoc>(COLLECTIONS.USERS).findOne({ email: normalized });
  }

  async getUserById(id: string): Promise<UserDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    return db.collection<UserDoc>(COLLECTIONS.USERS).findOne({ id });
  }

  async createUser(user: Omit<UserDoc, 'createdAt' | 'updatedAt'>, business: Omit<BusinessDoc, 'createdAt' | 'updatedAt'>): Promise<{ user: UserDoc; business: BusinessDoc } | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const now = new Date();
    const newUser: UserDoc = {
      ...user,
      email: user.email.toLowerCase().trim(),
      createdAt: now,
      updatedAt: now,
    };

    const newBusiness: BusinessDoc = {
      ...business,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection<UserDoc>(COLLECTIONS.USERS).insertOne(newUser);
    await db.collection<BusinessDoc>(COLLECTIONS.BUSINESSES).insertOne(newBusiness);

    return { user: newUser, business: newBusiness };
  }

  async getBusinessById(businessId: string): Promise<BusinessDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    return db.collection<BusinessDoc>(COLLECTIONS.BUSINESSES).findOne({ id: businessId });
  }

  async getBusinessByOwnerId(userId: string): Promise<BusinessDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    return db.collection<BusinessDoc>(COLLECTIONS.BUSINESSES).findOne({ ownerId: userId });
  }

  async getBusinessForUser(userId: string): Promise<BusinessDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    // Check if user is owner or member
    let biz = await db.collection<BusinessDoc>(COLLECTIONS.BUSINESSES).findOne({ ownerId: userId });
    if (!biz) {
      biz = await db.collection<BusinessDoc>(COLLECTIONS.BUSINESSES).findOne({ memberUserIds: userId });
    }
    return biz;
  }

  async updateBusiness(businessId: string, data: Partial<BusinessDoc>): Promise<BusinessDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    const cleanData = { ...data, updatedAt: new Date() };
    delete (cleanData as any)._id;
    delete (cleanData as any).id;

    await db.collection<BusinessDoc>(COLLECTIONS.BUSINESSES).updateOne(
      { id: businessId },
      { $set: cleanData }
    );
    return this.getBusinessById(businessId);
  }

  /**
   * Validates server-side that the authenticated user actually owns or is a member of the business.
   */
  async verifyUserBusinessAccess(userId: string, businessId: string): Promise<boolean> {
    if (!userId || !businessId) return false;
    const db = await getMongoDb();
    if (!db) return false;
    const biz = await db.collection<BusinessDoc>(COLLECTIONS.BUSINESSES).findOne({
      id: businessId,
      $or: [{ ownerId: userId }, { memberUserIds: userId }],
    });
    return !!biz;
  }

  // --------------------------------------------------------------------------
  // Products Management
  // --------------------------------------------------------------------------

  async getProducts(
    businessId: string,
    options?: { query?: string; category?: string; status?: string; page?: number; limit?: number }
  ): Promise<{ products: ProductDoc[]; total: number; page: number; totalPages: number }> {
    const db = await getMongoDb();
    if (!db) return { products: [], total: 0, page: 1, totalPages: 0 };

    const filter: any = { businessId };

    if (options?.category && options.category !== 'All') {
      filter.category = options.category;
    }

    if (options?.status && options.status !== 'All') {
      filter.status = options.status;
    }

    if (options?.query && options.query.trim()) {
      const q = options.query.trim();
      const regex = new RegExp(q, 'i');
      filter.$or = [
        { name: regex },
        { title: regex },
        { sku: regex },
        { brand: regex },
        { category: regex },
      ];
    }

    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 50));
    const skip = (page - 1) * limit;

    const total = await db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).countDocuments(filter);
    const products = await db
      .collection<ProductDoc>(COLLECTIONS.PRODUCTS)
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    return {
      products,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async getProductById(businessId: string, id: string): Promise<ProductDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    return db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).findOne({
      businessId,
      $or: [{ id }, { productId: id }],
    });
  }

  async createProduct(businessId: string, product: Partial<ProductDoc>): Promise<ProductDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const now = new Date();
    const id = product.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const productId = product.productId || `PRD-${Date.now().toString().slice(-4)}`;

    const newProd: ProductDoc = {
      id,
      businessId,
      productId,
      name: product.name || 'Untitled Product',
      title: product.title || product.name || 'Untitled Product',
      sku: product.sku || `SKU-${Date.now()}`,
      barcode: product.barcode,
      brand: product.brand,
      category: product.category || 'General',
      price: product.price || '₹0',
      numericPrice: product.numericPrice ?? 0,
      costPrice: product.costPrice,
      numericCostPrice: product.numericCostPrice,
      stock: product.stock ?? 0,
      status: product.status || (product.stock && product.stock > 0 ? 'Active' : 'Draft'),
      rating: product.rating ?? 4.5,
      channels: product.channels || ['Amazon', 'Flipkart'],
      description: product.description || '',
      imageUrl: product.imageUrl,
      images: product.images || (product.imageUrl ? [product.imageUrl] : []),
      weight: product.weight,
      dimensions: product.dimensions,
      taxInfo: product.taxInfo,
      variants: product.variants || [],
      isDemo: product.isDemo ?? false,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).insertOne(newProd);

    // Auto-sync to inventory collection
    await this.syncProductToInventory(businessId, newProd);

    return newProd;
  }

  async updateProduct(businessId: string, id: string, data: Partial<ProductDoc>): Promise<ProductDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const clean = { ...data, updatedAt: new Date() };
    delete (clean as any)._id;
    delete (clean as any).id;
    delete (clean as any).businessId;

    await db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).updateOne(
      { businessId, $or: [{ id }, { productId: id }] },
      { $set: clean }
    );

    const updated = await this.getProductById(businessId, id);
    if (updated) {
      await this.syncProductToInventory(businessId, updated);
    }
    return updated;
  }

  async deleteProduct(businessId: string, id: string): Promise<boolean> {
    const db = await getMongoDb();
    if (!db) return false;

    const res = await db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).deleteOne({
      businessId,
      $or: [{ id }, { productId: id }],
    });
    return res.deletedCount > 0;
  }

  async archiveProduct(businessId: string, id: string): Promise<boolean> {
    const db = await getMongoDb();
    if (!db) return false;

    const res = await db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).updateOne(
      { businessId, $or: [{ id }, { productId: id }] },
      { $set: { status: 'Archived', updatedAt: new Date() } }
    );
    return res.modifiedCount > 0;
  }

  async duplicateProduct(businessId: string, id: string): Promise<ProductDoc | null> {
    const original = await this.getProductById(businessId, id);
    if (!original) return null;

    const copyNum = Math.floor(Math.random() * 900) + 100;
    const duplicated: Partial<ProductDoc> = {
      ...original,
      id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      productId: `PRD-${Date.now().toString().slice(-4)}`,
      name: `${original.name} (Copy)`,
      title: `${original.title} (Copy)`,
      sku: `${original.sku}-COPY-${copyNum}`,
      status: 'Draft',
    };
    delete (duplicated as any)._id;

    return this.createProduct(businessId, duplicated);
  }

  // --------------------------------------------------------------------------
  // Product Images Metadata
  // --------------------------------------------------------------------------

  async saveImageMetadata(meta: Omit<ProductImageDoc, 'createdAt' | 'updatedAt'>): Promise<ProductImageDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const now = new Date();
    const doc: ProductImageDoc = {
      ...meta,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection<ProductImageDoc>(COLLECTIONS.PRODUCT_IMAGES).insertOne(doc);
    return doc;
  }

  async getProductImages(businessId: string, productId?: string): Promise<ProductImageDoc[]> {
    const db = await getMongoDb();
    if (!db) return [];
    const filter: any = { businessId };
    if (productId) filter.productId = productId;
    return db.collection<ProductImageDoc>(COLLECTIONS.PRODUCT_IMAGES).find(filter).sort({ createdAt: -1 }).toArray();
  }

  // --------------------------------------------------------------------------
  // Inventory Management
  // --------------------------------------------------------------------------

  private async syncProductToInventory(businessId: string, product: ProductDoc): Promise<void> {
    const db = await getMongoDb();
    if (!db) return;

    const inv = await db.collection<InventoryDoc>(COLLECTIONS.INVENTORY).findOne({
      businessId,
      sku: product.sku,
    });

    const now = new Date();
    if (!inv) {
      const newInv: InventoryDoc = {
        id: `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        businessId,
        invId: `INV-${Date.now().toString().slice(-4)}`,
        sku: product.sku,
        product: product.name,
        totalStock: product.stock,
        available: Math.max(0, product.stock - 2),
        reserved: Math.min(2, product.stock),
        marketplace: (product.channels || []).join(', ') || 'All Channels',
        status: product.stock > 10 ? 'In Stock' : product.stock > 0 ? 'Low Stock' : 'Out of Stock',
        category: product.category,
        unitPrice: product.price,
        reorderLevel: 15,
        daysRemaining: Math.max(5, Math.floor(product.stock / 2)),
        createdAt: now,
        updatedAt: now,
      };
      await db.collection<InventoryDoc>(COLLECTIONS.INVENTORY).insertOne(newInv);
    } else {
      await db.collection<InventoryDoc>(COLLECTIONS.INVENTORY).updateOne(
        { businessId, sku: product.sku },
        {
          $set: {
            product: product.name,
            totalStock: product.stock,
            available: Math.max(0, product.stock - inv.reserved),
            status: product.stock > 10 ? 'In Stock' : product.stock > 0 ? 'Low Stock' : 'Out of Stock',
            unitPrice: product.price,
            updatedAt: now,
          },
        }
      );
    }
  }

  async getInventory(
    businessId: string,
    options?: { query?: string; status?: string; page?: number; limit?: number }
  ): Promise<{ items: InventoryDoc[]; total: number; page: number; totalPages: number }> {
    const db = await getMongoDb();
    if (!db) return { items: [], total: 0, page: 1, totalPages: 0 };

    const filter: any = { businessId };
    if (options?.status && options.status !== 'All') {
      filter.status = options.status;
    }
    if (options?.query && options.query.trim()) {
      const q = options.query.trim();
      const regex = new RegExp(q, 'i');
      filter.$or = [{ sku: regex }, { product: regex }, { category: regex }, { marketplace: regex }];
    }

    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 50));
    const skip = (page - 1) * limit;

    const total = await db.collection<InventoryDoc>(COLLECTIONS.INVENTORY).countDocuments(filter);
    const items = await db
      .collection<InventoryDoc>(COLLECTIONS.INVENTORY)
      .find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    return { items, total, page, totalPages: Math.ceil(total / limit) || 1 };
  }

  async updateInventoryStock(
    businessId: string,
    sku: string,
    availableDeltaOrTotal: number,
    isAbsolute: boolean = true
  ): Promise<InventoryDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const existing = await db.collection<InventoryDoc>(COLLECTIONS.INVENTORY).findOne({ businessId, sku });
    if (!existing) return null;

    const newAvailable = isAbsolute ? availableDeltaOrTotal : existing.available + availableDeltaOrTotal;
    const totalStock = newAvailable + existing.reserved;
    const status = totalStock > 10 ? 'In Stock' : totalStock > 0 ? 'Low Stock' : 'Out of Stock';

    await db.collection<InventoryDoc>(COLLECTIONS.INVENTORY).updateOne(
      { businessId, sku },
      {
        $set: {
          available: Math.max(0, newAvailable),
          totalStock: Math.max(0, totalStock),
          status,
          updatedAt: new Date(),
        },
      }
    );

    return db.collection<InventoryDoc>(COLLECTIONS.INVENTORY).findOne({ businessId, sku });
  }

  // --------------------------------------------------------------------------
  // Orders & Order Items (Strict Duplicate Protection via Unique Compound Index)
  // --------------------------------------------------------------------------

  async getOrders(
    businessId: string,
    options?: { query?: string; status?: string; marketplace?: string; page?: number; limit?: number }
  ): Promise<{ orders: OrderDoc[]; total: number; page: number; totalPages: number }> {
    const db = await getMongoDb();
    if (!db) return { orders: [], total: 0, page: 1, totalPages: 0 };

    const filter: any = { businessId };
    if (options?.status && options.status !== 'All') {
      filter.status = options.status;
    }
    if (options?.marketplace && options.marketplace !== 'All') {
      filter.marketplace = new RegExp(options.marketplace, 'i');
    }
    if (options?.query && options.query.trim()) {
      const q = options.query.trim();
      const regex = new RegExp(q, 'i');
      filter.$or = [
        { orderId: regex },
        { externalOrderId: regex },
        { customer: regex },
        { product: regex },
        { marketplace: regex },
      ];
    }

    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 50));
    const skip = (page - 1) * limit;

    const total = await db.collection<OrderDoc>(COLLECTIONS.ORDERS).countDocuments(filter);
    const orders = await db
      .collection<OrderDoc>(COLLECTIONS.ORDERS)
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    return { orders, total, page, totalPages: Math.ceil(total / limit) || 1 };
  }

  async createOrder(businessId: string, order: Partial<OrderDoc>): Promise<{ order: OrderDoc; isDuplicate: boolean } | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const externalOrderId = order.externalOrderId || order.orderId || `EXT-${Date.now()}`;
    const marketplace = order.marketplace || 'Amazon';

    // Atomic duplicate check
    const existing = await db.collection<OrderDoc>(COLLECTIONS.ORDERS).findOne({
      businessId,
      marketplace,
      externalOrderId,
    });

    if (existing) {
      return { order: existing, isDuplicate: true };
    }

    const now = new Date();
    const id = order.id || `ord_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const numAmt = order.numericAmount ?? (parseFloat(String(order.amount).replace(/[^0-9.]/g, '')) || 0);

    const newOrder: OrderDoc = {
      id,
      businessId,
      orderId: order.orderId || `ORD-${Date.now().toString().slice(-4)}`,
      marketplace,
      externalOrderId,
      customer: order.customer || 'Customer',
      customerEmail: order.customerEmail || 'customer@example.com',
      amount: order.amount || `₹${numAmt.toLocaleString('en-IN')}`,
      numericAmount: numAmt,
      date: order.date || 'Today',
      status: order.status || 'Pending',
      shippingAddress: order.shippingAddress,
      shippingCarrier: order.shippingCarrier || 'Standard Delivery',
      trackingNumber: order.trackingNumber,
      quantity: order.quantity || 1,
      product: order.product || 'Standard Product',
      isDemo: order.isDemo ?? false,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.collection<OrderDoc>(COLLECTIONS.ORDERS).insertOne(newOrder);
      return { order: newOrder, isDuplicate: false };
    } catch (e: any) {
      // Catch unique index violation (code 11000)
      if (e.code === 11000) {
        const dup = await db.collection<OrderDoc>(COLLECTIONS.ORDERS).findOne({
          businessId,
          marketplace,
          externalOrderId,
        });
        if (dup) return { order: dup, isDuplicate: true };
      }
      throw e;
    }
  }

  async updateOrderStatus(
    businessId: string,
    id: string,
    status: OrderDoc['status'],
    shippingCarrier?: string,
    trackingNumber?: string
  ): Promise<OrderDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const updateFields: any = { status, updatedAt: new Date() };
    if (shippingCarrier) updateFields.shippingCarrier = shippingCarrier;
    if (trackingNumber) updateFields.trackingNumber = trackingNumber;

    await db.collection<OrderDoc>(COLLECTIONS.ORDERS).updateOne(
      { businessId, $or: [{ id }, { orderId: id }] },
      { $set: updateFields }
    );

    return db.collection<OrderDoc>(COLLECTIONS.ORDERS).findOne({
      businessId,
      $or: [{ id }, { orderId: id }],
    });
  }

  // --------------------------------------------------------------------------
  // Marketplace Connections
  // --------------------------------------------------------------------------

  async getMarketplaceConnections(businessId: string): Promise<MarketplaceConnectionDoc[]> {
    const db = await getMongoDb();
    if (!db) return [];
    return db.collection<MarketplaceConnectionDoc>(COLLECTIONS.MARKETPLACE_CONNECTIONS).find({ businessId }).toArray();
  }

  async getMarketplaceConnection(businessId: string, code: string): Promise<MarketplaceConnectionDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    return db.collection<MarketplaceConnectionDoc>(COLLECTIONS.MARKETPLACE_CONNECTIONS).findOne({
      businessId,
      code: code.toLowerCase() as any,
    });
  }

  async upsertMarketplaceConnection(
    businessId: string,
    code: 'amazon' | 'flipkart' | 'meesho' | 'shopify',
    data: Partial<MarketplaceConnectionDoc>
  ): Promise<MarketplaceConnectionDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const now = new Date();
    const existing = await this.getMarketplaceConnection(businessId, code);

    if (existing) {
      const clean = { ...data, updatedAt: now };
      delete (clean as any)._id;
      delete (clean as any).id;
      delete (clean as any).businessId;
      delete (clean as any).code;

      await db.collection<MarketplaceConnectionDoc>(COLLECTIONS.MARKETPLACE_CONNECTIONS).updateOne(
        { businessId, code },
        { $set: clean }
      );
      return this.getMarketplaceConnection(businessId, code);
    } else {
      const newConn: MarketplaceConnectionDoc = {
        id: `conn_${code}_${Date.now()}`,
        businessId,
        code,
        provider: code,
        name: data.name || code.charAt(0).toUpperCase() + code.slice(1),
        status: data.status || 'Connected',
        permissions: data.permissions || ['orders_read', 'inventory_write', 'listings_write'],
        isDemoMode: data.isDemoMode ?? false,
        ordersCount: data.ordersCount || 0,
        salesVolume: data.salesVolume || '₹0',
        numericSalesVolume: data.numericSalesVolume || 0,
        totalListings: data.totalListings || 0,
        activeListings: data.activeListings || 0,
        pendingListings: data.pendingListings || 0,
        failedListings: data.failedListings || 0,
        lowStockAlerts: data.lowStockAlerts || 0,
        lastSync: 'Just now',
        lastSyncAt: now,
        lastSyncStatus: 'success',
        createdAt: now,
        updatedAt: now,
        ...data,
      };

      await db.collection<MarketplaceConnectionDoc>(COLLECTIONS.MARKETPLACE_CONNECTIONS).insertOne(newConn);
      return newConn;
    }
  }

  // --------------------------------------------------------------------------
  // Marketplace Listings
  // --------------------------------------------------------------------------

  async getMarketplaceListings(
    businessId: string,
    productId?: string,
    marketplace?: string
  ): Promise<MarketplaceListingDoc[]> {
    const db = await getMongoDb();
    if (!db) return [];
    const filter: any = { businessId };
    if (productId) filter.productId = productId;
    if (marketplace && marketplace !== 'All') filter.marketplace = marketplace;

    return db.collection<MarketplaceListingDoc>(COLLECTIONS.MARKETPLACE_LISTINGS).find(filter).toArray();
  }

  async createMarketplaceListing(
    businessId: string,
    listing: Partial<MarketplaceListingDoc>
  ): Promise<MarketplaceListingDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const now = new Date();
    const newListing: MarketplaceListingDoc = {
      id: listing.id || `lst_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      businessId,
      productId: listing.productId || '',
      marketplace: (listing.marketplace as any) || 'Amazon',
      title: listing.title || 'Untitled Listing',
      description: listing.description || '',
      category: listing.category || 'General',
      price: listing.price || '₹0',
      numericPrice: listing.numericPrice || 0,
      sku: listing.sku || `SKU-${Date.now()}`,
      identifier: listing.identifier,
      stock: listing.stock || 0,
      images: listing.images || [],
      attributes: listing.attributes || {},
      status: listing.status || 'Draft',
      validationErrors: listing.validationErrors || [],
      externalId: listing.externalId,
      isDemo: listing.isDemo ?? false,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection<MarketplaceListingDoc>(COLLECTIONS.MARKETPLACE_LISTINGS).insertOne(newListing);
    return newListing;
  }

  async updateMarketplaceListing(
    businessId: string,
    id: string,
    data: Partial<MarketplaceListingDoc>
  ): Promise<MarketplaceListingDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const clean = { ...data, updatedAt: new Date() };
    delete (clean as any)._id;
    delete (clean as any).id;
    delete (clean as any).businessId;

    await db.collection<MarketplaceListingDoc>(COLLECTIONS.MARKETPLACE_LISTINGS).updateOne(
      { businessId, id },
      { $set: clean }
    );

    return db.collection<MarketplaceListingDoc>(COLLECTIONS.MARKETPLACE_LISTINGS).findOne({ businessId, id });
  }

  // --------------------------------------------------------------------------
  // Automation Rules
  // --------------------------------------------------------------------------

  async getAutomationRules(businessId: string): Promise<AutomationRuleDoc[]> {
    const db = await getMongoDb();
    if (!db) return [];
    return db.collection<AutomationRuleDoc>(COLLECTIONS.AUTOMATION_RULES).find({ businessId }).toArray();
  }

  async updateAutomationRule(
    businessId: string,
    ruleKey: string,
    data: Partial<AutomationRuleDoc>
  ): Promise<AutomationRuleDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;

    const clean = { ...data, updatedAt: new Date() };
    delete (clean as any)._id;
    delete (clean as any).id;
    delete (clean as any).businessId;
    delete (clean as any).ruleKey;

    await db.collection<AutomationRuleDoc>(COLLECTIONS.AUTOMATION_RULES).updateOne(
      { businessId, ruleKey },
      { $set: clean },
      { upsert: true }
    );

    return db.collection<AutomationRuleDoc>(COLLECTIONS.AUTOMATION_RULES).findOne({ businessId, ruleKey });
  }

  // --------------------------------------------------------------------------
  // Notifications
  // --------------------------------------------------------------------------

  async getNotifications(businessId: string): Promise<NotificationDoc[]> {
    const db = await getMongoDb();
    if (!db) return [];
    return db
      .collection<NotificationDoc>(COLLECTIONS.NOTIFICATIONS)
      .find({ businessId })
      .sort({ createdAt: -1 })
      .toArray();
  }

  async markNotificationRead(businessId: string, notifId: string): Promise<boolean> {
    const db = await getMongoDb();
    if (!db) return false;

    const res = await db.collection<NotificationDoc>(COLLECTIONS.NOTIFICATIONS).updateOne(
      { businessId, notifId },
      { $set: { isRead: true, updatedAt: new Date() } }
    );
    return res.modifiedCount > 0;
  }

  // --------------------------------------------------------------------------
  // Activity Logging & AI Insights
  // --------------------------------------------------------------------------

  async logActivity(businessId: string, log: Omit<ActivityLogDoc, '_id' | 'timestamp'>): Promise<void> {
    const db = await getMongoDb();
    if (!db) return;
    await db.collection<ActivityLogDoc>(COLLECTIONS.ACTIVITY_LOGS).insertOne({
      ...log,
      timestamp: new Date(),
    });
  }

  async saveAiInsight(businessId: string, insight: Omit<AiInsightDoc, '_id' | 'createdAt' | 'updatedAt'>): Promise<AiInsightDoc | null> {
    const db = await getMongoDb();
    if (!db) return null;
    const now = new Date();
    const doc: AiInsightDoc = {
      ...insight,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection<AiInsightDoc>(COLLECTIONS.AI_INSIGHTS).insertOne(doc);
    return doc;
  }

  // --------------------------------------------------------------------------
  // Demo Data Seeder for MongoDB
  // --------------------------------------------------------------------------

  async seedDemoData(businessId: string, userId: string): Promise<void> {
    const db = await getMongoDb();
    if (!db) return;

    const count = await db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).countDocuments({ businessId });
    if (count > 0) {
      console.log(`[MongoDB Atlas] Business ${businessId} already has data; skipping seed.`);
      return;
    }

    console.log(`[MongoDB Atlas] Seeding fresh multi-channel demo catalog for business ${businessId}...`);
    const now = new Date();

    // 1. Initial Products
    const sampleProducts: ProductDoc[] = [
      {
        id: `prod_${businessId}_1`,
        businessId,
        productId: 'PRD-001',
        name: 'ProBass Wireless Earbuds ANC (Midnight Black)',
        title: 'ProBass Wireless Earbuds ANC (Midnight Black)',
        sku: 'PB-EAR-001',
        category: 'Electronics',
        price: '₹1,499',
        numericPrice: 1499,
        costPrice: '₹750',
        numericCostPrice: 750,
        stock: 142,
        status: 'Active',
        rating: 4.6,
        channels: ['Amazon', 'Flipkart', 'Shopify'],
        description: 'Active noise cancellation earbuds with 36hr battery life.',
        images: ['/images/earbuds.png'],
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `prod_${businessId}_2`,
        businessId,
        productId: 'PRD-002',
        name: 'Ergonomic Optical Mouse (Dual Mode BT + 2.4G)',
        title: 'Ergonomic Optical Mouse (Dual Mode BT + 2.4G)',
        sku: 'MS-OPT-002',
        category: 'Electronics',
        price: '₹899',
        numericPrice: 899,
        costPrice: '₹420',
        numericCostPrice: 420,
        stock: 18,
        status: 'Active',
        rating: 4.4,
        channels: ['Amazon', 'Flipkart'],
        description: 'Silent click rechargeable wireless ergonomic mouse.',
        images: ['/images/mouse.png'],
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `prod_${businessId}_3`,
        businessId,
        productId: 'PRD-003',
        name: 'Braided Fast Charging Type-C Cable (2m)',
        title: 'Braided Fast Charging Type-C Cable (2m)',
        sku: 'CB-TPC-003',
        category: 'Accessories',
        price: '₹399',
        numericPrice: 399,
        costPrice: '₹120',
        numericCostPrice: 120,
        stock: 310,
        status: 'Active',
        rating: 4.8,
        channels: ['Amazon', 'Flipkart', 'Meesho'],
        description: 'Heavy duty 65W nylon braided USB-C cable.',
        images: ['/images/cable.png'],
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    await db.collection<ProductDoc>(COLLECTIONS.PRODUCTS).insertMany(sampleProducts);

    // 2. Initial Inventory
    for (const p of sampleProducts) {
      await this.syncProductToInventory(businessId, p);
    }

    // 3. Initial Orders
    const sampleOrders: OrderDoc[] = [
      {
        id: `ord_${businessId}_1`,
        businessId,
        orderId: 'ORD-9821',
        marketplace: 'Amazon',
        externalOrderId: 'AMZ-114-8849-01',
        customer: 'Vikram Mehta',
        customerEmail: 'vikram.m@gmail.com',
        amount: '₹1,499',
        numericAmount: 1499,
        date: 'Today, 10:45 AM',
        status: 'Pending',
        shippingAddress: '42 MG Road, Indiranagar, Bengaluru, KA 560038',
        shippingCarrier: 'Delhivery Surface',
        trackingNumber: 'DEL-99104-BLR',
        quantity: 1,
        product: 'ProBass Wireless Earbuds ANC',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `ord_${businessId}_2`,
        businessId,
        orderId: 'ORD-9820',
        marketplace: 'Flipkart',
        externalOrderId: 'OD30918842100',
        customer: 'Ananya Deshmukh',
        customerEmail: 'ananya.d@gmail.com',
        amount: '₹899',
        numericAmount: 899,
        date: 'Today, 09:20 AM',
        status: 'Shipped',
        shippingAddress: '15/B Koregaon Park, Pune, MH 411001',
        shippingCarrier: 'Ekart Logistics',
        trackingNumber: 'FMPC009184910',
        quantity: 1,
        product: 'Ergonomic Optical Mouse',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    await db.collection<OrderDoc>(COLLECTIONS.ORDERS).insertMany(sampleOrders);

    // 4. Initial Marketplace Connections
    const sampleConnections: MarketplaceConnectionDoc[] = [
      {
        id: `conn_amz_${businessId}`,
        businessId,
        code: 'amazon',
        provider: 'amazon',
        name: 'Amazon India',
        status: 'Connected',
        accountName: 'APEX_AMZ_IN_981',
        isDemoMode: false,
        permissions: ['catalog_read', 'orders_write', 'inventory_sync'],
        ordersCount: 58,
        salesVolume: '₹22,450',
        numericSalesVolume: 22450,
        totalListings: 14,
        activeListings: 12,
        pendingListings: 2,
        failedListings: 0,
        lowStockAlerts: 1,
        lastSync: '2 mins ago',
        lastSyncAt: now,
        lastSyncStatus: 'success',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `conn_fk_${businessId}`,
        businessId,
        code: 'flipkart',
        provider: 'flipkart',
        name: 'Flipkart',
        status: 'Connected',
        accountName: 'APEX_FK_BLR',
        isDemoMode: true,
        permissions: ['catalog_read', 'orders_write'],
        ordersCount: 41,
        salesVolume: '₹15,800',
        numericSalesVolume: 15800,
        totalListings: 12,
        activeListings: 10,
        pendingListings: 1,
        failedListings: 1,
        lowStockAlerts: 2,
        lastSync: '5 mins ago',
        lastSyncAt: now,
        lastSyncStatus: 'success',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `conn_msh_${businessId}`,
        businessId,
        code: 'meesho',
        provider: 'meesho',
        name: 'Meesho',
        status: 'Connected',
        accountName: 'Supplier ID: 894120',
        isDemoMode: true,
        permissions: ['catalog_read', 'orders_write'],
        ordersCount: 19,
        salesVolume: '₹5,750',
        numericSalesVolume: 5750,
        totalListings: 10,
        activeListings: 8,
        pendingListings: 2,
        failedListings: 0,
        lowStockAlerts: 1,
        lastSync: '12 mins ago',
        lastSyncAt: now,
        lastSyncStatus: 'success',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `conn_shp_${businessId}`,
        businessId,
        code: 'shopify',
        provider: 'shopify',
        name: 'Shopify Store',
        status: 'Connected',
        accountName: 'apex-retail-in.myshopify.com',
        isDemoMode: true,
        permissions: ['all_store_read_write'],
        ordersCount: 8,
        salesVolume: '₹4,500',
        numericSalesVolume: 4500,
        totalListings: 14,
        activeListings: 12,
        pendingListings: 2,
        failedListings: 0,
        lowStockAlerts: 0,
        lastSync: '15 mins ago',
        lastSyncAt: now,
        lastSyncStatus: 'success',
        createdAt: now,
        updatedAt: now,
      },
    ];

    await db.collection<MarketplaceConnectionDoc>(COLLECTIONS.MARKETPLACE_CONNECTIONS).insertMany(sampleConnections);

    console.log(`[MongoDB Atlas] Successfully seeded demo catalog for business ${businessId}.`);
  }
}

export const mongoStorage = new MongoStorage();
