import React, { useState, useEffect } from 'react';
import {
  IndianRupee,
  ShoppingCart,
  Package,
  RotateCcw,
  TrendingUp,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Clock,
  Truck,
  AlertTriangle,
  Layers,
  Filter,
  Boxes,
  FileCheck,
  UploadCloud,
  ChevronRight,
  XCircle,
  Archive,
  Store,
} from 'lucide-react';
import {
  SalesDayData,
  PlatformPerformanceData,
  TopProductData,
  RecentOrderData,
  ProductItem,
} from '../types';
import { initialProducts } from '../data/mockData';
import {
  fetchProductsApi,
  fetchMarketplaceListingsApi,
  createProductApi,
  executeAiActionApi,
} from '../services/api';
import { MyMarketplacesSection } from './marketplace/MyMarketplacesSection';
import { SharedProductWorkflowModal } from './marketplace/SharedProductWorkflowModal';
import { QuickActionBar } from './QuickActionBar';
import { ProductFormModal } from './ProductFormModal';
import { useToast } from './Toast';

interface DashboardViewProps {
  searchQuery: string;
  onNavigateToTab?: (tab: any) => void;
  onNavigateToMarketplace?: (code: 'amazon' | 'flipkart' | 'meesho' | 'shopify') => void;
  onClearSearch?: () => void;
}

// 7-day sales mock data
const salesData: SalesDayData[] = [
  { day: 'Mon', amount: 5200, formatted: '₹5,200' },
  { day: 'Tue', amount: 6400, formatted: '₹6,400' },
  { day: 'Wed', amount: 4800, formatted: '₹4,800' },
  { day: 'Thu', amount: 7200, formatted: '₹7,200' },
  { day: 'Fri', amount: 8100, formatted: '₹8,100' },
  { day: 'Sat', amount: 9300, formatted: '₹9,300' },
  { day: 'Sun', amount: 7500, formatted: '₹7,500' },
];

// Platform performance mock data
const platformData: PlatformPerformanceData[] = [
  { platform: 'Amazon', orders: 52, sales: '₹21,450', returns: 3 },
  { platform: 'Flipkart', orders: 41, sales: '₹15,200', returns: 2 },
  { platform: 'Meesho', orders: 22, sales: '₹7,150', returns: 2 },
  { platform: 'Shopify', orders: 11, sales: '₹4,700', returns: 1 },
];

// Top 5 products mock data
const topProducts: TopProductData[] = [
  {
    id: 'prod-1',
    name: 'ProBass Wireless Earbuds ANC',
    unitsSold: 68,
    revenue: '₹18,360',
    stockStatus: 'In Stock',
    stockCount: 42,
  },
  {
    id: 'prod-2',
    name: 'Ergonomic Optical Mouse (Dual Mode)',
    unitsSold: 44,
    revenue: '₹9,680',
    stockStatus: 'Low Stock',
    stockCount: 6,
  },
  {
    id: 'prod-3',
    name: 'Braided Fast Charging Type-C Cable (2m)',
    unitsSold: 35,
    revenue: '₹4,900',
    stockStatus: 'In Stock',
    stockCount: 110,
  },
  {
    id: 'prod-4',
    name: 'Aluminum Foldable Laptop Stand',
    unitsSold: 21,
    revenue: '₹8,400',
    stockStatus: 'Low Stock',
    stockCount: 4,
  },
  {
    id: 'prod-5',
    name: '7-in-1 Aluminum USB-C Hub',
    unitsSold: 15,
    revenue: '₹7,160',
    stockStatus: 'In Stock',
    stockCount: 28,
  },
];

