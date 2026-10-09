export type NavItemKey =
  | 'Dashboard'
  | 'Orders'
  | 'Inventory'
  | 'Products'
  | 'Listings'
  | 'Marketplaces'
  | 'Analytics'
  | 'Profit'
  | 'Shipping'
  | 'Packaging'
  | 'AI Assistant'
  | 'Alerts'
  | 'Settings';

export interface MarketplaceCardData {
  id: string;
  name: string;
  code: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  status: 'Demo Connected';
  ordersCount: number;
  salesVolume: string;
  activeListings: number;
  lastSync: string;
}

export interface SellerProfile {
  name: string;
  storeName: string;
  email: string;
  tier: string;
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

export type ProductStatusType = 'Active' | 'Draft' | 'Low Stock' | 'Out of Stock';

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: string;
  costPrice?: string;
  stock: number;
  status: ProductStatusType;
  description?: string;
  imageUrl?: string;
  createdDate?: string;
}

export type ChannelListingStatus = 'Active' | 'Inactive' | 'Not Listed';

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
  overallStatus: 'Active' | 'Partially Listed' | 'Inactive' | 'Not Listed';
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

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestedFollowUps?: string[];
  isError?: boolean;
  retryText?: string;
  source?: 'gemini' | 'calculated_fallback';
  model?: string;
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






