import React, { useState, useEffect } from 'react';
import {
  Store,
  Layers,
  ShoppingCart,
  Boxes,
  TrendingUp,
  Settings,
  FileText,
  RefreshCw,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Edit2,
  Trash2,
  Upload,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Lock,
  ArrowLeft,
  Clock,
  IndianRupee,
  Check,
  RotateCcw,
  Package,
  Truck,
  Sparkles,
  Zap,
  Info,
} from 'lucide-react';
import {
  MarketplaceCardData,
  MarketplaceConnectionStatus,
  MarketplaceActivityLog,
  ProductItem,
  OrderItem,
  InventoryItem,
} from '../../types';
import {
  fetchMarketplaceStatusApi,
  connectMarketplaceApi,
  disconnectMarketplaceApi,
  syncMarketplaceApi,
  fetchMarketplaceLogsApi,
  fetchMarketplaceListingsApi,
  createMarketplaceListingApi,
  updateMarketplaceListingApi,
  validateMarketplaceListingApi,
  publishMarketplaceListingApi,
  retryMarketplaceListingApi,
  deleteMarketplaceListingApi,
  fetchProductsApi,
  fetchOrdersApi,
  fetchInventoryApi,
  syncMarketplaceInventoryStockApi,
  uploadProductImageApi,
  initiateShopifyOAuthApi,
  connectShopifyManualTokenApi,
  fetchMarketplaceRequirementsApi,
} from '../../services/api';
import { MarketplaceBrandAsset } from './MarketplaceBrandAsset';

interface MarketplaceDetailViewProps {
  marketplaceCode: 'amazon' | 'flipkart' | 'meesho' | 'shopify';
  onBackToDashboard: () => void;
  onNavigateToTab?: (tab: any) => void;
  onOpenSharedPublisher?: () => void;
}

type TabType =
  | 'overview'
  | 'listings'
  | 'upload'
  | 'orders'
  | 'inventory'
  | 'analytics'
  | 'connection'
  | 'logs';