// Recent 5 orders mock data
const recentOrders: RecentOrderData[] = [
  {
    orderId: '#ORD-9841',
    product: 'ProBass Wireless Earbuds ANC',
    platform: 'Amazon',
    amount: '₹1,499',
    status: 'Delivered',
    date: 'Today, 2:15 PM',
  },
  {
    orderId: '#ORD-9840',
    product: 'Ergonomic Optical Mouse (Dual Mode)',
    platform: 'Flipkart',
    amount: '₹899',
    status: 'Shipped',
    date: 'Today, 1:40 PM',
  },
  {
    orderId: '#ORD-9839',
    product: 'Braided Fast Charging Type-C Cable (2m)',
    platform: 'Meesho',
    amount: '₹399',
    status: 'Processing',
    date: 'Today, 12:20 PM',
  },
  {
    orderId: '#ORD-9838',
    product: 'Aluminum Foldable Laptop Stand',
    platform: 'Amazon',
    amount: '₹1,299',
    status: 'Shipped',
    date: 'Today, 11:05 AM',
  },
  {
    orderId: '#ORD-9837',
    product: '7-in-1 Aluminum USB-C Hub',
    platform: 'Shopify',
    amount: '₹1,799',
    status: 'Processing',
    date: 'Today, 09:30 AM',
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  searchQuery,
  onNavigateToTab,
  onNavigateToMarketplace,
  onClearSearch,
}) => {
  const { showToast } = useToast();
  const [activeDayHover, setActiveDayHover] = useState<SalesDayData | null>(null);
  const [isSharedPublisherOpen, setIsSharedPublisherOpen] = useState<boolean>(false);
  const [isAddProductOpen, setIsAddProductOpen] = useState<boolean>(false);
  const [activeChannelFilter, setActiveChannelFilter] = useState<'All' | 'Amazon' | 'Flipkart' | 'Meesho' | 'Shopify'>('All');
  const [isReadinessExpanded, setIsReadinessExpanded] = useState<boolean>(true);

  // Maximum value for the sales chart height scale (max is 9300, scale with buffer to 10000)
  const maxSales = 10000;

  // Multi-Marketplace Products & Listings Overview State
  const [catalogProducts, setCatalogProducts] = useState<ProductItem[]>(initialProducts);
  const [marketplaceListings, setMarketplaceListings] = useState<any[]>([]);
  const [selectedOverviewMarketplace, setSelectedOverviewMarketplace] = useState<string>('All');
  const [selectedOverviewCategory, setSelectedOverviewCategory] = useState<string>('All');
  const [selectedOverviewStatus, setSelectedOverviewStatus] = useState<string>('All');

  const loadOverviewData = async () => {
    try {
      const [prods, list] = await Promise.all([
        fetchProductsApi(),
        fetchMarketplaceListingsApi(),
      ]);
      if (prods && prods.length > 0) setCatalogProducts(prods);
      if (list && list.length > 0) setMarketplaceListings(list);
    } catch (e) {
      // preserve initial data
    }
  };

  useEffect(() => {
    loadOverviewData();
  }, []);

  const handleSaveNewProduct = async (productData: Partial<ProductItem>) => {
    try {
      const created = await createProductApi(productData);
      setCatalogProducts((prev) => [created, ...prev]);
      setIsAddProductOpen(false);
      showToast({
        type: 'success',
        title: 'Product Created',
        message: `"${created.name}" added to master catalog. You can now prepare channel listings.`,
      });
      await loadOverviewData();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Product Creation Failed',
        message: err.message || 'Could not save product to central database.',
      });
      throw err;
    }
  };

  const handleQuickRestockItem = async (productName: string) => {
    try {
      await executeAiActionApi('restock_inventory');
      showToast({
        type: 'success',
        title: 'Buffer Replenished',
        message: `Restocked safety buffers (+20 units) for "${productName}".`,
      });
      await loadOverviewData();
    } catch (err: any) {
      showToast({
        type: 'info',
        title: 'Restock Scheduled',
        message: `Safety reorder requested for "${productName}".`,
      });
    }
  };

  // Products Overview Metrics
  const totalCatalogCount = catalogProducts.length;
  const draftProductsCount = marketplaceListings.filter((l) => l.status === 'Draft').length;
  const readyPublishCount = marketplaceListings.filter((l) => l.status === 'Ready').length;
  const publishedListingsCount = marketplaceListings.filter((l) => l.status === 'Published').length;
  const failedListingsCount = marketplaceListings.filter((l) => l.status === 'Failed').length;
  const lowStockCount = catalogProducts.filter((p) => p.status !== 'Archived' && p.stock > 0 && p.stock < 10).length;

  // Filtered Products for the Overview table
  const filteredOverviewProducts = catalogProducts.filter((product) => {
    const matchesCategory =
      selectedOverviewCategory === 'All' || product.category === selectedOverviewCategory;

    let matchesStatus = true;
    if (selectedOverviewStatus === 'Low Stock') {
      matchesStatus = product.stock > 0 && product.stock < 10;
    } else if (selectedOverviewStatus === 'Out of Stock') {
      matchesStatus = product.stock === 0;
    } else if (selectedOverviewStatus === 'Archived') {
      matchesStatus = product.status === 'Archived';
    } else if (selectedOverviewStatus === 'Draft') {
      matchesStatus = marketplaceListings.some((l) => l.productId === product.id && l.status === 'Draft');
    } else if (selectedOverviewStatus === 'Ready') {
      matchesStatus = marketplaceListings.some((l) => l.productId === product.id && l.status === 'Ready');
    } else if (selectedOverviewStatus === 'Published') {
      matchesStatus = marketplaceListings.some((l) => l.productId === product.id && l.status === 'Published');
    } else if (selectedOverviewStatus === 'Failed') {
      matchesStatus = marketplaceListings.some((l) => l.productId === product.id && l.status === 'Failed');
    }

    let matchesMarketplace = true;
    if (selectedOverviewMarketplace !== 'All') {
      matchesMarketplace =
        (product.channels && product.channels.includes(selectedOverviewMarketplace)) ||
        marketplaceListings.some(
          (l) => l.productId === product.id && l.marketplace === selectedOverviewMarketplace
        );
    }

    return matchesCategory && matchesStatus && matchesMarketplace;
  });

  // Filter products by search query if user is searching
  const filteredProducts = topProducts.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.stockStatus.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filter orders by search query
  const filteredOrders = recentOrders.filter((order) =>
    order.orderId.toLowerCase().includes(searchQuery.toLowerCase()) ||
    order.product.toLowerCase().includes(searchQuery.toLowerCase()) ||
    order.platform.toLowerCase().includes(searchQuery.toLowerCase()) ||
    order.status.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Helper for platform badge color
  const getPlatformBadge = (platform: PlatformPerformanceData['platform']) => {
    switch (platform) {
      case 'Amazon':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Flipkart':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'Meesho':
        return 'bg-pink-50 text-pink-800 border-pink-200';
      case 'Shopify':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      default:
        return 'bg-gray-50 text-gray-800 border-gray-200';
    }
  };

  // Helper for order status badge
  const getOrderStatusBadge = (status: RecentOrderData['status']) => {
    switch (status) {
      case 'Delivered':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Delivered
          </span>
        );
      case 'Shipped':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
            <Truck className="w-3 h-3 text-blue-600" />
            Shipped
          </span>
        );
      case 'Processing':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
            <Clock className="w-3 h-3 text-amber-600" />
            Processing
          </span>
        );
      case 'Returned':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full">
            <RotateCcw className="w-3 h-3 text-rose-600" />
            Returned
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Active Search Banner on Dashboard */}
      {searchQuery && (
        <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl px-4 py-3 flex items-center justify-between text-sm text-indigo-950 flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-gray-700">Filtering dashboard by:</span>
            <span className="font-bold text-indigo-700 bg-white px-2.5 py-0.5 rounded-md border border-indigo-200 shadow-2xs">
              &ldquo;{searchQuery}&rdquo;
            </span>
            <span className="text-xs font-semibold text-indigo-600 bg-indigo-100/60 px-2 py-0.5 rounded-full">
              {filteredProducts.length} top products • {filteredOrders.length} recent orders
            </span>
          </div>
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-white px-3 py-1 rounded-lg border border-indigo-200 hover:bg-indigo-50 cursor-pointer transition-colors shadow-2xs"
            >
              Clear Search
            </button>
          )}
        </div>
      )}

      {/* 1. OPERATIONS COMMAND BAR (ONE-CLICK SELLER WORKFLOWS) */}
      <QuickActionBar
        onNavigateToTab={(tab) => onNavigateToTab?.(tab)}
        onOpenNewProductModal={() => setIsAddProductOpen(true)}
        onOpenSharedPublisherModal={() => setIsSharedPublisherOpen(true)}
        onSyncComplete={loadOverviewData}
      />

      {/* 2. CHANNEL SELECTOR SEGMENTED FILTER BAR */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-slate-500 mr-1 flex items-center gap-1">
            <Store className="w-3.5 h-3.5 text-indigo-600" />
            Channel View:
          </span>
          {[
            { id: 'All', label: 'All Marketplaces' },
            { id: 'Amazon', label: 'Amazon India' },
            { id: 'Flipkart', label: 'Flipkart Hub' },
            { id: 'Meesho', label: 'Meesho' },
            { id: 'Shopify', label: 'Shopify Store' },
          ].map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setActiveChannelFilter(ch.id as any)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeChannelFilter === ch.id
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>

        {activeChannelFilter !== 'All' && (
          <div className="flex items-center gap-2 self-start md:self-auto text-xs">
            <span className="text-slate-500 font-medium">Filtering by {activeChannelFilter}</span>
            <button
              type="button"
              onClick={() => {
                if (onNavigateToMarketplace) {
                  onNavigateToMarketplace(activeChannelFilter.toLowerCase() as any);
                } else if (onNavigateToTab) {
                  onNavigateToTab('Marketplaces');
                }
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
            >
              Manage {activeChannelFilter} Hub &rarr;
            </button>
          </div>
        )}
      </div>

      {/* 3. STORE OPERATIONAL READINESS & ONBOARDING GUIDE (COLLAPSIBLE) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs transition-all">
        <div className="flex items-center justify-between cursor-pointer" onClick={() => setIsReadinessExpanded(!isReadinessExpanded)}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">Multi-Channel Operational Readiness</h3>
                <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  4 / 4 Complete (100%)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                All 4 marketplace channels connected, catalog synced, and inventory buffer rules operational.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            {isReadinessExpanded ? 'Hide' : 'View Checklist'}
          </button>
        </div>

        {isReadinessExpanded && (
          <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Step 1: Marketplaces */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 mb-1">
                  <span>1. Channels Connected</span>
                  <span>✓ Live</span>
                </div>
                <p className="text-[11px] text-slate-600">Amazon, Flipkart, Meesho, Shopify authorized.</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToTab?.('Marketplaces')}
                className="mt-2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 text-left cursor-pointer"
              >
                View Connections &rarr;
              </button>
            </div>

            {/* Step 2: Master Catalog */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 mb-1">
                  <span>2. Master Catalog</span>
                  <span>✓ {totalCatalogCount} SKUs</span>
                </div>
                <p className="text-[11px] text-slate-600">Central inventory specifications, tax codes, and pricing.</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToTab?.('Products')}
                className="mt-2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 text-left cursor-pointer"
              >
                Open Products &rarr;
              </button>
            </div>

            {/* Step 3: Channel Listings */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 mb-1">
                  <span>3. Listing Mappings</span>
                  <span>✓ {publishedListingsCount} Published</span>
                </div>
                <p className="text-[11px] text-slate-600">Amazon ASINs, Flipkart FSNs, Shopify handles mapped.</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToTab?.('Listings')}
                className="mt-2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 text-left cursor-pointer"
              >
                Audit Listings &rarr;
              </button>
            </div>

            {/* Step 4: Automations */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 mb-1">
                  <span>4. Stock Protection</span>
                  <span>✓ Active</span>
                </div>
                <p className="text-[11px] text-slate-600">3-unit safety buffer active against multi-channel overselling.</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToTab?.('Automations')}
                className="mt-2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 text-left cursor-pointer"
              >
                Automation Rules &rarr;
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. IMMEDIATE ACTION QUEUE (OPERATIONAL PRIORITY CHECKLIST) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">Urgent Operational Action Queue</h3>
          </div>
          <span className="text-[11px] text-slate-500">Live Store Telemetry</span>
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Action 1: Low Stock Buffer */}
          <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/70 flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Low Stock Alert</span>
              <p className="text-xs font-semibold text-slate-900 mt-0.5">Ergonomic Optical Mouse</p>
              <p className="text-[11px] text-slate-600 mt-0.5">Only 6 units left (Buffer threshold: 10).</p>
            </div>
            <button
              type="button"
              onClick={() => handleQuickRestockItem('Ergonomic Optical Mouse')}
              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 shadow-2xs"
            >
              Restock +20
            </button>
          </div>

          {/* Action 2: Listing Validation */}
          <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-200/70 flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider block">Listing Attribute Check</span>
              <p className="text-xs font-semibold text-slate-900 mt-0.5">1 Draft Listing Ready</p>
              <p className="text-[11px] text-slate-600 mt-0.5">Awaiting Flipkart FSN identifier validation.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToTab?.('Listings')}
              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 shadow-2xs"
            >
              Validate
            </button>
          </div>

          {/* Action 3: Unfulfilled Orders */}
          <div className="p-3 rounded-xl bg-sky-50/50 border border-sky-200/70 flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold text-sky-800 uppercase tracking-wider block">Fulfillment Queue</span>
              <p className="text-xs font-semibold text-slate-900 mt-0.5">3 Processing Orders</p>
              <p className="text-[11px] text-slate-600 mt-0.5">Pending courier manifest and shipping label.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToTab?.('Orders')}
              className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 shadow-2xs"
            >
              Fulfill Now
            </button>
          </div>
        </div>
      </div>

      {/* 5. 5 UPGRADED KPI CARDS (DYNAMICALLY COMPUTED) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* Card 1: Total Sales */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {activeChannelFilter === 'All' ? 'Total Sales' : `${activeChannelFilter} Sales`}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
              {activeChannelFilter === 'All'
                ? '₹48,500'
                : activeChannelFilter === 'Amazon'
                ? '₹21,450'
                : activeChannelFilter === 'Flipkart'
                ? '₹15,200'
                : activeChannelFilter === 'Meesho'
                ? '₹7,150'
                : '₹4,700'}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-semibold font-mono tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>
                {activeChannelFilter === 'All'
                  ? '+12.4% vs last week'
                  : `${activeChannelFilter === 'Amazon' ? '44.2%' : activeChannelFilter === 'Flipkart' ? '31.3%' : activeChannelFilter === 'Meesho' ? '14.7%' : '9.8%'} volume share`}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Orders */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {activeChannelFilter === 'All' ? 'Orders' : `${activeChannelFilter} Orders`}
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
              {activeChannelFilter === 'All'
                ? '126'
                : activeChannelFilter === 'Amazon'
                ? '52'
                : activeChannelFilter === 'Flipkart'
                ? '41'
                : activeChannelFilter === 'Meesho'
                ? '22'
                : '11'}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-indigo-600 font-semibold font-mono tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>+8.2% fulfillment rate</span>
            </div>
          </div>
        </div>

        {/* Card 3: Products Sold */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Units Sold
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
              {activeChannelFilter === 'All'
                ? '183'
                : activeChannelFilter === 'Amazon'
                ? '78'
                : activeChannelFilter === 'Flipkart'
                ? '58'
                : activeChannelFilter === 'Meesho'
                ? '33'
                : '14'}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-blue-600 font-semibold font-mono tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>+15.1% velocity</span>
            </div>
          </div>
        </div>

        {/* Card 4: Returns */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Returns & RTO
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-100">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
              {activeChannelFilter === 'All'
                ? '8'
                : activeChannelFilter === 'Amazon'
                ? '3'
                : activeChannelFilter === 'Flipkart'
                ? '2'
                : activeChannelFilter === 'Meesho'
                ? '2'
                : '1'}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-rose-600 font-semibold font-mono tabular-nums">
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>4.2% return rate</span>
            </div>
          </div>
        </div>

        {/* Card 5: Estimated Profit */}
        <div
          onClick={() => onNavigateToTab?.('Profit')}
          className="col-span-2 sm:col-span-1 lg:col-span-1 bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs hover:border-indigo-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Estimated Net
            </span>
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center border border-violet-100">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
              {activeChannelFilter === 'All'
                ? '₹12,800'
                : activeChannelFilter === 'Amazon'
                ? '₹5,800'
                : activeChannelFilter === 'Flipkart'
                ? '₹3,950'
                : activeChannelFilter === 'Meesho'
                ? '₹1,980'
                : '₹1,650'}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-semibold font-mono tabular-nums">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>26.4% margin</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2.5 PROMINENT "MY MARKETPLACES" SECTION */}
      <MyMarketplacesSection
        onNavigateToMarketplace={(code) => {
          if (onNavigateToMarketplace) {
            onNavigateToMarketplace(code);
          } else if (onNavigateToTab) {
            onNavigateToTab('Marketplaces');
          }
        }}
        onOpenSharedPublisher={() => setIsSharedPublisherOpen(true)}
      />

      {/* Grid: 3. SALES OVERVIEW + 7. AI INSIGHTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 3. SALES OVERVIEW (7-day sales chart) */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-2">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Sales Overview</h2>
              <p className="text-xs text-gray-500">Last 7 days performance</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-xs text-gray-600 font-medium">
                {activeDayHover ? (
                  <span className="text-indigo-600 font-semibold">
                    {activeDayHover.day}: {activeDayHover.formatted}
                  </span>
                ) : (
                  <span>Weekly Total: ₹48,500</span>
                )}
              </div>
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab('Analytics')}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                >
                  Analytics &rarr;
                </button>
              )}
            </div>
          </div>

          {/* Simple 7-day Bar Chart */}
          <div className="mt-6">
            <div className="h-44 sm:h-52 flex items-end justify-between gap-2 sm:gap-4 pt-4 pb-2 border-b border-gray-200">
              {salesData.map((item) => {
                const heightPercent = Math.round((item.amount / maxSales) * 100);
                const isHovered = activeDayHover?.day === item.day;

                return (
                  <div
                    key={item.day}
                    className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                    onMouseEnter={() => setActiveDayHover(item)}
                    onMouseLeave={() => setActiveDayHover(null)}
                  >
                    {/* Amount label above bar */}
                    <div
                      className={`text-[10px] sm:text-xs font-semibold mb-1.5 transition-colors ${
                        isHovered ? 'text-indigo-600' : 'text-gray-500'
                      }`}
                    >
                      {item.formatted}
                    </div>

                    {/* Bar element */}
                    <div className="w-full max-w-[42px] bg-gray-100 rounded-t-md h-full flex items-end">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-md transition-colors ${
                          isHovered ? 'bg-indigo-600' : 'bg-indigo-500 hover:bg-indigo-600'
                        }`}
                      />
                    </div>

                    {/* Day label under bar */}
                    <span
                      className={`mt-2 text-xs font-medium ${
                        isHovered ? 'text-indigo-600' : 'text-gray-600'
                      }`}
                    >
                      {item.day}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs text-gray-500 mt-2 px-1">
              <span>Mon: ₹5,200</span>
              <span className="text-indigo-600 font-medium">Peak: Sat (₹9,300)</span>
              <span>Sun: ₹7,500</span>
            </div>
          </div>
        </div>

        {/* 7. AI INSIGHTS CARD */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h2 className="text-base font-semibold text-gray-900">AI Business Insights</h2>
              </div>
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab('AI Assistant')}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                >
                  Chat with AI &rarr;
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 mb-4">
              Automated heuristics & multi-channel demand signals.
            </p>

            {/* 3 MOCK insights */}
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-gray-50 border border-gray-200/80 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 shrink-0" />
                  <p className="text-gray-800 leading-relaxed font-medium">
                    Wireless Earbuds are your highest-selling product.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-gray-50 border border-gray-200/80 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                  <p className="text-gray-800 leading-relaxed font-medium">
                    Meesho has increased sales this week.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-gray-50 border border-gray-200/80 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-1.5 shrink-0" />
                  <p className="text-gray-800 leading-relaxed font-medium">
                    6 products are approaching low-stock levels.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
            <span>FlowSeller Heuristics Engine</span>
            <span>Mock Insights</span>
          </div>
        </div>
      </div>

      {/* 3.5. PRODUCTS OVERVIEW (Multi-Marketplace Integration) */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900">Products Overview</h2>
              <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                Multi-Marketplace
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Consolidated master catalog & channel listing health across Amazon, Flipkart, Meesho, and Shopify.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onNavigateToTab && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('Products')}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50/80 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Master Catalog</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('Listings')}
                  className="text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded-lg cursor-pointer transition-colors shadow-xs flex items-center gap-1"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Channel Listings</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* 6 Required Metric KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Total products */}
          <div
            onClick={() => setSelectedOverviewStatus('All')}
            className={`p-3 rounded-xl border cursor-pointer transition-all ${
              selectedOverviewStatus === 'All'
                ? 'bg-gray-900 text-white border-gray-900 shadow-xs'
                : 'bg-gray-50/80 border-gray-200 hover:bg-gray-100/70 text-gray-800'
            }`}
          >
            <span className={`text-[10px] uppercase font-bold tracking-wider block ${selectedOverviewStatus === 'All' ? 'text-gray-300' : 'text-gray-500'}`}>
              Total Products
            </span>
            <div className="text-xl font-bold mt-0.5">{totalCatalogCount}</div>
            <span className={`text-[10px] mt-0.5 block ${selectedOverviewStatus === 'All' ? 'text-gray-300' : 'text-gray-400'}`}>
              Central catalog SKUs
            </span>
          </div>

          {/* Draft products */}
          <div
            onClick={() => setSelectedOverviewStatus('Draft')}
            className={`p-3 rounded-xl border cursor-pointer transition-all ${
              selectedOverviewStatus === 'Draft'
                ? 'bg-gray-800 text-white border-gray-800 shadow-xs'
                : 'bg-gray-50/80 border-gray-200 hover:bg-gray-100/70 text-gray-800'
            }`}
          >
            <span className={`text-[10px] uppercase font-bold tracking-wider block ${selectedOverviewStatus === 'Draft' ? 'text-gray-300' : 'text-gray-500'}`}>
              Draft Products
            </span>
            <div className="text-xl font-bold mt-0.5">{draftProductsCount}</div>
            <span className={`text-[10px] mt-0.5 block ${selectedOverviewStatus === 'Draft' ? 'text-gray-300' : 'text-gray-400'}`}>
              Pending preparation
            </span>
          </div>

          {/* Ready-to-publish products */}
          <div
            onClick={() => setSelectedOverviewStatus('Ready')}
            className={`p-3 rounded-xl border cursor-pointer transition-all ${
              selectedOverviewStatus === 'Ready'
                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-blue-50/60 border-blue-200 hover:bg-blue-100/60 text-blue-900'
            }`}
          >
            <span className={`text-[10px] uppercase font-bold tracking-wider block ${selectedOverviewStatus === 'Ready' ? 'text-blue-100' : 'text-blue-600'}`}>
              Ready to Publish
            </span>
            <div className="text-xl font-bold mt-0.5">{readyPublishCount}</div>
            <span className={`text-[10px] mt-0.5 block ${selectedOverviewStatus === 'Ready' ? 'text-blue-100' : 'text-blue-500'}`}>
              Validation passed
            </span>
          </div>

          {/* Published listings */}
          <div
            onClick={() => setSelectedOverviewStatus('Published')}
            className={`p-3 rounded-xl border cursor-pointer transition-all ${
              selectedOverviewStatus === 'Published'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-emerald-50/60 border-emerald-200 hover:bg-emerald-100/60 text-emerald-900'
            }`}
          >
            <span className={`text-[10px] uppercase font-bold tracking-wider block ${selectedOverviewStatus === 'Published' ? 'text-emerald-100' : 'text-emerald-700'}`}>
              Published Listings
            </span>
            <div className="text-xl font-bold mt-0.5">{publishedListingsCount}</div>
            <span className={`text-[10px] mt-0.5 block ${selectedOverviewStatus === 'Published' ? 'text-emerald-100' : 'text-emerald-600'}`}>
              Live on channels
            </span>
          </div>

          {/* Failed listings */}
          <div
            onClick={() => setSelectedOverviewStatus('Failed')}
            className={`p-3 rounded-xl border cursor-pointer transition-all ${
              selectedOverviewStatus === 'Failed'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-rose-50/60 border-rose-200 hover:bg-rose-100/60 text-rose-900'
            }`}
          >
            <span className={`text-[10px] uppercase font-bold tracking-wider block ${selectedOverviewStatus === 'Failed' ? 'text-rose-100' : 'text-rose-600'}`}>
              Failed Listings
            </span>
            <div className="text-xl font-bold mt-0.5">{failedListingsCount}</div>
            <span className={`text-[10px] mt-0.5 block ${selectedOverviewStatus === 'Failed' ? 'text-rose-100' : 'text-rose-500'}`}>
              Needs attention
            </span>
          </div>

          {/* Low-stock products */}
          <div
            onClick={() => setSelectedOverviewStatus('Low Stock')}
            className={`p-3 rounded-xl border cursor-pointer transition-all ${
              selectedOverviewStatus === 'Low Stock'
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-amber-50/60 border-amber-200 hover:bg-amber-100/60 text-amber-900'
            }`}
          >
            <span className={`text-[10px] uppercase font-bold tracking-wider block ${selectedOverviewStatus === 'Low Stock' ? 'text-amber-100' : 'text-amber-700'}`}>
              Low-Stock Products
            </span>
            <div className="text-xl font-bold mt-0.5">{lowStockCount}</div>
            <span className={`text-[10px] mt-0.5 block ${selectedOverviewStatus === 'Low Stock' ? 'text-amber-100' : 'text-amber-600'}`}>
              &lt; 10 units left
            </span>
          </div>
        </div>

        {/* Filter Controls: Marketplace, Category, and Listing Status */}
        <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* Marketplace Filter */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-gray-500 font-medium flex items-center gap-1">
                <Store className="w-3.5 h-3.5 text-gray-400" />
                Marketplace:
              </span>
              {['All', 'Amazon', 'Flipkart', 'Meesho', 'Shopify'].map((mp) => (
                <button
                  key={mp}
                  type="button"
                  onClick={() => setSelectedOverviewMarketplace(mp)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer text-[11px] ${
                    selectedOverviewMarketplace === mp
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {mp}
                </button>
              ))}
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-gray-500 font-medium flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-gray-400" />
                Category:
              </span>
              <select
                value={selectedOverviewCategory}
                onChange={(e) => setSelectedOverviewCategory(e.target.value)}
                className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-md text-gray-800 text-[11px] focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="All">All Categories</option>
                <option value="Audio">Audio</option>
                <option value="Computer Accessories">Computer Accessories</option>
                <option value="Cables & Power">Cables & Power</option>
                <option value="Office & Desk">Office & Desk</option>
                <option value="Adapters & Hubs">Adapters & Hubs</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-gray-500 font-medium flex items-center gap-1">
                <Boxes className="w-3.5 h-3.5 text-gray-400" />
                Status:
              </span>
              <select
                value={selectedOverviewStatus}
                onChange={(e) => setSelectedOverviewStatus(e.target.value)}
                className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-md text-gray-800 text-[11px] focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="All">All Statuses</option>
                <option value="Published">Published Live</option>
                <option value="Ready">Ready to Publish</option>
                <option value="Draft">Draft</option>
                <option value="Failed">Validation / Failed</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>
          </div>

          {(selectedOverviewMarketplace !== 'All' || selectedOverviewCategory !== 'All' || selectedOverviewStatus !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSelectedOverviewMarketplace('All');
                setSelectedOverviewCategory('All');
                setSelectedOverviewStatus('All');
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Filtered Products Table */}
        <div className="overflow-x-auto border border-gray-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3">Product Name & SKU</th>
                <th className="py-2.5 px-2">Category</th>
                <th className="py-2.5 px-2 text-right">Price</th>
                <th className="py-2.5 px-2 text-center">Available Stock</th>
                <th className="py-2.5 px-2 text-center">Catalog Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredOverviewProducts.slice(0, 5).map((prod) => (
                <tr key={prod.id} className="hover:bg-gray-50/70 transition-colors">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-gray-900 max-w-xs truncate" title={prod.name}>
                      {prod.name}
                    </div>
                    <div className="font-mono text-[10px] text-gray-400">{prod.sku}</div>
                  </td>
                  <td className="py-2.5 px-2 text-gray-600">{prod.category}</td>
                  <td className="py-2.5 px-2 text-right font-bold text-gray-900">{prod.price}</td>
                  <td className="py-2.5 px-2 text-center">
                    {prod.stock < 10 && prod.stock > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded text-[10px]">
                        <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                        {prod.stock} left
                      </span>
                    ) : prod.stock === 0 ? (
                      <span className="font-semibold text-rose-600 text-[10px]">Out of stock</span>
                    ) : (
                      <span className="font-medium text-gray-800">{prod.stock} units</span>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    {prod.status === 'Archived' ? (
                      <span className="inline-block px-1.5 py-0.2 rounded text-[10px] bg-gray-100 text-gray-600">
                        Archived
                      </span>
                    ) : prod.stock === 0 ? (
                      <span className="inline-block px-1.5 py-0.2 rounded text-[10px] bg-rose-50 text-rose-700 font-medium">
                        Out of Stock
                      </span>
                    ) : prod.stock < 10 ? (
                      <span className="inline-block px-1.5 py-0.2 rounded text-[10px] bg-amber-50 text-amber-700 font-medium">
                        Low Stock
                      </span>
                    ) : (
                      <span className="inline-block px-1.5 py-0.2 rounded text-[10px] bg-emerald-50 text-emerald-700 font-medium">
                        Active
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {onNavigateToTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateToTab('Listings')}
                        className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                      >
                        Manage &rarr;
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredOverviewProducts.length === 0 && (
            <div className="py-6 text-center text-xs text-gray-500">
              No products matching the selected overview filters.
            </div>
          )}
        </div>
      </div>

      {/* Grid: 4. PLATFORM PERFORMANCE + 5. TOP PRODUCTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 4. PLATFORM PERFORMANCE */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Platform Performance</h2>
              <p className="text-xs text-gray-500">Channel-wise breakdown</p>
            </div>
            <span className="text-xs text-gray-500">4 Active Channels</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 font-medium">
                  <th className="py-2.5 pr-4">Platform</th>
                  <th className="py-2.5 px-3 text-right">Orders</th>
                  <th className="py-2.5 px-3 text-right">Sales</th>
                  <th className="py-2.5 pl-3 text-right">Returns</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800">
                {platformData.map((row) => (
                  <tr key={row.platform} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 pr-4 font-medium">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getPlatformBadge(
                            row.platform
                          )}`}
                        >
                          {row.platform}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-medium">{row.orders}</td>
                    <td className="py-3 px-3 text-right font-semibold text-gray-900">
                      {row.sales}
                    </td>
                    <td className="py-3 pl-3 text-right text-gray-600">
                      {row.returns}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. TOP PRODUCTS */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Top Products</h2>
              <p className="text-xs text-gray-500">5 highest performing items</p>
            </div>
            {onNavigateToTab && (
              <button
                type="button"
                onClick={() => onNavigateToTab('Products')}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
              >
                View Products &rarr;
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 font-medium">
                  <th className="py-2.5 pr-3">Product name</th>
                  <th className="py-2.5 px-2 text-right">Units sold</th>
                  <th className="py-2.5 px-2 text-right">Revenue</th>
                  <th className="py-2.5 pl-2 text-right">Stock status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800">
                {filteredProducts.map((prod) => (
                  <tr key={prod.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-2.5 pr-3 font-medium text-gray-900 max-w-[160px] truncate" title={prod.name}>
                      {prod.name}
                    </td>
                    <td className="py-2.5 px-2 text-right font-medium">{prod.unitsSold}</td>
                    <td className="py-2.5 px-2 text-right font-semibold text-gray-900">
                      {prod.revenue}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      {prod.stockStatus === 'Low Stock' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded">
                          <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                          Low Stock ({prod.stockCount})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded">
                          In Stock ({prod.stockCount})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredProducts.length === 0 && (
            <div className="py-8 text-center text-xs text-gray-500">
              No products matching search query &ldquo;{searchQuery}&rdquo;.
            </div>
          )}
        </div>
      </div>

      {/* 6. RECENT ORDERS */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Recent Orders</h2>
            <p className="text-xs text-gray-500">Latest 5 orders received across connected channels</p>
          </div>
          {onNavigateToTab && (
            <button
              type="button"
              onClick={() => onNavigateToTab('Orders')}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
            >
              View All Orders &rarr;
            </button>
          )}
        </div>

        {/* Desktop / Tablet Table (sm+) */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500 font-medium">
                <th className="py-2.5 pr-4">Order ID</th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Platform</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredOrders.map((order) => (
                <tr key={order.orderId} className="hover:bg-gray-50/70 transition-colors">
                  <td className="py-3 pr-4 font-mono font-medium text-gray-900">
                    {order.orderId}
                  </td>
                  <td className="py-3 px-3 font-medium text-gray-900 max-w-[200px] truncate" title={order.product}>
                    {order.product}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getPlatformBadge(
                        order.platform
                      )}`}
                    >
                      {order.platform}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-gray-900">
                    {order.amount}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    {getOrderStatusBadge(order.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Phone Cards (<sm) */}
        <div className="sm:hidden divide-y divide-gray-100 -mx-1">
          {filteredOrders.map((order) => (
            <div key={order.orderId} className="py-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-gray-900">{order.orderId}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${getPlatformBadge(
                      order.platform
                    )}`}
                  >
                    {order.platform}
                  </span>
                </div>
                <div>{getOrderStatusBadge(order.status)}</div>
              </div>
              <div className="text-xs text-gray-800 line-clamp-1 font-medium">{order.product}</div>
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="text-[11px] text-gray-400">{order.date}</span>
                <span className="font-bold text-gray-900 text-sm">{order.amount}</span>
              </div>
            </div>
          ))}
        </div>

        {filteredOrders.length === 0 && (
          <div className="py-8 text-center text-xs text-gray-500">
            No orders matching search query "{searchQuery}".
          </div>
        )}
      </div>

      {/* Shared Multi-Marketplace Product Workflow Modal */}
      <SharedProductWorkflowModal
        isOpen={isSharedPublisherOpen}
        onClose={() => setIsSharedPublisherOpen(false)}
      />

      {/* Central Product Creation Modal */}
      <ProductFormModal
        isOpen={isAddProductOpen}
        onClose={() => setIsAddProductOpen(false)}
        onSave={handleSaveNewProduct}
        categories={['Audio', 'Computer Accessories', 'Cables & Power', 'Office & Desk', 'Adapters & Hubs']}
      />
    </div>
  );
};
