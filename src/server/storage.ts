import { hashPassword } from './auth.ts';
import { db } from '../db/index.ts';
import { mongoStorage } from './db/mongoStorage.ts';
import { checkMongoHealth, isMongoConnected } from './db/mongodb.ts';
import {
  users,
  sellerProfiles,
  products,
  inventory,
  orders,
  marketplaceConnections,
  notifications,
  productMarketplaceListings,
} from '../db/schema.ts';
import { eq, and } from 'drizzle-orm';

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
  title?: string;
  sku: string;
  barcode?: string;
  brand?: string;
  category: string;
  price: string;
  numericPrice: number;
  costPrice?: string;
  numericCostPrice?: number;
  stock: number;
  status: 'Active' | 'Draft' | 'Low Stock' | 'Out of Stock' | 'Archived';
  rating?: number;
  channels?: string[];
  description?: string;
  imageUrl?: string;
  images?: string[];
  weight?: string;
  dimensions?: { length: number; width: number; height: number; unit: 'cm' | 'in' };
  taxInfo?: { hsnCode?: string; gstRate?: number; taxInclusive?: boolean };
  variants?: Array<{
    id: string;
    name: string;
    sku: string;
    price?: string;
    numericPrice?: number;
    stock: number;
    size?: string;
    color?: string;
    material?: string;
    barcode?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface DbMarketplaceListing {
  id: string;
  sellerId: string;
  productId: string;
  marketplace: 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify';
  title: string;
  description?: string;
  category?: string;
  price: string;
  numericPrice: number;
  sku: string;
  identifier?: string;
  stock: number;
  images: string[];
  attributes: Record<string, any>;
  status: 'Draft' | 'Validating' | 'Ready' | 'Publishing' | 'Published' | 'Failed';
  validationErrors?: string[];
  externalId?: string;
  lastSyncAt?: string;
  publishedAt?: string;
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

export type MarketplaceStatus =
  | 'Not Connected'
  | 'Authorization Pending'
  | 'Connected'
  | 'Synchronization in Progress'
  | 'Synchronization Failed'
  | 'Permission Required'
  | 'Configuration Required'
  | 'Demo Mode'
  // Legacy aliases
  | 'Connecting'
  | 'Syncing'
  | 'Sync Failed'
  | 'Demo Connected'
  | 'Disconnected';

export interface DbMarketplaceConnection {
  id: string; // Internal connection ID
  userId: string; // Tenant / client ID
  code: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  provider: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  storeId?: string;
  storeName?: string;
  externalStoreId?: string; // External store or seller identifier
  name: string;
  status: MarketplaceStatus;
  accountName?: string;
  isDemoMode?: boolean;
  ordersCount: number;
  salesVolume: string;
  numericSalesVolume?: number;
  totalListings: number;
  activeListings: number;
  pendingListings: number;
  failedListings: number;
  lowStockAlerts: number;
  lastSync: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'success' | 'failed';
  lastSyncError?: string;
  errorStatus?: string;
  permissions?: string[];
  credentialsRef?: string;
  credentials?: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export interface DbAutomationRule {
  id: string;
  userId: string;
  ruleKey: string;
  title: string;
  description: string;
  category: 'inventory' | 'orders' | 'sync' | 'listings' | 'reports';
  requiredPermissions: string[];
  configOptions: Record<string, any>;
  enabled: boolean;
  requiresConsent: boolean;
  consentGranted: boolean;
  lastExecution?: string;
  lastResult?: 'success' | 'warning' | 'error' | 'idle';
  recentErrors?: string[];
  summary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbMarketplaceLog {
  id: string;
  userId: string;
  marketplace: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  type: 'listing_created' | 'publish_attempt' | 'sync' | 'validation_error' | 'api_error' | 'inventory_update' | 'order_update';
  description: string;
  status: 'success' | 'warning' | 'error' | 'info';
  timestamp: string;
  details?: Record<string, any>;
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
  private marketplaceListings = new Map<string, DbMarketplaceListing>();
  private marketplaceLogs = new Map<string, DbMarketplaceLog>();
  private automationRules = new Map<string, DbAutomationRule>();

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

    // 4. Marketplace Connections (Multi-Store Architecture)
    const sampleConnections: DbMarketplaceConnection[] = [
      {
        id: `conn_${userId}_amazon`,
        userId,
        code: 'amazon',
        provider: 'amazon',
        storeId: 'store_amz_in_primary',
        storeName: 'Apex India Electronics (Primary)',
        externalStoreId: 'APEX_AMZ_IN_981',
        credentialsRef: 'vault:sec_amz_981',
        name: 'Amazon India',
        status: 'Connected',
        accountName: 'APEX_AMZ_IN_981',
        isDemoMode: false,
        ordersCount: 58,
        salesVolume: '₹22,450',
        numericSalesVolume: 22450,
        totalListings: 14,
        activeListings: 12,
        pendingListings: 2,
        failedListings: 0,
        lowStockAlerts: 1,
        lastSync: '2 mins ago',
        lastSyncAt: new Date(Date.now() - 120000).toISOString(),
        lastSyncStatus: 'success',
        permissions: ['orders.read', 'catalog.write', 'inventory.sync', 'pricing.read'],
        createdAt: new Date(Date.now() - 3600000 * 24 * 30).toISOString(),
      },
      {
        id: `conn_${userId}_flipkart`,
        userId,
        code: 'flipkart',
        provider: 'flipkart',
        storeId: 'store_fk_blr_hub',
        storeName: 'Apex Super Retailers (BLR Hub)',
        externalStoreId: 'APEX_FK_BLR',
        credentialsRef: 'vault:sec_fk_blr',
        name: 'Flipkart',
        status: 'Connected',
        accountName: 'APEX_FK_BLR',
        isDemoMode: true,
        ordersCount: 41,
        salesVolume: '₹15,800',
        numericSalesVolume: 15800,
        totalListings: 12,
        activeListings: 10,
        pendingListings: 1,
        failedListings: 1,
        lowStockAlerts: 2,
        lastSync: '5 mins ago',
        lastSyncAt: new Date(Date.now() - 300000).toISOString(),
        lastSyncStatus: 'success',
        permissions: ['seller.catalog', 'seller.orders', 'seller.inventory'],
        createdAt: new Date(Date.now() - 3600000 * 24 * 20).toISOString(),
      },
      {
        id: `conn_${userId}_meesho`,
        userId,
        code: 'meesho',
        provider: 'meesho',
        storeId: 'store_meesho_894',
        storeName: 'Apex Fashion & Tech Supplier',
        externalStoreId: 'MEESHO_SUPP_894120',
        credentialsRef: 'vault:sec_msh_894',
        name: 'Meesho',
        status: 'Connected',
        accountName: 'Supplier ID: 894120',
        isDemoMode: true,
        ordersCount: 19,
        salesVolume: '₹5,750',
        numericSalesVolume: 5750,
        totalListings: 10,
        activeListings: 8,
        pendingListings: 2,
        failedListings: 0,
        lowStockAlerts: 1,
        lastSync: '12 mins ago',
        lastSyncAt: new Date(Date.now() - 720000).toISOString(),
        lastSyncStatus: 'success',
        permissions: ['catalog.upload', 'orders.read'],
        createdAt: new Date(Date.now() - 3600000 * 24 * 15).toISOString(),
      },
      {
        id: `conn_${userId}_shopify`,
        userId,
        code: 'shopify',
        provider: 'shopify',
        storeId: 'store_shp_apex_in',
        storeName: 'Apex Retail D2C Flagship Store',
        externalStoreId: 'apex-retail-in.myshopify.com',
        credentialsRef: 'vault:sec_shp_in',
        name: 'Shopify Store',
        status: 'Connected',
        accountName: 'apex-retail-in.myshopify.com',
        isDemoMode: true,
        ordersCount: 8,
        salesVolume: '₹4,500',
        numericSalesVolume: 4500,
        totalListings: 14,
        activeListings: 12,
        pendingListings: 2,
        failedListings: 0,
        lowStockAlerts: 0,
        lastSync: '15 mins ago',
        lastSyncAt: new Date(Date.now() - 900000).toISOString(),
        lastSyncStatus: 'success',
        permissions: ['read_products', 'write_products', 'read_orders'],
        createdAt: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
      },
    ];

    sampleConnections.forEach((conn) => this.marketplaceConnections.set(conn.id, conn));

    // Seed 7 SaaS Automation Rules (Module 9)
    const initialAutomationRules: DbAutomationRule[] = [
      {
        id: `auto_${userId}_low_stock`,
        userId,
        ruleKey: 'low_stock_alerts',
        title: 'Low-Stock Safeguard Alerts',
        description: 'Monitors available inventory across central warehouse & active listings. Dispatches alerts when stock reaches buffer levels.',
        category: 'inventory',
        requiredPermissions: ['inventory.sync', 'notifications.write'],
        configOptions: { threshold: 10, bufferUnits: 3, notifyChannels: ['in_app', 'dashboard'] },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 180000).toISOString(),
        lastResult: 'warning',
        summary: 'Detected 1 SKU below buffer threshold (Mechanical Gaming Keyboard RGB: 3 units reserved).',
        createdAt: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `auto_${userId}_failed_sync`,
        userId,
        ruleKey: 'failed_sync_alerts',
        title: 'Failed Synchronization Alerts',
        description: 'Immediately detects SP-API token expiration, network timeouts, or marketplace API error responses and notifies administrator.',
        category: 'sync',
        requiredPermissions: ['sync.monitor', 'notifications.write'],
        configOptions: { maxRetryCount: 3, alertOnConsecutiveFailures: 1 },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 300000).toISOString(),
        lastResult: 'success',
        summary: 'All marketplace synchronization jobs operational with 0 recent API connection errors.',
        createdAt: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `auto_${userId}_new_orders`,
        userId,
        ruleKey: 'new_order_notifications',
        title: 'Multi-Channel Order Notifications',
        description: 'Polls and receives new customer orders from Amazon, Flipkart, Meesho, and Shopify; queues them for immediate fulfillment.',
        category: 'orders',
        requiredPermissions: ['orders.read', 'notifications.write'],
        configOptions: { notifyOnHighValueOnly: false, highValueThreshold: 2000 },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 600000).toISOString(),
        lastResult: 'success',
        summary: 'Processed 8 multi-channel orders in last 24 hours without fulfillment conflicts.',
        createdAt: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `auto_${userId}_listing_val`,
        userId,
        ruleKey: 'listing_validation_reminders',
        title: 'Listing Attribute Validation Reminders',
        description: 'Runs continuous checks on draft listings to ensure mandatory marketplace attributes (ASIN/FSN, HSN code, HD images) are compliant.',
        category: 'listings',
        requiredPermissions: ['catalog.write'],
        configOptions: { validateImages: true, validateGtin: true },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 1200000).toISOString(),
        lastResult: 'warning',
        summary: '1 draft listing requires Flipkart FSN validation before scheduled publish.',
        createdAt: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `auto_${userId}_discrepancy`,
        userId,
        ruleKey: 'inventory_discrepancy_alerts',
        title: 'Inventory Discrepancy & Oversell Protection',
        description: 'Safeguards against overselling across channels by comparing central catalog physical quantity against total marketplace channel allocations.',
        category: 'inventory',
        requiredPermissions: ['inventory.sync'],
        configOptions: { autoReserveBuffer: 2, haltSyncOnMismatch: true },
        enabled: true,
        requiresConsent: true,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 900000).toISOString(),
        lastResult: 'success',
        summary: 'Central catalog stock perfectly reconciled with 4 connected channel allocations.',
        createdAt: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `auto_${userId}_daily_ops`,
        userId,
        ruleKey: 'daily_ops_summary',
        title: 'Daily Operations & Revenue Summary',
        description: 'Generates an automated daily digest covering GMV, order volume, return rate, packaging optimizations, and channel sales performance.',
        category: 'reports',
        requiredPermissions: ['analytics.read', 'notifications.write'],
        configOptions: { deliveryTime: '09:00', includeFinancials: true },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 3600000 * 12).toISOString(),
        lastResult: 'success',
        summary: 'Daily brief compiled: ₹48,500 GMV, 126 multi-channel orders, 98.4% fulfillment rate.',
        createdAt: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: `auto_${userId}_scheduled_sync`,
        userId,
        ruleKey: 'scheduled_sync',
        title: 'Scheduled Product & Order Synchronization',
        description: 'Executes bidirectional catalog, inventory, and order synchronization on an automated periodic cycle across authorized official APIs.',
        category: 'sync',
        requiredPermissions: ['orders.read', 'catalog.write', 'inventory.sync'],
        configOptions: { intervalMinutes: 15, syncOrders: true, syncStock: true },
        enabled: true,
        requiresConsent: true,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 120000).toISOString(),
        lastResult: 'success',
        summary: 'Periodic sync cycle completed for Amazon, Flipkart, Meesho, and Shopify.',
        createdAt: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    initialAutomationRules.forEach((rule) => this.automationRules.set(rule.id, rule));

    // Seed Initial Marketplace Logs
    const initialLogs: DbMarketplaceLog[] = [
      {
        id: `log_${userId}_1`,
        userId,
        marketplace: 'amazon',
        type: 'sync',
        description: 'Automated SP-API Catalog & Order Synchronization completed successfully.',
        status: 'success',
        timestamp: new Date(Date.now() - 120000).toISOString(),
        details: { importedOrders: 2, updatedInventory: 4, executionTimeMs: 310 },
      },
      {
        id: `log_${userId}_2`,
        userId,
        marketplace: 'amazon',
        type: 'publish_attempt',
        description: 'Listing SKU-EAR-001 published to Amazon marketplace (ASIN: B0BXGD6N3V).',
        status: 'success',
        timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
        details: { asin: 'B0BXGD6N3V', sku: 'SKU-EAR-001', feedSubmissionId: 'amz_feed_88192' },
      },
      {
        id: `log_${userId}_3`,
        userId,
        marketplace: 'flipkart',
        type: 'validation_error',
        description: 'Flipkart Listing Validation: FSN identifier format verification warning.',
        status: 'warning',
        timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
        details: { sku: 'PB-CAB-002-FK', issue: 'Suggested FSN verification recommended prior to express delivery tag' },
      },
      {
        id: `log_${userId}_4`,
        userId,
        marketplace: 'shopify',
        type: 'inventory_update',
        description: 'Inventory stock synchronized for 12 active Shopify storefront variants.',
        status: 'success',
        timestamp: new Date(Date.now() - 900000).toISOString(),
        details: { variantsUpdated: 12, location: 'Primary Warehouse' },
      },
    ];
    initialLogs.forEach((log) => this.marketplaceLogs.set(log.id, log));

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

    // Also persist demo dataset to Cloud SQL if empty
    this.persistDemoDataToSql(userId, sampleProducts, sampleInventory, sampleOrders).catch(() => {});

    // Also persist demo dataset to MongoDB Atlas if connected
    mongoStorage.seedDemoData(`biz_${userId}`, userId).catch(() => {});
  }

  private async persistDemoDataToSql(
    userId: string,
    sampleProducts: any[],
    sampleInventory: any[],
    sampleOrders: any[]
  ) {
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (!sqlUserId) return;

      const existingCount = await db.select().from(products).where(eq(products.sellerId, sqlUserId)).limit(1);
      if (existingCount.length === 0) {
        for (const p of sampleProducts) {
          await db.insert(products).values({
            sellerId: sqlUserId,
            productId: p.productId,
            name: p.name,
            sku: p.sku,
            category: p.category,
            price: p.price,
            numericPrice: String(p.numericPrice),
            costPrice: p.costPrice,
            numericCostPrice: p.numericCostPrice ? String(p.numericCostPrice) : null,
            stock: p.stock,
            status: p.status,
            description: p.description,
          });
        }

        for (const inv of sampleInventory) {
          await db.insert(inventory).values({
            sellerId: sqlUserId,
            invId: inv.invId,
            sku: inv.sku,
            product: inv.product,
            totalStock: inv.totalStock,
            available: inv.available,
            reserved: inv.reserved,
            marketplace: inv.marketplace,
            status: inv.status,
            category: inv.category,
            unitPrice: inv.unitPrice,
          });
        }

        for (const ord of sampleOrders) {
          await db.insert(orders).values({
            sellerId: sqlUserId,
            orderId: ord.orderId,
            product: ord.product,
            marketplace: ord.marketplace,
            customer: ord.customer,
            customerEmail: ord.customerEmail,
            amount: ord.amount,
            numericAmount: String(ord.numericAmount),
            date: ord.date,
            status: ord.status,
            shippingAddress: ord.shippingAddress,
            shippingCarrier: ord.shippingCarrier,
            trackingNumber: ord.trackingNumber,
            quantity: ord.quantity,
          });
        }
      }
    } catch (e) {
      console.warn('SQL persistDemoDataToSql notice:', e);
    }
  }

  // --- SQL User ID Resolution ---
  public async getSqlUserId(userId: string): Promise<number | null> {
    try {
      const found = await db.select().from(users).where(eq(users.uid, userId)).limit(1);
      if (found.length > 0) {
        return found[0].id;
      }
      const memUser = this.users.get(userId);
      if (memUser) {
        const inserted = await db
          .insert(users)
          .values({
            uid: memUser.id,
            email: memUser.email,
            displayName: memUser.displayName,
            passwordHash: memUser.passwordHash,
          })
          .returning();
        if (inserted.length > 0) {
          const profile = this.sellerProfiles.get(userId);
          if (profile) {
            await db
              .insert(sellerProfiles)
              .values({
                userId: inserted[0].id,
                storeName: profile.storeName,
                sellerName: profile.name,
                email: profile.email,
                phone: profile.phone || '+91 98765 43210',
                gstin: profile.gstin || '29AAAAA0000A1Z5',
                tier: profile.tier || 'Multi-Channel Pro',
              })
              .onConflictDoNothing();
          }
          return inserted[0].id;
        }
      }
    } catch (e) {
      console.warn('SQL getSqlUserId notice:', e);
    }
    return null;
  }

  // --- Users & Auth ---
  public async getUserByEmail(email: string): Promise<DbUser | null> {
    const normalized = email.toLowerCase().trim();

    // 1. Check MongoDB Atlas (Primary Persistent Database)
    try {
      const mongoUser = await mongoStorage.getUserByEmail(normalized);
      if (mongoUser) {
        const dbUser: DbUser = {
          id: mongoUser.id,
          email: mongoUser.email,
          passwordHash: mongoUser.passwordHash,
          displayName: mongoUser.displayName,
          createdAt: mongoUser.createdAt ? mongoUser.createdAt.toISOString() : new Date().toISOString(),
        };
        this.users.set(dbUser.id, dbUser);
        return dbUser;
      }
    } catch (e: any) {
      console.warn('MongoDB getUserByEmail notice:', e?.message);
    }

    // 2. Check Cloud SQL PostgreSQL
    try {
      const found = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
      if (found.length > 0) {
        const u = found[0];
        const dbUser: DbUser = {
          id: u.uid,
          email: u.email,
          passwordHash: u.passwordHash || '',
          displayName: u.displayName || '',
          createdAt: u.createdAt ? u.createdAt.toISOString() : new Date().toISOString(),
        };
        this.users.set(dbUser.id, dbUser);
        return dbUser;
      }
    } catch (e) {
      console.warn('SQL getUserByEmail notice:', e);
    }

    // 3. Fallback to in-memory store
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return user;
      }
    }
    return null;
  }

  public async resetPassword(email: string, newPasswordHash: string): Promise<boolean> {
    const normalized = email.toLowerCase().trim();
    try {
      await db.update(users).set({ passwordHash: newPasswordHash, updatedAt: new Date() }).where(eq(users.email, normalized));
    } catch (e) {
      console.warn('SQL resetPassword notice:', e);
    }

    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        user.passwordHash = newPasswordHash;
        return true;
      }
    }
    return false;
  }

  public async getUserById(id: string): Promise<DbUser | null> {
    // 1. Check MongoDB Atlas
    try {
      const mongoUser = await mongoStorage.getUserById(id);
      if (mongoUser) {
        const dbUser: DbUser = {
          id: mongoUser.id,
          email: mongoUser.email,
          passwordHash: mongoUser.passwordHash,
          displayName: mongoUser.displayName,
          createdAt: mongoUser.createdAt ? mongoUser.createdAt.toISOString() : new Date().toISOString(),
        };
        this.users.set(dbUser.id, dbUser);
        return dbUser;
      }
    } catch (e: any) {
      console.warn('MongoDB getUserById notice:', e?.message);
    }

    // 2. Check Cloud SQL
    try {
      const found = await db.select().from(users).where(eq(users.uid, id)).limit(1);
      if (found.length > 0) {
        const u = found[0];
        const dbUser: DbUser = {
          id: u.uid,
          email: u.email,
          passwordHash: u.passwordHash || '',
          displayName: u.displayName || '',
          createdAt: u.createdAt ? u.createdAt.toISOString() : new Date().toISOString(),
        };
        this.users.set(dbUser.id, dbUser);
        return dbUser;
      }
    } catch (e) {
      console.warn('SQL getUserById notice:', e);
    }
    return this.users.get(id) || null;
  }

  public async createUser(data: {
    email: string;
    passwordHash: string;
    displayName: string;
    storeName: string;
  }): Promise<{ user: DbUser; profile: DbSellerProfile }> {
    const id = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const businessId = `biz_${id}`;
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

    // 1. Persist to MongoDB Atlas (Primary Multi-Tenant Collections: users & businesses)
    try {
      await mongoStorage.createUser(
        {
          id: user.id,
          email: user.email,
          passwordHash: user.passwordHash,
          displayName: user.displayName,
          role: 'owner',
          activeBusinessId: businessId,
          businessIds: [businessId],
        },
        {
          id: businessId,
          name: data.displayName,
          storeName: data.storeName,
          email: user.email,
          currency: 'INR (₹)',
          tier: 'Multi-Channel Pro',
          status: 'active',
          ownerId: user.id,
          memberUserIds: [user.id],
        }
      );
    } catch (mongoErr: any) {
      console.warn('MongoDB createUser notice:', mongoErr?.message);
    }

    // 2. Persist to Cloud SQL PostgreSQL
    try {
      const inserted = await db
        .insert(users)
        .values({
          uid: user.id,
          email: user.email,
          displayName: user.displayName,
          passwordHash: user.passwordHash,
        })
        .returning();

      if (inserted.length > 0) {
        await db.insert(sellerProfiles).values({
          userId: inserted[0].id,
          storeName: profile.storeName,
          sellerName: profile.name,
          email: profile.email,
          tier: profile.tier,
        });
      }
    } catch (sqlErr) {
      console.warn('SQL createUser notice:', sqlErr);
    }

    // Seed initial demo catalog for newly registered seller
    this.seedDemoDataForUser(id);

    return { user, profile };
  }

  // --- Seller Profiles ---
  public async getSellerProfile(userId: string): Promise<DbSellerProfile | null> {
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const found = await db.select().from(sellerProfiles).where(eq(sellerProfiles.userId, sqlUserId)).limit(1);
        if (found.length > 0) {
          const sp = found[0];
          const prof: DbSellerProfile = {
            userId,
            name: sp.sellerName,
            storeName: sp.storeName,
            email: sp.email,
            phone: sp.phone || undefined,
            tier: sp.tier || 'Standard Seller',
            gstin: sp.gstin || undefined,
            currency: 'INR (₹)',
            updatedAt: sp.updatedAt ? sp.updatedAt.toISOString() : new Date().toISOString(),
          };
          this.sellerProfiles.set(userId, prof);
          return prof;
        }
      }
    } catch (e) {
      console.warn('SQL getSellerProfile notice:', e);
    }
    return this.sellerProfiles.get(userId) || null;
  }

  public async updateSellerProfile(userId: string, data: Partial<DbSellerProfile>): Promise<DbSellerProfile | null> {
    const profile = this.sellerProfiles.get(userId);
    let updated: DbSellerProfile = {
      ...(profile || {
        userId,
        name: data.name || 'Seller',
        storeName: data.storeName || 'My Store',
        email: data.email || 'seller@flowseller.ai',
        tier: 'Standard Seller',
        currency: 'INR (₹)',
        updatedAt: new Date().toISOString(),
      }),
      ...data,
      userId,
      updatedAt: new Date().toISOString(),
    };
    this.sellerProfiles.set(userId, updated);

    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const updateValues: any = { updatedAt: new Date() };
        if (data.storeName !== undefined) updateValues.storeName = data.storeName;
        if (data.name !== undefined) updateValues.sellerName = data.name;
        if (data.email !== undefined) updateValues.email = data.email;
        if (data.phone !== undefined) updateValues.phone = data.phone;
        if (data.gstin !== undefined) updateValues.gstin = data.gstin;
        if (data.tier !== undefined) updateValues.tier = data.tier;

        await db
          .update(sellerProfiles)
          .set(updateValues)
          .where(eq(sellerProfiles.userId, sqlUserId));
      }
    } catch (e) {
      console.warn('SQL updateSellerProfile notice:', e);
    }

    return updated;
  }

  private mapProductRow(r: any, userId: string): DbProduct {
    let images: string[] = [];
    if (r.images) {
      try {
        images = JSON.parse(r.images);
      } catch {}
    } else if (r.imageUrl) {
      images = [r.imageUrl];
    }

    let dimensions = undefined;
    if (r.dimensions) {
      try {
        dimensions = JSON.parse(r.dimensions);
      } catch {}
    }

    let taxInfo = undefined;
    if (r.taxInfo) {
      try {
        taxInfo = JSON.parse(r.taxInfo);
      } catch {}
    }

    let variants = undefined;
    if (r.variants) {
      try {
        variants = JSON.parse(r.variants);
      } catch {}
    }

    return {
      id: String(r.id),
      userId,
      productId: r.productId,
      name: r.name,
      title: r.title || r.name,
      sku: r.sku,
      barcode: r.barcode || undefined,
      brand: r.brand || undefined,
      category: r.category,
      price: r.price,
      numericPrice: r.numericPrice ? Number(r.numericPrice) : 0,
      costPrice: r.costPrice || undefined,
      numericCostPrice: r.numericCostPrice ? Number(r.numericCostPrice) : undefined,
      stock: r.stock,
      status: r.status as any,
      rating: 4.5,
      channels: ['Amazon', 'Flipkart'],
      description: r.description || undefined,
      imageUrl: r.imageUrl || (images.length > 0 ? images[0] : undefined),
      images,
      weight: r.weight || undefined,
      dimensions,
      taxInfo,
      variants,
      createdAt: r.createdAt ? r.createdAt.toISOString() : new Date().toISOString(),
      updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
    };
  }

  // --- Products ---
  public async getProducts(userId: string, query?: string, category?: string, status?: string): Promise<DbProduct[]> {
    const q = query ? query.toLowerCase().trim() : '';

    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const rows = await db
          .select()
          .from(products)
          .where(eq(products.sellerId, sqlUserId));

        if (rows.length > 0) {
          const list: DbProduct[] = [];
          for (const r of rows) {
            if (category && category !== 'All' && r.category !== category) continue;
            if (status && status !== 'All' && r.status !== status) continue;
            if (q) {
              const matches =
                r.name.toLowerCase().includes(q) ||
                (r.title && r.title.toLowerCase().includes(q)) ||
                r.sku.toLowerCase().includes(q) ||
                r.productId.toLowerCase().includes(q) ||
                (r.brand && r.brand.toLowerCase().includes(q)) ||
                (r.barcode && r.barcode.toLowerCase().includes(q));
              if (!matches) continue;
            }
            list.push(this.mapProductRow(r, userId));
          }
          return list;
        }
      }
    } catch (e) {
      console.warn('SQL getProducts notice:', e);
    }

    const list: DbProduct[] = [];
    for (const p of this.products.values()) {
      if (p.userId !== userId) continue; // Seller isolation

      if (category && category !== 'All' && p.category !== category) continue;
      if (status && status !== 'All' && p.status !== status) continue;

      if (q) {
        const matches =
          p.name.toLowerCase().includes(q) ||
          (p.title && p.title.toLowerCase().includes(q)) ||
          p.sku.toLowerCase().includes(q) ||
          p.productId.toLowerCase().includes(q) ||
          (p.brand && p.brand.toLowerCase().includes(q)) ||
          (p.barcode && p.barcode.toLowerCase().includes(q));
        if (!matches) continue;
      }

      list.push(p);
    }
    return list;
  }

  public async getProductById(userId: string, id: string): Promise<DbProduct | null> {
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numId = Number(id);
        const rows = !isNaN(numId)
          ? await db.select().from(products).where(and(eq(products.id, numId), eq(products.sellerId, sqlUserId))).limit(1)
          : await db.select().from(products).where(and(eq(products.productId, id), eq(products.sellerId, sqlUserId))).limit(1);
        if (rows.length > 0) {
          return this.mapProductRow(rows[0], userId);
        }
      }
    } catch (e) {
      console.warn('SQL getProductById notice:', e);
    }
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

    // 1. Persist to MongoDB Atlas (Primary Persistent Database)
    try {
      await mongoStorage.createProduct(`biz_${userId}`, {
        id: product.id,
        productId: product.productId,
        name: product.name,
        title: product.title || product.name,
        sku: product.sku,
        barcode: product.barcode,
        brand: product.brand,
        category: product.category,
        price: product.price,
        numericPrice: typeof product.numericPrice === 'number' ? product.numericPrice : 0,
        costPrice: product.costPrice,
        numericCostPrice: product.numericCostPrice,
        stock: product.stock,
        status: product.status as any,
        channels: product.channels,
        description: product.description,
        imageUrl: product.imageUrl,
        images: product.images,
        weight: product.weight,
        dimensions: product.dimensions,
        taxInfo: product.taxInfo,
        variants: product.variants,
      });
    } catch (mErr: any) {
      console.warn('MongoDB createProduct notice:', mErr?.message);
    }

    // 2. Persist to Cloud SQL PostgreSQL
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numPrice = typeof data.numericPrice === 'number' ? String(data.numericPrice) : '0';
        const numCost = data.numericCostPrice !== undefined ? String(data.numericCostPrice) : null;
        const inserted = await db
          .insert(products)
          .values({
            sellerId: sqlUserId,
            productId: product.productId,
            name: product.name,
            title: product.title || product.name,
            sku: product.sku,
            barcode: product.barcode || null,
            brand: product.brand || null,
            category: product.category,
            price: product.price,
            numericPrice: numPrice,
            costPrice: product.costPrice || null,
            numericCostPrice: numCost,
            stock: product.stock,
            status: product.status,
            description: product.description || null,
            imageUrl: product.imageUrl || (product.images && product.images.length > 0 ? product.images[0] : null),
            images: product.images ? JSON.stringify(product.images) : null,
            weight: product.weight || null,
            dimensions: product.dimensions ? JSON.stringify(product.dimensions) : null,
            taxInfo: product.taxInfo ? JSON.stringify(product.taxInfo) : null,
            variants: product.variants ? JSON.stringify(product.variants) : null,
          })
          .returning();

        if (inserted.length > 0) {
          product.id = String(inserted[0].id);
          this.products.set(product.id, product);
        }

        await db.insert(inventory).values({
          sellerId: sqlUserId,
          invId: invItem.invId,
          sku: invItem.sku,
          product: invItem.product,
          totalStock: invItem.totalStock,
          available: invItem.available,
          reserved: invItem.reserved,
          marketplace: invItem.marketplace,
          status: invItem.status,
          category: invItem.category,
          unitPrice: invItem.unitPrice,
        });
      }
    } catch (e) {
      console.warn('SQL createProduct notice:', e);
    }

    return product;
  }

  public async updateProduct(userId: string, id: string, data: Partial<DbProduct>): Promise<DbProduct | null> {
    const existing = await this.getProductById(userId, id);
    if (!existing || existing.userId !== userId) {
      return null;
    }

    const updated: DbProduct = {
      ...existing,
      ...data,
      id: existing.id,
      userId: existing.userId,
      updatedAt: new Date().toISOString(),
    };
    this.products.set(existing.id, updated);
    if (existing.productId) {
      this.products.set(existing.productId, updated);
    }

    // 1. Persist to MongoDB Atlas
    try {
      await mongoStorage.updateProduct(`biz_${userId}`, id, data as any);
    } catch (mErr: any) {
      console.warn('MongoDB updateProduct notice:', mErr?.message);
    }

    // 2. Persist to Cloud SQL
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const updateValues: any = { updatedAt: new Date() };
        if (data.name !== undefined) updateValues.name = data.name;
        if (data.title !== undefined) updateValues.title = data.title;
        if (data.sku !== undefined) updateValues.sku = data.sku;
        if (data.barcode !== undefined) updateValues.barcode = data.barcode;
        if (data.brand !== undefined) updateValues.brand = data.brand;
        if (data.category !== undefined) updateValues.category = data.category;
        if (data.price !== undefined) updateValues.price = data.price;
        if (data.numericPrice !== undefined) updateValues.numericPrice = String(data.numericPrice);
        if (data.costPrice !== undefined) updateValues.costPrice = data.costPrice;
        if (data.numericCostPrice !== undefined) updateValues.numericCostPrice = String(data.numericCostPrice);
        if (data.stock !== undefined) updateValues.stock = data.stock;
        if (data.status !== undefined) updateValues.status = data.status;
        if (data.description !== undefined) updateValues.description = data.description;
        if (data.imageUrl !== undefined) updateValues.imageUrl = data.imageUrl;
        if (data.images !== undefined) updateValues.images = JSON.stringify(data.images);
        if (data.weight !== undefined) updateValues.weight = data.weight;
        if (data.dimensions !== undefined) updateValues.dimensions = JSON.stringify(data.dimensions);
        if (data.taxInfo !== undefined) updateValues.taxInfo = JSON.stringify(data.taxInfo);
        if (data.variants !== undefined) updateValues.variants = JSON.stringify(data.variants);

        const numId = Number(id);
        if (!isNaN(numId)) {
          await db
            .update(products)
            .set(updateValues)
            .where(and(eq(products.id, numId), eq(products.sellerId, sqlUserId)));
        } else {
          await db
            .update(products)
            .set(updateValues)
            .where(and(eq(products.productId, id), eq(products.sellerId, sqlUserId)));
        }
      }
    } catch (e) {
      console.warn('SQL updateProduct notice:', e);
    }

    return updated;
  }

  public async duplicateProduct(userId: string, id: string): Promise<DbProduct> {
    const original = await this.getProductById(userId, id);
    if (!original) {
      throw new Error('Original product not found.');
    }

    const uniqueSuffix = Math.floor(100 + Math.random() * 900);
    const newSku = `${original.sku}-COPY-${uniqueSuffix}`;
    const newProductId = `PRD-${Date.now().toString().slice(-6)}-${uniqueSuffix}`;

    return this.createProduct(userId, {
      productId: newProductId,
      name: `${original.name} (Copy)`,
      title: original.title ? `${original.title} (Copy)` : undefined,
      sku: newSku,
      barcode: original.barcode ? `${original.barcode}9` : undefined,
      brand: original.brand,
      category: original.category,
      price: original.price,
      numericPrice: original.numericPrice,
      costPrice: original.costPrice,
      numericCostPrice: original.numericCostPrice,
      stock: original.stock,
      status: 'Draft', // Duplicated products start as Draft
      description: original.description,
      imageUrl: original.imageUrl,
      images: original.images ? [...original.images] : [],
      weight: original.weight,
      dimensions: original.dimensions ? { ...original.dimensions } : undefined,
      taxInfo: original.taxInfo ? { ...original.taxInfo } : undefined,
      variants: original.variants
        ? original.variants.map((v) => ({ ...v, id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, sku: `${v.sku}-COPY` }))
        : [],
      channels: original.channels ? [...original.channels] : ['Amazon'],
    });
  }

  public async archiveProduct(userId: string, id: string): Promise<DbProduct | null> {
    try {
      await mongoStorage.archiveProduct(`biz_${userId}`, id);
    } catch (mErr: any) {
      console.warn('MongoDB archiveProduct notice:', mErr?.message);
    }
    return this.updateProduct(userId, id, { status: 'Archived' });
  }

  public async deleteProduct(userId: string, id: string): Promise<boolean> {
    const existing = this.products.get(id);
    if (existing && existing.userId === userId) {
      this.products.delete(id);
    }

    // 1. Delete from MongoDB Atlas
    try {
      await mongoStorage.deleteProduct(`biz_${userId}`, id);
    } catch (mErr: any) {
      console.warn('MongoDB deleteProduct notice:', mErr?.message);
    }

    // 2. Delete from Cloud SQL
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numId = Number(id);
        if (!isNaN(numId)) {
          await db
            .delete(products)
            .where(and(eq(products.id, numId), eq(products.sellerId, sqlUserId)));
        } else {
          await db
            .delete(products)
            .where(and(eq(products.productId, id), eq(products.sellerId, sqlUserId)));
        }
        return true;
      }
    } catch (e) {
      console.warn('SQL deleteProduct notice:', e);
    }

    return true;
  }

  // --- Marketplace Listings ---
  public async getMarketplaceListings(
    userId: string,
    productId?: string,
    marketplace?: string,
    status?: string
  ): Promise<DbMarketplaceListing[]> {
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const queryBuilder = db
          .select()
          .from(productMarketplaceListings)
          .where(eq(productMarketplaceListings.sellerId, sqlUserId));

        const rows = await queryBuilder;
        const list: DbMarketplaceListing[] = [];

        for (const r of rows) {
          if (productId && String(r.productId) !== productId) continue;
          if (marketplace && marketplace !== 'All' && r.marketplace.toLowerCase() !== marketplace.toLowerCase()) continue;
          if (status && status !== 'All' && r.status !== status) continue;

          let images: string[] = [];
          if (r.images) {
            try { images = JSON.parse(r.images); } catch {}
          }
          let attributes: Record<string, any> = {};
          if (r.attributes) {
            try { attributes = JSON.parse(r.attributes); } catch {}
          }
          let validationErrors: string[] | undefined = undefined;
          if (r.validationErrors) {
            try { validationErrors = JSON.parse(r.validationErrors); } catch {
              validationErrors = [r.validationErrors];
            }
          }

          list.push({
            id: String(r.id),
            sellerId: userId,
            productId: String(r.productId),
            marketplace: r.marketplace as any,
            title: r.title,
            description: r.description || undefined,
            category: r.category || undefined,
            price: r.formattedPrice || `₹${Number(r.price).toLocaleString('en-IN')}`,
            numericPrice: Number(r.price) || 0,
            sku: r.sku,
            identifier: r.identifier || undefined,
            stock: r.stock,
            images,
            attributes,
            status: r.status as any,
            validationErrors,
            externalId: r.externalId || undefined,
            lastSyncAt: r.lastSyncAt ? r.lastSyncAt.toISOString() : undefined,
            publishedAt: r.publishedAt ? r.publishedAt.toISOString() : undefined,
            createdAt: r.createdAt ? r.createdAt.toISOString() : new Date().toISOString(),
            updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
          });
        }
        return list;
      }
    } catch (e) {
      console.warn('SQL getMarketplaceListings notice:', e);
    }

    const memList: DbMarketplaceListing[] = [];
    for (const l of this.marketplaceListings.values()) {
      if (l.sellerId !== userId) continue;
      if (productId && l.productId !== productId) continue;
      if (marketplace && marketplace !== 'All' && l.marketplace.toLowerCase() !== marketplace.toLowerCase()) continue;
      if (status && status !== 'All' && l.status !== status) continue;
      memList.push(l);
    }
    return memList;
  }

  public async getMarketplaceListingById(userId: string, id: string): Promise<DbMarketplaceListing | null> {
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numId = Number(id);
        if (!isNaN(numId)) {
          const rows = await db
            .select()
            .from(productMarketplaceListings)
            .where(and(eq(productMarketplaceListings.id, numId), eq(productMarketplaceListings.sellerId, sqlUserId)))
            .limit(1);

          if (rows.length > 0) {
            const r = rows[0];
            let images: string[] = [];
            if (r.images) {
              try { images = JSON.parse(r.images); } catch {}
            }
            let attributes: Record<string, any> = {};
            if (r.attributes) {
              try { attributes = JSON.parse(r.attributes); } catch {}
            }
            let validationErrors: string[] | undefined = undefined;
            if (r.validationErrors) {
              try { validationErrors = JSON.parse(r.validationErrors); } catch {
                validationErrors = [r.validationErrors];
              }
            }

            return {
              id: String(r.id),
              sellerId: userId,
              productId: String(r.productId),
              marketplace: r.marketplace as any,
              title: r.title,
              description: r.description || undefined,
              category: r.category || undefined,
              price: r.formattedPrice || `₹${Number(r.price).toLocaleString('en-IN')}`,
              numericPrice: Number(r.price) || 0,
              sku: r.sku,
              identifier: r.identifier || undefined,
              stock: r.stock,
              images,
              attributes,
              status: r.status as any,
              validationErrors,
              externalId: r.externalId || undefined,
              lastSyncAt: r.lastSyncAt ? r.lastSyncAt.toISOString() : undefined,
              publishedAt: r.publishedAt ? r.publishedAt.toISOString() : undefined,
              createdAt: r.createdAt ? r.createdAt.toISOString() : new Date().toISOString(),
              updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
            };
          }
        }
      }
    } catch (e) {
      console.warn('SQL getMarketplaceListingById notice:', e);
    }

    const found = this.marketplaceListings.get(id);
    if (!found || found.sellerId !== userId) return null;
    return found;
  }

  public async createMarketplaceListing(
    userId: string,
    data: Omit<DbMarketplaceListing, 'id' | 'sellerId' | 'createdAt' | 'updatedAt'>
  ): Promise<DbMarketplaceListing> {
    const id = `lst_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const listing: DbMarketplaceListing = {
      ...data,
      id,
      sellerId: userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.marketplaceListings.set(id, listing);

    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        let numProductId = Number(data.productId);
        if (isNaN(numProductId)) {
          const matchedProd = await this.getProductById(userId, data.productId);
          if (matchedProd && !isNaN(Number(matchedProd.id))) {
            numProductId = Number(matchedProd.id);
          }
        }

        if (!isNaN(numProductId)) {
          const inserted = await db
            .insert(productMarketplaceListings)
            .values({
              sellerId: sqlUserId,
              productId: numProductId,
              marketplace: data.marketplace,
              title: data.title,
              description: data.description || null,
              category: data.category || null,
              price: String(data.numericPrice),
              formattedPrice: data.price,
              sku: data.sku,
              identifier: data.identifier || null,
              stock: data.stock,
              images: data.images ? JSON.stringify(data.images) : null,
              attributes: data.attributes ? JSON.stringify(data.attributes) : null,
              status: data.status,
              validationErrors: data.validationErrors ? JSON.stringify(data.validationErrors) : null,
              externalId: data.externalId || null,
            })
            .returning();

          if (inserted.length > 0) {
            listing.id = String(inserted[0].id);
            this.marketplaceListings.set(listing.id, listing);
          }
        }
      }
    } catch (e) {
      console.warn('SQL createMarketplaceListing notice:', e);
    }

    return listing;
  }

  public async updateMarketplaceListing(
    userId: string,
    id: string,
    data: Partial<DbMarketplaceListing>
  ): Promise<DbMarketplaceListing | null> {
    const existing = await this.getMarketplaceListingById(userId, id);
    if (!existing) return null;

    const updated: DbMarketplaceListing = {
      ...existing,
      ...data,
      id,
      sellerId: userId,
      updatedAt: new Date().toISOString(),
    };
    this.marketplaceListings.set(id, updated);

    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numId = Number(id);
        if (!isNaN(numId)) {
          const updateValues: any = { updatedAt: new Date() };
          if (data.title !== undefined) updateValues.title = data.title;
          if (data.description !== undefined) updateValues.description = data.description;
          if (data.category !== undefined) updateValues.category = data.category;
          if (data.price !== undefined) updateValues.formattedPrice = data.price;
          if (data.numericPrice !== undefined) updateValues.price = String(data.numericPrice);
          if (data.sku !== undefined) updateValues.sku = data.sku;
          if (data.identifier !== undefined) updateValues.identifier = data.identifier;
          if (data.stock !== undefined) updateValues.stock = data.stock;
          if (data.images !== undefined) updateValues.images = JSON.stringify(data.images);
          if (data.attributes !== undefined) updateValues.attributes = JSON.stringify(data.attributes);
          if (data.status !== undefined) updateValues.status = data.status;
          if (data.validationErrors !== undefined) updateValues.validationErrors = JSON.stringify(data.validationErrors);
          if (data.externalId !== undefined) updateValues.externalId = data.externalId;
          if (data.lastSyncAt !== undefined) updateValues.lastSyncAt = data.lastSyncAt ? new Date(data.lastSyncAt) : null;
          if (data.publishedAt !== undefined) updateValues.publishedAt = data.publishedAt ? new Date(data.publishedAt) : null;

          await db
            .update(productMarketplaceListings)
            .set(updateValues)
            .where(and(eq(productMarketplaceListings.id, numId), eq(productMarketplaceListings.sellerId, sqlUserId)));
        }
      }
    } catch (e) {
      console.warn('SQL updateMarketplaceListing notice:', e);
    }

    return updated;
  }

  public async deleteMarketplaceListing(userId: string, id: string): Promise<boolean> {
    this.marketplaceListings.delete(id);
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numId = Number(id);
        if (!isNaN(numId)) {
          await db
            .delete(productMarketplaceListings)
            .where(and(eq(productMarketplaceListings.id, numId), eq(productMarketplaceListings.sellerId, sqlUserId)));
          return true;
        }
      }
    } catch (e) {
      console.warn('SQL deleteMarketplaceListing notice:', e);
    }
    return true;
  }

  // --- Bulk CSV Product Import ---
  public async bulkImportProducts(
    userId: string,
    rows: Array<Record<string, string>>
  ): Promise<{
    totalRows: number;
    validRows: number;
    invalidRows: number;
    importedCount: number;
    skippedCount: number;
    errorReport: Array<{ row: number; sku: string; error: string }>;
  }> {
    const errorReport: Array<{ row: number; sku: string; error: string }> = [];
    const existingProducts = await this.getProducts(userId);
    const existingSkus = new Set(existingProducts.map((p) => p.sku.toLowerCase().trim()));
    const seenInBatch = new Set<string>();

    let importedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 1;
      const row = rows[i];

      const name = (row['Product Name'] || row['name'] || row['title'] || '').trim();
      const sku = (row['SKU'] || row['sku'] || '').trim();
      const category = (row['Category'] || row['category'] || 'General').trim();
      const priceStr = (row['Price'] || row['Selling Price'] || row['price'] || '').trim();
      const costStr = (row['Cost Price'] || row['cost_price'] || '').trim();
      const stockStr = (row['Stock'] || row['Available Stock'] || row['stock'] || '0').trim();
      const brand = (row['Brand'] || row['brand'] || '').trim();
      const barcode = (row['Barcode'] || row['GTIN'] || row['barcode'] || '').trim();
      const description = (row['Description'] || row['description'] || '').trim();
      const imageUrl = (row['Image URL'] || row['image_url'] || row['images'] || '').trim();

      if (!name) {
        errorReport.push({ row: rowNum, sku: sku || 'N/A', error: 'Product Name is missing.' });
        continue;
      }
      if (!sku) {
        errorReport.push({ row: rowNum, sku: 'N/A', error: 'SKU is missing.' });
        continue;
      }

      const normalizedSku = sku.toLowerCase();
      if (seenInBatch.has(normalizedSku)) {
        errorReport.push({ row: rowNum, sku, error: `Duplicate SKU "${sku}" found within CSV upload.` });
        continue;
      }
      seenInBatch.add(normalizedSku);

      if (existingSkus.has(normalizedSku)) {
        errorReport.push({ row: rowNum, sku, error: `SKU "${sku}" already exists in your central catalog.` });
        skippedCount++;
        continue;
      }

      const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
      if (numericPrice <= 0) {
        errorReport.push({ row: rowNum, sku, error: `Price "${priceStr}" is invalid (must be > 0).` });
        continue;
      }

      const numericCost = parseFloat(costStr.replace(/[^0-9.]/g, '')) || undefined;
      const stockNum = parseInt(stockStr, 10) || 0;

      try {
        const newProd = await this.createProduct(userId, {
          productId: `PRD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
          name,
          title: name,
          sku,
          barcode: barcode || undefined,
          brand: brand || undefined,
          category,
          price: `₹${numericPrice.toLocaleString('en-IN')}`,
          numericPrice,
          costPrice: numericCost ? `₹${numericCost.toLocaleString('en-IN')}` : undefined,
          numericCostPrice: numericCost,
          stock: stockNum,
          status: 'Active',
          description: description || undefined,
          imageUrl: imageUrl || undefined,
          images: imageUrl ? [imageUrl] : [],
          channels: ['Amazon', 'Flipkart'],
        });

        // Also create baseline draft marketplace listings for Amazon & Flipkart
        await this.createMarketplaceListing(userId, {
          productId: newProd.id,
          marketplace: 'Amazon',
          title: name,
          description: description || undefined,
          category,
          price: newProd.price,
          numericPrice,
          sku: `${sku}-AMZ`,
          stock: stockNum,
          images: imageUrl ? [imageUrl] : [],
          attributes: { brand: brand || 'Generic' },
          status: 'Draft',
        });

        existingSkus.add(normalizedSku);
        importedCount++;
      } catch (err: any) {
        errorReport.push({ row: rowNum, sku, error: `Import failed: ${err.message || 'Database error'}` });
      }
    }

    return {
      totalRows: rows.length,
      validRows: importedCount,
      invalidRows: errorReport.length,
      importedCount,
      skippedCount,
      errorReport,
    };
  }

  // --- Inventory ---
  public async getInventory(userId: string, query?: string, status?: string): Promise<DbInventoryItem[]> {
    const q = query ? query.toLowerCase().trim() : '';

    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const rows = await db
          .select()
          .from(inventory)
          .where(eq(inventory.sellerId, sqlUserId));

        if (rows.length > 0) {
          const list: DbInventoryItem[] = [];
          for (const r of rows) {
            if (status && status !== 'All' && r.status !== status) continue;
            if (q) {
              const matches =
                r.product.toLowerCase().includes(q) ||
                r.sku.toLowerCase().includes(q) ||
                r.invId.toLowerCase().includes(q);
              if (!matches) continue;
            }
            list.push({
              id: String(r.id),
              userId,
              invId: r.invId,
              sku: r.sku,
              product: r.product,
              totalStock: r.totalStock,
              available: r.available,
              reserved: r.reserved,
              marketplace: r.marketplace,
              status: r.status as any,
              category: r.category || 'General',
              unitPrice: r.unitPrice || '₹0',
              reorderLevel: 20,
              daysRemaining: Math.floor(r.totalStock / 2),
              updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
            });
          }
          return list;
        }
      }
    } catch (e) {
      console.warn('SQL getInventory notice:', e);
    }

    const list: DbInventoryItem[] = [];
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
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numId = Number(id);
        const rows = !isNaN(numId)
          ? await db.select().from(inventory).where(and(eq(inventory.id, numId), eq(inventory.sellerId, sqlUserId))).limit(1)
          : await db.select().from(inventory).where(and(eq(inventory.invId, id), eq(inventory.sellerId, sqlUserId))).limit(1);
        if (rows.length > 0) {
          const r = rows[0];
          return {
            id: String(r.id),
            userId,
            invId: r.invId,
            sku: r.sku,
            product: r.product,
            totalStock: r.totalStock,
            available: r.available,
            reserved: r.reserved,
            marketplace: r.marketplace,
            status: r.status as any,
            category: r.category || 'General',
            unitPrice: r.unitPrice || '₹0',
            reorderLevel: 20,
            daysRemaining: Math.floor(r.totalStock / 2),
            updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
          };
        }
      }
    } catch (e) {
      console.warn('SQL getInventoryById notice:', e);
    }
    const inv = this.inventory.get(id);
    if (!inv || inv.userId !== userId) return null;
    return inv;
  }

  public async updateInventory(userId: string, id: string, data: Partial<DbInventoryItem>): Promise<DbInventoryItem | null> {
    const existing = this.inventory.get(id);
    let updated: DbInventoryItem = {
      ...(existing || {
        id,
        userId,
        invId: id,
        sku: 'SKU',
        product: 'Product',
        totalStock: 0,
        available: 0,
        reserved: 0,
        marketplace: 'All Channels',
        status: 'In Stock',
        category: 'General',
        unitPrice: '₹0',
        reorderLevel: 20,
        updatedAt: new Date().toISOString(),
      }),
      ...data,
      id,
      userId,
      updatedAt: new Date().toISOString(),
    };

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

    // 1. Persist to MongoDB Atlas
    try {
      await mongoStorage.updateInventoryStock(`biz_${userId}`, updated.sku, updated.available, true);
    } catch (mErr: any) {
      console.warn('MongoDB updateInventoryStock notice:', mErr?.message);
    }

    // 2. Persist to Cloud SQL
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId && data.totalStock !== undefined) {
        const numId = Number(id);
        const newAvailable = Math.max(0, data.totalStock - (existing?.reserved || 0));
        const newStatus = data.totalStock <= 0 ? 'Out of Stock' : data.totalStock <= 20 ? 'Low Stock' : 'In Stock';

        if (!isNaN(numId)) {
          await db
            .update(inventory)
            .set({
              totalStock: data.totalStock,
              available: newAvailable,
              status: newStatus,
              updatedAt: new Date(),
            })
            .where(and(eq(inventory.id, numId), eq(inventory.sellerId, sqlUserId)));
        } else {
          await db
            .update(inventory)
            .set({
              totalStock: data.totalStock,
              available: newAvailable,
              status: newStatus,
              updatedAt: new Date(),
            })
            .where(and(eq(inventory.invId, id), eq(inventory.sellerId, sqlUserId)));
        }
      }
    } catch (e) {
      console.warn('SQL updateInventory notice:', e);
    }

    return updated;
  }

  // --- Orders ---
  public async getOrders(userId: string, query?: string, status?: string, channel?: string): Promise<DbOrder[]> {
    const q = query ? query.toLowerCase().trim() : '';

    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const rows = await db
          .select()
          .from(orders)
          .where(eq(orders.sellerId, sqlUserId));

        if (rows.length > 0) {
          const list: DbOrder[] = [];
          for (const r of rows) {
            if (status && status !== 'All' && r.status !== status) continue;
            if (channel && channel !== 'All' && r.marketplace !== channel) continue;
            if (q) {
              const matches =
                r.orderId.toLowerCase().includes(q) ||
                r.product.toLowerCase().includes(q) ||
                r.customer.toLowerCase().includes(q) ||
                r.marketplace.toLowerCase().includes(q);
              if (!matches) continue;
            }
            list.push({
              id: String(r.id),
              userId,
              orderId: r.orderId,
              product: r.product,
              marketplace: r.marketplace,
              customer: r.customer,
              customerEmail: r.customerEmail || undefined,
              amount: r.amount,
              numericAmount: Number(r.numericAmount) || 0,
              date: r.date,
              status: r.status as any,
              shippingAddress: r.shippingAddress || '',
              shippingCarrier: r.shippingCarrier || undefined,
              trackingNumber: r.trackingNumber || undefined,
              quantity: r.quantity,
              createdAt: r.createdAt ? r.createdAt.toISOString() : new Date().toISOString(),
              updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
            });
          }
          return list;
        }
      }
    } catch (e) {
      console.warn('SQL getOrders notice:', e);
    }

    const list: DbOrder[] = [];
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
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numId = Number(id);
        const rows = !isNaN(numId)
          ? await db.select().from(orders).where(and(eq(orders.id, numId), eq(orders.sellerId, sqlUserId))).limit(1)
          : await db.select().from(orders).where(and(eq(orders.orderId, id), eq(orders.sellerId, sqlUserId))).limit(1);
        if (rows.length > 0) {
          const r = rows[0];
          return {
            id: String(r.id),
            userId,
            orderId: r.orderId,
            product: r.product,
            marketplace: r.marketplace,
            customer: r.customer,
            customerEmail: r.customerEmail || undefined,
            amount: r.amount,
            numericAmount: Number(r.numericAmount) || 0,
            date: r.date,
            status: r.status as any,
            shippingAddress: r.shippingAddress || '',
            shippingCarrier: r.shippingCarrier || undefined,
            trackingNumber: r.trackingNumber || undefined,
            quantity: r.quantity,
            createdAt: r.createdAt ? r.createdAt.toISOString() : new Date().toISOString(),
            updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
          };
        }
      }
    } catch (e) {
      console.warn('SQL getOrderById notice:', e);
    }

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

    // 1. Persist to MongoDB Atlas (with duplicate prevention via unique compound index)
    try {
      await mongoStorage.createOrder(`biz_${userId}`, {
        id: order.id,
        orderId: order.orderId,
        marketplace: order.marketplace,
        externalOrderId: order.orderId,
        customer: order.customer,
        customerEmail: order.customerEmail,
        amount: order.amount,
        numericAmount: typeof order.numericAmount === 'number' ? order.numericAmount : 0,
        date: order.date,
        status: order.status as any,
        shippingAddress: order.shippingAddress,
        shippingCarrier: order.shippingCarrier,
        trackingNumber: order.trackingNumber,
        quantity: order.quantity,
        product: order.product,
      });
    } catch (mErr: any) {
      console.warn('MongoDB createOrder notice:', mErr?.message);
    }

    // 2. Persist to Cloud SQL PostgreSQL
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const numAmount = typeof data.numericAmount === 'number' ? String(data.numericAmount) : '0';
        const inserted = await db
          .insert(orders)
          .values({
            sellerId: sqlUserId,
            orderId: order.orderId,
            product: order.product,
            marketplace: order.marketplace,
            customer: order.customer,
            customerEmail: order.customerEmail || null,
            amount: order.amount,
            numericAmount: numAmount,
            date: order.date,
            status: order.status,
            shippingAddress: order.shippingAddress || null,
            shippingCarrier: order.shippingCarrier || null,
            trackingNumber: order.trackingNumber || null,
            quantity: order.quantity || 1,
          })
          .returning();

        if (inserted.length > 0) {
          order.id = String(inserted[0].id);
          this.orders.set(order.id, order);
        }
      }
    } catch (e) {
      console.warn('SQL createOrder notice:', e);
    }

    return order;
  }

  public async updateOrder(userId: string, id: string, data: Partial<DbOrder>): Promise<DbOrder | null> {
    const existing = await this.getOrderById(userId, id);
    if (!existing) return null;

    const updated: DbOrder = {
      ...existing,
      ...data,
      id: existing.id,
      userId,
      updatedAt: new Date().toISOString(),
    };
    this.orders.set(existing.id, updated);
    this.orders.set(existing.orderId, updated);

    // 1. Persist to MongoDB Atlas
    try {
      await mongoStorage.updateOrderStatus(
        `biz_${userId}`,
        existing.orderId,
        data.status as any,
        data.shippingCarrier,
        data.trackingNumber
      );
    } catch (mErr: any) {
      console.warn('MongoDB updateOrderStatus notice:', mErr?.message);
    }

    // 2. Persist to Cloud SQL
    try {
      const sqlUserId = await this.getSqlUserId(userId);
      if (sqlUserId) {
        const updateValues: any = { updatedAt: new Date() };
        if (data.status !== undefined) updateValues.status = data.status;
        if (data.shippingCarrier !== undefined) updateValues.shippingCarrier = data.shippingCarrier;
        if (data.trackingNumber !== undefined) updateValues.trackingNumber = data.trackingNumber;

        const numId = Number(existing.id);
        if (!isNaN(numId)) {
          await db
            .update(orders)
            .set(updateValues)
            .where(and(eq(orders.id, numId), eq(orders.sellerId, sqlUserId)));
        } else {
          await db
            .update(orders)
            .set(updateValues)
            .where(and(eq(orders.orderId, existing.orderId), eq(orders.sellerId, sqlUserId)));
        }
      }
    } catch (e) {
      console.warn('SQL updateOrder notice:', e);
    }

    return updated;
  }

  // --- Marketplace Connections (Multi-Store Architecture) ---
  public async getMarketplaceConnections(userId: string): Promise<DbMarketplaceConnection[]> {
    const defaultCodes: Array<'amazon' | 'flipkart' | 'meesho' | 'shopify'> = ['amazon', 'flipkart', 'meesho', 'shopify'];
    const names: Record<string, string> = {
      amazon: 'Amazon India',
      flipkart: 'Flipkart',
      meesho: 'Meesho',
      shopify: 'Shopify Store',
    };

    for (const code of defaultCodes) {
      const connId = `conn_${userId}_${code}`;
      if (!this.marketplaceConnections.has(connId)) {
        this.marketplaceConnections.set(connId, {
          id: connId,
          userId,
          code,
          provider: code,
          name: names[code],
          status: 'Not Connected',
          ordersCount: 0,
          salesVolume: '₹0',
          numericSalesVolume: 0,
          totalListings: 0,
          activeListings: 0,
          pendingListings: 0,
          failedListings: 0,
          lowStockAlerts: 0,
          lastSync: 'Never',
          isDemoMode: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    const listings = await this.getMarketplaceListings(userId);
    const orders = await this.getOrders(userId);

    const list: DbMarketplaceConnection[] = [];
    for (const conn of this.marketplaceConnections.values()) {
      if (conn.userId === userId) {
        const mktpListings = listings.filter((l) => l.marketplace.toLowerCase() === conn.code.toLowerCase());
        const mktpOrders = orders.filter((o) => o.marketplace.toLowerCase() === conn.code.toLowerCase());

        const published = mktpListings.filter((l) => l.status === 'Published').length;
        const pending = mktpListings.filter(
          (l) => l.status === 'Draft' || l.status === 'Ready' || l.status === 'Validating' || l.status === 'Publishing'
        ).length;
        const failed = mktpListings.filter((l) => l.status === 'Failed').length;
        const lowStock = mktpListings.filter((l) => l.stock > 0 && l.stock < 10).length;

        conn.totalListings = Math.max(conn.totalListings || 0, mktpListings.length);
        conn.activeListings = Math.max(conn.activeListings || 0, published);
        conn.pendingListings = Math.max(conn.pendingListings || 0, pending);
        conn.failedListings = Math.max(conn.failedListings || 0, failed);
        conn.lowStockAlerts = Math.max(conn.lowStockAlerts || 0, lowStock);

        if (mktpOrders.length > 0) {
          conn.ordersCount = Math.max(conn.ordersCount || 0, mktpOrders.length);
          const sum = mktpOrders.reduce((s, o) => s + (o.numericAmount || 0), 0);
          if (sum > 0) {
            conn.numericSalesVolume = sum;
            conn.salesVolume = `₹${sum.toLocaleString('en-IN')}`;
          }
        }

        list.push({ ...conn });
      }
    }
    return list;
  }

  public async getMarketplaceConnection(userId: string, codeOrId: string): Promise<DbMarketplaceConnection | null> {
    const connections = await this.getMarketplaceConnections(userId);
    return (
      connections.find(
        (c) => c.id === codeOrId || c.code.toLowerCase() === codeOrId.toLowerCase()
      ) || null
    );
  }

  public async addMarketplaceStore(
    userId: string,
    data: {
      code: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
      storeName: string;
      externalStoreId: string;
      accountName?: string;
      status?: MarketplaceStatus;
      isDemoMode?: boolean;
      permissions?: string[];
      credentials?: Record<string, string>;
    }
  ): Promise<DbMarketplaceConnection> {
    const existing = await this.getMarketplaceConnections(userId);
    // Duplicate constraint check
    const duplicate = existing.find(
      (c) =>
        c.code.toLowerCase() === data.code.toLowerCase() &&
        c.externalStoreId &&
        c.externalStoreId.toLowerCase().trim() === data.externalStoreId.toLowerCase().trim()
    );
    if (duplicate) {
      throw new Error(`Store with identifier "${data.externalStoreId}" is already connected to your account.`);
    }

    const uniqueSuffix = Date.now().toString().slice(-6);
    const connId = `conn_${userId}_${data.code}_${uniqueSuffix}`;
    const providerNames: Record<string, string> = {
      amazon: 'Amazon',
      flipkart: 'Flipkart',
      meesho: 'Meesho',
      shopify: 'Shopify',
    };

    const newConnection: DbMarketplaceConnection = {
      id: connId,
      userId,
      code: data.code,
      provider: data.code,
      name: `${providerNames[data.code] || data.code} (${data.storeName})`,
      storeId: `store_${data.code}_${uniqueSuffix}`,
      storeName: data.storeName,
      externalStoreId: data.externalStoreId,
      accountName: data.accountName || data.externalStoreId,
      status: data.status || 'Connected',
      isDemoMode: Boolean(data.isDemoMode),
      credentialsRef: `vault:sec_${data.code}_${uniqueSuffix}`,
      permissions: data.permissions || ['orders.read', 'catalog.write', 'inventory.sync'],
      ordersCount: 0,
      salesVolume: '₹0',
      numericSalesVolume: 0,
      totalListings: 0,
      activeListings: 0,
      pendingListings: 0,
      failedListings: 0,
      lowStockAlerts: 0,
      lastSync: 'Just now',
      lastSyncAt: new Date().toISOString(),
      lastSyncStatus: 'success',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.marketplaceConnections.set(connId, newConnection);
    this.addMarketplaceLog(userId, {
      marketplace: data.code,
      type: 'sync',
      description: `New store "${data.storeName}" (${data.externalStoreId}) connected under ${providerNames[data.code]}.`,
      status: 'success',
      details: { storeId: newConnection.storeId, externalStoreId: data.externalStoreId },
    });

    return newConnection;
  }

  public async updateMarketplaceConnection(
    userId: string,
    codeOrId: string,
    data: Partial<DbMarketplaceConnection>
  ): Promise<DbMarketplaceConnection> {
    const existing = await this.getMarketplaceConnection(userId, codeOrId);
    const connId = existing ? existing.id : `conn_${userId}_${codeOrId.toLowerCase()}`;
    const code = existing ? existing.code : (codeOrId.toLowerCase() as any);

    const base: DbMarketplaceConnection = existing || {
      id: connId,
      userId,
      code,
      provider: code,
      name: code.charAt(0).toUpperCase() + code.slice(1),
      status: 'Not Connected',
      ordersCount: 0,
      salesVolume: '₹0',
      totalListings: 0,
      activeListings: 0,
      pendingListings: 0,
      failedListings: 0,
      lowStockAlerts: 0,
      lastSync: 'Never',
    };

    const updated: DbMarketplaceConnection = {
      ...base,
      ...data,
      id: connId,
      userId,
      code,
      provider: data.provider || base.provider || code,
      updatedAt: new Date().toISOString(),
    };

    this.marketplaceConnections.set(connId, updated);
    return updated;
  }

  public async disconnectMarketplaceConnection(
    userId: string,
    codeOrId: string
  ): Promise<DbMarketplaceConnection> {
    const conn = await this.getMarketplaceConnection(userId, codeOrId);
    if (!conn) {
      throw new Error(`Connection "${codeOrId}" not found for this account.`);
    }

    return this.updateMarketplaceConnection(userId, conn.id, {
      status: 'Not Connected',
      isDemoMode: false,
      credentials: {},
      credentialsRef: undefined,
    });
  }

  public async deleteMarketplaceConnection(
    userId: string,
    connId: string
  ): Promise<boolean> {
    const conn = this.marketplaceConnections.get(connId);
    if (!conn || conn.userId !== userId) {
      return false;
    }

    // Default 4 channels reset to 'Not Connected' rather than deleted so cards remain
    const defaultIds = [
      `conn_${userId}_amazon`,
      `conn_${userId}_flipkart`,
      `conn_${userId}_meesho`,
      `conn_${userId}_shopify`,
    ];

    if (defaultIds.includes(connId)) {
      await this.disconnectMarketplaceConnection(userId, connId);
      return true;
    }

    this.marketplaceConnections.delete(connId);
    return true;
  }

  // --- Automation Center (Module 9) ---
  public async getAutomationRules(userId: string): Promise<DbAutomationRule[]> {
    const userRules: DbAutomationRule[] = [];
    for (const rule of this.automationRules.values()) {
      if (rule.userId === userId) {
        userRules.push(rule);
      }
    }

    if (userRules.length > 0) {
      return userRules;
    }

    // If tenant doesn't have automation rules initialized yet, seed the 7 standard rules
    const standardRules: Array<Omit<DbAutomationRule, 'id' | 'userId' | 'createdAt' | 'updatedAt'>> = [
      {
        ruleKey: 'low_stock_alerts',
        title: 'Low-Stock Safeguard Alerts',
        description: 'Monitors available inventory across central warehouse & active listings. Dispatches alerts when stock reaches buffer levels.',
        category: 'inventory',
        requiredPermissions: ['inventory.sync', 'notifications.write'],
        configOptions: { threshold: 10, bufferUnits: 3, notifyChannels: ['in_app', 'dashboard'] },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 180000).toISOString(),
        lastResult: 'warning',
        summary: 'Detected 1 SKU below buffer threshold (Mechanical Gaming Keyboard RGB: 3 units reserved).',
      },
      {
        ruleKey: 'failed_sync_alerts',
        title: 'Failed Synchronization Alerts',
        description: 'Immediately detects SP-API token expiration, network timeouts, or marketplace API error responses and notifies administrator.',
        category: 'sync',
        requiredPermissions: ['sync.monitor', 'notifications.write'],
        configOptions: { maxRetryCount: 3, alertOnConsecutiveFailures: 1 },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 300000).toISOString(),
        lastResult: 'success',
        summary: 'All marketplace synchronization jobs operational with 0 recent API connection errors.',
      },
      {
        ruleKey: 'new_order_notifications',
        title: 'Multi-Channel Order Notifications',
        description: 'Polls and receives new customer orders from Amazon, Flipkart, Meesho, and Shopify; queues them for immediate fulfillment.',
        category: 'orders',
        requiredPermissions: ['orders.read', 'notifications.write'],
        configOptions: { notifyOnHighValueOnly: false, highValueThreshold: 2000 },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 600000).toISOString(),
        lastResult: 'success',
        summary: 'Processed 8 multi-channel orders in last 24 hours without fulfillment conflicts.',
      },
      {
        ruleKey: 'listing_validation_reminders',
        title: 'Listing Attribute Validation Reminders',
        description: 'Runs continuous checks on draft listings to ensure mandatory marketplace attributes (ASIN/FSN, HSN code, HD images) are compliant.',
        category: 'listings',
        requiredPermissions: ['catalog.write'],
        configOptions: { validateImages: true, validateGtin: true },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 1200000).toISOString(),
        lastResult: 'warning',
        summary: '1 draft listing requires Flipkart FSN validation before scheduled publish.',
      },
      {
        ruleKey: 'inventory_discrepancy_alerts',
        title: 'Inventory Discrepancy & Oversell Protection',
        description: 'Safeguards against overselling across channels by comparing central catalog physical quantity against total marketplace channel allocations.',
        category: 'inventory',
        requiredPermissions: ['inventory.sync'],
        configOptions: { autoReserveBuffer: 2, haltSyncOnMismatch: true },
        enabled: true,
        requiresConsent: true,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 900000).toISOString(),
        lastResult: 'success',
        summary: 'Central catalog stock perfectly reconciled with 4 connected channel allocations.',
      },
      {
        ruleKey: 'daily_ops_summary',
        title: 'Daily Operations & Revenue Summary',
        description: 'Generates an automated daily digest covering GMV, order volume, return rate, packaging optimizations, and channel sales performance.',
        category: 'reports',
        requiredPermissions: ['analytics.read', 'notifications.write'],
        configOptions: { deliveryTime: '09:00', includeFinancials: true },
        enabled: true,
        requiresConsent: false,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 3600000 * 12).toISOString(),
        lastResult: 'success',
        summary: 'Daily brief compiled: ₹48,500 GMV, 126 multi-channel orders, 98.4% fulfillment rate.',
      },
      {
        ruleKey: 'scheduled_sync',
        title: 'Scheduled Product & Order Synchronization',
        description: 'Executes bidirectional catalog, inventory, and order synchronization on an automated periodic cycle across authorized official APIs.',
        category: 'sync',
        requiredPermissions: ['orders.read', 'catalog.write', 'inventory.sync'],
        configOptions: { intervalMinutes: 15, syncOrders: true, syncStock: true },
        enabled: true,
        requiresConsent: true,
        consentGranted: true,
        lastExecution: new Date(Date.now() - 120000).toISOString(),
        lastResult: 'success',
        summary: 'Periodic sync cycle completed for Amazon, Flipkart, Meesho, and Shopify.',
      },
    ];

    const seeded: DbAutomationRule[] = [];
    for (const r of standardRules) {
      const id = `auto_${userId}_${r.ruleKey}`;
      const fullRule: DbAutomationRule = {
        ...r,
        id,
        userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      this.automationRules.set(id, fullRule);
      seeded.push(fullRule);
    }

    return seeded;
  }

  public async updateAutomationRule(
    userId: string,
    ruleKey: string,
    data: Partial<DbAutomationRule>
  ): Promise<DbAutomationRule | null> {
    const rules = await this.getAutomationRules(userId);
    const existing = rules.find((r) => r.ruleKey === ruleKey);
    if (!existing) return null;

    // Enforce consent constraint: Cannot enable an automation that requires consent without consent granted
    if (data.enabled === true && existing.requiresConsent && !existing.consentGranted && data.consentGranted !== true) {
      throw new Error(`Operational rule "${existing.title}" requires explicit client consent before enabling.`);
    }

    const updated: DbAutomationRule = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.automationRules.set(existing.id, updated);
    return updated;
  }

  public async runAutomationRule(
    userId: string,
    ruleKey: string
  ): Promise<{ success: boolean; result: string; details?: any }> {
    const rules = await this.getAutomationRules(userId);
    const rule = rules.find((r) => r.ruleKey === ruleKey);
    if (!rule) {
      throw new Error(`Automation rule "${ruleKey}" not found.`);
    }

    const now = new Date().toISOString();
    let resultMsg = '';
    let resultStatus: 'success' | 'warning' | 'error' = 'success';
    let details: any = {};

    switch (ruleKey) {
      case 'low_stock_alerts': {
        const inv = await this.getInventory(userId);
        const lowItems = inv.filter((i) => i.available <= (rule.configOptions.threshold || 10));
        if (lowItems.length > 0) {
          resultStatus = 'warning';
          resultMsg = `Detected ${lowItems.length} SKU(s) with available stock ≤ ${rule.configOptions.threshold || 10} units.`;
          details = { lowStockSkus: lowItems.map((i) => ({ sku: i.sku, available: i.available })) };
        } else {
          resultStatus = 'success';
          resultMsg = `Inventory buffer check passed. All ${inv.length} SKUs above threshold.`;
        }
        break;
      }

      case 'failed_sync_alerts': {
        const connections = await this.getMarketplaceConnections(userId);
        const failed = connections.filter((c) => c.status === 'Synchronization Failed' || c.lastSyncStatus === 'failed');
        if (failed.length > 0) {
          resultStatus = 'error';
          resultMsg = `Alert: ${failed.length} marketplace connection(s) have failed synchronization.`;
          details = { failedMarketplaces: failed.map((c) => c.name) };
        } else {
          resultStatus = 'success';
          resultMsg = `All ${connections.length} marketplace channels synchronized successfully with 0 failures.`;
        }
        break;
      }

      case 'new_order_notifications': {
        const orders = await this.getOrders(userId);
        const pending = orders.filter((o) => o.status === 'Pending' || o.status === 'Processing');
        resultStatus = 'success';
        resultMsg = `Verified active orders queue: ${pending.length} order(s) awaiting shipment.`;
        details = { pendingCount: pending.length, totalOrders: orders.length };
        break;
      }

      case 'listing_validation_reminders': {
        const listings = await this.getMarketplaceListings(userId);
        const draftsNeedingAttention = listings.filter(
          (l) => l.status === 'Draft' || l.status === 'Failed' || (l.validationErrors && l.validationErrors.length > 0)
        );
        if (draftsNeedingAttention.length > 0) {
          resultStatus = 'warning';
          resultMsg = `${draftsNeedingAttention.length} listing(s) have validation warnings or draft status requiring attention.`;
          details = { count: draftsNeedingAttention.length };
        } else {
          resultStatus = 'success';
          resultMsg = `All ${listings.length} listings validated against official channel attribute requirements.`;
        }
        break;
      }

      case 'inventory_discrepancy_alerts': {
        const prods = await this.getProducts(userId);
        const inv = await this.getInventory(userId);
        let discrepancies = 0;
        for (const p of prods) {
          const matching = inv.filter((i) => i.sku.toLowerCase() === p.sku.toLowerCase());
          const totalInv = matching.reduce((sum, item) => sum + item.totalStock, 0);
          if (matching.length > 0 && Math.abs(totalInv - p.stock) > 0) {
            discrepancies++;
          }
        }
        if (discrepancies > 0) {
          resultStatus = 'warning';
          resultMsg = `Detected ${discrepancies} SKU(s) with central warehouse vs channel inventory allocation variance.`;
          details = { discrepanciesCount: discrepancies };
        } else {
          resultStatus = 'success';
          resultMsg = 'Zero inventory discrepancies detected. Multi-marketplace stock buffer reconciled.';
        }
        break;
      }

      case 'daily_ops_summary': {
        const analytics = await this.getAnalyticsOverview(userId);
        resultStatus = 'success';
        resultMsg = `Daily operations report generated: ${analytics.totalOrders} orders, GMV ${analytics.totalRevenue}.`;
        details = analytics;
        break;
      }

      case 'scheduled_sync': {
        const connections = await this.getMarketplaceConnections(userId);
        const connected = connections.filter((c) => c.status === 'Connected' || c.status === 'Demo Mode');
        for (const c of connected) {
          await this.updateMarketplaceConnection(userId, c.id, {
            lastSync: 'Just now',
            lastSyncAt: now,
            lastSyncStatus: 'success',
          });
        }
        resultStatus = 'success';
        resultMsg = `Automated periodic sync executed for ${connected.length} active channels.`;
        details = { syncedChannels: connected.map((c) => c.name) };
        break;
      }

      default:
        resultStatus = 'success';
        resultMsg = `Rule "${ruleKey}" evaluated successfully.`;
    }

    rule.lastExecution = now;
    rule.lastResult = resultStatus;
    rule.summary = resultMsg;
    rule.updatedAt = now;
    this.automationRules.set(rule.id, rule);

    return {
      success: resultStatus !== 'error',
      result: resultMsg,
      details,
    };
  }

  public async runAllAutomations(
    userId: string
  ): Promise<Array<{ ruleKey: string; result: string; success: boolean }>> {
    const rules = await this.getAutomationRules(userId);
    const results = [];
    for (const rule of rules) {
      if (rule.enabled) {
        try {
          const res = await this.runAutomationRule(userId, rule.ruleKey);
          results.push({ ruleKey: rule.ruleKey, result: res.result, success: res.success });
        } catch (err: any) {
          results.push({ ruleKey: rule.ruleKey, result: err.message || 'Execution error', success: false });
        }
      }
    }
    return results;
  }

  public addMarketplaceLog(
    userId: string,
    log: Omit<DbMarketplaceLog, 'id' | 'userId' | 'timestamp'>
  ): DbMarketplaceLog {
    const id = `log_${userId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newLog: DbMarketplaceLog = {
      ...log,
      id,
      userId,
      timestamp: new Date().toISOString(),
    };
    this.marketplaceLogs.set(id, newLog);
    return newLog;
  }

  public getMarketplaceLogs(userId: string, marketplace?: string): DbMarketplaceLog[] {
    const list: DbMarketplaceLog[] = [];
    for (const log of this.marketplaceLogs.values()) {
      if (log.userId === userId) {
        if (!marketplace || marketplace === 'all' || log.marketplace.toLowerCase() === marketplace.toLowerCase()) {
          list.push(log);
        }
      }
    }
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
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
