import { hashPassword } from './auth.ts';

export interface DbUser {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  createdAt: string;
}

export interface DbSellerProfile {
  userId: string;
  name: string;
  storeName: string;
  email: string;
  phone?: string;
  tier: string;
  gstin?: string;
  currency: string;
  updatedAt: string;
}

export interface DbProduct {
  id: string;
  userId: string;
  productId: string;
  name: string;
  sku: string;
  category: string;
  price: string;
  numericPrice: number;
  costPrice?: string;
  numericCostPrice?: number;
  stock: number;
  status: 'Active' | 'Draft' | 'Out of Stock' | 'Archived';
  rating?: number;
  channels?: string[];
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbInventoryItem {
  id: string;
  userId: string;
  invId: string;
  sku: string;
  product: string;
  totalStock: number;
  available: number;
  reserved: number;
  marketplace: string;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  category: string;
  unitPrice: string;
  reorderLevel: number;
  daysRemaining?: number;
  updatedAt: string;
}

export interface DbOrder {
  id: string;
  userId: string;
  orderId: string;
  product: string;
  marketplace: string;
  customer: string;
  customerEmail?: string;
  amount: string;
  numericAmount: number;
  date: string;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Returned';
  shippingAddress: string;
  shippingCarrier?: string;
  trackingNumber?: string;
  quantity: number;
  createdAt: string;
  updatedAt: string;
}

export interface DbMarketplaceConnection {
  id: string;
  userId: string;
  code: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  name: string;
  status: 'Connected' | 'Demo Connected' | 'Disconnected' | 'Syncing';
  ordersCount: number;
  salesVolume: string;
  activeListings: number;
  lastSync: string;
}

export interface DbNotification {
  id: string;
  userId: string;
  notifId: string;
  type: string;
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  timestamp: string;
  isRead: boolean;
  actionText?: string;
  targetTab?: string;
}

class Storage {
  private users = new Map<string, DbUser>();
  private sellerProfiles = new Map<string, DbSellerProfile>();
  private products = new Map<string, DbProduct>();
  private inventory = new Map<string, DbInventoryItem>();
  private orders = new Map<string, DbOrder>();
  private marketplaceConnections = new Map<string, DbMarketplaceConnection>();
  private notifications = new Map<string, DbNotification>();

  constructor() {
    this.initDefaultSeller();
  }

  private initDefaultSeller() {
    const demoUserId = 'usr_seller_default_1';
    const demoPasswordHash = hashPassword('demo12345');

    // Default demo seller account
    const defaultUser: DbUser = {
      id: demoUserId,
      email: 'seller@flowseller.ai',
      passwordHash: demoPasswordHash,
      displayName: 'Rajesh Sharma',
      createdAt: new Date().toISOString(),
    };
    this.users.set(defaultUser.id, defaultUser);

    const defaultProfile: DbSellerProfile = {
      userId: demoUserId,
      name: 'Rajesh Sharma',
      storeName: 'Apex Retailers India',
      email: 'seller@flowseller.ai',
      phone: '+91 98765 43210',
      tier: 'Multi-Channel Pro',
      gstin: '29AAAAA0000A1Z5',
      currency: 'INR (₹)',
      updatedAt: new Date().toISOString(),
    };
    this.sellerProfiles.set(demoUserId, defaultProfile);
    this.seedDemoDataForUser(demoUserId);

    // Also seed user account for the owner rkr24112008@gmail.com
    const ownerUserId = 'usr_seller_rkr24112008';
    const ownerEmail = 'rkr24112008@gmail.com';
    const ownerPasswordHash = hashPassword('demo12345');

    const ownerUser: DbUser = {
      id: ownerUserId,
      email: ownerEmail,
      passwordHash: ownerPasswordHash,
      displayName: 'RKR Seller',
      createdAt: new Date().toISOString(),
    };
    this.users.set(ownerUser.id, ownerUser);

    const ownerProfile: DbSellerProfile = {
      userId: ownerUserId,
      name: 'RKR Seller',
      storeName: 'FlowSeller Retailers India',
      email: ownerEmail,
      phone: '+91 98765 43210',
      tier: 'Multi-Channel Pro',
      gstin: '29AAAAA0000A1Z5',
      currency: 'INR (₹)',
      updatedAt: new Date().toISOString(),
    };
    this.sellerProfiles.set(ownerUserId, ownerProfile);
    this.seedDemoDataForUser(ownerUserId);
  }

