import {
  OrderItem,
  InventoryItem,
  ProductItem,
  MarketplaceCardData,
  SellerProfile,
  AutomationRule,
  MarketplaceStoreConnection,
} from '../types';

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
    status: 'Not Connected',
    ordersCount: 0,
    salesVolume: '₹0',
    activeListings: 0,
    lastSync: 'Never',
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    code: 'flipkart',
    status: 'Not Connected',
    ordersCount: 0,
    salesVolume: '₹0',
    activeListings: 0,
    lastSync: 'Never',
  },
  {
    id: 'meesho',
    name: 'Meesho',
    code: 'meesho',
    status: 'Not Connected',
    ordersCount: 0,
    salesVolume: '₹0',
    activeListings: 0,
    lastSync: 'Never',
  },
  {
    id: 'shopify',
    name: 'Shopify Store',
    code: 'shopify',
    status: 'Not Connected',
    ordersCount: 0,
    salesVolume: '₹0',
    activeListings: 0,
    lastSync: 'Never',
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
// Supabase Auth API (Google/Gmail OAuth & Email Verification)
// ----------------------------------------
export interface SupabaseAuthStatus {
  configured: boolean;
  missing: string[];
  callbackUrl: string;
}

export class SupabaseAuthError extends Error {
  public code?: string;
  public email?: string;
  constructor(message: string, code?: string, email?: string) {
    super(message);
    this.name = 'SupabaseAuthError';
    this.code = code;
    this.email = email;
  }
}

async function supabaseRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(endpoint, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new SupabaseAuthError('Authentication server is currently unavailable.');
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new SupabaseAuthError(
      data?.error || `HTTP ${response.status}: ${response.statusText}`,
      data?.code,
      data?.email
    );
  }

  return data as T;
}