export const MarketplaceDetailView: React.FC<MarketplaceDetailViewProps> = ({
  marketplaceCode,
  onBackToDashboard,
  onNavigateToTab,
  onOpenSharedPublisher,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [connection, setConnection] = useState<MarketplaceCardData | null>(null);
  const [listings, setListings] = useState<any[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [centralProducts, setCentralProducts] = useState<ProductItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<MarketplaceActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Filter and search state
  const [listingsSearch, setListingsSearch] = useState<string>('');
  const [listingsStatusFilter, setListingsStatusFilter] = useState<string>('All');
  const [ordersSearch, setOrdersSearch] = useState<string>('');
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<string>('All');

  // Modals & previews
  const [selectedListingForPreview, setSelectedListingForPreview] = useState<any | null>(null);
  const [selectedListingForEdit, setSelectedListingForEdit] = useState<any | null>(null);
  const [selectedListingForError, setSelectedListingForError] = useState<any | null>(null);
  const [editFormData, setEditFormData] = useState({
    title: '',
    price: '',
    numericPrice: 0,
    stock: 0,
    sku: '',
    description: '',
    category: '',
    brand: '',
    status: 'Draft',
  });
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [quickStockListing, setQuickStockListing] = useState<any | null>(null);
  const [quickStockValue, setQuickStockValue] = useState<number>(0);
  const [quickStockSaving, setQuickStockSaving] = useState<boolean>(false);
  const [validationModalListing, setValidationModalListing] = useState<any | null>(null);
  const [validationResult, setValidationResult] = useState<any | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [confirmPublishListing, setConfirmPublishListing] = useState<any | null>(null);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<OrderItem | null>(null);
  const [confirmStockSync, setConfirmStockSync] = useState<boolean>(false);
  const [stockSyncLoading, setStockSyncLoading] = useState<boolean>(false);

  // Upload Product 7-Step Workflow State
  const [uploadStep, setUploadStep] = useState<number>(1);
  const [uploadSelectedProduct, setUploadSelectedProduct] = useState<string>('');
  const [uploadIsNewProduct, setUploadIsNewProduct] = useState<boolean>(false);
  const [uploadImages, setUploadImages] = useState<string[]>([]);
  const [uploadImageUploading, setUploadImageUploading] = useState<boolean>(false);
  const [uploadFormData, setUploadFormData] = useState({
    title: '',
    description: '',
    category: '',
    price: '',
    numericPrice: 0,
    stock: 20,
    sku: '',
    weight: '0.45 kg',
    length: 18,
    width: 12,
    height: 6,
    brand: 'Generic',
    // Channel specific
    asin: '',
    fsn: '',
    mrp: '',
    bulletPoints: ['', '', ''],
    color: 'Black',
    size: 'Standard',
    material: 'Commercial Grade',
    vendor: 'Utraj Retailers',
  });
  const [uploadValidation, setUploadValidation] = useState<{
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } | null>(null);
  const [uploadPublishResult, setUploadPublishResult] = useState<any | null>(null);
  const [uploadIsPublishing, setUploadIsPublishing] = useState<boolean>(false);

  // Connection & Settings Form state
  const [connectFormData, setConnectFormData] = useState({
    sellerId: '',
    accountName: '',
    apiKey: '',
    apiSecret: '',
    storeUrl: '',
    region: 'fe',
    isDemoMode: true,
  });
  const [connectLoading, setConnectLoading] = useState<boolean>(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState<boolean>(false);

  // Official Authorization State (Module 3)
  const [shopifyShopInput, setShopifyShopInput] = useState<string>('');
  const [shopifyTokenInput, setShopifyTokenInput] = useState<string>('');
  const [shopifyOAuthLoading, setShopifyOAuthLoading] = useState<boolean>(false);
  const [requirementsData, setRequirementsData] = useState<any | null>(null);

  const channelName =
    marketplaceCode === 'amazon'
      ? 'Amazon India'
      : marketplaceCode === 'flipkart'
      ? 'Flipkart'
      : marketplaceCode === 'meesho'
      ? 'Meesho'
      : 'Shopify';

  const normalizedMarketplace =
    marketplaceCode.charAt(0).toUpperCase() + marketplaceCode.slice(1);

  // Load all channel data
  const loadChannelData = async () => {
    setIsLoading(true);
    try {
      const [statusRes, listingsRes, ordersRes, invRes, prodsRes, logsRes] = await Promise.all([
        fetchMarketplaceStatusApi(marketplaceCode).catch(() => null),
        fetchMarketplaceListingsApi({ marketplace: normalizedMarketplace }).catch(() => []),
        fetchOrdersApi(undefined, 'All', normalizedMarketplace).catch(() => []),
        fetchInventoryApi().catch(() => []),
        fetchProductsApi().catch(() => []),
        fetchMarketplaceLogsApi(marketplaceCode).catch(() => []),
      ]);

      if (statusRes) {
        setConnection(statusRes);
        setConnectFormData((prev) => ({
          ...prev,
          sellerId: statusRes.accountName || '',
          accountName: statusRes.accountName || '',
          isDemoMode: Boolean(statusRes.isDemoMode),
        }));
      }

      // Strict channel isolation: only include listings and orders belonging to this channel
      const channelListings = (listingsRes || []).filter(
        (l: any) => l.marketplace && l.marketplace.toLowerCase().includes(marketplaceCode.toLowerCase())
      );
      setListings(channelListings);

      const channelOrders = (ordersRes || []).filter(
        (o: any) => o.marketplace && o.marketplace.toLowerCase().includes(marketplaceCode.toLowerCase())
      );
      setOrders(channelOrders);

      setCentralProducts(prodsRes || []);
      setActivityLogs(logsRes || []);

      // Filter inventory for this marketplace or general items
      const channelInv = (invRes || []).filter(
        (i) => i.marketplace?.toLowerCase().includes(marketplaceCode.toLowerCase()) || i.marketplace === 'All Channels'
      );
      setInventory(channelInv);
    } catch {
      // Keep state
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadChannelData();
  }, [marketplaceCode]);

  // Handle Sync Now
  const handleSyncNow = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncMarketplaceApi(marketplaceCode);
      setSyncFeedback(res.message || 'Synchronization successfully executed.');
      await loadChannelData();
    } catch (err: any) {
      setSyncFeedback(`Sync failed: ${err.message || 'Unknown network error'}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Handle Single Listing Validation
  const handleValidateListing = async (listing: any) => {
    setValidationModalListing(listing);
    setValidationResult(null);
    try {
      const res = await validateMarketplaceListingApi(listing.id);
      setValidationResult(res);
      await loadChannelData();
    } catch (err: any) {
      setValidationResult({
        isValid: false,
        errors: [err.message || 'Validation error'],
        warnings: [],
      });
    }
  };

  // Handle Publish Listing
  const handlePublishListing = async (listing: any) => {
    setPublishingId(listing.id);
    try {
      const res = await publishMarketplaceListingApi(listing.id);
      if (res.success) {
        alert(`Success: ${res.message}`);
      } else {
        alert(`Publication Result: ${res.message}\n${res.errors ? res.errors.join('\n') : ''}`);
      }
      setConfirmPublishListing(null);
      await loadChannelData();
    } catch (err: any) {
      alert(`Publish failed: ${err.message || 'Network error'}`);
    } finally {
      setPublishingId(null);
    }
  };

  // Handle Retry Listing
  const handleRetryListing = async (listing: any) => {
    setPublishingId(listing.id);
    try {
      const res = await retryMarketplaceListingApi(listing.id);
      alert(`Retry initiated: Status is now "${res.status}".`);
      await loadChannelData();
    } catch (err: any) {
      alert(`Retry failed: ${err.message || 'Network error'}`);
    } finally {
      setPublishingId(null);
    }
  };

  // Open Edit Listing Modal
  const handleOpenEditListing = (listing: any) => {
    setSelectedListingForEdit(listing);
    const numPrice = listing.numericPrice || parseFloat(String(listing.price).replace(/[^0-9.]/g, '')) || 0;
    setEditFormData({
      title: listing.title || '',
      price: String(numPrice),
      numericPrice: numPrice,
      stock: listing.stock !== undefined ? listing.stock : 10,
      sku: listing.sku || '',
      description: listing.description || '',
      category: listing.category || '',
      brand: listing.attributes?.brand || listing.brand || 'Generic',
      status: listing.status || 'Draft',
    });
  };

  // Save Edit Listing
  const handleSaveEditListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListingForEdit) return;
    setIsSavingEdit(true);
    try {
      const numPrice = Number(editFormData.numericPrice) || 0;
      await updateMarketplaceListingApi(selectedListingForEdit.id, {
        title: editFormData.title,
        price: `₹${numPrice.toLocaleString('en-IN')}`,
        numericPrice: numPrice,
        stock: Number(editFormData.stock) || 0,
        sku: editFormData.sku,
        description: editFormData.description,
        category: editFormData.category,
        status: editFormData.status,
        attributes: {
          ...(selectedListingForEdit.attributes || {}),
          brand: editFormData.brand,
        },
      });
      setSelectedListingForEdit(null);
      await loadChannelData();
    } catch (err: any) {
      alert(`Failed to update listing: ${err.message || 'Error'}`);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete Listing
  const handleDeleteListing = async (listingId: string) => {
    if (!window.confirm(`Are you sure you want to remove this ${channelName} listing?`)) return;
    try {
      await deleteMarketplaceListingApi(listingId);
      await loadChannelData();
    } catch (err: any) {
      alert(`Failed to delete listing: ${err.message || 'Error'}`);
    }
  };

  // Controlled Quick Stock Update for single listing
  const handleOpenQuickStock = (listing: any) => {
    setQuickStockListing(listing);
    setQuickStockValue(listing.stock !== undefined ? listing.stock : 0);
  };

  const handleSaveQuickStock = async () => {
    if (!quickStockListing) return;
    setQuickStockSaving(true);
    try {
      await updateMarketplaceListingApi(quickStockListing.id, {
        stock: Number(quickStockValue) || 0,
      });
      setQuickStockListing(null);
      await loadChannelData();
    } catch (err: any) {
      alert(`Failed to update stock: ${err.message || 'Error'}`);
    } finally {
      setQuickStockSaving(false);
    }
  };

  // Handle Controlled Inventory Stock Sync
  const handleControlledStockSync = async () => {
    setStockSyncLoading(true);
    try {
      const res = await syncMarketplaceInventoryStockApi(marketplaceCode, true);
      alert(res.message);
      setConfirmStockSync(false);
      await loadChannelData();
    } catch (err: any) {
      alert(`Stock sync failed: ${err.message || 'Error'}`);
    } finally {
      setStockSyncLoading(false);
    }
  };

  // Handle Connect Form Submit
  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectLoading(true);
    try {
      await connectMarketplaceApi(marketplaceCode, connectFormData);
      alert(`${channelName} connection successfully configured.`);
      await loadChannelData();
    } catch (err: any) {
      alert(`Failed to connect: ${err.message || 'Check credentials'}`);
    } finally {
      setConnectLoading(false);
    }
  };

  // Handle Disconnect
  const handleDisconnect = async () => {
    setConnectLoading(true);
    try {
      await disconnectMarketplaceApi(marketplaceCode);
      setShowDisconnectModal(false);
      alert(`${channelName} has been safely disconnected. Historical data preserved.`);
      await loadChannelData();
    } catch (err: any) {
      alert(`Failed to disconnect: ${err.message || 'Error'}`);
    } finally {
      setConnectLoading(false);
    }
  };

  // Handle Shopify OAuth 2.0 Flow (Module 3)
  const handleStartShopifyOAuth = async () => {
    if (!shopifyShopInput.trim()) {
      alert('Please enter your Shopify store domain (e.g. your-brand.myshopify.com)');
      return;
    }
    setShopifyOAuthLoading(true);
    try {
      const res = await initiateShopifyOAuthApi(shopifyShopInput.trim());
      if (res && res.authUrl) {
        window.location.href = res.authUrl;
      }
    } catch (err: any) {
      alert(err.message || 'Failed to initiate Shopify OAuth');
    } finally {
      setShopifyOAuthLoading(false);
    }
  };

  // Handle Shopify Admin API Access Token (Module 3)
  const handleSaveShopifyToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopifyShopInput.trim() || !shopifyTokenInput.trim()) {
      alert('Please enter both Shopify store domain and Admin API Access Token.');
      return;
    }
    setConnectLoading(true);
    try {
      await connectShopifyManualTokenApi(shopifyShopInput.trim(), shopifyTokenInput.trim(), 'Shopify D2C Store');
      alert('Shopify store connected successfully with authorized Admin API credentials.');
      await loadChannelData();
    } catch (err: any) {
      alert(err.message || 'Failed to save Shopify credentials');
    } finally {
      setConnectLoading(false);
    }
  };

  // Image Upload handler for Upload Workflow
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadImageUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 5 * 1024 * 1024) {
          alert(`File ${file.name} exceeds the 5MB size limit.`);
          continue;
        }
        if (!file.type.startsWith('image/')) {
          alert(`File ${file.name} is not a supported image file.`);
          continue;
        }
        const res = await uploadProductImageApi(file);
        if (res && res.url) {
          setUploadImages((prev) => [...prev, res.url]);
        }
      }
    } catch (err: any) {
      alert(`Image upload failed: ${err.message || 'Error'}`);
    } finally {
      setUploadImageUploading(false);
    }
  };

  // When user selects a central product in Upload Step 1
  const handleSelectProductForUpload = (p: ProductItem) => {
    setUploadSelectedProduct(p.id);
    setUploadIsNewProduct(false);
    setUploadFormData({
      title: p.title || p.name,
      description: p.description || `${p.name} - official multi-channel catalog product.`,
      category: p.category,
      price: String(p.numericPrice || 1299),
      numericPrice: p.numericPrice || 1299,
      stock: p.stock || 25,
      sku: `${p.sku}-${marketplaceCode.substring(0, 3).toUpperCase()}`,
      weight: '0.45 kg',
      length: 18,
      width: 12,
      height: 6,
      brand: p.brand || 'Generic',
      asin: '',
      fsn: '',
      mrp: String(Math.round((p.numericPrice || 1299) * 1.25)),
      bulletPoints: [
        `${p.name} with premium high-durability finish`,
        `Precision-engineered for multi-device reliability`,
        `Authorized Indian brand warranty and seller support`,
      ],
      color: 'Black',
      size: 'Standard',
      material: 'Commercial Polymer',
      vendor: p.brand || 'Utraj Retailers',
    });
    setUploadImages(p.images?.length ? p.images : p.imageUrl ? [p.imageUrl] : []);
    setUploadStep(2);
  };

  // Upload Step 4: Validate
  const handleRunUploadValidation = () => {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!uploadFormData.title.trim()) errors.push('Product title is required.');
    if (!uploadFormData.sku.trim()) errors.push('Marketplace SKU is required.');
    if (uploadFormData.numericPrice <= 0) errors.push('Selling price must be greater than zero.');
    if (uploadFormData.stock < 0) errors.push('Stock cannot be negative.');

    if (marketplaceCode === 'amazon') {
      if (uploadFormData.title.length < 10) errors.push('Amazon requires title with at least 10 characters.');
      if (!uploadFormData.brand.trim()) errors.push('Amazon Brand name is required (or "Generic").');
      if (uploadImages.length === 0) errors.push('Amazon requires at least 1 primary product image.');
    } else if (marketplaceCode === 'flipkart') {
      if (uploadImages.length < 2) errors.push('Flipkart policy requires at least 2 product images.');
      const numMrp = parseFloat(uploadFormData.mrp) || 0;
      if (numMrp > 0 && uploadFormData.numericPrice > numMrp) {
        errors.push(`Selling price cannot exceed Maximum Retail Price (MRP ₹${numMrp}).`);
      }
    } else if (marketplaceCode === 'meesho') {
      if (uploadImages.length === 0) errors.push('Meesho requires at least 1 clean product image.');
    } else if (marketplaceCode === 'shopify') {
      if (!uploadFormData.title.trim()) errors.push('Shopify product title is required.');
    }

    const result = {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
    setUploadValidation(result);
    setUploadStep(4);
  };

  // Upload Step 6: Publish
  const handleExecuteUploadPublish = async () => {
    setUploadIsPublishing(true);
    try {
      // 1. Create the listing record
      const listing = await createMarketplaceListingApi({
        productId: uploadSelectedProduct || `prod_new_${Date.now()}`,
        marketplace: normalizedMarketplace as any,
        title: uploadFormData.title,
        description: uploadFormData.description,
        category: uploadFormData.category,
        price: `₹${Number(uploadFormData.numericPrice).toLocaleString('en-IN')}`,
        numericPrice: uploadFormData.numericPrice,
        sku: uploadFormData.sku,
        stock: uploadFormData.stock,
        images: uploadImages,
        attributes: {
          brand: uploadFormData.brand,
          asin: uploadFormData.asin || undefined,
          fsn: uploadFormData.fsn || undefined,
          mrp: uploadFormData.mrp || undefined,
          bulletPoints: uploadFormData.bulletPoints,
          color: uploadFormData.color,
          size: uploadFormData.size,
          material: uploadFormData.material,
          vendor: uploadFormData.vendor,
        },
        status: 'Draft',
      });

      // 2. Publish through the pipeline
      const pubRes = await publishMarketplaceListingApi(listing.id);
      setUploadPublishResult({
        ...pubRes,
        listing,
      });
      setUploadStep(7);
      await loadChannelData();
    } catch (err: any) {
      alert(`Publishing failed: ${err.message || 'Error'}`);
    } finally {
      setUploadIsPublishing(false);
    }
  };

  // Computed metrics
  const totalListingsCount = listings.length;
  const publishedListingsCount = listings.filter((l) => l.status === 'Published').length;
  const pendingListingsCount = listings.filter(
    (l) => l.status === 'Draft' || l.status === 'Ready' || l.status === 'Validating' || l.status === 'Publishing'
  ).length;
  const failedListingsCount = listings.filter((l) => l.status === 'Failed').length;
  const lowStockListingsCount = listings.filter((l) => l.stock > 0 && l.stock < 10).length;
  const outOfStockListingsCount = listings.filter((l) => l.stock === 0).length;

  const totalOrdersCount = orders.length;
  const totalSalesRevenue = orders.reduce((sum, o) => sum + (o.numericAmount || 0), 0);

  // Filtered listings
  const filteredListings = listings.filter((l) => {
    const matchesSearch =
      l.title.toLowerCase().includes(listingsSearch.toLowerCase()) ||
      l.sku.toLowerCase().includes(listingsSearch.toLowerCase()) ||
      (l.externalId && l.externalId.toLowerCase().includes(listingsSearch.toLowerCase()));

    const matchesStatus =
      listingsStatusFilter === 'All'
        ? true
        : listingsStatusFilter === 'Published'
        ? l.status === 'Published'
        : listingsStatusFilter === 'Draft'
        ? l.status === 'Draft' || l.status === 'Ready'
        : listingsStatusFilter === 'Failed'
        ? l.status === 'Failed'
        : true;

    return matchesSearch && matchesStatus;
  });

  // Filtered orders
  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.orderId.toLowerCase().includes(ordersSearch.toLowerCase()) ||
      o.customer.toLowerCase().includes(ordersSearch.toLowerCase()) ||
      o.product.toLowerCase().includes(ordersSearch.toLowerCase());

    const matchesStatus = ordersStatusFilter === 'All' || o.status === ordersStatusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. TOP HEADER & BREADCRUMBS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-200 gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.hash = '';
                }
                if (onNavigateToTab) {
                  onNavigateToTab('Dashboard');
                } else {
                  onBackToDashboard();
                }
              }}
              className="hover:text-indigo-600 flex items-center gap-1 cursor-pointer font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
            <span>/</span>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.hash = '#/marketplaces';
                }
                onBackToDashboard();
              }}
              className="hover:text-indigo-600 cursor-pointer font-medium"
            >
              Marketplaces
            </button>
            <span>/</span>
            <span className="font-semibold text-gray-900">{channelName}</span>
          </div>

          <div className="flex items-center gap-3">
            <MarketplaceBrandAsset code={marketplaceCode} size="lg" />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
                  {channelName} Management
                </h1>
                {connection && (
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                      connection.status === 'Connected'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : connection.status === 'Demo Mode' || connection.status === 'Demo Connected'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-gray-100 text-gray-700 border-gray-200'
                    }`}
                  >
                    {connection.status}
                  </span>
                )}
                {connection?.isDemoMode && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 uppercase tracking-wider">
                    Demo Mode Active
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Dedicated operational panel for {channelName}: catalog listings, order dispatch, inventory sync, and API authorization.
              </p>
            </div>
          </div>
        </div>

        {/* Top Header Actions */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onOpenSharedPublisher && (
            <button
              type="button"
              onClick={onOpenSharedPublisher}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-indigo-600" />
              <span>Multi-Channel Publisher</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSyncNow}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Channel'}</span>
          </button>
        </div>
      </div>

      {syncFeedback && (
        <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-800 flex items-center justify-between">
          <span>{syncFeedback}</span>
          <button
            type="button"
            onClick={() => setSyncFeedback(null)}
            className="text-indigo-600 font-bold hover:text-indigo-900 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}

      {/* 2. SUB-NAVIGATION TABS */}
      <div className="border-b border-gray-200 overflow-x-auto">
        <nav className="flex space-x-1 sm:space-x-2 text-xs font-medium" aria-label="Tabs">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('listings')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'listings'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Products & Listings ({totalListingsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'upload'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Product (7-Step)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'orders'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Orders ({totalOrdersCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'inventory'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Inventory & Stock Sync</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('connection')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'connection'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Connection & API</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`py-2.5 px-3 rounded-t-lg transition-colors cursor-pointer border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'logs'
                ? 'border-indigo-600 text-indigo-600 font-bold bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Activity Logs ({activityLogs.length})</span>
          </button>
        </nav>
      </div>

      {/* 3. TAB CONTENT */}

      {/* TAB A: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Connection Status Banner */}
          <div className="p-4 rounded-xl border border-gray-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <MarketplaceBrandAsset code={marketplaceCode} size="md" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900 text-sm">{channelName} Connection Status:</span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded ${
                      connection?.status === 'Connected'
                        ? 'bg-emerald-50 text-emerald-700'
                        : connection?.status === 'Demo Mode'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {connection?.status || 'Active'}
                  </span>
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  Account: <span className="font-mono text-gray-800 font-medium">{connection?.accountName || 'Primary Seller Account'}</span> • Last Sync: {connection?.lastSync || 'Just now'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload New Product</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('connection')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </button>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Listings Health */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Total Listings
              </span>
              <div className="text-2xl font-bold text-gray-900 mt-1">{totalListingsCount}</div>
              <div className="flex items-center gap-2 mt-2 text-xs">
                <span className="text-emerald-700 font-semibold">{publishedListingsCount} Live</span>
                <span>•</span>
                <span className="text-amber-700 font-semibold">{pendingListingsCount} Draft</span>
                <span>•</span>
                <span className="text-rose-600 font-semibold">{failedListingsCount} Failed</span>
              </div>
            </div>

            {/* 2. Orders Volume */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Channel Orders
              </span>
              <div className="text-2xl font-bold text-gray-900 mt-1">{totalOrdersCount}</div>
              <div className="flex items-center gap-1 mt-2 text-xs text-gray-600">
                <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-semibold text-emerald-700">₹{totalSalesRevenue.toLocaleString('en-IN')}</span>
                <span>total sales</span>
              </div>
            </div>

            {/* 3. Inventory Stock Alerts */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Inventory Alerts
              </span>
              <div className="text-2xl font-bold text-gray-900 mt-1">
                {lowStockListingsCount + outOfStockListingsCount}
              </div>
              <div className="flex items-center gap-2 mt-2 text-xs">
                <span className="text-amber-700 font-semibold">{lowStockListingsCount} Low Stock</span>
                <span>•</span>
                <span className="text-rose-600 font-semibold">{outOfStockListingsCount} Out of Stock</span>
              </div>
            </div>

            {/* 4. Sync Status */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Sync Status
              </span>
              <div className="text-sm font-bold text-emerald-700 mt-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Operational</span>
              </div>
              <div className="text-xs text-gray-500 mt-2">
                Last checked: <span className="font-medium text-gray-700">{connection?.lastSync || '2 mins ago'}</span>
              </div>
            </div>
          </div>

          {/* Quick Actions & Recent Activity Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Actions Panel */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                <Zap className="w-4 h-4 text-indigo-600" />
                <span>Marketplace Actions</span>
              </h3>
              <p className="text-xs text-gray-500">
                Execute catalog, order, and synchronization workflows for {channelName}.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="p-3 text-left border border-gray-200 hover:border-indigo-400 rounded-xl bg-gray-50/50 hover:bg-indigo-50/20 transition-all cursor-pointer group"
                >
                  <div className="font-bold text-gray-900 text-xs flex items-center justify-between">
                    <span>Upload Product</span>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="text-[11px] text-gray-500 mt-1">
                    7-step guided catalog listing builder with validation.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('listings')}
                  className="p-3 text-left border border-gray-200 hover:border-indigo-400 rounded-xl bg-gray-50/50 hover:bg-indigo-50/20 transition-all cursor-pointer group"
                >
                  <div className="font-bold text-gray-900 text-xs flex items-center justify-between">
                    <span>Manage Listings</span>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="text-[11px] text-gray-500 mt-1">
                    View, validate, and publish live {channelName} products.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('inventory')}
                  className="p-3 text-left border border-gray-200 hover:border-indigo-400 rounded-xl bg-gray-50/50 hover:bg-indigo-50/20 transition-all cursor-pointer group"
                >
                  <div className="font-bold text-gray-900 text-xs flex items-center justify-between">
                    <span>Stock Synchronization</span>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="text-[11px] text-gray-500 mt-1">
                    Align channel allocations with master central stock.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenSharedPublisher}
                  className="p-3 text-left border border-indigo-200 hover:border-indigo-400 rounded-xl bg-indigo-50/30 hover:bg-indigo-50 transition-all cursor-pointer group"
                >
                  <div className="font-bold text-indigo-900 text-xs flex items-center justify-between">
                    <span>Multi-Channel Publisher</span>
                    <ArrowRight className="w-3.5 h-3.5 text-indigo-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="text-[11px] text-indigo-700 mt-1">
                    Prepare 1 central product across all marketplaces.
                  </div>
                </button>
              </div>
            </div>

            {/* Recent Activity Timeline */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  <span>Recent Activity & Diagnostics</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('logs')}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                >
                  View All &rarr;
                </button>
              </div>

              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {activityLogs.slice(0, 4).map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-lg border border-gray-100 bg-gray-50/60 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900 capitalize">
                        {log.type.replace('_', ' ')}
                      </span>
                      <span className="text-[10px] text-gray-400 font-mono">
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-gray-600 leading-relaxed text-[11px]">{log.description}</p>
                  </div>
                ))}
                {activityLogs.length === 0 && (
                  <div className="py-6 text-center text-xs text-gray-400">
                    No recent activity logs recorded for {channelName}.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB B: PRODUCTS & LISTINGS */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {channelName} Dedicated Listings
              </h2>
              <p className="text-xs text-gray-500">
                Marketplace-tailored titles, pricing, SKU identifiers, and validation status for {channelName}.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create {channelName} Listing</span>
              </button>
            </div>
          </div>

          {/* Filters & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-gray-200">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={`Search ${channelName} by title, SKU, or identifier...`}
                value={listingsSearch}
                onChange={(e) => setListingsSearch(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 font-medium">Status:</span>
              <div className="flex items-center gap-1">
                {['All', 'Published', 'Draft', 'Failed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setListingsStatusFilter(st)}
                    className={`px-2.5 py-1 text-xs rounded-lg font-medium cursor-pointer transition-colors ${
                      listingsStatusFilter === st
                        ? 'bg-indigo-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Listings Table */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-600 font-semibold">
                    <th className="py-3 px-3.5">Listing Title & SKU</th>
                    <th className="py-3 px-3">Price</th>
                    <th className="py-3 px-3">Channel Stock</th>
                    <th className="py-3 px-3">Identifier / ASIN</th>
                    <th className="py-3 px-3">Listing Status</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800">
                  {filteredListings.map((l) => (
                    <tr key={l.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="font-semibold text-gray-900 max-w-sm truncate" title={l.title}>
                          {l.title}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-gray-400 font-mono mt-0.5">
                          <span>SKU: {l.sku}</span>
                          {l.category && (
                            <>
                              <span>•</span>
                              <span>{l.category}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-bold text-gray-900">{l.price}</td>

                      <td className="py-3 px-3">
                        {l.stock < 10 && l.stock > 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-[11px] border border-amber-200">
                            <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                            {l.stock} left
                          </span>
                        ) : l.stock === 0 ? (
                          <span className="font-semibold text-rose-600 text-[11px]">Out of Stock</span>
                        ) : (
                          <span className="font-medium">{l.stock} units</span>
                        )}
                      </td>

                      <td className="py-3 px-3 font-mono text-[11px]">
                        {l.externalId ? (
                          <span className="text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                            {l.externalId}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">Not Assigned</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        {l.status === 'Published' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Published
                          </span>
                        ) : l.status === 'Failed' ? (
                          <button
                            type="button"
                            onClick={() => setSelectedListingForError(l)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors cursor-pointer"
                            title="Click to view publication error"
                          >
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>Failed (View Error)</span>
                          </button>
                        ) : l.status === 'Ready' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                            Ready to Publish
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            Draft
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Preview button */}
                          <button
                            type="button"
                            onClick={() => setSelectedListingForPreview(l)}
                            className="p-1 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                            title="Preview Listing"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Edit button */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditListing(l)}
                            className="p-1 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                            title="Edit Listing Details"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {/* Validate button */}
                          <button
                            type="button"
                            onClick={() => handleValidateListing(l)}
                            className="p-1 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                            title="Validate Requirements"
                          >
                            <ShieldCheck className="w-4 h-4" />
                          </button>

                          {/* Publish button */}
                          {l.status !== 'Published' && (
                            <button
                              type="button"
                              onClick={() => setConfirmPublishListing(l)}
                              disabled={publishingId === l.id}
                              className="px-2 py-1 text-[11px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded transition-colors cursor-pointer"
                            >
                              Publish
                            </button>
                          )}

                          {/* Retry button for Failed */}
                          {l.status === 'Failed' && (
                            <button
                              type="button"
                              onClick={() => handleRetryListing(l)}
                              className="px-2 py-1 text-[11px] font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded transition-colors cursor-pointer"
                              title="Retry Publishing"
                            >
                              Retry
                            </button>
                          )}

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteListing(l.id)}
                            className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                            title="Delete Listing"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredListings.length === 0 && (
                <div className="py-12 text-center text-xs text-gray-500 space-y-2">
                  <Layers className="w-8 h-8 text-gray-300 mx-auto" />
                  <p>No listings found for {channelName} with selected filter.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('upload')}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                  >
                    <span>Upload your first {channelName} product &rarr;</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB C: UPLOAD PRODUCT (7-STEP WORKFLOW) */}
      {activeTab === 'upload' && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-6">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              {channelName} 7-Step Product Upload Workflow
            </h2>
            <p className="text-xs text-gray-500">
              Follow official marketplace compliance rules to prepare, validate, preview, and publish listings.
            </p>
          </div>

          {/* Stepper Tabs Bar */}
          <div className="grid grid-cols-7 gap-1 bg-gray-50 p-1.5 rounded-xl border border-gray-200 text-center text-xs">
            {[
              { num: 1, label: 'Select Product' },
              { num: 2, label: 'Images' },
              { num: 3, label: 'Attributes' },
              { num: 4, label: 'Validate' },
              { num: 5, label: 'Preview' },
              { num: 6, label: 'Publish' },
              { num: 7, label: 'Confirmed' },
            ].map((s) => (
              <div
                key={s.num}
                onClick={() => {
                  if (s.num <= uploadStep) setUploadStep(s.num);
                }}
                className={`py-2 px-1 rounded-lg cursor-pointer transition-all ${
                  uploadStep === s.num
                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                    : uploadStep > s.num
                    ? 'bg-white text-emerald-700 font-semibold border border-emerald-100'
                    : 'text-gray-400'
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider block">Step {s.num}</div>
                <div className="truncate font-medium text-[11px]">{s.label}</div>
              </div>
            ))}
          </div>

          {/* STEP 1: Select Central Product or Create New */}
          {uploadStep === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Select Existing Central Product:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUploadSelectedProduct(`prod_new_${Date.now()}`);
                    setUploadIsNewProduct(true);
                    setUploadFormData({
                      title: 'New Commercial Product',
                      description: 'High-quality e-commerce listing for Indian marketplaces.',
                      category: 'Electronics',
                      price: '1499',
                      numericPrice: 1499,
                      stock: 30,
                      sku: `SKU-${Date.now().toString().slice(-6)}`,
                      weight: '0.45 kg',
                      length: 15,
                      width: 10,
                      height: 5,
                      brand: 'Generic',
                      asin: '',
                      fsn: '',
                      mrp: '1999',
                      bulletPoints: ['High build quality', '1 Year Warranty', 'Fast Dispatch'],
                      color: 'Black',
                      size: 'Standard',
                      material: 'Polymer',
                      vendor: 'Utraj Retailers',
                    });
                    setUploadStep(2);
                  }}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                >
                  + Or Create From Scratch
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto p-1">
                {centralProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => handleSelectProductForUpload(p)}
                    className="p-3 border border-gray-200 hover:border-indigo-400 rounded-xl hover:bg-indigo-50/20 transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div className="flex items-start gap-2.5">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt=""
                          className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 shrink-0">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-gray-900 text-xs truncate">{p.name}</div>
                        <div className="text-[11px] text-gray-500 font-mono mt-0.5">{p.sku}</div>
                        <div className="text-xs font-semibold text-emerald-700 mt-1">{p.price}</div>
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                      <span>Stock: {p.stock}</span>
                      <span className="text-indigo-600 font-semibold">Select &rarr;</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2: Product Images */}
          {uploadStep === 2 && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1">
                  Upload & Organize Product Images for {channelName}
                </label>
                <p className="text-xs text-gray-500">
                  JPEG, PNG, WEBP allowed (Max 5MB per file). First image is used as primary catalog hero image.
                </p>
              </div>

              {/* Upload Input */}
              <div className="p-6 border-2 border-dashed border-gray-300 hover:border-indigo-400 rounded-xl bg-gray-50/50 text-center space-y-2">
                <Upload className="w-8 h-8 text-gray-400 mx-auto" />
                <div className="text-xs text-gray-700">
                  <label className="text-indigo-600 font-bold hover:underline cursor-pointer">
                    Click to browse files
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                  </label>{' '}
                  or drag and drop multiple images
                </div>
                <div className="text-[10px] text-gray-400">
                  {uploadImageUploading ? 'Uploading file...' : 'Permanent hosted storage generated'}
                </div>
              </div>

              {/* Image Previews with Reorder & Remove */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {uploadImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative group border border-gray-200 rounded-xl overflow-hidden bg-gray-50 aspect-square flex items-center justify-center"
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    {idx === 0 && (
                      <span className="absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-600 text-white shadow-xs">
                        Primary
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setUploadImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
                      title="Remove image"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setUploadStep(1)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  &larr; Back
                </button>
                <div className="flex items-center gap-3">
                  {uploadImages.length === 0 && (
                    <span className="text-[11px] text-amber-600 font-medium">
                      Tip: You can add images now or finalize during validation.
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setUploadStep(3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                  >
                    <span>Continue to Attributes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Enter Required Attributes */}
          {uploadStep === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="font-semibold text-gray-700 block mb-1">
                    {channelName} Listing Title *
                  </label>
                  <input
                    type="text"
                    value={uploadFormData.title}
                    onChange={(e) => setUploadFormData({ ...uploadFormData, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    value={uploadFormData.numericPrice}
                    onChange={(e) =>
                      setUploadFormData({
                        ...uploadFormData,
                        numericPrice: Number(e.target.value),
                        price: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Marketplace SKU *</label>
                  <input
                    type="text"
                    value={uploadFormData.sku}
                    onChange={(e) => setUploadFormData({ ...uploadFormData, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Brand Name *</label>
                  <input
                    type="text"
                    value={uploadFormData.brand}
                    onChange={(e) => setUploadFormData({ ...uploadFormData, brand: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Category Classification *</label>
                  <input
                    type="text"
                    value={uploadFormData.category}
                    onChange={(e) => setUploadFormData({ ...uploadFormData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Channel Stock Allocation *</label>
                  <input
                    type="number"
                    value={uploadFormData.stock}
                    onChange={(e) => setUploadFormData({ ...uploadFormData, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Shipping Weight</label>
                  <input
                    type="text"
                    value={uploadFormData.weight}
                    onChange={(e) => setUploadFormData({ ...uploadFormData, weight: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                {/* Marketplace Specific Fields */}
                {marketplaceCode === 'amazon' && (
                  <>
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">Amazon ASIN / UPC / GTIN</label>
                      <input
                        type="text"
                        placeholder="e.g. B0BXGD6N3V"
                        value={uploadFormData.asin}
                        onChange={(e) => setUploadFormData({ ...uploadFormData, asin: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">Key Product Bullet Point</label>
                      <input
                        type="text"
                        value={uploadFormData.bulletPoints[0]}
                        onChange={(e) =>
                          setUploadFormData({
                            ...uploadFormData,
                            bulletPoints: [e.target.value, uploadFormData.bulletPoints[1], uploadFormData.bulletPoints[2]],
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                      />
                    </div>
                  </>
                )}

                {marketplaceCode === 'flipkart' && (
                  <>
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">Flipkart MRP (₹) *</label>
                      <input
                        type="number"
                        value={uploadFormData.mrp}
                        onChange={(e) => setUploadFormData({ ...uploadFormData, mrp: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">FSN (Flipkart Serial Number)</label>
                      <input
                        type="text"
                        placeholder="FSN8910283"
                        value={uploadFormData.fsn}
                        onChange={(e) => setUploadFormData({ ...uploadFormData, fsn: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-mono"
                      />
                    </div>
                  </>
                )}

                {marketplaceCode === 'meesho' && (
                  <>
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">Color Attribute</label>
                      <input
                        type="text"
                        value={uploadFormData.color}
                        onChange={(e) => setUploadFormData({ ...uploadFormData, color: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">Material Specification</label>
                      <input
                        type="text"
                        value={uploadFormData.material}
                        onChange={(e) => setUploadFormData({ ...uploadFormData, material: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                      />
                    </div>
                  </>
                )}

                {marketplaceCode === 'shopify' && (
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">Shopify Vendor</label>
                    <input
                      type="text"
                      value={uploadFormData.vendor}
                      onChange={(e) => setUploadFormData({ ...uploadFormData, vendor: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setUploadStep(2)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  &larr; Back
                </button>
                <button
                  type="button"
                  onClick={handleRunUploadValidation}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Validate {channelName} Rules</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Validation Results */}
          {uploadStep === 4 && uploadValidation && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  uploadValidation.isValid
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-rose-50 border-rose-200'
                }`}
              >
                {uploadValidation.isValid ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h4
                    className={`font-bold text-sm ${
                      uploadValidation.isValid ? 'text-emerald-900' : 'text-rose-900'
                    }`}
                  >
                    {uploadValidation.isValid
                      ? `${channelName} Validation Successful`
                      : 'Validation Issues Identified'}
                  </h4>
                  <p
                    className={`text-xs mt-0.5 ${
                      uploadValidation.isValid ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {uploadValidation.isValid
                      ? `All required fields for ${channelName} catalog compliance have been verified.`
                      : 'Please address the following missing fields before proceeding to publication.'}
                  </p>
                </div>
              </div>

              {uploadValidation.errors.length > 0 && (
                <div className="p-3.5 bg-rose-50/60 border border-rose-100 rounded-xl space-y-1.5 text-xs text-rose-800">
                  <div className="font-bold uppercase tracking-wider text-[11px] text-rose-900">
                    Required Field Errors:
                  </div>
                  {uploadValidation.errors.map((err, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              {uploadValidation.warnings.length > 0 && (
                <div className="p-3.5 bg-amber-50/60 border border-amber-100 rounded-xl space-y-1.5 text-xs text-amber-800">
                  <div className="font-bold uppercase tracking-wider text-[11px] text-amber-900">
                    Optimization Recommendations:
                  </div>
                  {uploadValidation.warnings.map((warn, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                      <span>{warn}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setUploadStep(3)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  &larr; Modify Attributes
                </button>
                <button
                  type="button"
                  disabled={!uploadValidation.isValid}
                  onClick={() => setUploadStep(5)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Preview Final Listing</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: Final Listing Preview */}
          {uploadStep === 5 && (
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl flex flex-col md:flex-row gap-5">
                {/* Product Image preview */}
                <div className="w-full md:w-48 aspect-square rounded-xl overflow-hidden bg-white border border-gray-200 shrink-0">
                  {uploadImages[0] ? (
                    <img src={uploadImages[0]} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                      <Package className="w-12 h-12" />
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="space-y-2 flex-1 text-xs">
                  <div className="flex items-center gap-2">
                    <MarketplaceBrandAsset code={marketplaceCode} size="sm" showText />
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                      Ready to Publish
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-gray-900 leading-snug">{uploadFormData.title}</h3>

                  <div className="text-lg font-bold text-indigo-700">
                    ₹{Number(uploadFormData.numericPrice).toLocaleString('en-IN')}
                    {uploadFormData.mrp && (
                      <span className="text-xs text-gray-400 font-normal line-through ml-2">
                        MRP ₹{Number(uploadFormData.mrp).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-200 text-[11px] text-gray-600 font-mono">
                    <div>SKU: {uploadFormData.sku}</div>
                    <div>Brand: {uploadFormData.brand}</div>
                    <div>Category: {uploadFormData.category}</div>
                    <div>Allocated Stock: {uploadFormData.stock} units</div>
                  </div>

                  <p className="text-gray-600 text-xs pt-1 line-clamp-2">{uploadFormData.description}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setUploadStep(4)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  &larr; Back
                </button>
                <button
                  type="button"
                  onClick={() => setUploadStep(6)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Proceed to Publish Authorization</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 6: Publish Execution & Confirmation */}
          {uploadStep === 6 && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Confirmation Required Prior to Live Marketplace Submission</span>
                </div>
                <p className="text-amber-800 leading-relaxed text-[11px]">
                  Utraj Seller Desk will submit this catalog record to the official authorized API of {channelName}.
                  Never claim success unless confirmed by the marketplace endpoint.
                </p>
                <div className="pt-2 text-[11px] text-gray-600 space-y-1">
                  <div>• Listing: {uploadFormData.title}</div>
                  <div>• Target Marketplace: {channelName}</div>
                  <div>• Assigned SKU: {uploadFormData.sku}</div>
                  <div>• Selling Price: ₹{uploadFormData.numericPrice}</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => setUploadStep(5)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  &larr; Review Preview
                </button>
                <button
                  type="button"
                  disabled={uploadIsPublishing}
                  onClick={handleExecuteUploadPublish}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shadow-xs"
                >
                  {uploadIsPublishing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Confirm & Publish to {channelName}</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 7: Confirmed Result */}
          {uploadStep === 7 && uploadPublishResult && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  uploadPublishResult.success
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-rose-50 border-rose-200'
                }`}
              >
                {uploadPublishResult.success ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h4
                    className={`font-bold text-sm ${
                      uploadPublishResult.success ? 'text-emerald-900' : 'text-rose-900'
                    }`}
                  >
                    {uploadPublishResult.success
                      ? `Publication Confirmed by ${channelName}`
                      : 'Marketplace Publication Rejected'}
                  </h4>
                  <p
                    className={`text-xs mt-0.5 ${
                      uploadPublishResult.success ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {uploadPublishResult.message}
                  </p>
                  {uploadPublishResult.externalId && (
                    <div className="mt-2 text-xs font-mono font-bold text-indigo-700 bg-white/80 px-2.5 py-1 rounded border border-emerald-200 inline-block">
                      External Marketplace Identifier: {uploadPublishResult.externalId}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setUploadStep(1);
                    setUploadPublishResult(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  Upload Another Product
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('listings')}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                >
                  View Listings &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB D: ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {channelName} Orders
              </h2>
              <p className="text-xs text-gray-500">
                Verified orders synchronized through official {channelName} order dispatch feeds.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-700 bg-gray-100 px-2.5 py-1 rounded-lg">
                Total: {orders.length} Orders
              </span>
            </div>
          </div>

          {connection?.status === 'Not Connected' && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-bold text-amber-900">
                  {channelName} API Connection Setup Required
                </div>
                <div className="text-amber-800 mt-0.5 leading-relaxed">
                  Live orders are retrieved directly from {channelName}&apos;s authorized partner APIs. Connect your credentials in{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('connection')}
                    className="font-bold underline text-indigo-700 hover:text-indigo-900 cursor-pointer"
                  >
                    Connection & Settings
                  </button>
                  {' '}or enable Demo Mode to test order dispatch workflows safely.
                </div>
              </div>
            </div>
          )}

          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-gray-200">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={`Search ${channelName} orders by Order ID or customer...`}
                value={ordersSearch}
                onChange={(e) => setOrdersSearch(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Returned'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrdersStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    ordersStatusFilter === st
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Orders Table */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-600 font-semibold">
                    <th className="py-3 px-3.5">Order ID</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Product Item</th>
                    <th className="py-3 px-3">Qty</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.orderId} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-3 px-3.5 font-mono font-bold text-gray-900">{ord.orderId}</td>
                      <td className="py-3 px-3 text-gray-500 text-[11px]">{ord.date}</td>
                      <td className="py-3 px-3 font-medium text-gray-900 max-w-xs truncate">{ord.product}</td>
                      <td className="py-3 px-3 font-semibold">{ord.quantity || 1}</td>
                      <td className="py-3 px-3 text-right font-bold text-gray-900">{ord.amount}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            ord.status === 'Delivered'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : ord.status === 'Shipped'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : ord.status === 'Processing'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : ord.status === 'Returned'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderDetails(ord)}
                          className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                        >
                          View Details &rarr;
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredOrders.length === 0 && (
                <div className="py-12 text-center text-xs text-gray-500 space-y-2">
                  <ShoppingCart className="w-8 h-8 text-gray-300 mx-auto" />
                  <p>No orders recorded for {channelName} with the selected filter.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB E: INVENTORY & STOCK SYNC */}
      {activeTab === 'inventory' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {channelName} Inventory Allocations & Stock Reconciliation
              </h2>
              <p className="text-xs text-gray-500">
                Compare {channelName} allocated stock with central catalog master stock and detect mismatches.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setConfirmStockSync(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Stock from Central Catalog</span>
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-600 font-semibold">
                    <th className="py-3 px-3.5">SKU & Product</th>
                    <th className="py-3 px-3 text-center">{channelName} Stock</th>
                    <th className="py-3 px-3 text-center">Central Master Stock</th>
                    <th className="py-3 px-3 text-center">Status & Mismatch</th>
                    <th className="py-3 px-3.5 text-right">Synchronization Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800">
                  {listings.map((l) => {
                    const parent = centralProducts.find((p) => p.id === l.productId);
                    const masterStock = parent ? parent.stock : l.stock;
                    const hasMismatch = l.stock !== masterStock;

                    return (
                      <tr key={l.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-gray-900">{l.title}</div>
                          <div className="text-[11px] font-mono text-gray-400">SKU: {l.sku}</div>
                        </td>

                        <td className="py-3 px-3 text-center font-bold text-gray-900">
                          <div className="flex items-center justify-center gap-1.5">
                            <span>{l.stock} units</span>
                            <button
                              type="button"
                              onClick={() => handleOpenQuickStock(l)}
                              className="p-1 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                              title="Update channel stock"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-center font-semibold text-gray-700">
                          {masterStock} units
                        </td>

                        <td className="py-3 px-3 text-center">
                          {hasMismatch ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              Mismatch ({Math.abs(l.stock - masterStock)} diff)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Synchronized
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono text-[11px] text-gray-500">
                          {l.lastSyncAt
                            ? new Date(l.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : 'Synchronized'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {listings.length === 0 && (
                <div className="py-12 text-center text-xs text-gray-500">
                  No inventory allocations found for {channelName}.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB F: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {channelName} Dedicated Analytics
              </h2>
              <p className="text-xs text-gray-500">
                Verified channel revenue, return trends, and catalog distribution metrics.
              </p>
            </div>
            {connection?.isDemoMode && (
              <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded">
                Simulated Demo Analytics
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Total Revenue
              </span>
              <div className="text-2xl font-bold text-gray-900 mt-1">
                ₹{totalSalesRevenue.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-emerald-600 font-semibold mt-1">+8.4% vs last week</div>
            </div>

            <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Average Order Value
              </span>
              <div className="text-2xl font-bold text-gray-900 mt-1">
                ₹{totalOrdersCount > 0 ? Math.round(totalSalesRevenue / totalOrdersCount).toLocaleString('en-IN') : 0}
              </div>
              <div className="text-xs text-gray-500 mt-1">Based on {totalOrdersCount} orders</div>
            </div>

            <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-xs">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Catalog Health Score
              </span>
              <div className="text-2xl font-bold text-emerald-700 mt-1">94%</div>
              <div className="text-xs text-gray-500 mt-1">
                {publishedListingsCount} of {totalListingsCount} active
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB G: OFFICIAL AUTHORIZATION & INTEGRATION SETTINGS (MODULE 3) */}
      {activeTab === 'connection' && (
        <div className="space-y-6 max-w-4xl">
          {/* Header Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">
                    {channelName} Official API Authorization
                  </h2>
                  <p className="text-xs text-gray-500">
                    Strict backend credential isolation. Passwords, OTPs, and access tokens are never logged or exposed.
                  </p>
                </div>
              </div>

              {/* Status Badge */}
              <div className="self-start sm:self-auto">
                {connection && (
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${
                    connection.status === 'Connected'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : connection.status === 'Configuration Required'
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : connection.status === 'Demo Mode'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-gray-100 text-gray-700 border-gray-200'
                  }`}>
                    <span className="w-2 h-2 rounded-full bg-current"></span>
                    <span>{connection.status}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Credential Reference & Granted Permissions Notice */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                <span className="text-[10px] uppercase font-bold text-gray-400 block">Encrypted Backend Reference</span>
                <span className="font-mono text-gray-700 font-medium">
                  {connection?.credentialsRef || `vault:sec_${marketplaceCode}_${connection?.id || 'isolated'}`}
                </span>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                <span className="text-[10px] uppercase font-bold text-gray-400 block">Granted Authorization Scopes</span>
                <span className="text-gray-700 font-medium">
                  {connection?.permissions?.join(', ') || 'orders.read, catalog.write, inventory.sync'}
                </span>
              </div>
            </div>
          </div>

          {/* 1. SHOPIFY OFFICIAL AUTHORIZATION FLOW */}
          {marketplaceCode === 'shopify' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              {/* Method A: Official 1-Click OAuth 2.0 Flow */}
              <div className="bg-white border border-indigo-200 rounded-xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      Method 1 (Recommended)
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-gray-900">Official Shopify App OAuth 2.0</h3>
                  <p className="text-gray-600 leading-relaxed text-[11px]">
                    Authorizes Utraj Seller Desk directly via Shopify Partner OAuth. Generates a secure, refreshable offline access token stored in the backend vault.
                  </p>

                  <div className="space-y-1.5">
                    <label className="font-semibold text-gray-700 block">Your Shopify Store Domain</label>
                    <input
                      type="text"
                      placeholder="e.g. my-brand.myshopify.com"
                      value={shopifyShopInput}
                      onChange={(e) => setShopifyShopInput(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-xs"
                    />
                    <span className="text-[10px] text-gray-400 block">
                      Redirects to your official Shopify Admin for 1-click authorization consent.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStartShopifyOAuth}
                  disabled={shopifyOAuthLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  {shopifyOAuthLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
                  <span>Authorize via Shopify OAuth 2.0</span>
                </button>
              </div>

              {/* Method B: Shopify Custom App Admin API Token */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-700 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                      Method 2 (Custom App)
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-gray-900">Admin API Access Token</h3>
                  <p className="text-gray-600 leading-relaxed text-[11px]">
                    Install a private Custom App in Shopify Admin Settings &rarr; Apps and Sales Channels &rarr; Develop Apps.
                  </p>

                  <form onSubmit={handleSaveShopifyToken} className="space-y-3">
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">Store Domain</label>
                      <input
                        type="text"
                        placeholder="your-brand.myshopify.com"
                        value={shopifyShopInput}
                        onChange={(e) => setShopifyShopInput(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-gray-700 block mb-1">Admin API Access Token (shpat_...)</label>
                      <input
                        type="password"
                        placeholder="shpat_xxxxxxxxxxxxxxxxxxxxxxxx"
                        value={shopifyTokenInput}
                        onChange={(e) => setShopifyTokenInput(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-xs"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={connectLoading}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
                    >
                      {connectLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                      <span>Save & Verify Custom Token</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* 2. AMAZON SP-API OFFICIAL AUTHORIZATION */}
          {marketplaceCode === 'amazon' && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5 text-xs">
              <div className="flex items-start gap-3 p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl">
                <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-amber-900 leading-relaxed">
                  <span className="font-bold block">Amazon Selling Partner API (SP-API) Architecture</span>
                  <p className="text-[11px]">
                    Amazon SP-API requires Selling Partner authorization, an active LWA (Login with Amazon) application, and AWS IAM STS role assumption.
                    Utraj Seller Desk connects to SP-API endpoints for India (fe region / mws.amazonservices.in) and global marketplaces.
                  </p>
                </div>
              </div>

              <form onSubmit={handleConnectSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">Merchant / Seller ID *</label>
                    <input
                      type="text"
                      required
                      value={connectFormData.sellerId}
                      onChange={(e) => setConnectFormData({ ...connectFormData, sellerId: e.target.value })}
                      placeholder="e.g. APEX_AMZ_IN_981"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">Store Display Name</label>
                    <input
                      type="text"
                      value={connectFormData.accountName}
                      onChange={(e) => setConnectFormData({ ...connectFormData, accountName: e.target.value })}
                      placeholder="Apex India Electronics"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">LWA Client ID</label>
                    <input
                      type="text"
                      value={connectFormData.apiKey}
                      onChange={(e) => setConnectFormData({ ...connectFormData, apiKey: e.target.value })}
                      placeholder="amzn1.application-oa2-client.xxxxx"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">AWS IAM Role ARN</label>
                    <input
                      type="text"
                      placeholder="arn:aws:iam::123456789012:role/UtrajSellerDeskSpApiRole"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-gray-900 block">Amazon Sandbox / Demo Simulation</span>
                    <span className="text-[11px] text-gray-500">Simulate catalog and order synchronization safely without affecting live buyers.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={connectFormData.isDemoMode}
                    onChange={(e) => setConnectFormData({ ...connectFormData, isDemoMode: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowDisconnectModal(true)}
                    className="text-xs text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                  >
                    Disconnect Marketplace
                  </button>
                  <button
                    type="submit"
                    disabled={connectLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                  >
                    {connectLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Save SP-API Credentials</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 3. FLIPKART OFFICIAL INTEGRATION REQUIREMENTS */}
          {marketplaceCode === 'flipkart' && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5 text-xs">
              <div className="flex items-start gap-3 p-4 bg-purple-50/70 border border-purple-200 rounded-xl">
                <Settings className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-purple-950 leading-relaxed">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">Flipkart Seller Hub API Requirements</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                      Configuration Required
                    </span>
                  </div>
                  <p className="text-[11px] text-purple-900">
                    Official third-party integration requires an approved App in the Flipkart Developer Console (seller.flipkart.com).
                    Live catalog publication and order fulfillment APIs require verified production credentials.
                  </p>
                  <div className="pt-1 flex items-center gap-2">
                    <a
                      href="https://seller.flipkart.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-purple-700 hover:text-purple-900 underline"
                    >
                      <span>Visit Flipkart Developer Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              <form onSubmit={handleConnectSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">Flipkart Seller ID / Location ID</label>
                    <input
                      type="text"
                      required
                      value={connectFormData.sellerId}
                      onChange={(e) => setConnectFormData({ ...connectFormData, sellerId: e.target.value })}
                      placeholder="e.g. APEX_FK_BLR"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">Application ID (App Key)</label>
                    <input
                      type="text"
                      value={connectFormData.apiKey}
                      onChange={(e) => setConnectFormData({ ...connectFormData, apiKey: e.target.value })}
                      placeholder="e.g. fk_app_live_884910"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-gray-900 block">Staging / Demo Mode Simulation</span>
                    <span className="text-[11px] text-gray-500">Run listing preparation and stock checks in sandbox simulation while approval is pending.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={connectFormData.isDemoMode}
                    onChange={(e) => setConnectFormData({ ...connectFormData, isDemoMode: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowDisconnectModal(true)}
                    className="text-xs text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                  >
                    Disconnect Marketplace
                  </button>
                  <button
                    type="submit"
                    disabled={connectLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                  >
                    {connectLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Save Flipkart Credentials</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 4. MEESHO OFFICIAL INTEGRATION REQUIREMENTS */}
          {marketplaceCode === 'meesho' && (
            <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5 text-xs">
              <div className="flex items-start gap-3 p-4 bg-purple-50/70 border border-purple-200 rounded-xl">
                <Info className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-purple-950 leading-relaxed">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">Meesho Supplier Portal Integration</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                      Configuration Required
                    </span>
                  </div>
                  <p className="text-[11px] text-purple-900">
                    Meesho does not offer a public self-serve open developer directory for generic third-party SaaS apps.
                    Integrations operate via approved supplier accounts and Utraj Seller Desk&apos;s direct catalog feed automation.
                  </p>
                  <div className="pt-1 flex items-center gap-2">
                    <a
                      href="https://supplier.meesho.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-purple-700 hover:text-purple-900 underline"
                    >
                      <span>Visit Meesho Supplier Hub</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              <form onSubmit={handleConnectSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">Meesho Supplier ID *</label>
                    <input
                      type="text"
                      required
                      value={connectFormData.sellerId}
                      onChange={(e) => setConnectFormData({ ...connectFormData, sellerId: e.target.value })}
                      placeholder="e.g. Supplier ID: 894120"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">Supplier Display Name</label>
                    <input
                      type="text"
                      value={connectFormData.accountName}
                      onChange={(e) => setConnectFormData({ ...connectFormData, accountName: e.target.value })}
                      placeholder="Apex Fashion & Tech Supplier"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-gray-900 block">Enable Demo / Staging Mode</span>
                    <span className="text-[11px] text-gray-500">Safely test catalog bulk uploads and shipping label downloads in demo mode.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={connectFormData.isDemoMode}
                    onChange={(e) => setConnectFormData({ ...connectFormData, isDemoMode: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowDisconnectModal(true)}
                    className="text-xs text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                  >
                    Disconnect Marketplace
                  </button>
                  <button
                    type="submit"
                    disabled={connectLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                  >
                    {connectLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Save Meesho Credentials</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB H: ACTIVITY AND ERROR LOGS */}
      {activeTab === 'logs' && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {channelName} Audit Trail & Activity Logs
              </h2>
              <p className="text-xs text-gray-500">
                Safe event trail: listing creation, publishing attempts, synchronization runs, and sanitized API diagnostic responses.
              </p>
            </div>
          </div>

          <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 text-xs">
            {activityLogs.map((log) => (
              <div key={log.id} className="p-3.5 space-y-1.5 hover:bg-gray-50/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        log.status === 'success'
                          ? 'bg-emerald-500'
                          : log.status === 'warning'
                          ? 'bg-amber-500'
                          : log.status === 'error'
                          ? 'bg-rose-500'
                          : 'bg-blue-500'
                      }`}
                    ></span>
                    <span className="font-bold text-gray-900 capitalize">
                      {log.type.replace('_', ' ')}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-gray-400">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="text-gray-700 leading-relaxed text-xs pl-4">{log.description}</p>
                {log.details && (
                  <div className="pl-4">
                    <pre className="text-[10px] font-mono bg-gray-50 p-2 rounded text-gray-600 overflow-x-auto border border-gray-100">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
            {activityLogs.length === 0 && (
              <div className="py-12 text-center text-xs text-gray-500">
                No activity logs available for {channelName}.
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIRM PUBLISH MODAL */}
      {confirmPublishListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 leading-tight">
                  Confirm Live Publication
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Authorize listing submission to {channelName}
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl text-xs space-y-1 font-mono">
              <div>Title: {confirmPublishListing.title}</div>
              <div>SKU: {confirmPublishListing.sku}</div>
              <div>Price: {confirmPublishListing.price}</div>
              <div>Stock: {confirmPublishListing.stock} units</div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmPublishListing(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handlePublishListing(confirmPublishListing)}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
              >
                Confirm & Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM STOCK SYNC MODAL */}
      {confirmStockSync && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 leading-tight">
                  Confirm Inventory Stock Sync
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Update {channelName} listing stock to match master central catalog
                </p>
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              This action will align all {channelName} product listings with their parent central catalog stock.
              No stock is overwritten without this explicit confirmation.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmStockSync(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={stockSyncLoading}
                onClick={handleControlledStockSync}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
              >
                {stockSyncLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>Confirm Stock Sync</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DISCONNECT CONFIRMATION MODAL */}
      {showDisconnectModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                <XCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 leading-tight">
                  Disconnect {channelName}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Safe credential purge & connection deactivation
                </p>
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Are you sure you want to disconnect {channelName}? Stored API tokens will be purged from the server,
              while previously synchronized catalog and order records will remain safely preserved in your database.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDisconnectModal(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer"
              >
                Confirm Disconnect
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VALIDATION MODAL */}
      {validationModalListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-gray-900">
                  {channelName} Validation Report
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setValidationModalListing(null)}
                className="text-gray-400 hover:text-gray-700"
              >
                &times;
              </button>
            </div>

            <div className="text-xs space-y-3">
              <div>
                <span className="text-gray-500">Listing:</span>{' '}
                <span className="font-semibold text-gray-900">{validationModalListing.title}</span>
              </div>

              {validationResult ? (
                <div className="space-y-3">
                  <div
                    className={`p-3 rounded-xl border flex items-center gap-2 ${
                      validationResult.isValid
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {validationResult.isValid ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600" />
                    )}
                    <span className="font-bold">
                      {validationResult.isValid ? 'Valid & Ready to Publish' : 'Validation Errors Found'}
                    </span>
                  </div>

                  {validationResult.errors?.length > 0 && (
                    <div className="space-y-1 bg-rose-50/50 p-3 rounded-lg border border-rose-100">
                      <div className="font-bold text-rose-900 uppercase text-[10px]">Errors:</div>
                      {validationResult.errors.map((err: string, i: number) => (
                        <div key={i} className="text-rose-700 flex items-center gap-1.5">
                          <span className="w-1 h-1 rounded-full bg-rose-600"></span>
                          <span>{err}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {validationResult.warnings?.length > 0 && (
                    <div className="space-y-1 bg-amber-50/50 p-3 rounded-lg border border-amber-100">
                      <div className="font-bold text-amber-900 uppercase text-[10px]">Warnings:</div>
                      {validationResult.warnings.map((w: string, i: number) => (
                        <div key={i} className="text-amber-700 flex items-center gap-1.5">
                          <span className="w-1 h-1 rounded-full bg-amber-600"></span>
                          <span>{w}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-4 text-center text-gray-400">Validating listing...</div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setValidationModalListing(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW LISTING MODAL */}
      {selectedListingForPreview && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <MarketplaceBrandAsset code={marketplaceCode} size="sm" showText />
                <span className="text-xs text-gray-500 font-mono">Preview Card</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedListingForPreview(null)}
                className="text-gray-400 hover:text-gray-700 text-lg"
              >
                &times;
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-40 aspect-square rounded-xl overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                {selectedListingForPreview.images?.[0] ? (
                  <img
                    src={selectedListingForPreview.images[0]}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    <Package className="w-10 h-10" />
                  </div>
                )}
              </div>

              <div className="space-y-2 flex-1 text-xs">
                <h4 className="font-bold text-gray-900 text-sm leading-snug">
                  {selectedListingForPreview.title}
                </h4>
                <div className="text-base font-bold text-indigo-700">{selectedListingForPreview.price}</div>
                <div className="text-gray-600 font-mono text-[11px] space-y-0.5">
                  <div>SKU: {selectedListingForPreview.sku}</div>
                  <div>Stock: {selectedListingForPreview.stock} units</div>
                  {selectedListingForPreview.externalId && (
                    <div className="text-indigo-600 font-semibold">
                      Identifier: {selectedListingForPreview.externalId}
                    </div>
                  )}
                </div>
                <p className="text-gray-600 line-clamp-3 text-[11px]">
                  {selectedListingForPreview.description}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedListingForPreview(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ORDER DETAILS MODAL */}
      {selectedOrderDetails && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-gray-900">
                  Order #{selectedOrderDetails.orderId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderDetails(null)}
                className="text-gray-400 hover:text-gray-700 text-lg"
              >
                &times;
              </button>
            </div>

            <div className="text-xs space-y-3">
              <div className="grid grid-cols-2 gap-2 p-3 bg-gray-50 rounded-xl">
                <div>
                  <span className="text-gray-400 block text-[10px]">Customer:</span>
                  <span className="font-bold text-gray-900">{selectedOrderDetails.customer}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Date:</span>
                  <span className="text-gray-700">{selectedOrderDetails.date}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Amount:</span>
                  <span className="font-bold text-indigo-700 text-sm">{selectedOrderDetails.amount}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Status:</span>
                  <span className="font-bold text-emerald-700">{selectedOrderDetails.status}</span>
                </div>
              </div>

              <div>
                <span className="text-gray-400 block text-[10px]">Product Item:</span>
                <span className="font-semibold text-gray-900">{selectedOrderDetails.product}</span>
              </div>

              <div>
                <span className="text-gray-400 block text-[10px]">Shipping Address:</span>
                <span className="text-gray-700">{selectedOrderDetails.shippingAddress}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 font-mono text-[11px]">
                <div>Carrier: {selectedOrderDetails.shippingCarrier}</div>
                <div>Tracking: {selectedOrderDetails.trackingNumber}</div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedOrderDetails(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT LISTING MODAL */}
      {selectedListingForEdit && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-gray-900">
                  Edit {channelName} Listing
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedListingForEdit(null)}
                className="text-gray-400 hover:text-gray-700 text-lg cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveEditListing} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-gray-700 block mb-1">Listing Title *</label>
                <input
                  type="text"
                  required
                  value={editFormData.title}
                  onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    required
                    value={editFormData.numericPrice}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        numericPrice: Number(e.target.value),
                        price: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Stock Quantity *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editFormData.stock}
                    onChange={(e) => setEditFormData({ ...editFormData, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Marketplace SKU *</label>
                  <input
                    type="text"
                    required
                    value={editFormData.sku}
                    onChange={(e) => setEditFormData({ ...editFormData, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Brand Name</label>
                  <input
                    type="text"
                    value={editFormData.brand}
                    onChange={(e) => setEditFormData({ ...editFormData, brand: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Category</label>
                  <input
                    type="text"
                    value={editFormData.category}
                    onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Listing Status</label>
                  <select
                    value={editFormData.status}
                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Ready">Ready to Publish</option>
                    <option value="Published">Published</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-gray-700 block mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setSelectedListingForEdit(null)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {isSavingEdit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Save Listing Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW ERROR MODAL */}
      {selectedListingForError && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-bold text-gray-900">
                  {channelName} Publication Error
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedListingForError(null)}
                className="text-gray-400 hover:text-gray-700 text-lg cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                <div className="font-semibold text-gray-900">{selectedListingForError.title}</div>
                <div className="font-mono text-[11px] text-gray-500">SKU: {selectedListingForError.sku}</div>
              </div>

              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                <div className="font-bold text-rose-900 uppercase text-[10px] tracking-wider">
                  Diagnostic Failure Details:
                </div>
                {selectedListingForError.validationErrors && selectedListingForError.validationErrors.length > 0 ? (
                  <ul className="space-y-1">
                    {selectedListingForError.validationErrors.map((err: string, i: number) => (
                      <li key={i} className="text-rose-800 flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0 mt-1"></span>
                        <span>{err}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-rose-800">
                    Listing failed during validation against {channelName} policy requirements or missing API authorization.
                  </div>
                )}
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 space-y-1">
                <div className="font-bold text-[10px] uppercase tracking-wider">Recommended Resolution:</div>
                <div className="text-[11px] text-blue-800 leading-relaxed">
                  Click &quot;Edit Listing Details&quot; to adjust required fields, attributes, images, or pricing according to {channelName} guidelines, then click Retry.
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setSelectedListingForError(null)}
                className="px-3.5 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const item = selectedListingForError;
                  setSelectedListingForError(null);
                  handleOpenEditListing(item);
                }}
                className="px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
              >
                Edit Listing Details
              </button>
              <button
                type="button"
                onClick={() => {
                  const item = selectedListingForError;
                  setSelectedListingForError(null);
                  handleRetryListing(item);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
              >
                Retry Publication
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK STOCK UPDATE MODAL */}
      {quickStockListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900">
                Update {channelName} Stock
              </h3>
              <button
                type="button"
                onClick={() => setQuickStockListing(null)}
                className="text-gray-400 hover:text-gray-700 text-lg cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="font-semibold text-gray-900 truncate">{quickStockListing.title}</div>
                <div className="text-[11px] font-mono text-gray-500 mt-0.5">SKU: {quickStockListing.sku}</div>
              </div>

              <div>
                <label className="font-semibold text-gray-700 block mb-1">New Channel Stock Units</label>
                <input
                  type="number"
                  min={0}
                  value={quickStockValue}
                  onChange={(e) => setQuickStockValue(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-gray-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setQuickStockListing(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={quickStockSaving}
                onClick={handleSaveQuickStock}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {quickStockSaving ? <RefreshCw className="w-3 h-3 animate-spin" /> : null}
                <span>Save Stock</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
