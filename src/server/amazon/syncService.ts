import {
  AmazonConnectionState,
  AmazonOrder,
  AmazonInventorySummary,
  StoredAmazonCredentials,
  SyncResult,
} from './types.ts';
import { encryptCredential, decryptCredential } from './crypto.ts';
import { SpApiClient } from './spApiClient.ts';
import { storage } from '../storage.ts';

class AmazonSyncService {
  // In-memory credential store (keyed by userId)
  private credentialsMap = new Map<string, StoredAmazonCredentials>();
  // Active sync job locks to prevent overlapping syncs per seller
  private activeSyncLocks = new Set<string>();

  constructor() {
    this.initDefaultDemoConnection();
  }

  private initDefaultDemoConnection() {
    const demoUserId = 'usr_seller_default_1';
    const demoCreds: StoredAmazonCredentials = {
      userId: demoUserId,
      sellerId: 'APEX_AMZ_IN_981',
      marketplaceId: 'A21TJRUUN4KGV', // India
      region: 'fe',
      encryptedClientId: encryptCredential('amzn1.application-oa2-client.demo-id-9812'),
      encryptedClientSecret: encryptCredential('amzn1.oa2-cs.v1.demo-secret-key-44120'),
      encryptedRefreshToken: encryptCredential('Atzr|IwEBI...demo_refresh_token_amazon_spapi'),
      status: 'Connected',
      isDemoMode: true,
      lastSyncTime: 'Today at 02:30 PM',
      lastSyncStatus: 'success',
      syncedOrdersCount: 52,
      syncedInventoryCount: 12,
      syncedProductsCount: 12,
      updatedAt: new Date().toISOString(),
    };
    this.credentialsMap.set(demoUserId, demoCreds);
  }

  public getOrCreateCredentials(userId: string): StoredAmazonCredentials {
    let creds = this.credentialsMap.get(userId);
    if (!creds) {
      creds = {
        userId,
        sellerId: 'APEX_AMZ_IN_981',
        marketplaceId: 'A21TJRUUN4KGV', // India
        region: 'fe',
        encryptedClientId: encryptCredential('amzn1.application-oa2-client.demo-id-9812'),
        encryptedClientSecret: encryptCredential('amzn1.oa2-cs.v1.demo-secret-key-44120'),
        encryptedRefreshToken: encryptCredential('Atzr|IwEBI...demo_refresh_token_amazon_spapi'),
        status: 'Connected',
        isDemoMode: true,
        lastSyncTime: 'Today at 02:30 PM',
        lastSyncStatus: 'success',
        syncedOrdersCount: 52,
        syncedInventoryCount: 12,
        syncedProductsCount: 12,
        updatedAt: new Date().toISOString(),
      };
      this.credentialsMap.set(userId, creds);
    }
    return creds;
  }

  /**
   * Get public connection status for seller (NEVER returning decrypted tokens or secrets).
   */
  public async getConnectionStatus(userId: string): Promise<{
    status: AmazonConnectionState;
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
  }> {
    const creds = this.credentialsMap.get(userId);
    const isCurrentlySyncing = this.activeSyncLocks.has(userId);

    if (!creds || creds.status === 'Not Connected') {
      return {
        status: 'Not Connected',
        isSyncing: false,
        isDemoMode: false,
        missingConfig: ['LWA Client ID', 'LWA Client Secret', 'LWA Refresh Token', 'Seller ID'],
      };
    }

    return {
      status: isCurrentlySyncing ? 'Syncing' : creds.status,
      sellerId: creds.sellerId,
      marketplaceId: creds.marketplaceId,
      region: creds.region,
      lastSyncTime: creds.lastSyncTime,
      lastSyncStatus: creds.lastSyncStatus,
      lastSyncError: creds.lastSyncError,
      syncedOrdersCount: creds.syncedOrdersCount,
      syncedInventoryCount: creds.syncedInventoryCount,
      syncedProductsCount: creds.syncedProductsCount,
      isDemoMode: creds.isDemoMode ?? true,
      isSyncing: isCurrentlySyncing,
    };
  }

