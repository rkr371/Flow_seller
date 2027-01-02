export type AmazonRegion = 'na' | 'eu' | 'fe';
export type AmazonEnvironment = 'sandbox' | 'production';

export interface AmazonSpApiEndpoints {
  endpoint: string;
  lwaEndpoint: string;
}

export const SP_API_REGION_ENDPOINTS: Record<AmazonRegion, AmazonSpApiEndpoints> = {
  na: {
    endpoint: 'https://sellingpartnerapi-na.amazon.com',
    lwaEndpoint: 'https://api.amazon.com/auth/o2/token',
  },
  eu: {
    endpoint: 'https://sellingpartnerapi-eu.amazon.com',
    lwaEndpoint: 'https://api.amazon.com/auth/o2/token',
  },
  fe: {
    endpoint: 'https://sellingpartnerapi-fe.amazon.com',
    lwaEndpoint: 'https://api.amazon.com/auth/o2/token',
  },
};

export const AMAZON_MARKETPLACE_IDS = {
  IN: 'A21TJRUUN4KGV', // India (EU SP-API region)
  US: 'ATVPDKIKX0DER', // United States (NA SP-API region)
  UK: 'A1F83G8C2ARO7P', // United Kingdom (EU SP-API region)
  DE: 'A1PA6795UKMFR9', // Germany (EU SP-API region)
  AE: 'A2VIGQ35RCS4UG', // UAE (EU SP-API region)
  JP: 'A1VC38T7YXB528', // Japan (FE SP-API region)
  CA: 'A2EUQ1WTGCTBG2', // Canada (NA SP-API region)
  SG: 'A19VAU5U5O7RUS', // Singapore (FE SP-API region)
  AU: 'A39IBJ37TRP1C6', // Australia (FE SP-API region)
};

export type AmazonConnectionState =
  | 'Not Connected'
  | 'Connecting'
  | 'Authorizing'
  | 'Verifying'
  | 'Connected'
  | 'Syncing'
  | 'Sync Failed'
  | 'Connection Expired'
  | 'Disconnected';

export interface PublicAmazonConnectionDTO {
  connectionId: string;
  environment: AmazonEnvironment;
  amazonSellerId: string;
  accountLabel: string;
  region: AmazonRegion;
  marketplaceIds: string[];
  participations: Array<{
    marketplaceId: string;
    name: string;
    countryCode: string;
    defaultCurrencyCode: string;
    domainName?: string;
    isParticipating?: boolean;
    hasSuspendedListings?: boolean;
  }>;
  tokenStatus: 'valid' | 'expired' | 'revoked' | 'missing';
  status:
    | 'not_connected'
    | 'authorizing'
    | 'verifying'
    | 'connected'
    | 'expired'
    | 'error'
    | 'disconnected';
  isTestData: boolean;
  lastVerifiedAt?: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'success' | 'failed' | 'in_progress';
  lastSyncError?: string;
  syncedOrdersCount: number;
  syncedInventoryCount: number;
  syncedProductsCount: number;
  connectedAt?: string;
  updatedAt: string;
}

export interface StoredAmazonCredentials {
  userId: string;
  sellerId: string;
  marketplaceId: string;
  region: AmazonRegion;
  // Encrypted fields on disk
  encryptedClientId: string;
  encryptedClientSecret: string;
  encryptedRefreshToken: string;
  // Ephemeral in-memory access token
  accessToken?: string;
  accessTokenExpiresAt?: number;
  status: AmazonConnectionState;
  lastSyncTime?: string;
  lastSyncStatus?: 'success' | 'failed';
  lastSyncError?: string;
  syncedOrdersCount?: number;
  syncedInventoryCount?: number;
  syncedProductsCount?: number;
  isDemoMode?: boolean;
  lastSyncTimestamp?: string;
  updatedAt: string;
}

export interface AmazonOrder {
  AmazonOrderId: string;
  PurchaseDate: string;
  LastUpdateDate?: string;
  OrderStatus: 'Pending' | 'Unshipped' | 'PartiallyShipped' | 'Shipped' | 'Canceled' | 'InvoiceUnconfirmed';
  FulfillmentChannel?: 'MFN' | 'AFN';
  SalesChannel?: string;
  OrderTotal?: {
    CurrencyCode: string;
    Amount: string;
  };
  NumberOfItemsShipped?: number;
  NumberOfItemsUnshipped?: number;
  PaymentMethod?: string;
  BuyerInfo?: {
    BuyerEmail?: string;
    BuyerName?: string;
  };
  ShippingAddress?: {
    Name?: string;
    AddressLine1?: string;
    City?: string;
    StateOrRegion?: string;
    PostalCode?: string;
    CountryCode?: string;
  };
  ShipmentServiceLevelCategory?: string;
}

export interface AmazonOrderItem {
  OrderItemId: string;
  ASIN: string;
  SellerSKU: string;
  Title: string;
  QuantityOrdered: number;
  QuantityShipped?: number;
  ItemPrice?: {
    CurrencyCode: string;
    Amount: string;
  };
}

export interface AmazonInventorySummary {
  asin: string;
  fnSku?: string;
  sellerSku: string;
  productName: string;
  totalQuantity: number;
  condition?: string;
  inventoryDetails?: {
    fulfillableQuantity?: number;
    inboundWorkingQuantity?: number;
    inboundShippedQuantity?: number;
    inboundReceivingQuantity?: number;
    reservedQuantity?: {
      totalReservedQuantity?: number;
    };
  };
}

export interface AmazonCatalogItem {
  asin: string;
  attributes?: {
    item_name?: Array<{ value: string }>;
    brand?: Array<{ value: string }>;
    bullet_point?: Array<{ value: string }>;
    color?: Array<{ value: string }>;
  };
  summaries?: Array<{
    marketplaceId: string;
    brand?: string;
    itemName?: string;
  }>;
}

export interface SyncResult {
  status: 'success' | 'failed' | 'in_progress';
  importedOrders: number;
  importedInventory: number;
  importedProducts: number;
  timestamp: string;
  isDemoMode?: boolean;
  message?: string;
  errors?: string[];
  executionTimeMs: number;
}