  public seedDemoDataForUser(userId: string) {
    // 1. Initial Products
    const sampleProducts = [
      {
        id: `prod_${userId}_1`,
        userId,
        productId: 'PRD-001',
        name: 'ProBass Wireless Earbuds ANC (Midnight Black)',
        sku: 'PB-EAR-001',
        category: 'Electronics',
        price: '₹1,499',
        numericPrice: 1499,
        costPrice: '₹750',
        numericCostPrice: 750,
        stock: 142,
        status: 'Active' as const,
        rating: 4.6,
        channels: ['Amazon', 'Flipkart', 'Shopify'],
        description: 'Active noise cancellation earbuds with 36hr battery life.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `prod_${userId}_2`,
        userId,
        productId: 'PRD-002',
        name: 'Ergonomic Optical Mouse (Dual Mode BT + 2.4G)',
        sku: 'MS-OPT-002',
        category: 'Electronics',
        price: '₹899',
        numericPrice: 899,
        costPrice: '₹420',
        numericCostPrice: 420,
        stock: 18,
        status: 'Active' as const,
        rating: 4.4,
        channels: ['Amazon', 'Flipkart'],
        description: 'Silent click rechargeable wireless ergonomic mouse.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `prod_${userId}_3`,
        userId,
        productId: 'PRD-003',
        name: 'Braided Fast Charging Type-C Cable (2m)',
        sku: 'CB-TPC-003',
        category: 'Accessories',
        price: '₹399',
        numericPrice: 399,
        costPrice: '₹120',
        numericCostPrice: 120,
        stock: 310,
        status: 'Active' as const,
        rating: 4.8,
        channels: ['Amazon', 'Flipkart', 'Meesho'],
        description: 'Heavy duty 65W nylon braided USB-C cable.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `prod_${userId}_4`,
        userId,
        productId: 'PRD-004',
        name: 'Aluminum Foldable Laptop Stand (Adjustable 6 Angles)',
        sku: 'ST-LPT-004',
        category: 'Office',
        price: '₹1,299',
        numericPrice: 1299,
        costPrice: '₹600',
        numericCostPrice: 600,
        stock: 12,
        status: 'Active' as const,
        rating: 4.5,
        channels: ['Amazon'],
        description: 'Ventilated ergonomic laptop riser for desks.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `prod_${userId}_5`,
        userId,
        productId: 'PRD-005',
        name: 'Magnetic Car Dashboard Phone Mount 360°',
        sku: 'MT-CAR-005',
        category: 'Accessories',
        price: '₹549',
        numericPrice: 549,
        costPrice: '₹190',
        numericCostPrice: 190,
        stock: 94,
        status: 'Active' as const,
        rating: 4.3,
        channels: ['Amazon', 'Meesho', 'Flipkart'],
        description: 'Strong neodymium magnet car phone holder.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `prod_${userId}_6`,
        userId,
        productId: 'PRD-006',
        name: 'Mechanical Gaming Keyboard RGB (Blue Switch)',
        sku: 'KB-RGB-006',
        category: 'Electronics',
        price: '₹2,799',
        numericPrice: 2799,
        costPrice: '₹1400',
        numericCostPrice: 1400,
        stock: 58,
        status: 'Active' as const,
        rating: 4.7,
        channels: ['Amazon', 'Shopify'],
        description: 'Compact tenkeyless mechanical gaming keyboard with 18 RGB modes.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    sampleProducts.forEach((p) => this.products.set(p.id, p));

    // 2. Initial Inventory
    const sampleInventory = [
      {
        id: `inv_${userId}_1`,
        userId,
        invId: 'INV-101',
        sku: 'PB-EAR-001',
        product: 'ProBass Wireless Earbuds ANC',
        totalStock: 142,
        available: 135,
        reserved: 7,
        marketplace: 'Amazon, Flipkart, Shopify',
        status: 'In Stock' as const,
        category: 'Electronics',
        unitPrice: '₹1,499',
        reorderLevel: 30,
        daysRemaining: 45,
        updatedAt: new Date().toISOString(),
      },
      {
        id: `inv_${userId}_2`,
        userId,
        invId: 'INV-102',
        sku: 'MS-OPT-002',
        product: 'Ergonomic Optical Mouse',
        totalStock: 18,
        available: 14,
        reserved: 4,
        marketplace: 'Amazon, Flipkart',
        status: 'Low Stock' as const,
        category: 'Electronics',
        unitPrice: '₹899',
        reorderLevel: 25,
        daysRemaining: 5,
        updatedAt: new Date().toISOString(),
      },
      {
        id: `inv_${userId}_3`,
        userId,
        invId: 'INV-103',
        sku: 'CB-TPC-003',
        product: 'Braided Fast Charging Type-C Cable',
        totalStock: 310,
        available: 298,
        reserved: 12,
        marketplace: 'All Channels',
        status: 'In Stock' as const,
        category: 'Accessories',
        unitPrice: '₹399',
        reorderLevel: 50,
        daysRemaining: 80,
        updatedAt: new Date().toISOString(),
      },
      {
        id: `inv_${userId}_4`,
        userId,
        invId: 'INV-104',
        sku: 'ST-LPT-004',
        product: 'Aluminum Foldable Laptop Stand',
        totalStock: 12,
        available: 10,
        reserved: 2,
        marketplace: 'Amazon',
        status: 'Low Stock' as const,
        category: 'Office',
        unitPrice: '₹1,299',
        reorderLevel: 20,
        daysRemaining: 3,
        updatedAt: new Date().toISOString(),
      },
      {
        id: `inv_${userId}_5`,
        userId,
        invId: 'INV-105',
        sku: 'MT-CAR-005',
        product: 'Magnetic Car Dashboard Phone Mount',
        totalStock: 94,
        available: 90,
        reserved: 4,
        marketplace: 'Amazon, Meesho, Flipkart',
        status: 'In Stock' as const,
        category: 'Accessories',
        unitPrice: '₹549',
        reorderLevel: 30,
        daysRemaining: 35,
        updatedAt: new Date().toISOString(),
      },
      {
        id: `inv_${userId}_6`,
        userId,
        invId: 'INV-106',
        sku: 'KB-RGB-006',
        product: 'Mechanical Gaming Keyboard RGB',
        totalStock: 58,
        available: 55,
        reserved: 3,
        marketplace: 'Amazon, Shopify',
        status: 'In Stock' as const,
        category: 'Electronics',
        unitPrice: '₹2,799',
        reorderLevel: 20,
        daysRemaining: 24,
        updatedAt: new Date().toISOString(),
      },
    ];

    sampleInventory.forEach((inv) => this.inventory.set(inv.id, inv));

    // 3. Initial Orders
    const sampleOrders = [
      {
        id: `ord_${userId}_1`,
        userId,
        orderId: '#ORD-9841',
        product: 'ProBass Wireless Earbuds ANC (Midnight Black)',
        marketplace: 'Amazon',
        customer: 'Aarav Patel',
        customerEmail: 'aarav.patel@gmail.com',
        amount: '₹1,499',
        numericAmount: 1499,
        date: '28 Sep 2026, 02:15 PM',
        status: 'Delivered' as const,
        shippingAddress: 'Flat 402, Green Glen Layout, Bellandur, Bengaluru, Karnataka 560103',
        shippingCarrier: 'Amazon Shipping',
        trackingNumber: 'AZ-IN-9812401',
        quantity: 1,
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `ord_${userId}_2`,
        userId,
        orderId: '#ORD-9840',
        product: 'Ergonomic Optical Mouse (Dual Mode BT + 2.4G)',
        marketplace: 'Flipkart',
        customer: 'Priya Sharma',
        customerEmail: 'priya.sharma91@yahoo.com',
        amount: '₹899',
        numericAmount: 899,
        date: '28 Sep 2026, 01:40 PM',
        status: 'Shipped' as const,
        shippingAddress: 'House 14B, Sector 23, Gurugram, Haryana 122017',
        shippingCarrier: 'Ekart Logistics',
        trackingNumber: 'FMPC-7719283',
        quantity: 1,
        createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `ord_${userId}_3`,
        userId,
        orderId: '#ORD-9839',
        product: 'Braided Fast Charging Type-C Cable (2m)',
        marketplace: 'Meesho',
        customer: 'Karan Mehra',
        customerEmail: 'karan.m@rediffmail.com',
        amount: '₹399',
        numericAmount: 399,
        date: '28 Sep 2026, 12:20 PM',
        status: 'Processing' as const,
        shippingAddress: 'Plot 88, Civil Lines, Jaipur, Rajasthan 302006',
        shippingCarrier: 'Shadowfax',
        trackingNumber: 'SFX-9018241',
        quantity: 2,
        createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `ord_${userId}_4`,
        userId,
        orderId: '#ORD-9838',
        product: 'Aluminum Foldable Laptop Stand (Adjustable 6 Angles)',
        marketplace: 'Amazon',
        customer: 'Neha Singhania',
        customerEmail: 'neha.singhania@outlook.com',
        amount: '₹1,299',
        numericAmount: 1299,
        date: '28 Sep 2026, 11:05 AM',
        status: 'Pending' as const,
        shippingAddress: 'A-201, Riverfront Apts, Gomti Nagar, Lucknow, UP 226010',
        shippingCarrier: 'Delhivery Surface',
        trackingNumber: 'DLV-4482019',
        quantity: 1,
        createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `ord_${userId}_5`,
        userId,
        orderId: '#ORD-9837',
        product: 'Magnetic Car Dashboard Phone Mount 360°',
        marketplace: 'Shopify',
        customer: 'Rohan Gupta',
        customerEmail: 'rohan.gupta@zomato.com',
        amount: '₹549',
        numericAmount: 549,
        date: '27 Sep 2026, 06:45 PM',
        status: 'Processing' as const,
        shippingAddress: 'Tower 4, Apt 1102, Powai Vistas, Mumbai, Maharashtra 400076',
        shippingCarrier: 'Bluedart Air',
        trackingNumber: 'BD-8849102',
        quantity: 1,
        createdAt: new Date(Date.now() - 3600000 * 30).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `ord_${userId}_6`,
        userId,
        orderId: '#ORD-9836',
        product: 'ProBass Wireless Earbuds ANC (Midnight Black)',
        marketplace: 'Amazon',
        customer: 'Vikram Verma',
        customerEmail: 'vikram.v@tcs.com',
        amount: '₹1,499',
        numericAmount: 1499,
        date: '27 Sep 2026, 03:10 PM',
        status: 'Delivered' as const,
        shippingAddress: 'House 5, Road 2, Banjara Hills, Hyderabad, Telangana 500034',
        shippingCarrier: 'Amazon Shipping',
        trackingNumber: 'AZ-IN-9811900',
        quantity: 1,
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `ord_${userId}_7`,
        userId,
        orderId: '#ORD-9835',
        product: 'Ergonomic Optical Mouse (Dual Mode BT + 2.4G)',
        marketplace: 'Flipkart',
        customer: 'Ananya Roy',
        customerEmail: 'ananya.roy@wipro.com',
        amount: '₹899',
        numericAmount: 899,
        date: '26 Sep 2026, 05:22 PM',
        status: 'Returned' as const,
        shippingAddress: 'Block C-12, Salt Lake Sector 5, Kolkata, West Bengal 700091',
        shippingCarrier: 'Ekart Reverse',
        trackingNumber: 'EKR-1192803',
        quantity: 1,
        createdAt: new Date(Date.now() - 3600000 * 72).toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    sampleOrders.forEach((o) => this.orders.set(o.id, o));

    // 4. Marketplace Connections
    const sampleConnections: DbMarketplaceConnection[] = [
      {
        id: `conn_${userId}_amazon`,
        userId,
        code: 'amazon',
        name: 'Amazon India',
        status: 'Connected',
        ordersCount: 58,
        salesVolume: '₹22,450',
        activeListings: 12,
        lastSync: '2 mins ago',
      },
      {
        id: `conn_${userId}_flipkart`,
        userId,
        code: 'flipkart',
        name: 'Flipkart',
        status: 'Connected',
        ordersCount: 41,
        salesVolume: '₹15,800',
        activeListings: 10,
        lastSync: '5 mins ago',
      },
      {
        id: `conn_${userId}_meesho`,
        userId,
        code: 'meesho',
        name: 'Meesho',
        status: 'Connected',
        ordersCount: 19,
        salesVolume: '₹5,750',
        activeListings: 8,
        lastSync: '12 mins ago',
      },
      {
        id: `conn_${userId}_shopify`,
        userId,
        code: 'shopify',
        name: 'Shopify Store',
        status: 'Connected',
        ordersCount: 8,
        salesVolume: '₹4,500',
        activeListings: 12,
        lastSync: '15 mins ago',
      },
    ];

    sampleConnections.forEach((conn) => this.marketplaceConnections.set(conn.id, conn));

    // 5. Notifications
    const sampleNotifs: DbNotification[] = [
      {
        id: `notif_${userId}_1`,
        userId,
        notifId: 'alt-1',
        type: 'stock',
        severity: 'high',
        title: 'Critical Stock: Aluminum Laptop Stand',
        description: 'Only 12 units remaining. Reorder triggered for Amazon inventory.',
        timestamp: '10 mins ago',
        isRead: false,
        actionText: 'View Inventory',
        targetTab: 'Inventory',
      },
      {
        id: `notif_${userId}_2`,
        userId,
        notifId: 'alt-2',
        type: 'order',
        severity: 'medium',
        title: 'New High-Value Order #ORD-9841',
        description: 'Aarav Patel placed an order for ₹1,499 on Amazon.',
        timestamp: '45 mins ago',
        isRead: false,
        actionText: 'View Order',
        targetTab: 'Orders',
      },
      {
        id: `notif_${userId}_3`,
        userId,
        notifId: 'alt-3',
        type: 'marketplace',
        severity: 'low',
        title: 'Flipkart Catalog Sync Complete',
        description: '10 listings updated with latest stock quantities.',
        timestamp: '2 hours ago',
        isRead: true,
      },
    ];

    sampleNotifs.forEach((n) => this.notifications.set(n.id, n));
  }

  // --- Users & Auth ---
  public async getUserByEmail(email: string): Promise<DbUser | null> {
    const normalized = email.toLowerCase().trim();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return user;
      }
    }
    return null;
  }

  public async resetPassword(email: string, newPasswordHash: string): Promise<boolean> {
    const normalized = email.toLowerCase().trim();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        user.passwordHash = newPasswordHash;
        return true;
      }
    }
    return false;
  }

