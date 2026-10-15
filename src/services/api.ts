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

import {
  clientLogin,
  clientRegister,
  clientForgotPassword,
  clientGetCurrentUser,
  clientLogout,
  clientGetAmazonStatus,
  clientConnectAmazon,
  clientDisconnectAmazon,
  clientSyncAmazon,
  clientGetAmazonAuthUrl,
  clientRunAmazonTestSuite,
} from './clientStore';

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

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    // Vercel static rewrite detected: server returned index.html for API route
    throw new Error('API_HTML_FALLBACK');
  }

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
  try {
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
  } catch (err: any) {
    if (
      err.message === 'API_HTML_FALLBACK' ||
      err.message?.includes('Failed to fetch') ||
      err.message?.includes('NetworkError') ||
      err.message?.includes('404')
    ) {
      const fallback = clientLogin(email, password);
      setAuthToken(fallback.token);
      return fallback;
    }
    throw err;
  }
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
  storeName?: string;
}): Promise<{
  success: boolean;
  message: string;
  user?: { id: string; email: string; name: string };
  sellerProfile?: SellerProfile;
}> {
  try {
    return await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  } catch (err: any) {
    if (
      err.message === 'API_HTML_FALLBACK' ||
      err.message?.includes('Failed to fetch') ||
      err.message?.includes('NetworkError') ||
      err.message?.includes('404')
    ) {
      return clientRegister(params);
    }
    throw err;
  }
}

export async function forgotPasswordUser(params: {
  email: string;
  newPassword: string;
  confirmPassword?: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    return await request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  } catch (err: any) {
    if (
      err.message === 'API_HTML_FALLBACK' ||
      err.message?.includes('Failed to fetch') ||
      err.message?.includes('NetworkError') ||
      err.message?.includes('404')
    ) {
      return clientForgotPassword(params.email, params.newPassword, params.confirmPassword);
    }
    throw err;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    const token = getAuthToken();
    if (token) {
      await request('/api/auth/logout', { method: 'POST' });
    }
  } catch {
    // Ignore network error on logout
  } finally {
    setAuthToken(null);
    clientLogout();
  }
}

export async function getCurrentUser(): Promise<{
  user: { id: string; email: string; name: string };
  sellerProfile: SellerProfile;
} | null> {
  const token = getAuthToken();
  if (!token) {
    return null;
  }
  try {
    return await request('/api/auth/me');
  } catch (error: any) {
    // Check if client fallback session exists
    const local = clientGetCurrentUser();
    if (local) {
      return local;
    }
    // Token is invalid or expired - clear stored token
    setAuthToken(null);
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
  isDemoMode?: boolean;
  isSyncing?: boolean;
  missingConfig?: string[];
}

export async function fetchAmazonStatusApi(): Promise<AmazonConnectionStatus> {
  try {
    return await request<AmazonConnectionStatus>('/api/amazon/status');
  } catch (err) {
    return clientGetAmazonStatus();
  }
}

export async function connectAmazonStoreApi(credentials: {
  sellerId: string;
  marketplaceId: string;
  region: 'na' | 'eu' | 'fe';
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  isDemoMode?: boolean;
}): Promise<{ success: boolean; status: AmazonConnectionStatus }> {
  try {
    return await request('/api/amazon/connect', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  } catch (err: any) {
    return clientConnectAmazon(credentials);
  }
}

export async function disconnectAmazonStoreApi(): Promise<{ success: boolean; status: AmazonConnectionStatus }> {
  try {
    return await request('/api/amazon/disconnect', {
      method: 'POST',
    });
  } catch (err: any) {
    return clientDisconnectAmazon();
  }
}

export async function syncAmazonStoreApi(): Promise<{
  status: 'success' | 'failed' | 'in_progress';
  importedOrders: number;
  importedInventory: number;
  importedProducts: number;
  timestamp: string;
  isDemoMode?: boolean;
  message?: string;
  errors?: string[];
  error?: string;
  executionTimeMs: number;
}> {
  try {
    return await request('/api/amazon/sync', {
      method: 'POST',
    });
  } catch (err: any) {
    return clientSyncAmazon();
  }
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
  try {
    return await request('/api/amazon/test-suite', {
      method: 'POST',
    });
  } catch (err: any) {
    return clientRunAmazonTestSuite();
  }
}

export async function fetchAmazonAuthUrlApi(): Promise<{ url: string; state: string }> {
  try {
    return await request('/api/amazon/auth-url');
  } catch (err: any) {
    return clientGetAmazonAuthUrl();
  }
}