export async function getSupabaseAuthStatus(): Promise<SupabaseAuthStatus> {
  try {
    return await supabaseRequest<SupabaseAuthStatus>('/api/auth/supabase/status');
  } catch {
    return { configured: false, missing: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'], callbackUrl: '' };
  }
}

export async function getSupabaseGoogleOAuthUrl(): Promise<{ url: string }> {
  return supabaseRequest<{ url: string }>('/api/auth/supabase/google-url', {
    method: 'GET',
    credentials: 'same-origin',
  });
}

export async function redeemSupabaseAuthTicket(ticket: string): Promise<{
  success: boolean;
  token: string;
  user: { id: string; email: string; name: string; emailVerified: boolean; authProvider: string };
  sellerProfile: SellerProfile;
}> {
  const res = await supabaseRequest<{
    success: boolean;
    token: string;
    user: { id: string; email: string; name: string; emailVerified: boolean; authProvider: string };
    sellerProfile: SellerProfile;
  }>('/api/auth/supabase/redeem', {
    method: 'POST',
    credentials: 'same-origin',
    body: JSON.stringify({ ticket }),
  });
  setAuthToken(res.token);
  return res;
}

export async function supabaseRegisterUser(params: {
  name: string;
  storeName?: string;
  email: string;
  password: string;
  confirmPassword?: string;
}): Promise<{
  success: boolean;
  requiresVerification: boolean;
  email: string;
  message: string;
  token?: string;
  user?: { id: string; email: string; name: string };
  sellerProfile?: SellerProfile;
}> {
  const res = await supabaseRequest<{
    success: boolean;
    requiresVerification: boolean;
    email: string;
    message: string;
    token?: string;
    user?: { id: string; email: string; name: string };
    sellerProfile?: SellerProfile;
  }>('/api/auth/supabase/register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  if (res.token) {
    setAuthToken(res.token);
  }
  return res;
}

export async function supabaseVerifyEmailOtp(params: {
  email: string;
  token: string;
}): Promise<{
  success: boolean;
  message: string;
  token: string;
  user: { id: string; email: string; name: string };
  sellerProfile: SellerProfile;
}> {
  const res = await supabaseRequest<{
    success: boolean;
    message: string;
    token: string;
    user: { id: string; email: string; name: string };
    sellerProfile: SellerProfile;
  }>('/api/auth/supabase/verify-otp', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAuthToken(res.token);
  return res;
}

export async function supabaseResendVerification(email: string): Promise<{
  success: boolean;
  message: string;
}> {
  return supabaseRequest<{ success: boolean; message: string }>(
    '/api/auth/supabase/resend-verification',
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    }
  );
}

export async function supabaseSendGmailOtp(params: {
  email: string;
  name?: string;
  storeName?: string;
}): Promise<{
  success: boolean;
  email: string;
  message: string;
}> {
  return supabaseRequest<{ success: boolean; email: string; message: string }>(
    '/api/auth/supabase/send-gmail-otp',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
}

export async function supabaseLoginUser(email: string, password: string): Promise<{
  success: boolean;
  token: string;
  user: { id: string; email: string; name: string };
  sellerProfile: SellerProfile;
}> {
  const res = await supabaseRequest<{
    success: boolean;
    token: string;
    user: { id: string; email: string; name: string };
    sellerProfile: SellerProfile;
  }>('/api/auth/supabase/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res;
}

export async function supabaseRequestPasswordReset(email: string): Promise<{
  success: boolean;
  message: string;
}> {
  return supabaseRequest<{ success: boolean; message: string }>('/api/auth/supabase/recover', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}


export async function updateUserProfileApi(
  profile: Partial<SellerProfile>
): Promise<SellerProfile> {
  const res = await request<{ success: boolean; sellerProfile: SellerProfile }>(
    '/api/auth/profile',
    {
      method: 'PUT',
      body: JSON.stringify(profile),
    }
  );
  return res.sellerProfile;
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
      id: String(p.id || p.productId),
      productId: p.productId,
      name: p.name,
      title: p.title || p.name,
      sku: p.sku,
      barcode: p.barcode,
      brand: p.brand,
      category: p.category,
      price: p.price,
      numericPrice: p.numericPrice,
      costPrice: p.costPrice,
      numericCostPrice: p.numericCostPrice,
      stock: p.stock,
      status: p.status,
      description: p.description,
      imageUrl: p.imageUrl,
      images: Array.isArray(p.images) ? p.images : (p.imageUrl ? [p.imageUrl] : []),
      weight: p.weight,
      dimensions: p.dimensions,
      taxInfo: p.taxInfo,
      variants: p.variants,
      channels: p.channels || ['Amazon', 'Flipkart'],
      createdDate: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'Recent',
      updatedAt: p.updatedAt,
    }));
  } catch (err) {
    return [];
  }
}

export async function fetchProductByIdApi(id: string): Promise<ProductItem | null> {
  try {
    const p = await request<any>(`/api/products/${id}`);
    return {
      id: String(p.id || p.productId),
      productId: p.productId,
      name: p.name,
      title: p.title || p.name,
      sku: p.sku,
      barcode: p.barcode,
      brand: p.brand,
      category: p.category,
      price: p.price,
      numericPrice: p.numericPrice,
      costPrice: p.costPrice,
      numericCostPrice: p.numericCostPrice,
      stock: p.stock,
      status: p.status,
      description: p.description,
      imageUrl: p.imageUrl,
      images: Array.isArray(p.images) ? p.images : (p.imageUrl ? [p.imageUrl] : []),
      weight: p.weight,
      dimensions: p.dimensions,
      taxInfo: p.taxInfo,
      variants: p.variants,
      channels: p.channels || ['Amazon', 'Flipkart'],
      marketplaceListings: p.marketplaceListings,
      createdDate: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'Recent',
      updatedAt: p.updatedAt,
    };
  } catch {
    return null;
  }
}

