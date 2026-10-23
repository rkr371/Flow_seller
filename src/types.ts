export type NavItemKey =
  | 'Dashboard'
  | 'Orders'
  | 'Inventory'
  | 'Products'
  | 'Listings'
  | 'Marketplaces'
  | 'Automations'
  | 'Analytics'
  | 'Profit'
  | 'Shipping'
  | 'Packaging'
  | 'AI Assistant'
  | 'Alerts'
  | 'Settings';

export type MarketplaceConnectionStatus =
  | 'Not Connected'
  | 'Authorization Pending'
  | 'Connected'
  | 'Synchronization in Progress'
  | 'Synchronization Failed'
  | 'Permission Required'
  | 'Configuration Required'
  | 'Demo Mode'
  // Legacy compatibility aliases
  | 'Connecting'
  | 'Syncing'
  | 'Sync Failed'
  | 'Demo Connected'
  | 'Disconnected';

export interface MarketplaceCardData {
  id: string;
  name: string;
  code: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  provider?: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  storeId?: string;
  storeName?: string;
  externalStoreId?: string;
  credentialsRef?: string;
  errorStatus?: string;
  status: MarketplaceConnectionStatus;
  accountName?: string;
  isDemoMode?: boolean;
  totalListings?: number;
  activeListings: number;
  publishedListings?: number;
  pendingListings?: number;
  failedListings?: number;
  ordersCount: number;
  lowStockAlerts?: number;
  salesVolume: string;
  lastSync: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'success' | 'failed';
  lastSyncError?: string;
  permissions?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface MarketplaceStoreConnection {
  id: string;
  userId?: string;
  code: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  provider: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  storeId: string;
  storeName: string;
  externalStoreId: string;
  status: MarketplaceConnectionStatus;
  permissions: string[];
  createdAt: string;
  lastSync: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'success' | 'failed';
  errorStatus?: string;
  credentialsRef?: string;
  isDemoMode?: boolean;
}

export interface AutomationRule {
  id: string;
  ruleKey: string;
  key?: string;
  title: string;
  description: string;
  category: 'inventory' | 'orders' | 'sync' | 'listings' | 'reports';
  requiredPermissions: string[];
  configOptions: {
    threshold?: number;
    bufferUnits?: number;
    frequency?: string;
    targetChannels?: string[];
    notifyChannels?: string[];
    [key: string]: any;
  };
  enabled: boolean;
  requiresConsent: boolean;
  consentGranted: boolean;
  lastExecution?: string;
  lastResult?: 'success' | 'warning' | 'error' | 'idle';
  recentErrors?: string[];
  summary?: string;
}

export interface MarketplaceActivityLog {
  id: string;
  marketplace: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  type: string;
  description: string;
  status: 'success' | 'warning' | 'error' | 'info';
  timestamp: string;
  details?: Record<string, any>;
}

export interface SellerProfile {
  name: string;
  storeName: string;
  email: string;
  tier: string;
  phone?: string;
  gstin?: string;
  address?: string;
}

export interface SalesDayData {
  day: string;
  amount: number;
  formatted: string;
}

export interface PlatformPerformanceData {
  platform: 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify';
  orders: number;
  sales: string;
  returns: number;
}

export interface TopProductData {
  id: string;
  name: string;
  unitsSold: number;
  revenue: string;
  stockStatus: 'In Stock' | 'Low Stock' | 'Out of Stock';
  stockCount: number;
}

export interface RecentOrderData {
  orderId: string;
  product: string;
  platform: 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify';
  amount: string;
  status: 'Processing' | 'Shipped' | 'Delivered' | 'Returned';
  date: string;
}

export type OrderStatus = 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Returned';
export type MarketplaceType = 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify';

export interface OrderItem {
  id: string;
  orderId: string;
  product: string;
  marketplace: MarketplaceType;
  customer: string;
  customerEmail?: string;
  amount: string;
  numericAmount: number;
  date: string;
  status: OrderStatus;
  shippingAddress?: string;
  shippingCarrier?: string;
  trackingNumber?: string;
  quantity?: number;
}

export type StockStatusType = 'In Stock' | 'Low Stock' | 'Out of Stock';

export interface InventoryItem {
  id: string;
  sku: string;
  product: string;
  totalStock: number;
  available: number;
  reserved: number;
  marketplace: string;
  status: StockStatusType;
  category?: string;
  unitPrice?: string;
}

export type ProductStatusType = 'Active' | 'Draft' | 'Archived' | 'Low Stock' | 'Out of Stock';

export interface ProductVariant {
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
}

export interface ProductDimensions {
  length: number;
  width: number;
  height: number;
  unit: 'cm' | 'in';
}

export interface ProductTaxInfo {
  hsnCode?: string;
  gstRate?: number; // e.g. 18 for 18%
  taxInclusive?: boolean;
}

export type ListingPublishStatus = 'Draft' | 'Validating' | 'Ready' | 'Publishing' | 'Published' | 'Failed';

export interface MarketplaceListing {
  id: string;
  productId: string;
  marketplace: MarketplaceType;
  title: string;
  description?: string;
  category?: string;
  price: string;
  numericPrice: number;
  sku: string;
  identifier?: string; // ASIN, FSN, Catalog ID, Handle
  stock: number;
  images: string[];
  attributes: Record<string, any>;
  status: ListingPublishStatus;
  validationErrors?: string[];
  externalId?: string;
  lastSyncAt?: string;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductItem {
  id: string;
  productId?: string;
  name: string;
  title?: string;
  sku: string;
  barcode?: string;
  brand?: string;
  category: string;
  price: string;
  numericPrice?: number;
  costPrice?: string;
  numericCostPrice?: number;
  stock: number;
  status: ProductStatusType;
  description?: string;
  imageUrl?: string;
  images?: string[];
  weight?: string;
  dimensions?: ProductDimensions;
  taxInfo?: ProductTaxInfo;
  variants?: ProductVariant[];
  channels?: string[];
  marketplaceListings?: MarketplaceListing[];
  createdDate?: string;
  updatedAt?: string;
}

export type ChannelListingStatus = 'Active' | 'Inactive' | 'Not Listed' | 'Draft' | 'Ready' | 'Failed';

export interface ListingItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  price: string;
  availableStock: number;
  category: string;
  amazonStatus: ChannelListingStatus;
  flipkartStatus: ChannelListingStatus;
  meeshoStatus: ChannelListingStatus;
  shopifyStatus: ChannelListingStatus;
  overallStatus: 'Active' | 'Partially Listed' | 'Inactive' | 'Not Listed' | 'Draft' | 'Ready';
  listings?: MarketplaceListing[];
}

export type AnalyticsTimeframe = '7 Days' | '30 Days' | '90 Days';

export interface PlatformAnalyticsItem {
  platform: 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify';
  orders: number;
  revenue: number;
  revenueFormatted: string;
  returns: number;
  aov: string;
}

export interface ProductPerformanceItem {
  id: string;
  product: string;
  unitsSold: number;
  revenue: string;
  returns: number;
  estimatedProfit: string;
}

export interface ProfitCalculationInputs {
  sellingPrice: number;
  productCost: number;
  platformFee: number;
  shippingCost: number;
  packagingCost: number;
  discount: number;
  otherCost: number;
}

export interface ChatActionExecution {
  id: string;
  type: 'SYNC_AMAZON' | 'RESTOCK_INVENTORY' | 'BATCH_PACK_ORDERS' | 'RUN_AUDIT' | 'AUTOMATE_ALL_WORK';
  label: string;
  status: 'executed' | 'pending' | 'success';
  details: string;
  payload?: any;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestedFollowUps?: string[];
  isError?: boolean;
  retryText?: string;
  source?: 'openrouter_nvidia' | 'openai' | 'gemini' | 'calculated_fallback';
  model?: string;
  actionExecution?: ChatActionExecution;
}

export interface CourierOption {
  id: string;
  courier: string;
  carrierCode?: string;
  estimatedCost: number;
  deliveryTime: string;
  mode: 'Surface' | 'Air' | 'Standard';
  isLowestCost?: boolean;
}

export interface ShippingCalculationInputs {
  product: string;
  weight: number; // in grams
  length: number; // in cm
  width: number; // in cm
  height: number; // in cm
  destinationPincode: string;
}

export interface PackagingAnalysisInputs {
  productName: string;
  length: number;
  width: number;
  height: number;
  weight: number; // in grams
}

export interface PackagingAnalysisResult {
  currentDimensions: string;
  currentVolumetricKg: number;
  suggestedDimensions: string;
  suggestedVolumetricKg: number;
  volumeReductionPct: number;
  potentialShippingSaving: string;
  suggestedBoxType: string;
}

export interface BulkImportRow {
  rowNumber: number;
  data: Record<string, string>;
  isValid: boolean;
  errors: string[];
}

export interface BulkImportSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedCount: number;
  skippedCount: number;
  errorReport: { row: number; sku: string; error: string }[];
}