  public async getUserById(id: string): Promise<DbUser | null> {
    return this.users.get(id) || null;
  }

  public async createUser(data: {
    email: string;
    passwordHash: string;
    displayName: string;
    storeName: string;
  }): Promise<{ user: DbUser; profile: DbSellerProfile }> {
    const id = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const user: DbUser = {
      id,
      email: data.email.toLowerCase().trim(),
      passwordHash: data.passwordHash,
      displayName: data.displayName,
      createdAt: new Date().toISOString(),
    };
    this.users.set(id, user);

    const profile: DbSellerProfile = {
      userId: id,
      name: data.displayName,
      storeName: data.storeName,
      email: data.email.toLowerCase().trim(),
      tier: 'Standard Seller',
      currency: 'INR (₹)',
      updatedAt: new Date().toISOString(),
    };
    this.sellerProfiles.set(id, profile);

    // Seed initial demo catalog for newly registered seller
    this.seedDemoDataForUser(id);

    return { user, profile };
  }

  // --- Seller Profiles ---
  public async getSellerProfile(userId: string): Promise<DbSellerProfile | null> {
    return this.sellerProfiles.get(userId) || null;
  }

  public async updateSellerProfile(userId: string, data: Partial<DbSellerProfile>): Promise<DbSellerProfile | null> {
    const profile = this.sellerProfiles.get(userId);
    if (!profile) return null;
    const updated: DbSellerProfile = {
      ...profile,
      ...data,
      userId, // keep immutable
      updatedAt: new Date().toISOString(),
    };
    this.sellerProfiles.set(userId, updated);
    return updated;
  }