  /**
   * Connect Amazon Store with credentials (encrypted on write).
   */
  public async connectStore(
    userId: string,
    data: {
      sellerId: string;
      marketplaceId: string;
      region: 'na' | 'eu' | 'fe';
      clientId: string;
      clientSecret: string;
      refreshToken: string;
      isDemoMode?: boolean;
    }
  ): Promise<void> {
    if (!data.sellerId || !data.clientId || !data.clientSecret || !data.refreshToken) {
      throw new Error('All Amazon SP-API configuration credentials are required.');
    }

    const isDemo = data.isDemoMode ?? (
      data.clientId.includes('demo') ||
      data.clientSecret.includes('demo') ||
      data.refreshToken.includes('demo')
    );

    const creds: StoredAmazonCredentials = {
      userId,
      sellerId: data.sellerId.trim(),
      marketplaceId: data.marketplaceId || 'A21TJRUUN4KGV',
      region: data.region || 'fe',
      encryptedClientId: encryptCredential(data.clientId.trim()),
      encryptedClientSecret: encryptCredential(data.clientSecret.trim()),
      encryptedRefreshToken: encryptCredential(data.refreshToken.trim()),
      status: 'Connected',
      isDemoMode: isDemo,
      lastSyncTime: 'Never synced',
      syncedOrdersCount: 0,
      syncedInventoryCount: 0,
      syncedProductsCount: 0,
      updatedAt: new Date().toISOString(),
    };

    this.credentialsMap.set(userId, creds);
  }

  /**
   * Disconnect Amazon Store (clears encrypted tokens, preserves catalog history).
   */
  public async disconnectStore(userId: string): Promise<void> {
    const creds = this.credentialsMap.get(userId);
    if (creds) {
      creds.status = 'Disconnected';
      creds.encryptedClientId = '';
      creds.encryptedClientSecret = '';
      creds.encryptedRefreshToken = '';
      creds.accessToken = undefined;
      creds.updatedAt = new Date().toISOString();
    }
  }

  /**
   * Create authenticated SpApiClient instance for seller.
   */
  private getClientForUser(userId: string): SpApiClient {
    const creds = this.getOrCreateCredentials(userId);
    if (!creds || creds.status === 'Disconnected' || creds.status === 'Not Connected') {
      throw new Error('No active Amazon SP-API connection for this seller.');
    }

    const clientId = decryptCredential(creds.encryptedClientId);
    const clientSecret = decryptCredential(creds.encryptedClientSecret);
    const refreshToken = decryptCredential(creds.encryptedRefreshToken);

    if (!clientId || !clientSecret || !refreshToken) {
      throw new Error('Amazon credentials are missing or could not be decrypted.');
    }

    return new SpApiClient({
      clientId,
      clientSecret,
      refreshToken,
      region: creds.region,
      marketplaceId: creds.marketplaceId,
      sellerId: creds.sellerId,
    });
  }