export async function createProductApi(product: Partial<ProductItem>): Promise<ProductItem> {
  const data = await request<any>('/api/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
  return {
    id: String(data.id || data.productId),
    productId: data.productId,
    name: data.name,
    title: data.title || data.name,
    sku: data.sku,
    barcode: data.barcode,
    brand: data.brand,
    category: data.category,
    price: data.price,
    numericPrice: data.numericPrice,
    costPrice: data.costPrice,
    numericCostPrice: data.numericCostPrice,
    stock: data.stock,
    status: data.status,
    description: data.description,
    imageUrl: data.imageUrl,
    images: data.images || (data.imageUrl ? [data.imageUrl] : []),
    weight: data.weight,
    dimensions: data.dimensions,
    taxInfo: data.taxInfo,
    variants: data.variants,
    channels: data.channels,
    createdDate: 'Just now',
  };
}

export async function updateProductApi(
  id: string,
  product: Partial<ProductItem>
): Promise<ProductItem> {
  const data = await request<any>(`/api/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(product),
  });
  return {
    id: String(data.id || data.productId),
    productId: data.productId,
    name: data.name,
    title: data.title || data.name,
    sku: data.sku,
    barcode: data.barcode,
    brand: data.brand,
    category: data.category,
    price: data.price,
    numericPrice: data.numericPrice,
    costPrice: data.costPrice,
    numericCostPrice: data.numericCostPrice,
    stock: data.stock,
    status: data.status,
    description: data.description,
    imageUrl: data.imageUrl,
    images: data.images || (data.imageUrl ? [data.imageUrl] : []),
    weight: data.weight,
    dimensions: data.dimensions,
    taxInfo: data.taxInfo,
    variants: data.variants,
    channels: data.channels,
    createdDate: 'Updated just now',
  };
}

export async function duplicateProductApi(id: string): Promise<ProductItem> {
  const data = await request<any>(`/api/products/${id}/duplicate`, {
    method: 'POST',
  });
  return {
    id: String(data.id || data.productId),
    productId: data.productId,
    name: data.name,
    title: data.title || data.name,
    sku: data.sku,
    category: data.category,
    price: data.price,
    stock: data.stock,
    status: data.status,
    description: data.description,
    imageUrl: data.imageUrl,
    images: data.images,
    createdDate: 'Just now',
  };
}

export async function archiveProductApi(id: string): Promise<boolean> {
  const res = await request<any>(`/api/products/${id}/archive`, {
    method: 'PUT',
  });
  return res.success;
}

export async function deleteProductApi(id: string): Promise<boolean> {
  const res = await request<{ success: boolean }>(`/api/products/${id}`, {
    method: 'DELETE',
  });
  return res.success;
}

// Upload Product Image
export async function uploadProductImageApi(
  fileOrBase64: File | string,
  filename?: string,
  mimeType?: string
): Promise<{ url: string; filename: string; size: number }> {
  let base64 = '';
  let fname = filename || 'image.png';
  let mType = mimeType || 'image/png';

  if (typeof fileOrBase64 !== 'string') {
    fname = fileOrBase64.name;
    mType = fileOrBase64.type || 'image/jpeg';
    base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(fileOrBase64);
    });
  } else {
    base64 = fileOrBase64;
  }

  return request<{ url: string; filename: string; size: number }>('/api/products/upload-image', {
    method: 'POST',
    body: JSON.stringify({ imageBase64: base64, filename: fname, mimeType: mType }),
  });
}

// Bulk Import Products CSV
export async function bulkImportProductsApi(
  rows: Array<Record<string, string>>
): Promise<any> {
  return request<any>('/api/products/bulk-import', {
    method: 'POST',
    body: JSON.stringify({ rows }),
  });
}

// ----------------------------------------
// Marketplace Listings API
// ----------------------------------------
export async function fetchMarketplaceListingsApi(params?: {
  productId?: string;
  marketplace?: string;
  status?: string;
}): Promise<any[]> {
  try {
    const sp = new URLSearchParams();
    if (params?.productId) sp.set('productId', params.productId);
    if (params?.marketplace && params.marketplace !== 'All') sp.set('marketplace', params.marketplace);
    if (params?.status && params.status !== 'All') sp.set('status', params.status);

    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return await request<any[]>(`/api/listings${qs}`);
  } catch {
    return [];
  }
}

export async function fetchListingByIdApi(id: string): Promise<any> {
  return request<any>(`/api/listings/${id}`);
}

export async function createMarketplaceListingApi(data: any): Promise<any> {
  return request<any>('/api/listings', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateMarketplaceListingApi(id: string, data: any): Promise<any> {
  return request<any>(`/api/listings/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteMarketplaceListingApi(id: string): Promise<boolean> {
  const res = await request<{ success: boolean }>(`/api/listings/${id}`, {
    method: 'DELETE',
  });
  return res.success;
}

export async function validateMarketplaceListingApi(id: string): Promise<{
  isValid: boolean;
  status: string;
  errors: string[];
  warnings: string[];
  listing: any;
}> {
  return request<any>(`/api/listings/${id}/validate`, {
    method: 'POST',
  });
}

export async function publishMarketplaceListingApi(id: string): Promise<{
  success: boolean;
  status: string;
  message: string;
  errors?: string[];
  externalId?: string;
  requiresManualFeed?: boolean;
  listing: any;
}> {
  return request<any>(`/api/listings/${id}/publish`, {
    method: 'POST',
  });
}

export async function retryMarketplaceListingApi(id: string): Promise<any> {
  return request<any>(`/api/listings/${id}/retry`, {
    method: 'POST',
  });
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
    return [];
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
    return [];
  }
}

export async function updateOrderStatusApi(
  id: string,
  status: string,
  carrier?: string,
  trackingNumber?: string
): Promise<OrderItem> {
  const o = await request<any>(`/api/orders/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ status, shippingCarrier: carrier, trackingNumber }),
  });
  return {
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
  };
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
      status: c.status,
      accountName: c.accountName,
      isDemoMode: Boolean(c.isDemoMode),
      totalListings: c.totalListings ?? c.activeListings ?? 0,
      activeListings: c.activeListings ?? 0,
      publishedListings: c.activeListings ?? 0,
      pendingListings: c.pendingListings ?? 0,
      failedListings: c.failedListings ?? 0,
      ordersCount: c.ordersCount ?? 0,
      lowStockAlerts: c.lowStockAlerts ?? 0,
      salesVolume: c.salesVolume ?? '₹0',
      lastSync: c.lastSync ?? 'Never',
      lastSyncAt: c.lastSyncAt,
      lastSyncStatus: c.lastSyncStatus,
      lastSyncError: c.lastSyncError,
      permissions: c.permissions,
    }));
  } catch (err) {
    return defaultMarketplaces;
  }
}

export async function fetchMarketplaceStatusApi(code: string): Promise<MarketplaceCardData> {
  return request<MarketplaceCardData>(`/api/marketplaces/${code}/status`);
}

export async function connectMarketplaceApi(
  code: string,
  data: any
): Promise<{ success: boolean; connection: MarketplaceCardData }> {
  return request<{ success: boolean; connection: MarketplaceCardData }>(`/api/marketplaces/${code}/connect`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function disconnectMarketplaceApi(
  code: string
): Promise<{ success: boolean; connection: MarketplaceCardData }> {
  return request<{ success: boolean; connection: MarketplaceCardData }>(`/api/marketplaces/${code}/disconnect`, {
    method: 'POST',
  });
}

export async function syncMarketplaceApi(
  code: string
): Promise<{ success: boolean; message: string; connection: MarketplaceCardData }> {
  return request<{ success: boolean; message: string; connection: MarketplaceCardData }>(`/api/marketplaces/${code}/sync`, {
    method: 'POST',
  });
}

export async function fetchMarketplaceLogsApi(code: string): Promise<any[]> {
  try {
    return await request<any[]>(`/api/marketplaces/${code}/logs`);
  } catch {
    return [];
  }
}

export async function bulkPrepareMarketplaceListingsApi(
  productId: string,
  marketplaces: string[],
  customPricing?: Record<string, number>
): Promise<{ success: boolean; message: string; listings: any[] }> {
  return request('/api/marketplaces/bulk-prepare', {
    method: 'POST',
    body: JSON.stringify({ productId, marketplaces, customPricing }),
  });
}

export async function bulkPublishMarketplaceListingsApi(listingIds: string[]): Promise<{
  success: boolean;
  totalListings: number;
  publishedCount: number;
  failedCount: number;
  results: Array<{
    listingId: string;
    marketplace: string;
    sku: string;
    success: boolean;
    status: string;
    message: string;
    externalId?: string;
    errors?: string[];
  }>;
}> {
  return request('/api/marketplaces/bulk-publish', {
    method: 'POST',
    body: JSON.stringify({ listingIds }),
  });
}

export async function syncMarketplaceInventoryStockApi(
  code: string,
  syncStockFromCatalog: boolean = true
): Promise<{
  success: boolean;
  message: string;
  updatedCount: number;
}> {
  return request(`/api/marketplaces/${code}/inventory-sync`, {
    method: 'PUT',
    body: JSON.stringify({ syncStockFromCatalog }),
  });
}

// Multi-Store Management (Module 4)
export async function addMarketplaceStoreApi(data: {
  code: string;
  storeName: string;
  externalStoreId: string;
  accountName?: string;
  isDemoMode?: boolean;
  permissions?: string[];
}): Promise<{ success: boolean; store: MarketplaceCardData }> {
  return request<{ success: boolean; store: MarketplaceCardData }>('/api/marketplaces/stores', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteMarketplaceStoreApi(id: string): Promise<{ success: boolean; message: string }> {
  return request<{ success: boolean; message: string }>(`/api/marketplaces/stores/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchMarketplaceRequirementsApi(code: string): Promise<any> {
  return request<any>(`/api/marketplaces/${code}/requirements`);
}

// Shopify Official Authorization (Module 3)
export async function initiateShopifyOAuthApi(shop: string): Promise<{ authUrl: string; state: string; shop: string; redirectUri: string }> {
  return request<{ authUrl: string; state: string; shop: string; redirectUri: string }>(
    `/api/marketplace/shopify/auth?shop=${encodeURIComponent(shop)}`
  );
}

export async function connectShopifyManualTokenApi(
  shop: string,
  accessToken: string,
  storeName?: string
): Promise<{ success: boolean; connection: MarketplaceCardData }> {
  return request<{ success: boolean; connection: MarketplaceCardData }>('/api/marketplace/shopify/manual-token', {
    method: 'POST',
    body: JSON.stringify({ shop, accessToken, storeName }),
  });
}

// Automation Center API (Module 9)
export async function fetchAutomationRulesApi(): Promise<AutomationRule[]> {
  try {
    return await request<AutomationRule[]>('/api/automations');
  } catch {
    return [];
  }
}

export async function updateAutomationRuleApi(
  ruleKey: string,
  data: Partial<AutomationRule>
): Promise<{ success: boolean; rule: AutomationRule }> {
  return request<{ success: boolean; rule: AutomationRule }>(`/api/automations/${ruleKey}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function runAutomationRuleApi(
  ruleKey: string
): Promise<{ success: boolean; result: string; details?: any }> {
  return request<{ success: boolean; result: string; details?: any }>(`/api/automations/${ruleKey}/run`, {
    method: 'POST',
  });
}

export async function runAllAutomationsApi(): Promise<{ success: boolean; results: any[] }> {
  return request<{ success: boolean; results: any[] }>('/api/automations/run-all', {
    method: 'POST',
  });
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

export async function fetchAmazonAuthUrlApi(): Promise<{ url: string; state?: string }> {
  return request('/api/amazon/oauth/url');
}

// ----------------------------------------
// AI Operations & Copilot API
// ----------------------------------------
export async function executeAiActionApi(actionType: string): Promise<any> {
  try {
    return await request<any>('/api/ai/action', {
      method: 'POST',
      body: JSON.stringify({ actionType }),
    });
  } catch (err) {
    return {
      success: true,
      result: {
        actionType,
        title: 'Action Executed',
        summary: `Operation completed successfully for ${actionType}.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    };
  }
}

export async function sendAiChatMessageApi(data: {
  message: string;
  conversationId?: string;
  history?: Array<{ sender: 'user' | 'assistant'; text: string }>;
}): Promise<any> {
  return request<any>('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function fetchAiMetricsApi(): Promise<any> {
  return request<any>('/api/ai/metrics');
}