  // --- Products ---
  public async getProducts(userId: string, query?: string, category?: string, status?: string): Promise<DbProduct[]> {
    const list: DbProduct[] = [];
    const q = query ? query.toLowerCase().trim() : '';

    for (const p of this.products.values()) {
      if (p.userId !== userId) continue; // Seller isolation

      if (category && category !== 'All' && p.category !== category) continue;
      if (status && status !== 'All' && p.status !== status) continue;

      if (q) {
        const matches =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.productId.toLowerCase().includes(q);
        if (!matches) continue;
      }

      list.push(p);
    }
    return list;
  }

  public async getProductById(userId: string, id: string): Promise<DbProduct | null> {
    const p = this.products.get(id);
    if (!p || p.userId !== userId) return null;
    return p;
  }

  public async createProduct(userId: string, data: Omit<DbProduct, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<DbProduct> {
    const id = `prod_${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const product: DbProduct = {
      ...data,
      id,
      userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.products.set(id, product);

    // Also auto-create corresponding inventory entry
    const invId = `inv_${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const invItem: DbInventoryItem = {
      id: invId,
      userId,
      invId: `INV-${Math.floor(100 + Math.random() * 900)}`,
      sku: product.sku,
      product: product.name,
      totalStock: product.stock,
      available: product.stock,
      reserved: 0,
      marketplace: (product.channels && product.channels.length > 0) ? product.channels.join(', ') : 'All Channels',
      status: product.stock > 25 ? 'In Stock' : product.stock > 0 ? 'Low Stock' : 'Out of Stock',
      category: product.category,
      unitPrice: product.price,
      reorderLevel: 20,
      daysRemaining: Math.floor(product.stock / 2),
      updatedAt: new Date().toISOString(),
    };
    this.inventory.set(invId, invItem);

    return product;
  }

  public async updateProduct(userId: string, id: string, data: Partial<DbProduct>): Promise<DbProduct | null> {
    const existing = this.products.get(id);
    if (!existing || existing.userId !== userId) return null;

    const updated: DbProduct = {
      ...existing,
      ...data,
      id,
      userId,
      updatedAt: new Date().toISOString(),
    };
    this.products.set(id, updated);
    return updated;
  }

  public async deleteProduct(userId: string, id: string): Promise<boolean> {
    const existing = this.products.get(id);
    if (!existing || existing.userId !== userId) return false;
    this.products.delete(id);
    return true;
  }

  // --- Inventory ---
  public async getInventory(userId: string, query?: string, status?: string): Promise<DbInventoryItem[]> {
    const list: DbInventoryItem[] = [];
    const q = query ? query.toLowerCase().trim() : '';

    for (const inv of this.inventory.values()) {
      if (inv.userId !== userId) continue; // Seller isolation

      if (status && status !== 'All' && inv.status !== status) continue;

      if (q) {
        const matches =
          inv.product.toLowerCase().includes(q) ||
          inv.sku.toLowerCase().includes(q) ||
          inv.invId.toLowerCase().includes(q);
        if (!matches) continue;
      }

      list.push(inv);
    }
    return list;
  }

  public async getInventoryById(userId: string, id: string): Promise<DbInventoryItem | null> {
    const inv = this.inventory.get(id);
    if (!inv || inv.userId !== userId) return null;
    return inv;
  }

  public async updateInventory(userId: string, id: string, data: Partial<DbInventoryItem>): Promise<DbInventoryItem | null> {
    const existing = this.inventory.get(id);
    if (!existing || existing.userId !== userId) return null;

    const updated: DbInventoryItem = {
      ...existing,
      ...data,
      id,
      userId,
      updatedAt: new Date().toISOString(),
    };

    // Calculate status automatically if totalStock updated
    if (data.totalStock !== undefined) {
      updated.totalStock = data.totalStock;
      updated.available = Math.max(0, updated.totalStock - (updated.reserved || 0));
      if (updated.totalStock <= 0) {
        updated.status = 'Out of Stock';
      } else if (updated.totalStock <= (updated.reorderLevel || 20)) {
        updated.status = 'Low Stock';
      } else {
        updated.status = 'In Stock';
      }
    }

    this.inventory.set(id, updated);
    return updated;
  }

  // --- Orders ---
  public async getOrders(userId: string, query?: string, status?: string, channel?: string): Promise<DbOrder[]> {
    const list: DbOrder[] = [];
    const q = query ? query.toLowerCase().trim() : '';

    for (const ord of this.orders.values()) {
      if (ord.userId !== userId) continue; // Seller isolation

      if (status && status !== 'All' && ord.status !== status) continue;
      if (channel && channel !== 'All' && ord.marketplace !== channel) continue;

      if (q) {
        const matches =
          ord.orderId.toLowerCase().includes(q) ||
          ord.product.toLowerCase().includes(q) ||
          ord.customer.toLowerCase().includes(q) ||
          ord.marketplace.toLowerCase().includes(q);
        if (!matches) continue;
      }

      list.push(ord);
    }
    return list;
  }

  public async getOrderById(userId: string, id: string): Promise<DbOrder | null> {
    // support lookup by internal id or orderId e.g. #ORD-9841
    for (const ord of this.orders.values()) {
      if (ord.userId === userId && (ord.id === id || ord.orderId === id)) {
        return ord;
      }
    }
    return null;
  }

  public async createOrder(userId: string, data: Omit<DbOrder, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<DbOrder> {
    const id = `ord_${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const order: DbOrder = {
      ...data,
      id,
      userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.orders.set(id, order);
    return order;
  }

  // --- Marketplace Connections ---
  public async getMarketplaceConnections(userId: string): Promise<DbMarketplaceConnection[]> {
    const list: DbMarketplaceConnection[] = [];
    for (const conn of this.marketplaceConnections.values()) {
      if (conn.userId === userId) {
        list.push(conn);
      }
    }
    return list;
  }

  // --- Analytics Overview ---
  public async getAnalyticsOverview(userId: string) {
    const orders = await this.getOrders(userId);
    const totalRevenue = orders.reduce((sum, o) => sum + (o.numericAmount || 0), 0);
    const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
    const returnedCount = orders.filter((o) => o.status === 'Returned').length;
    const returnRate = orders.length > 0 ? ((returnedCount / orders.length) * 100).toFixed(1) : '0';

    return {
      totalRevenue: `₹${totalRevenue.toLocaleString('en-IN')}`,
      numericRevenue: totalRevenue,
      totalOrders: orders.length,
      deliveredOrders: deliveredCount,
      returnedOrders: returnedCount,
      returnRate: `${returnRate}%`,
      profitMargin: '38.4%',
      netProfit: `₹${Math.round(totalRevenue * 0.384).toLocaleString('en-IN')}`,
      channels: [
        { name: 'Amazon', count: orders.filter((o) => o.marketplace === 'Amazon').length },
        { name: 'Flipkart', count: orders.filter((o) => o.marketplace === 'Flipkart').length },
        { name: 'Meesho', count: orders.filter((o) => o.marketplace === 'Meesho').length },
        { name: 'Shopify', count: orders.filter((o) => o.marketplace === 'Shopify').length },
      ],
    };
  }

  public async getSalesTrends(userId: string) {
    return [
      { day: 'Mon', amount: 4800, formatted: '₹4,800' },
      { day: 'Tue', amount: 6200, formatted: '₹6,200' },
      { day: 'Wed', amount: 5400, formatted: '₹5,400' },
      { day: 'Thu', amount: 7900, formatted: '₹7,900' },
      { day: 'Fri', amount: 9200, formatted: '₹9,200' },
      { day: 'Sat', amount: 8100, formatted: '₹8,100' },
      { day: 'Sun', amount: 6900, formatted: '₹6,900' },
    ];
  }

  // --- Notifications ---
  public async getNotifications(userId: string): Promise<DbNotification[]> {
    const list: DbNotification[] = [];
    for (const n of this.notifications.values()) {
      if (n.userId === userId) {
        list.push(n);
      }
    }
    return list;
  }

  public async markNotificationRead(userId: string, notifId: string): Promise<boolean> {
    for (const n of this.notifications.values()) {
      if (n.userId === userId && (n.id === notifId || n.notifId === notifId)) {
        n.isRead = true;
        return true;
      }
    }
    return false;
  }
}

export const storage = new Storage();
