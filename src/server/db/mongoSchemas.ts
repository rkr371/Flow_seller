import { ObjectId } from 'mongodb';

// ============================================================================
// Utraj Seller Desk - MongoDB Document Schemas & Types (16 Collections)
// ============================================================================

// 1. users
export interface UserDoc {
  _id?: ObjectId;
  id: string; // Public UUID / string ID
  email: string; // Normalized lowercase
  passwordHash: string; // PBKDF2 salted hash (salt:hash)
  displayName: string;
  role: 'owner' | 'admin' | 'manager' | 'operator';
  activeBusinessId: string; // Default or currently active business
  businessIds: string[]; // Businesses this user belongs to (multi-tenant membership)
  isEmailVerified?: boolean;
  avatarUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 2. businesses (Tenants)
export interface BusinessDoc {
  _id?: ObjectId;
  id: string; // Public business identifier, e.g. 'biz_seller_default_1'
  name: string;
  storeName: string;
  legalEntityName?: string;
  email: string;
  phone?: string;
  gstin?: string;
  currency: string; // e.g. 'INR (₹)'
  tier: 'Free' | 'Starter' | 'Multi-Channel Pro' | 'Enterprise';
  status: 'active' | 'suspended' | 'trial';
  ownerId: string; // User ID of primary owner
  memberUserIds: string[]; // User IDs with access
  warehousePincode?: string;
  city?: string;
  state?: string;
  country?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 3. marketplaceConnections
export interface MarketplaceConnectionDoc {
  _id?: ObjectId;
  id: string;
  businessId: string; // Strict tenant scoping
  code: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  provider: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  name: string;
  storeId?: string;
  storeName?: string;
  externalStoreId?: string; // External seller ID / merchant ID
  accountName?: string;
  status: 'Connected' | 'Demo Connected' | 'Disconnected' | 'Syncing' | 'Error';
  errorStatus?: string;
  permissions: string[];
  isDemoMode: boolean;
  credentialsRef?: string; // Vault reference or masked identifier
  encryptedCredentials?: Record<string, string>; // Stored encrypted on server only
  ordersCount: number;
  salesVolume: string; // Formatted
  numericSalesVolume: number;
  totalListings: number;
  activeListings: number;
  pendingListings: number;
  failedListings: number;
  lowStockAlerts: number;
  lastSync: string;
  lastSyncAt?: Date;
  lastSyncStatus?: 'success' | 'failed' | 'in_progress';
  lastSyncError?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 4. products
export interface ProductDoc {
  _id?: ObjectId;
  id: string;
  businessId: string; // Tenant isolation
  productId: string; // e.g. 'PRD-001'
  name: string;
  title: string;
  sku: string; // Unique per business
  barcode?: string;
  brand?: string;
  category: string;
  price: string; // Formatted '₹1,499'
  numericPrice: number;
  costPrice?: string;
  numericCostPrice?: number;
  stock: number;
  status: 'Active' | 'Draft' | 'Low Stock' | 'Out of Stock' | 'Archived';
  rating?: number;
  channels: string[]; // e.g. ['Amazon', 'Flipkart', 'Shopify']
  description?: string;
  imageUrl?: string;
  images: string[];
  weight?: string;
  dimensions?: {
    length: number;
    width: number;
    height: number;
    unit: 'cm' | 'in';
  };
  taxInfo?: {
    hsnCode?: string;
    gstRate?: number;
    taxInclusive?: boolean;
  };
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
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// 5. productImages (Image Metadata - actual binary files in object storage / uploads dir)
export interface ProductImageDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  productId?: string;
  originalFilename: string;
  storageKey: string; // File system or S3 path
  imageUrl: string; // Public served URL
  mimeType: string;
  fileSizeBytes: number;
  width?: number;
  height?: number;
  isPrimary?: boolean;
  altText?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 6. marketplaceListings
export interface MarketplaceListingDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  productId: string;
  marketplace: 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify';
  title: string;
  description?: string;
  category?: string;
  price: string;
  numericPrice: number;
  sku: string;
  identifier?: string; // ASIN, FSN, Shopify Handle
  stock: number;
  images: string[];
  attributes: Record<string, any>;
  status: 'Draft' | 'Validating' | 'Ready' | 'Publishing' | 'Published' | 'Failed';
  validationErrors?: string[];
  externalId?: string;
  lastSyncAt?: Date;
  publishedAt?: Date;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// 7. inventory
export interface InventoryDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  invId: string; // e.g. 'INV-101'
  sku: string; // Unique per business
  product: string;
  totalStock: number;
  available: number;
  reserved: number;
  marketplace: string;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Discontinued';
  category?: string;
  unitPrice?: string;
  reorderLevel: number;
  daysRemaining?: number;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// 8. orders
export interface OrderDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  orderId: string; // Public/display order ID e.g. 'ORD-9821'
  marketplace: 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify' | string;
  externalOrderId: string; // Marketplace's native ID e.g. 'AMZ-114-8849-01'
  customer: string;
  customerEmail?: string;
  amount: string; // Formatted e.g. '₹1,499'
  numericAmount: number;
  date: string;
  status: 'Pending' | 'Shipped' | 'Delivered' | 'Cancelled' | 'Returned';
  shippingAddress?: string;
  shippingCarrier?: string;
  trackingNumber?: string;
  quantity: number;
  product: string;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// 9. orderItems
export interface OrderItemDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  orderId: string; // Refers to Order.orderId or Order.id
  productId?: string;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  taxAmount?: number;
  createdAt: Date;
  updatedAt: Date;
}

// 10. syncJobs
export interface SyncJobDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  marketplace: 'amazon' | 'flipkart' | 'meesho' | 'shopify' | 'all';
  jobType: 'orders_sync' | 'inventory_sync' | 'listings_publish' | 'full_sync';
  status: 'queued' | 'in_progress' | 'completed' | 'failed';
  startedAt?: Date;
  completedAt?: Date;
  itemsProcessed: number;
  itemsSucceeded: number;
  itemsFailed: number;
  errorSummary?: string;
  logs?: Array<{
    timestamp: Date;
    level: 'info' | 'warn' | 'error';
    message: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

// 11. automationRules
export interface AutomationRuleDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  ruleKey: string;
  title: string;
  description: string;
  category: 'inventory' | 'orders' | 'sync' | 'listings' | 'reports';
  requiredPermissions: string[];
  configOptions: Record<string, any>;
  enabled: boolean;
  requiresConsent: boolean;
  consentGranted: boolean;
  lastExecution?: Date;
  lastResult?: 'success' | 'warning' | 'error' | 'idle';
  recentErrors?: string[];
  summary?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 12. notifications
export interface NotificationDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  userId?: string;
  notifId: string;
  type: string;
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  timestamp: string;
  isRead: boolean;
  actionText?: string;
  targetTab?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 13. businessExpenses
export interface BusinessExpenseDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  category: 'Logistics' | 'Marketplace Fees' | 'Advertising' | 'Packaging' | 'Storage' | 'Other';
  amount: number;
  formattedAmount: string;
  description: string;
  date: string;
  marketplace?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 14. aiInsights
export interface AiInsightDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  conversationId?: string;
  query: string;
  response: string;
  model: string;
  source: string;
  metricsSnapshot?: Record<string, any>;
  executedAction?: {
    actionType: string;
    title: string;
    success: boolean;
    timestamp: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

// 15. activityLogs
export interface ActivityLogDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  userId?: string;
  action: string;
  entityType: 'product' | 'inventory' | 'order' | 'listing' | 'marketplace' | 'auth';
  entityId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  timestamp: Date;
}

// 16. subscriptions
export interface SubscriptionDoc {
  _id?: ObjectId;
  id: string;
  businessId: string;
  planName: 'Starter' | 'Pro' | 'Enterprise';
  billingCycle: 'monthly' | 'yearly';
  status: 'active' | 'past_due' | 'canceled' | 'trialing';
  maxChannels: number;
  maxProducts: number;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  autoRenew: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// 17. amazonConnections (Multi-Seller Amazon SP-API Connections)
export type AmazonEnvironment = 'sandbox' | 'production';
export type AmazonConnectionLifecycle =
  | 'not_connected'
  | 'authorizing'
  | 'verifying'
  | 'connected'
  | 'expired'
  | 'error'
  | 'disconnected';

export interface AmazonMarketplaceParticipation {
  marketplaceId: string;
  name: string;
  countryCode: string;
  defaultCurrencyCode: string;
  defaultLanguageCode?: string;
  domainName?: string;
  isParticipating?: boolean;
  hasSuspendedListings?: boolean;
}

export interface AmazonConnectionDoc {
  _id?: ObjectId;
  connectionId: string; // Unique public ID e.g. 'amz_conn_...'
  userId: string; // Owner user ID
  businessId: string; // Strict tenant scoping
  environment: AmazonEnvironment; // Strictly isolates sandbox vs production
  amazonSellerId: string; // Amazon selling_partner_id
  accountLabel: string; // Friendly store label for seller UI
  region: 'eu' | 'na' | 'fe'; // Official SP-API region (India = 'eu')
  marketplaceIds: string[]; // Authorized marketplace IDs
  participations: AmazonMarketplaceParticipation[];
  encryptedRefreshToken: string; // AES-256-GCM ciphertext (server-only, never returned to client)
  tokenStatus: 'valid' | 'expired' | 'revoked' | 'missing';
  status: AmazonConnectionLifecycle;
  isTestData: boolean; // True strictly when environment === 'sandbox'
  lastVerifiedAt?: Date;
  lastSyncAt?: Date;
  lastSyncStatus?: 'success' | 'failed' | 'in_progress';
  lastSyncError?: string;
  syncedOrdersCount: number;
  syncedInventoryCount: number;
  syncedProductsCount: number;
  connectedAt?: Date;
  disconnectedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// 18. oauthStates (Persistent CSRF State Store with TTL Expiration)
export interface OAuthStateDoc {
  _id?: ObjectId;
  stateHash: string; // SHA-256 hex hash of raw state token
  nonceHash: string; // SHA-256 hex hash of browser-bound cookie nonce
  userId: string;
  businessId: string;
  provider: 'amazon';
  environment: AmazonEnvironment;
  region: 'eu' | 'na' | 'fe';
  marketplaceId: string;
  reconnectConnectionId?: string; // Optional existing connection being re-authorized
  redirectUri: string;
  expiresAt: Date; // TTL indexed for auto-cleanup
  createdAt: Date;
}

// 19. amazonSyncHistory (Per-Connection Synchronization Audit Log)
export interface AmazonSyncHistoryDoc {
  _id?: ObjectId;
  syncId: string;
  connectionId: string;
  userId: string;
  businessId: string;
  environment: AmazonEnvironment;
  operation: 'verify' | 'orders' | 'inventory' | 'catalog' | 'full' | 'sandbox_test';
  status: 'success' | 'failed' | 'in_progress';
  ordersCount: number;
  inventoryCount: number;
  productsCount: number;
  durationMs: number;
  isTestData: boolean;
  summary?: string;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
}

// ============================================================================
// Collection Names Constants
// ============================================================================
export const COLLECTIONS = {
  USERS: 'users',
  BUSINESSES: 'businesses',
  MARKETPLACE_CONNECTIONS: 'marketplaceConnections',
  AMAZON_CONNECTIONS: 'amazonConnections',
  OAUTH_STATES: 'oauthStates',
  AMAZON_SYNC_HISTORY: 'amazonSyncHistory',
  PRODUCTS: 'products',
  PRODUCT_IMAGES: 'productImages',
  MARKETPLACE_LISTINGS: 'marketplaceListings',
  INVENTORY: 'inventory',
  ORDERS: 'orders',
  ORDER_ITEMS: 'orderItems',
  SYNC_JOBS: 'syncJobs',
  AUTOMATION_RULES: 'automationRules',
  NOTIFICATIONS: 'notifications',
  BUSINESS_EXPENSES: 'businessExpenses',
  AI_INSIGHTS: 'aiInsights',
  ACTIVITY_LOGS: 'activityLogs',
  SUBSCRIPTIONS: 'subscriptions',
} as const;
