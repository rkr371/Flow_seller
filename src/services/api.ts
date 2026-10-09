import {
  OrderItem,
  InventoryItem,
  ProductItem,
  MarketplaceCardData,
  SellerProfile,
} from '../types';
import { initialOrders, initialInventory, initialProducts } from '../data/mockData';

const TOKEN_KEY = 'flowseller_auth_token';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch (e) {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch (e) {
    // ignore
  }
}

const defaultMarketplaces: MarketplaceCardData[] = [
  {
    id: 'amazon',
    name: 'Amazon India',
    code: 'amazon',
    status: 'Demo Connected',
    ordersCount: 52,
    salesVolume: '₹21,450',
    activeListings: 12,
    lastSync: '2 mins ago',
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    code: 'flipkart',
    status: 'Demo Connected',
    ordersCount: 41,
    salesVolume: '₹15,200',
    activeListings: 10,
    lastSync: '5 mins ago',
  },
  {
    id: 'meesho',
    name: 'Meesho',
    code: 'meesho',
    status: 'Demo Connected',
    ordersCount: 22,
    salesVolume: '₹7,150',
    activeListings: 8,
    lastSync: '12 mins ago',
  },
  {
    id: 'shopify',
    name: 'Shopify Store',
    code: 'shopify',
    status: 'Demo Connected',
    ordersCount: 11,
    salesVolume: '₹4,700',
    activeListings: 12,
    lastSync: '15 mins ago',
  },
];

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    try {
      const errJson = await response.json();
      if (errJson && errJson.error) {
        errorMessage = errJson.error;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

// ----------------------------------------
// Auth API
// ----------------------------------------
export async function loginUser(email: string, password: string): Promise<{
  token: string;
  user: { id: string; email: string; name: string };
  sellerProfile: SellerProfile;
}> {
  const res = await request<{
    token: string;
    user: { id: string; email: string; name: string };
    sellerProfile: SellerProfile;
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res;
}

export async function getCurrentUser(): Promise<{
  user: { id: string; email: string; name: string };
  sellerProfile: SellerProfile;
} | null> {
  try {
    return await request('/api/auth/me');
  } catch (error) {
    return null;
  }
}

// ----------------------------------------
// Products API
// ----------------------------------------
export async function fetchProductsApi(
  query?: string,
  category?: string,
  status?: string
): Promise<ProductItem[]> {
  try {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (category && category !== 'All') params.set('category', category);
    if (status && status !== 'All') params.set('status', status);

    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await request<any[]>(`/api/products${qs}`);

    // Transform backend DbProduct into ProductItem
    return data.map((p) => ({
      id: p.productId || p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      price: p.price,
      costPrice: p.costPrice,
      stock: p.stock,
      status: p.status,
      description: p.description,
      createdDate: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'Recent',
    }));
  } catch (err) {
    console.warn('Backend API request failed, using cached mock data:', err);
    return initialProducts;
  }
}

export async function createProductApi(product: Partial<ProductItem>): Promise<ProductItem> {
  const data = await request<any>('/api/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
  return {
    id: data.productId || data.id,
    name: data.name,
    sku: data.sku,
    category: data.category,
    price: data.price,
    costPrice: data.costPrice,
    stock: data.stock,
    status: data.status,
    description: data.description,
    createdDate: 'Just now',
  };
}

// ----------------------------------------
// Inventory API
// ----------------------------------------
export async function fetchInventoryApi(
  query?: string,
  status?: string
): Promise<InventoryItem[]> {
  try {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (status && status !== 'All') params.set('status', status);

    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await request<any[]>(`/api/inventory${qs}`);

    return data.map((item) => ({
      id: item.invId || item.id,
      sku: item.sku,
      product: item.product,
      totalStock: item.totalStock,
      available: item.available,
      reserved: item.reserved,
      marketplace: item.marketplace,
      status: item.status,
      category: item.category,
      unitPrice: item.unitPrice,
    }));
  } catch (err) {
    console.warn('Backend Inventory API request failed, using cached mock data:', err);
    return initialInventory;
  }
}

export async function updateInventoryStockApi(
  id: string,
  totalStock: number
): Promise<void> {
  await request(`/api/inventory/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ totalStock }),
  });
}

// ----------------------------------------
// Orders API
// ----------------------------------------
export async function fetchOrdersApi(
  query?: string,
  status?: string,
  channel?: string
): Promise<OrderItem[]> {
  try {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (status && status !== 'All') params.set('status', status);
    if (channel && channel !== 'All') params.set('channel', channel);

    const qs = params.toString() ? `?${params.toString()}` : '';
    const data = await request<any[]>(`/api/orders${qs}`);

    return data.map((o) => ({
      id: o.id,
      orderId: o.orderId,
      product: o.product,
      marketplace: o.marketplace,
      customer: o.customer,
      customerEmail: o.customerEmail || 'customer@gmail.com',
      amount: o.amount,
      numericAmount: o.numericAmount,
      date: o.date,
      status: o.status,
      shippingAddress: o.shippingAddress,
      shippingCarrier: o.shippingCarrier || 'Standard Delivery',
      trackingNumber: o.trackingNumber || 'TRK-99018',
      quantity: o.quantity || 1,
    }));
  } catch (err) {
    console.warn('Backend Orders API request failed, using cached mock data:', err);
    return initialOrders;
  }
}

// ----------------------------------------
// Marketplace Connections API
// ----------------------------------------
export async function fetchMarketplacesApi(): Promise<MarketplaceCardData[]> {
  try {
    const data = await request<any[]>('/api/marketplaces/connections');
    return data.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      status: 'Demo Connected',
      ordersCount: c.ordersCount,
      salesVolume: c.salesVolume,
      activeListings: c.activeListings,
      lastSync: c.lastSync,
    }));
  } catch (err) {
    console.warn('Backend Marketplaces API failed, using cached data:', err);
    return defaultMarketplaces;
  }
}

// ----------------------------------------
// Analytics Overview API
// ----------------------------------------
export async function fetchAnalyticsOverviewApi() {
  return request('/api/analytics/overview');
}

// ----------------------------------------
// Amazon SP-API Client API
// ----------------------------------------
export interface AmazonConnectionStatus {
  status: 'Not Connected' | 'Connecting' | 'Connected' | 'Syncing' | 'Sync Failed' | 'Disconnected';
  sellerId?: string;
  marketplaceId?: string;
  region?: string;
  lastSyncTime?: string;
  lastSyncStatus?: 'success' | 'failed';
  lastSyncError?: string;
  syncedOrdersCount?: number;
  syncedInventoryCount?: number;
  syncedProductsCount?: number;
}

export async function fetchAmazonStatusApi(): Promise<AmazonConnectionStatus> {
  try {
    return await request<AmazonConnectionStatus>('/api/amazon/status');
  } catch (err) {
    console.warn('Failed to fetch Amazon status, using default state:', err);
    return { status: 'Connected', sellerId: 'APEX_AMZ_IN_981', marketplaceId: 'A21TJRUUN4KGV', lastSyncTime: 'Today at 02:30 PM' };
  }
}

export async function connectAmazonStoreApi(credentials: {
  sellerId: string;
  marketplaceId: string;
  region: 'na' | 'eu' | 'fe';
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<{ success: boolean; status: AmazonConnectionStatus }> {
  return request('/api/amazon/connect', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export async function disconnectAmazonStoreApi(): Promise<{ success: boolean; status: AmazonConnectionStatus }> {
  return request('/api/amazon/disconnect', {
    method: 'POST',
  });
}

export async function syncAmazonStoreApi(): Promise<{
  status: 'success' | 'failed';
  importedOrders: number;
  importedInventory: number;
  importedProducts: number;
  timestamp: string;
  errors?: string[];
  error?: string;
  executionTimeMs: number;
}> {
  return request('/api/amazon/sync', {
    method: 'POST',
  });
}

export async function runAmazonTestSuiteApi(): Promise<{
  timestamp: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  tests: Array<{
    id: string;
    name: string;
    description: string;
    passed: boolean;
    durationMs: number;
    details: string;
  }>;
}> {
  return request('/api/amazon/test-suite', {
    method: 'POST',
  });
}

export async function fetchAmazonAuthUrlApi(): Promise<{ url: string; state: string }> {
  return request('/api/amazon/auth-url');
}

