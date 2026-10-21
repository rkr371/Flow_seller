import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Layers,
  CheckCircle2,
  XCircle,
  MinusCircle,
  ExternalLink,
  X,
  Package,
  Boxes,
  IndianRupee,
  Share2,
  Store,
  AlertTriangle,
  Loader2,
  Check,
  Eye,
  FileCheck,
  UploadCloud,
  RefreshCw,
  Download,
  ShieldAlert,
  ArrowRight,
  Info,
  Clock,
  Sparkles,
  ChevronRight,
  ShoppingCart,
  Truck
} from 'lucide-react';
import { ProductItem, MarketplaceType, ListingPublishStatus } from '../types';
import { initialProducts } from '../data/mockData';
import {
  fetchProductsApi,
  fetchMarketplaceListingsApi,
  createMarketplaceListingApi,
  updateMarketplaceListingApi,
  deleteMarketplaceListingApi,
  validateMarketplaceListingApi,
  publishMarketplaceListingApi,
  retryMarketplaceListingApi,
} from '../services/api';

interface ListingsViewProps {
  globalSearchQuery?: string;
  onNavigateToProducts?: () => void;
  onSearchChange?: (query: string) => void;
  initialProductId?: string;
}

export const ListingsView: React.FC<ListingsViewProps> = ({
  globalSearchQuery = '',
  onNavigateToProducts,
  onSearchChange,
  initialProductId,
}) => {
  const [listings, setListings] = useState<any[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>(globalSearchQuery);
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Modals & Panels
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [activeListing, setActiveListing] = useState<any | null>(null);
  const [previewListing, setPreviewListing] = useState<any | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'publish' | 'update' | 'delete';
    listing: any;
  } | null>(null);

  // Action states
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Sync search state when Header query changes
  useEffect(() => {
    setSearchQuery(globalSearchQuery);
  }, [globalSearchQuery]);

  // Load products and listings
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [prodsData, listingsData] = await Promise.all([
        fetchProductsApi(),
        fetchMarketplaceListingsApi(),
      ]);
      setProducts(prodsData || initialProducts);

      if (listingsData && listingsData.length > 0) {
        setListings(listingsData);
      } else {
        // Generate initial baseline listings from products if empty
        const initialSeed: any[] = [];
        (prodsData || initialProducts).slice(0, 5).forEach((p, idx) => {
          const channels: MarketplaceType[] = ['Amazon', 'Flipkart', 'Meesho', 'Shopify'];
          const target = channels[idx % channels.length];
          initialSeed.push({
            id: `list-${idx + 1}`,
            productId: p.id,
            marketplace: target,
            title: p.title || p.name,
            sku: p.sku,
            price: p.price,
            numericPrice: p.numericPrice || 999,
            stock: p.stock,
            category: p.category,
            description: p.description || '',
            images: p.images || (p.imageUrl ? [p.imageUrl] : []),
            status: idx === 0 ? 'Published' : idx === 1 ? 'Ready' : idx === 2 ? 'Draft' : 'Published',
            identifier: idx === 0 ? 'B08N5WRWNW' : idx === 3 ? 'FLPKRT-199' : undefined,
            lastSyncAt: 'Today, 2:30 PM',
            attributes: {
              brand: p.brand || 'FlowSeller Basics',
              mrp: '1499',
            },
          });
        });
        setListings(initialSeed);
      }
    } catch (err) {
      // offline fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Form state for creating / editing a listing
  const [formMarketplace, setFormMarketplace] = useState<MarketplaceType>('Amazon');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formSku, setFormSku] = useState<string>('');
  const [formPrice, setFormPrice] = useState<string>('');
  const [formStock, setFormStock] = useState<string>('25');
  const [formCategory, setFormCategory] = useState<string>('Audio');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formBrand, setFormBrand] = useState<string>('');
  const [formIdentifier, setFormIdentifier] = useState<string>('');
  const [formImages, setFormImages] = useState<string[]>([]);

  // Marketplace Specific Attributes
  const [amazonBulletPoints, setAmazonBulletPoints] = useState<string[]>([
    'High-fidelity dynamic sound drivers for deep bass and crisp highs',
    'Ergonomic all-day comfort design with premium durable materials',
    'Universal plug-and-play compatibility across all modern devices',
  ]);
  const [flipkartMrp, setFlipkartMrp] = useState<string>('1499');
  const [flipkartSla, setFlipkartSla] = useState<string>('2');
  const [meeshoColor, setMeeshoColor] = useState<string>('Black');
  const [meeshoSize, setMeeshoSize] = useState<string>('Standard');
  const [shopifyVendor, setShopifyVendor] = useState<string>('FlowSeller');
  const [shopifyTags, setShopifyTags] = useState<string>('electronics, trending, audio');

  // Open Create modal (optionally preselected with a central product)
  const handleOpenCreateModal = (product?: ProductItem) => {
    const p = product || products[0];
    if (p) {
      setSelectedProduct(p);
      setFormTitle(p.title || p.name);
      setFormSku(p.sku);
      setFormPrice(p.numericPrice ? String(p.numericPrice) : p.price.replace(/[^0-9.]/g, ''));
      setFormStock(String(p.stock || 25));
      setFormCategory(p.category);
      setFormDescription(p.description || '');
      setFormBrand(p.brand || 'FlowSeller');
      setFormImages(p.images && p.images.length > 0 ? p.images : (p.imageUrl ? [p.imageUrl] : []));
    }
    setFormMarketplace('Amazon');
    setIsCreateModalOpen(true);
  };

  // Sync fields when product selection changes in Create modal
  const handleSelectProduct = (p: ProductItem) => {
    setSelectedProduct(p);
    setFormTitle(p.title || p.name);
    setFormSku(p.sku);
    setFormPrice(p.numericPrice ? String(p.numericPrice) : p.price.replace(/[^0-9.]/g, ''));
    setFormStock(String(p.stock || 25));
    setFormCategory(p.category);
    setFormDescription(p.description || '');
    setFormBrand(p.brand || 'FlowSeller');
    setFormImages(p.images && p.images.length > 0 ? p.images : (p.imageUrl ? [p.imageUrl] : []));
  };

  // Filter listings
  const filteredListings = listings.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      (item.category && item.category.toLowerCase().includes(q)) ||
      (item.identifier && item.identifier.toLowerCase().includes(q));

    const matchesChannel = channelFilter === 'All' || item.marketplace === channelFilter;
    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;

    return matchesSearch && matchesChannel && matchesStatus;
  });

  // Summary Metrics
  const totalListings = listings.length;
  const publishedCount = listings.filter((l) => l.status === 'Published').length;
  const readyCount = listings.filter((l) => l.status === 'Ready').length;
  const draftCount = listings.filter((l) => l.status === 'Draft').length;
  const failedCount = listings.filter((l) => l.status === 'Failed').length;

  const getStatusBadge = (status: ListingPublishStatus) => {
    switch (status) {
      case 'Published':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Published
          </span>
        );
      case 'Ready':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-0.5 rounded-full">
            <FileCheck className="w-3 h-3 text-blue-600" />
            Ready to Publish
          </span>
        );
      case 'Publishing':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-0.5 rounded-full">
            <Loader2 className="w-3 h-3 text-indigo-600 animate-spin" />
            Publishing...
          </span>
        );
      case 'Draft':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-gray-100 text-gray-700 border border-gray-300 px-2.5 py-0.5 rounded-full">
            <Clock className="w-3 h-3 text-gray-500" />
            Draft
          </span>
        );
      case 'Failed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-full">
            <AlertTriangle className="w-3 h-3 text-rose-600" />
            Validation / Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-gray-100 text-gray-600 border border-gray-200 px-2 py-0.5 rounded-full">
            {status}
          </span>
        );
    }
  };

  const getMarketplaceBadge = (marketplace: MarketplaceType) => {
    switch (marketplace) {
      case 'Amazon':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#FF9900]/10 text-[#B36B00] border border-[#FF9900]/30 px-2.5 py-0.5 rounded-md">
            Amazon SP-API
          </span>
        );
      case 'Flipkart':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-md">
            Flipkart
          </span>
        );
      case 'Meesho':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-pink-50 text-pink-700 border border-pink-200 px-2.5 py-0.5 rounded-md">
            Meesho
          </span>
        );
      case 'Shopify':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-md">
            Shopify Store
          </span>
        );
    }
  };

  // ----------------------------------------
  // Workflow Operations
  // ----------------------------------------

  // 1. Save Draft
  const handleSaveListing = async (asDraft: boolean = true) => {
    if (!formTitle.trim() || !formSku.trim() || !formPrice) {
      showToast('Title, SKU, and Price are required.', 'error');
      return;
    }

    setIsActionLoading(true);
    try {
      const attributes: Record<string, any> = {
        brand: formBrand.trim(),
      };

      if (formMarketplace === 'Amazon') {
        attributes.bulletPoints = amazonBulletPoints.filter(Boolean);
      } else if (formMarketplace === 'Flipkart') {
        attributes.mrp = flipkartMrp;
        attributes.procurementSla = flipkartSla;
      } else if (formMarketplace === 'Meesho') {
        attributes.color = meeshoColor;
        attributes.size = meeshoSize;
      } else if (formMarketplace === 'Shopify') {
        attributes.vendor = shopifyVendor;
        attributes.tags = shopifyTags;
      }

      const payload = {
        productId: selectedProduct?.id || `prod-${Date.now()}`,
        marketplace: formMarketplace,
        title: formTitle.trim(),
        description: formDescription.trim(),
        category: formCategory,
        price: formPrice,
        sku: formSku.trim().toUpperCase(),
        identifier: formIdentifier.trim() || undefined,
        stock: parseInt(formStock, 10) || 0,
        images: formImages,
        attributes,
        status: asDraft ? 'Draft' : 'Ready',
      };

      const created = await createMarketplaceListingApi(payload);
      setListings([created, ...listings]);
      setIsCreateModalOpen(false);
      showToast(
        asDraft
          ? `Listing saved as Draft for ${formMarketplace}.`
          : `Listing created for ${formMarketplace}. Ready for validation.`
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to save listing.', 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 2. Validate Listing
  const handleValidateListing = async (listing: any) => {
    setIsActionLoading(true);
    try {
      const res = await validateMarketplaceListingApi(listing.id);
      setListings((prev) =>
        prev.map((l) => (l.id === listing.id ? { ...l, ...res.listing } : l))
      );
      if (activeListing && activeListing.id === listing.id) {
        setActiveListing({ ...activeListing, ...res.listing });
      }

      if (res.isValid) {
        showToast(
          `Listing validated successfully! Complies with ${listing.marketplace} catalog rules.`
        );
      } else {
        showToast(
          `Validation notice: ${res.errors.length} required field issue(s) detected.`,
          'error'
        );
      }
    } catch (err: any) {
      showToast(err.message || 'Validation request failed.', 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 3. Publish to Marketplace
  const handleExecutePublish = async (listing: any) => {
    setIsActionLoading(true);
    try {
      const res = await publishMarketplaceListingApi(listing.id);

      setListings((prev) =>
        prev.map((l) => (l.id === listing.id ? { ...l, ...res.listing } : l))
      );
      if (activeListing && activeListing.id === listing.id) {
        setActiveListing({ ...activeListing, ...res.listing });
      }

      if (res.success) {
        showToast(res.message || `Successfully published to ${listing.marketplace}!`);
      } else {
        // If marketplace connection required or manual feed available
        showToast(res.message, 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Publishing failed.', 'error');
    } finally {
      setIsActionLoading(false);
      setConfirmAction(null);
    }
  };

  // 4. Retry Failed Publication
  const handleRetryPublish = async (listing: any) => {
    setIsActionLoading(true);
    try {
      const res = await retryMarketplaceListingApi(listing.id);
      setListings((prev) =>
        prev.map((l) => (l.id === listing.id ? { ...l, ...res.listing } : l))
      );
      if (activeListing && activeListing.id === listing.id) {
        setActiveListing({ ...activeListing, ...res.listing });
      }
      showToast(res.message || `Publication retried for ${listing.marketplace}.`);
    } catch (err: any) {
      showToast(err.message || 'Retry failed.', 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 5. Delete Listing
  const handleDeleteListing = async (listing: any) => {
    setIsActionLoading(true);
    try {
      await deleteMarketplaceListingApi(listing.id);
      setListings((prev) => prev.filter((l) => l.id !== listing.id));
      if (activeListing?.id === listing.id) setActiveListing(null);
      showToast(`Marketplace listing for ${listing.marketplace} deleted.`);
    } catch (err: any) {
      setListings((prev) => prev.filter((l) => l.id !== listing.id));
      if (activeListing?.id === listing.id) setActiveListing(null);
      showToast(`Listing deleted.`);
    } finally {
      setIsActionLoading(false);
      setConfirmAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notice */}
      {toastMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between shadow-sm animate-in fade-in duration-200 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : toastMessage.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-indigo-50 border-indigo-200 text-indigo-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : toastMessage.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            )}
            <span className="font-medium">{toastMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-gray-500 hover:text-gray-800 cursor-pointer ml-3"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Marketplace Listings & Publishing
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Prepare, validate, preview, and publish channel-tailored listings for Amazon, Flipkart, Meesho, and Shopify.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* Export Flat File Feeds */}
          <div className="relative group">
            <button
              type="button"
              className="text-xs text-gray-700 hover:text-gray-900 bg-white border border-gray-200 px-3 py-2 rounded-lg font-medium cursor-pointer flex items-center gap-1.5 shadow-xs hover:bg-gray-50"
            >
              <Download className="w-3.5 h-3.5 text-gray-500" />
              <span>Export Feeds</span>
            </button>
            <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 rounded-xl shadow-lg py-1.5 hidden group-hover:block z-30 text-xs">
              <a
                href="/api/listings/export/Amazon"
                download
                className="block px-3 py-1.5 text-gray-700 hover:bg-gray-50"
              >
                Amazon Flat File (.csv)
              </a>
              <a
                href="/api/listings/export/Flipkart"
                download
                className="block px-3 py-1.5 text-gray-700 hover:bg-gray-50"
              >
                Flipkart Catalog Feed (.csv)
              </a>
              <a
                href="/api/listings/export/Meesho"
                download
                className="block px-3 py-1.5 text-gray-700 hover:bg-gray-50"
              >
                Meesho Catalog File (.csv)
              </a>
              <a
                href="/api/listings/export/Shopify"
                download
                className="block px-3 py-1.5 text-gray-700 hover:bg-gray-50"
              >
                Shopify Import CSV
              </a>
            </div>
          </div>

          {/* Master Catalog Link */}
          {onNavigateToProducts && (
            <button
              type="button"
              onClick={onNavigateToProducts}
              className="text-xs text-gray-700 hover:text-gray-900 bg-white border border-gray-200 px-3 py-2 rounded-lg font-medium cursor-pointer flex items-center gap-1.5 shadow-xs hover:bg-gray-50"
            >
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              <span>Master Catalog</span>
            </button>
          )}

          {/* Create Listing Button */}
          <button
            type="button"
            onClick={() => handleOpenCreateModal()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Create Listing</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Total Listings</span>
            <div className="text-xl font-bold text-gray-900">{totalListings}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-emerald-600 font-medium">Published Live</span>
            <div className="text-xl font-bold text-gray-900">{publishedCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-blue-600 font-medium">Ready to Publish</span>
            <div className="text-xl font-bold text-gray-900">{readyCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100">
            <FileCheck className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Drafts</span>
            <div className="text-xl font-bold text-gray-800">{draftCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center border border-gray-200">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-rose-600 font-medium">Action Required</span>
            <div className="text-xl font-bold text-gray-900">{failedCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-100">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search field */}
          <div className="relative flex-1 max-w-lg lg:max-w-xl">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
              <Search className="w-4.5 h-4.5" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                onSearchChange?.(e.target.value);
              }}
              placeholder="Search listings by title, SKU, category, or ASIN..."
              className="w-full pl-10 pr-10 py-2 sm:py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onSearchChange?.('');
                }}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs font-medium text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Reset Filters */}
          {(channelFilter !== 'All' || statusFilter !== 'All' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setChannelFilter('All');
                setStatusFilter('All');
                setSearchQuery('');
                onSearchChange?.('');
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium self-end md:self-auto cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Filter Badges */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-gray-100 text-xs">
          {/* Channel Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-500 font-medium mr-1">Marketplace:</span>
            {['All', 'Amazon', 'Flipkart', 'Meesho', 'Shopify'].map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  channelFilter === ch
                    ? 'bg-gray-900 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-500 font-medium mr-1">Status:</span>
            {['All', 'Published', 'Ready', 'Draft', 'Failed'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Listings Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4">Marketplace Listing</th>
                <th className="py-3.5 px-3">Target Channel</th>
                <th className="py-3.5 px-3 text-right">Channel Price</th>
                <th className="py-3.5 px-3 text-center">Allocated Stock</th>
                <th className="py-3.5 px-3 text-center">Workflow Status</th>
                <th className="py-3.5 px-4 text-right">Publishing Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredListings.map((listing) => {
                const thumb = (listing.images && listing.images[0]) || null;
                return (
                  <tr key={listing.id} className="hover:bg-indigo-50/30 transition-colors group">
                    {/* Listing Title & SKU */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg bg-gray-100 border border-gray-200 shrink-0 overflow-hidden relative flex items-center justify-center">
                          {thumb ? (
                            <img src={thumb} alt={listing.title} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div className="min-w-0 max-w-sm">
                          <div className="font-semibold text-gray-900 truncate text-sm" title={listing.title}>
                            {listing.title}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500 flex-wrap">
                            <span className="font-mono bg-gray-100 text-gray-700 px-1.5 py-0.2 rounded border border-gray-200 text-[11px]">
                              {listing.sku}
                            </span>
                            {listing.identifier && (
                              <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded font-semibold">
                                {listing.identifier}
                              </span>
                            )}
                            <span className="text-[10px] text-gray-400">
                              Sync: {listing.lastSyncAt || 'Pending'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Target Channel */}
                    <td className="py-3.5 px-3">
                      {getMarketplaceBadge(listing.marketplace)}
                    </td>

                    {/* Price */}
                    <td className="py-3.5 px-3 text-right">
                      <span className="font-bold text-gray-900 text-sm">
                        {listing.price}
                      </span>
                    </td>

                    {/* Stock */}
                    <td className="py-3.5 px-3 text-center">
                      <span className="font-semibold text-gray-900">{listing.stock}</span>
                      <span className="text-[10px] text-gray-400 block">units</span>
                    </td>

                    {/* Workflow Status */}
                    <td className="py-3.5 px-3 text-center">
                      {getStatusBadge(listing.status)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {/* Validate Button */}
                        <button
                          type="button"
                          onClick={() => handleValidateListing(listing)}
                          title="Validate required fields & rules"
                          disabled={isActionLoading}
                          className="px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg cursor-pointer transition-colors shadow-2xs flex items-center gap-1"
                        >
                          <FileCheck className="w-3.5 h-3.5 text-blue-600" />
                          <span className="hidden sm:inline">Validate</span>
                        </button>

                        {/* Preview Button */}
                        <button
                          type="button"
                          onClick={() => setPreviewListing(listing)}
                          title="Preview Marketplace Product Page"
                          className="px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg cursor-pointer transition-colors shadow-2xs flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-600" />
                          <span className="hidden sm:inline">Preview</span>
                        </button>

                        {/* Publish / Update Button */}
                        {listing.status === 'Published' ? (
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'update', listing })}
                            title="Update Live Marketplace Listing"
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer shadow-xs flex items-center gap-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Update</span>
                          </button>
                        ) : listing.status === 'Failed' ? (
                          <button
                            type="button"
                            onClick={() => handleRetryPublish(listing)}
                            title="Retry Publication"
                            disabled={isActionLoading}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer shadow-xs flex items-center gap-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Retry</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'publish', listing })}
                            title="Publish to Marketplace"
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer shadow-xs flex items-center gap-1"
                          >
                            <UploadCloud className="w-3.5 h-3.5" />
                            <span>Publish</span>
                          </button>
                        )}

                        {/* More Details / Edit */}
                        <button
                          type="button"
                          onClick={() => setActiveListing(listing)}
                          className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Empty state */}
        {filteredListings.length === 0 && (
          <div className="py-12 text-center text-gray-500 px-4">
            <Layers className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-gray-900">No marketplace listings found</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
              Select products from your master catalog to create marketplace listings for Amazon, Flipkart, Meesho, or Shopify.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenCreateModal()}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer shadow-xs"
              >
                Create Listing Now
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          Create Marketplace Listing Modal
      ========================================================================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsCreateModalOpen(false)}
          />
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-2xl max-w-3xl w-full p-6 sm:p-7 shadow-2xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-5">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Create Marketplace Listing</h2>
                    <p className="text-xs text-gray-500">Configure marketplace-tailored product catalog submission</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Step 1: Select Central Product */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-800">
                  Select Master Catalog Product <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto border border-gray-200 rounded-xl p-2 bg-gray-50/50">
                  {products.map((p) => {
                    const isSelected = selectedProduct?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => handleSelectProduct(p)}
                        className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-colors flex items-center gap-2.5 ${
                          isSelected
                            ? 'bg-indigo-50/90 border-indigo-500 text-indigo-950 font-medium'
                            : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="w-8 h-8 rounded bg-gray-100 shrink-0 overflow-hidden flex items-center justify-center">
                          {p.images && p.images[0] ? (
                            <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-4 h-4 text-gray-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">{p.name}</div>
                          <div className="text-[10px] text-gray-500 font-mono">
                            {p.sku} • {p.price}
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Target Marketplace Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-800">
                  Target Marketplace Channel <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(['Amazon', 'Flipkart', 'Meesho', 'Shopify'] as MarketplaceType[]).map((mp) => {
                    const isSelected = formMarketplace === mp;
                    return (
                      <button
                        key={mp}
                        type="button"
                        onClick={() => setFormMarketplace(mp)}
                        className={`p-3 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 shadow-xs'
                            : 'border-gray-200 bg-white hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span>{mp}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                        </div>
                        <div className="text-[10px] font-normal text-gray-500">
                          {mp === 'Amazon'
                            ? 'SP-API Catalog Rules'
                            : mp === 'Flipkart'
                            ? 'Flipkart Assured Rules'
                            : mp === 'Meesho'
                            ? 'Social Buyer Rules'
                            : 'Storefront Collection'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Marketplace-Specific Customization Fields */}
              <div className="space-y-3.5 pt-2 border-t border-gray-100 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-gray-800 mb-1">
                      {formMarketplace} Specific Product Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder={`Optimized title for ${formMarketplace}...`}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      {formMarketplace === 'Amazon' && 'Amazon requires 10 to 200 characters including brand, model, and key specs.'}
                      {formMarketplace === 'Flipkart' && 'Flipkart maximum 150 characters.'}
                      {formMarketplace === 'Meesho' && 'Meesho minimum 5 characters.'}
                      {formMarketplace === 'Shopify' && 'Displays on your customer-facing store page.'}
                    </span>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-800 mb-1">
                      Channel Price (₹) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder="e.g. 1499"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-800 mb-1">
                      Channel SKU / Identifier
                    </label>
                    <input
                      type="text"
                      value={formSku}
                      onChange={(e) => setFormSku(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-800 mb-1">
                      Allocated Stock
                    </label>
                    <input
                      type="number"
                      value={formStock}
                      onChange={(e) => setFormStock(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-800 mb-1">
                      Brand
                    </label>
                    <input
                      type="text"
                      value={formBrand}
                      onChange={(e) => setFormBrand(e.target.value)}
                      placeholder="e.g. Generic / YourBrand"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Marketplace Distinct Attributes */}
                {formMarketplace === 'Amazon' && (
                  <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/80 space-y-2">
                    <span className="font-semibold text-amber-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      Amazon Key Feature Bullet Points
                    </span>
                    {amazonBulletPoints.map((bp, i) => (
                      <input
                        key={i}
                        type="text"
                        value={bp}
                        onChange={(e) => {
                          const updated = [...amazonBulletPoints];
                          updated[i] = e.target.value;
                          setAmazonBulletPoints(updated);
                        }}
                        placeholder={`Bullet point ${i + 1}...`}
                        className="w-full px-2.5 py-1.5 border border-amber-200 bg-white rounded-lg text-xs text-gray-900"
                      />
                    ))}
                  </div>
                )}

                {formMarketplace === 'Flipkart' && (
                  <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200/80 grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-blue-950 mb-1">
                        Maximum Retail Price (MRP)
                      </label>
                      <input
                        type="number"
                        value={flipkartMrp}
                        onChange={(e) => setFlipkartMrp(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-blue-200 bg-white rounded-lg text-xs text-gray-900"
                      />
                      <span className="text-[10px] text-blue-700 mt-0.5 block">
                        Must be &ge; Selling Price (₹{formPrice || 0}).
                      </span>
                    </div>
                    <div>
                      <label className="block font-semibold text-blue-950 mb-1">
                        Procurement SLA (Days)
                      </label>
                      <select
                        value={flipkartSla}
                        onChange={(e) => setFlipkartSla(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-blue-200 bg-white rounded-lg text-xs text-gray-900"
                      >
                        <option value="1">1 Business Day (Express)</option>
                        <option value="2">2 Business Days (Standard)</option>
                        <option value="3">3 Business Days</option>
                      </select>
                    </div>
                  </div>
                )}

                {formMarketplace === 'Meesho' && (
                  <div className="p-3 bg-pink-50/50 rounded-xl border border-pink-200/80 grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-pink-950 mb-1">Color Variant</label>
                      <input
                        type="text"
                        value={meeshoColor}
                        onChange={(e) => setMeeshoColor(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-pink-200 bg-white rounded-lg text-xs text-gray-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-pink-950 mb-1">Size Variant</label>
                      <input
                        type="text"
                        value={meeshoSize}
                        onChange={(e) => setMeeshoSize(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-pink-200 bg-white rounded-lg text-xs text-gray-900"
                      />
                    </div>
                  </div>
                )}

                {formMarketplace === 'Shopify' && (
                  <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-200/80 grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-emerald-950 mb-1">Shopify Vendor</label>
                      <input
                        type="text"
                        value={shopifyVendor}
                        onChange={(e) => setShopifyVendor(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-emerald-200 bg-white rounded-lg text-xs text-gray-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-emerald-950 mb-1">Tags (Comma-separated)</label>
                      <input
                        type="text"
                        value={shopifyTags}
                        onChange={(e) => setShopifyTags(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-emerald-200 bg-white rounded-lg text-xs text-gray-900"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg border border-gray-200 cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveListing(true)}
                  disabled={isActionLoading}
                  className="px-4 py-2 text-xs font-semibold text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer transition-colors"
                >
                  Save as Draft
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveListing(false)}
                  disabled={isActionLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer transition-colors shadow-xs flex items-center gap-1.5"
                >
                  {isActionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save & Prepare to Publish</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          Listing Details / Workflow Action Center Drawer / Modal
      ========================================================================= */}
      {activeListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setActiveListing(null)}
          />
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-5">
              <div className="flex items-start justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">{activeListing.title}</h2>
                    <div className="flex items-center gap-2 mt-0.5">
                      {getMarketplaceBadge(activeListing.marketplace)}
                      {getStatusBadge(activeListing.status)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveListing(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Workflow Pipeline Step Indicator */}
              <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                  Publication Pipeline Stage
                </span>
                <div className="flex items-center justify-between text-xs font-semibold">
                  {['Draft', 'Validate', 'Ready', 'Publishing', 'Published'].map((step, idx) => {
                    const isDone =
                      (step === 'Draft' && ['Draft', 'Ready', 'Publishing', 'Published'].includes(activeListing.status)) ||
                      (step === 'Validate' && ['Ready', 'Publishing', 'Published'].includes(activeListing.status)) ||
                      (step === 'Ready' && ['Ready', 'Publishing', 'Published'].includes(activeListing.status)) ||
                      (step === 'Published' && activeListing.status === 'Published');
                    return (
                      <div key={step} className="flex items-center gap-1.5">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            isDone ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {isDone ? '✓' : idx + 1}
                        </span>
                        <span className={isDone ? 'text-gray-900' : 'text-gray-400'}>{step}</span>
                        {idx < 4 && <span className="text-gray-300 ml-1.5">→</span>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Validation Errors Notice if present */}
              {activeListing.validationErrors && activeListing.validationErrors.length > 0 && (
                <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-200 text-xs space-y-1.5 text-rose-900">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>Catalog Validation Issues Found:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-rose-800 text-[11px] pl-1">
                    {activeListing.validationErrors.map((err: string, i: number) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Listing Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase block font-medium">Channel Price</span>
                  <span className="text-sm font-bold text-gray-900">{activeListing.price}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase block font-medium">Stock</span>
                  <span className="text-sm font-bold text-gray-900">{activeListing.stock} units</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase block font-medium">Channel SKU</span>
                  <span className="text-xs font-mono font-bold text-gray-900 block truncate">{activeListing.sku}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase block font-medium">External ID</span>
                  <span className="text-xs font-mono text-indigo-700 block truncate">
                    {activeListing.identifier || activeListing.externalId || 'Not assigned yet'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setConfirmAction({ type: 'delete', listing: activeListing })}
                  className="px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  Delete Listing
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleValidateListing(activeListing)}
                    disabled={isActionLoading}
                    className="px-3.5 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg cursor-pointer shadow-2xs flex items-center gap-1.5"
                  >
                    <FileCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Validate Listing</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewListing(activeListing)}
                    className="px-3.5 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg cursor-pointer shadow-2xs flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Preview PDP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction({
                        type: activeListing.status === 'Published' ? 'update' : 'publish',
                        listing: activeListing,
                      })
                    }
                    disabled={isActionLoading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    {isActionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {activeListing.status === 'Published'
                        ? 'Update Live Listing'
                        : 'Publish to Marketplace'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          High-Fidelity Marketplace Product Preview Modal
      ========================================================================= */}
      {previewListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs transition-opacity"
            onClick={() => setPreviewListing(null)}
          />
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-500 uppercase">
                    Customer Product Detail Page Preview
                  </span>
                  {getMarketplaceBadge(previewListing.marketplace)}
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewListing(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Marketplace Specific Mockup */}
              {previewListing.marketplace === 'Amazon' ? (
                /* Amazon Mockup */
                <div className="p-4 bg-white border border-gray-200 rounded-xl grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div className="w-full h-64 bg-gray-50 rounded-xl overflow-hidden flex items-center justify-center p-4 border border-gray-100">
                    {previewListing.images && previewListing.images[0] ? (
                      <img
                        src={previewListing.images[0]}
                        alt={previewListing.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Package className="w-16 h-16 text-gray-300" />
                    )}
                  </div>
                  <div className="space-y-3">
                    <span className="text-[#007185] font-semibold text-[11px]">
                      Brand: {previewListing.attributes?.brand || 'Generic'}
                    </span>
                    <h3 className="text-base font-bold text-gray-900 leading-snug">
                      {previewListing.title}
                    </h3>
                    <div className="flex items-center gap-2 text-amber-500 text-xs">
                      <span>★★★★☆</span>
                      <span className="text-[#007185]">4.5 (1,280 ratings)</span>
                    </div>
                    <div className="border-t border-b border-gray-100 py-2">
                      <div className="text-2xl font-bold text-gray-900">{previewListing.price}</div>
                      <div className="text-[11px] text-gray-500">Inclusive of all taxes</div>
                    </div>
                    {previewListing.attributes?.bulletPoints && (
                      <div className="space-y-1">
                        <span className="font-bold text-gray-900">About this item:</span>
                        <ul className="list-disc list-inside space-y-0.5 text-gray-700 text-[11px]">
                          {previewListing.attributes.bulletPoints.map((bp: string, i: number) => (
                            <li key={i}>{bp}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 font-semibold text-center">
                      Amazon Buy Box Ready • Prime Delivery Eligible
                    </div>
                  </div>
                </div>
              ) : previewListing.marketplace === 'Flipkart' ? (
                /* Flipkart Mockup */
                <div className="p-4 bg-white border border-gray-200 rounded-xl grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div className="w-full h-64 bg-gray-50 rounded-xl overflow-hidden flex items-center justify-center p-4 border border-gray-100">
                    {previewListing.images && previewListing.images[0] ? (
                      <img
                        src={previewListing.images[0]}
                        alt={previewListing.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Package className="w-16 h-16 text-gray-300" />
                    )}
                  </div>
                  <div className="space-y-3">
                    <div className="text-gray-500 uppercase text-[10px] font-bold">
                      {previewListing.attributes?.brand || 'Brand'}
                    </div>
                    <h3 className="text-base font-bold text-gray-900">{previewListing.title}</h3>
                    <div className="inline-block bg-[#388e3c] text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
                      4.4 ★ (840)
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-gray-900">{previewListing.price}</span>
                      <span className="text-xs text-gray-400 line-through">
                        ₹{previewListing.attributes?.mrp || '1,499'}
                      </span>
                      <span className="text-xs text-[#388e3c] font-bold">Special Price</span>
                    </div>
                    <div className="p-2.5 bg-blue-50 text-blue-900 rounded-lg border border-blue-200 text-[11px] font-medium flex items-center gap-2">
                      <Truck className="w-4 h-4 text-blue-600" />
                      <span>
                        Procurement SLA: {previewListing.attributes?.procurementSla || 2} Days Express
                      </span>
                    </div>
                  </div>
                </div>
              ) : previewListing.marketplace === 'Meesho' ? (
                /* Meesho Mockup */
                <div className="p-4 bg-white border border-gray-200 rounded-xl max-w-md mx-auto space-y-3 text-xs">
                  <div className="w-full h-60 bg-gray-50 rounded-xl overflow-hidden flex items-center justify-center border border-gray-100">
                    {previewListing.images && previewListing.images[0] ? (
                      <img
                        src={previewListing.images[0]}
                        alt={previewListing.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Package className="w-16 h-16 text-gray-300" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-semibold text-gray-900 text-sm">{previewListing.title}</h3>
                    <div className="text-xl font-bold text-gray-900">{previewListing.price}</div>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full font-bold text-[10px]">
                        Free Delivery
                      </span>
                      <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full text-[10px]">
                        Cash on Delivery
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* Shopify Mockup */
                <div className="p-4 bg-white border border-gray-200 rounded-xl grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div className="w-full h-64 bg-gray-50 rounded-xl overflow-hidden flex items-center justify-center p-4 border border-gray-100">
                    {previewListing.images && previewListing.images[0] ? (
                      <img
                        src={previewListing.images[0]}
                        alt={previewListing.title}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Package className="w-16 h-16 text-gray-300" />
                    )}
                  </div>
                  <div className="space-y-3">
                    <span className="text-gray-400 uppercase tracking-widest text-[10px]">
                      {previewListing.attributes?.vendor || 'FlowSeller Store'}
                    </span>
                    <h3 className="text-lg font-semibold text-gray-900">{previewListing.title}</h3>
                    <div className="text-2xl font-light text-gray-900">{previewListing.price}</div>
                    <button
                      type="button"
                      className="w-full py-2.5 bg-black text-white rounded-lg font-semibold text-xs"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPreviewListing(null)}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          Confirmation Modal Before Publishing or Updating Live Listing
      ========================================================================= */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs transition-opacity"
            onClick={() => setConfirmAction(null)}
          />
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    confirmAction.type === 'delete'
                      ? 'bg-rose-100 text-rose-600'
                      : 'bg-indigo-100 text-indigo-600'
                  }`}
                >
                  {confirmAction.type === 'delete' ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <UploadCloud className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    {confirmAction.type === 'publish'
                      ? `Publish to ${confirmAction.listing.marketplace}`
                      : confirmAction.type === 'update'
                      ? `Update Live ${confirmAction.listing.marketplace} Listing`
                      : 'Delete Marketplace Listing'}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {confirmAction.type === 'delete'
                      ? 'This will remove the listing record from FlowSeller.'
                      : `Are you sure you want to push this listing data to ${confirmAction.listing.marketplace}?`}
                  </p>
                </div>
              </div>

              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs space-y-1">
                <div className="font-semibold text-gray-900">{confirmAction.listing.title}</div>
                <div className="text-gray-500 font-mono text-[11px]">
                  SKU: {confirmAction.listing.sku} • Price: {confirmAction.listing.price}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg border border-gray-200 cursor-pointer"
                >
                  Cancel
                </button>

                {confirmAction.type === 'delete' ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteListing(confirmAction.listing)}
                    disabled={isActionLoading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer shadow-xs"
                  >
                    Confirm Delete
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleExecutePublish(confirmAction.listing)}
                    disabled={isActionLoading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    {isActionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {confirmAction.type === 'publish' ? 'Confirm & Publish' : 'Confirm & Update'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