  /**
   * Execute manual synchronization pipeline:
   * 1. Retrieve Amazon Orders (with order items)
   * 2. Retrieve Amazon FBA/Merchant Inventory
   * 3. Map & deduplicate into Utraj Seller Desk internal models
   * 4. Update sync timestamps & status
   */
  public async runSync(userId: string, mockDataOverride?: { orders?: AmazonOrder[]; inventory?: AmazonInventorySummary[] }): Promise<SyncResult> {
    const creds = this.credentialsMap.get(userId);
    if (!creds || creds.status === 'Not Connected' || creds.status === 'Disconnected') {
      return {
        status: 'failed',
        isDemoMode: false,
        message: 'Store is not connected. Please configure Amazon credentials first.',
        errors: ['Store is not connected. Please configure Amazon credentials first.'],
        importedOrders: 0,
        importedInventory: 0,
        importedProducts: 0,
        timestamp: new Date().toISOString(),
        executionTimeMs: 0,
      };
    }

    // Overlap prevention: Ensure only one sync job runs per seller at a time
    if (this.activeSyncLocks.has(userId)) {
      return {
        status: 'in_progress',
        isDemoMode: creds.isDemoMode,
        message: 'Synchronization is already in progress for this seller. Please allow the current job to finish.',
        importedOrders: 0,
        importedInventory: 0,
        importedProducts: 0,
        timestamp: new Date().toISOString(),
        executionTimeMs: 0,
      };
    }

    this.activeSyncLocks.add(userId);
    creds.status = 'Syncing';
    const startTime = Date.now();
    const errors: string[] = [];

    let importedOrders = 0;
    let importedInventory = 0;
    let importedProducts = 0;

    try {
      // Demo Mode Handling: Do not make live SP-API calls or invent fake data
      if (creds.isDemoMode && !mockDataOverride) {
        creds.status = 'Connected';
        creds.lastSyncTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        creds.lastSyncStatus = 'success';
        return {
          status: 'success',
          isDemoMode: true,
          message: 'Demo mode synchronization validated. Live Amazon SP-API calls require configured developer credentials.',
          importedOrders: 0,
          importedInventory: 0,
          importedProducts: 0,
          timestamp: new Date().toISOString(),
          executionTimeMs: Date.now() - startTime,
        };
      }

      let ordersToProcess: AmazonOrder[] = [];
      let inventoryToProcess: AmazonInventorySummary[] = [];

      if (mockDataOverride) {
        ordersToProcess = mockDataOverride.orders || [];
        inventoryToProcess = mockDataOverride.inventory || [];
      } else {
        const client = this.getClientForUser(userId);

        // 1. Fetch Orders (Incremental Sync with NextToken Pagination)
        try {
          const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
          const createdAfter = creds.lastSyncTimestamp || thirtyDaysAgo;
          let currentOrderToken: string | undefined = undefined;
          let orderPages = 0;

          do {
            const pageResult = await client.getOrders([creds.marketplaceId], createdAfter, currentOrderToken);
            if (pageResult.orders && pageResult.orders.length > 0) {
              ordersToProcess.push(...pageResult.orders);
            }
            currentOrderToken = pageResult.nextToken;
            orderPages++;
          } while (currentOrderToken && orderPages < 3);
        } catch (err: any) {
          errors.push(`Orders fetch error: ${err.message}`);
        }

        // 2. Fetch Inventory Summaries (with NextToken Pagination)
        try {
          let currentInvToken: string | undefined = undefined;
          let invPages = 0;

          do {
            const invPageResult = await client.getInventorySummaries([creds.marketplaceId], currentInvToken);
            if (invPageResult.inventory && invPageResult.inventory.length > 0) {
              inventoryToProcess.push(...invPageResult.inventory);
            }
            currentInvToken = invPageResult.nextToken;
            invPages++;
          } while (currentInvToken && invPages < 3);
        } catch (err: any) {
          errors.push(`Inventory fetch error: ${err.message}`);
        }
      }

      // Map and Deduplicate Orders
      for (const amzOrder of ordersToProcess) {
        try {
          const existing = await storage.getOrderById(userId, amzOrder.AmazonOrderId);
          const mappedStatus = this.mapAmazonOrderStatus(amzOrder.OrderStatus);
          const totalAmount = amzOrder.OrderTotal?.Amount ? parseFloat(amzOrder.OrderTotal.Amount) : 0;
          const currency = amzOrder.OrderTotal?.CurrencyCode === 'INR' ? '₹' : (amzOrder.OrderTotal?.CurrencyCode || '₹');

          if (existing) {
            // Update status if changed, prevent duplicate record
            if (existing.status !== mappedStatus) {
              existing.status = mappedStatus;
              existing.updatedAt = new Date().toISOString();
            }
          } else {
            // Insert new order
            await storage.createOrder(userId, {
              orderId: amzOrder.AmazonOrderId,
              product: `Amazon Order #${amzOrder.AmazonOrderId.substring(0, 8)}`,
              marketplace: 'Amazon',
              customer: amzOrder.BuyerInfo?.BuyerName || 'Amazon Customer',
              customerEmail: amzOrder.BuyerInfo?.BuyerEmail || 'hidden@amazon.com',
              amount: `${currency}${totalAmount.toLocaleString('en-IN')}`,
              numericAmount: totalAmount,
              date: new Date(amzOrder.PurchaseDate).toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
              status: mappedStatus,
              shippingAddress: amzOrder.ShippingAddress
                ? `${amzOrder.ShippingAddress.City || ''}, ${amzOrder.ShippingAddress.StateOrRegion || ''} ${amzOrder.ShippingAddress.PostalCode || ''}`.trim()
                : 'Fulfillment by Amazon',
              shippingCarrier: amzOrder.ShipmentServiceLevelCategory || 'Amazon Logistics',
              trackingNumber: `AZ-${amzOrder.AmazonOrderId.replace(/[^0-9]/g, '').substring(0, 8)}`,
              quantity: (amzOrder.NumberOfItemsShipped || 0) + (amzOrder.NumberOfItemsUnshipped || 1),
            });
            importedOrders++;
          }
        } catch (err: any) {
          errors.push(`Order map error (${amzOrder.AmazonOrderId}): ${err.message}`);
        }
      }

      // Map and Deduplicate Inventory & Products
      const currentInventory = await storage.getInventory(userId);
      for (const amzInv of inventoryToProcess) {
        try {
          const existingInv = currentInventory.find(
            (i) => i.sku.toLowerCase() === amzInv.sellerSku.toLowerCase()
          );

          if (existingInv) {
            // Update stock quantities
            await storage.updateInventory(userId, existingInv.id, {
              totalStock: amzInv.totalQuantity,
            });
          } else {
            // Create inventory entry
            const invStatus = amzInv.totalQuantity > 20 ? 'In Stock' : amzInv.totalQuantity > 0 ? 'Low Stock' : 'Out of Stock';
            await storage.updateInventory(userId, `inv_${userId}_${amzInv.sellerSku}`, {
              sku: amzInv.sellerSku,
              product: amzInv.productName,
              totalStock: amzInv.totalQuantity,
              available: amzInv.totalQuantity,
              reserved: 0,
              marketplace: 'Amazon',
              status: invStatus,
              category: 'Electronics',
              unitPrice: '₹1,499',
            });
            importedInventory++;
          }

          // Check if Product catalog needs creation
          const currentProducts = await storage.getProducts(userId);
          const existingProd = currentProducts.find(
            (p) => p.sku.toLowerCase() === amzInv.sellerSku.toLowerCase()
          );
          if (!existingProd) {
            await storage.createProduct(userId, {
              productId: `AMZ-${amzInv.asin}`,
              name: amzInv.productName,
              sku: amzInv.sellerSku,
              category: 'Electronics',
              price: '₹1,499',
              numericPrice: 1499,
              stock: amzInv.totalQuantity,
              status: amzInv.totalQuantity > 0 ? 'Active' : 'Out of Stock',
              channels: ['Amazon'],
              description: `Imported via Amazon SP-API (ASIN: ${amzInv.asin})`,
            });
            importedProducts++;
          }
        } catch (err: any) {
          errors.push(`Inventory map error (${amzInv.sellerSku}): ${err.message}`);
        }
      }

      const executionTimeMs = Date.now() - startTime;
      creds.status = errors.length > 0 && importedOrders === 0 && importedInventory === 0 ? 'Sync Failed' : 'Connected';
      creds.lastSyncTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      creds.lastSyncStatus = errors.length === 0 ? 'success' : 'failed';
      creds.lastSyncError = errors.length > 0 ? errors[0] : undefined;
      creds.syncedOrdersCount = (creds.syncedOrdersCount || 0) + importedOrders;
      creds.syncedInventoryCount = (creds.syncedInventoryCount || 0) + importedInventory;
      creds.syncedProductsCount = (creds.syncedProductsCount || 0) + importedProducts;

      creds.lastSyncTimestamp = new Date().toISOString();

      return {
        status: errors.length === 0 || importedOrders > 0 || importedInventory > 0 ? 'success' : 'failed',
        importedOrders,
        importedInventory,
        importedProducts,
        timestamp: new Date().toISOString(),
        isDemoMode: creds.isDemoMode,
        errors: errors.length > 0 ? errors : undefined,
        executionTimeMs,
      };
    } catch (fatalError: any) {
      creds.status = 'Sync Failed';
      creds.lastSyncStatus = 'failed';
      creds.lastSyncError = fatalError.message;

      return {
        status: 'failed',
        importedOrders: 0,
        importedInventory: 0,
        importedProducts: 0,
        timestamp: new Date().toISOString(),
        isDemoMode: creds.isDemoMode,
        errors: [fatalError.message],
        executionTimeMs: Date.now() - startTime,
      };
    } finally {
      this.activeSyncLocks.delete(userId);
    }
  }

  private mapAmazonOrderStatus(status: AmazonOrder['OrderStatus']): 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Returned' {
    switch (status) {
      case 'Pending':
        return 'Pending';
      case 'Unshipped':
      case 'PartiallyShipped':
        return 'Processing';
      case 'Shipped':
        return 'Shipped';
      case 'Canceled':
        return 'Returned';
      default:
        return 'Pending';
    }
  }
}

export const amazonSyncService = new AmazonSyncService();
