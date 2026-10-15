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
  Store
} from 'lucide-react';
import { ListingItem, ChannelListingStatus } from '../types';
import { initialListings } from '../data/mockData';

interface ListingsViewProps {
  globalSearchQuery?: string;
  onNavigateToProducts?: () => void;
  onSearchChange?: (query: string) => void;
}

export const ListingsView: React.FC<ListingsViewProps> = ({
  globalSearchQuery = '',
  onNavigateToProducts,
  onSearchChange,
}) => {
  const [listings, setListings] = useState<ListingItem[]>(initialListings);
  const [searchQuery, setSearchQuery] = useState<string>(globalSearchQuery);
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [selectedListing, setSelectedListing] = useState<ListingItem | null>(null);
  const [isCreateListingModalOpen, setIsCreateListingModalOpen] = useState<boolean>(false);

  // Sync search state when Header query changes
  useEffect(() => {
    setSearchQuery(globalSearchQuery);
  }, [globalSearchQuery]);

  // Form state for Create Listing modal (Simulated)
  const [newListingForm, setNewListingForm] = useState({
    productName: '',
    sku: '',
    price: '',
    availableStock: '25',
    category: 'Audio',
    amazon: true,
    flipkart: true,
    meesho: false,
    shopify: true,
  });

  const [simulationNotice, setSimulationNotice] = useState<string | null>(null);

  // Counts for summary metrics
  const totalListings = listings.length;
  const activeCount = listings.filter((l) => l.overallStatus === 'Active').length;

  // Filter listings
  const filteredListings = listings.filter((item) => {
    const effectiveQuery = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !effectiveQuery ||
      item.productName.toLowerCase().includes(effectiveQuery) ||
      item.sku.toLowerCase().includes(effectiveQuery) ||
      item.category.toLowerCase().includes(effectiveQuery);

    let matchesChannel = true;
    if (channelFilter === 'Amazon') {
      matchesChannel = item.amazonStatus === 'Active';
    } else if (channelFilter === 'Flipkart') {
      matchesChannel = item.flipkartStatus === 'Active';
    } else if (channelFilter === 'Meesho') {
      matchesChannel = item.meeshoStatus === 'Active';
    } else if (channelFilter === 'Shopify') {
      matchesChannel = item.shopifyStatus === 'Active';
    }

    return matchesSearch && matchesChannel;
  });

  const getChannelBadge = (status: ChannelListingStatus) => {
    switch (status) {
      case 'Active':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Active
          </span>
        );
      case 'Inactive':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-md">
            <MinusCircle className="w-3 h-3 text-amber-600" />
            Inactive
          </span>
        );
      case 'Not Listed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-gray-100 text-gray-500 border border-gray-200 px-2 py-0.5 rounded-md">
            <XCircle className="w-3 h-3 text-gray-400" />
            Not Listed
          </span>
        );
    }
  };

  const getOverallStatusBadge = (status: ListingItem['overallStatus']) => {
    switch (status) {
      case 'Active':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            Active
          </span>
        );
      case 'Partially Listed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-0.5 rounded-full">
            Partially Listed
          </span>
        );
      case 'Inactive':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full">
            Inactive
          </span>
        );
      case 'Not Listed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-gray-100 text-gray-600 border border-gray-200 px-2.5 py-0.5 rounded-full">
            Not Listed
          </span>
        );
    }
  };

  const handleSimulateCreateListing = (e: React.FormEvent) => {
    e.preventDefault();

    if (!newListingForm.productName.trim() || !newListingForm.sku.trim()) {
      return;
    }

    const formattedPrice = newListingForm.price.startsWith('₹')
      ? newListingForm.price
      : `₹${newListingForm.price || '999'}`;

    const newListing: ListingItem = {
      id: `list-${Date.now()}`,
      productId: `prod-${Date.now()}`,
      productName: newListingForm.productName.trim(),
      sku: newListingForm.sku.trim().toUpperCase(),
      price: formattedPrice,
      availableStock: parseInt(newListingForm.availableStock, 10) || 15,
      category: newListingForm.category,
      amazonStatus: newListingForm.amazon ? 'Active' : 'Not Listed',
      flipkartStatus: newListingForm.flipkart ? 'Active' : 'Not Listed',
      meeshoStatus: newListingForm.meesho ? 'Active' : 'Not Listed',
      shopifyStatus: newListingForm.shopify ? 'Active' : 'Not Listed',
      overallStatus: 'Active',
    };

    setListings([newListing, ...listings]);
    setIsCreateListingModalOpen(false);
    setSimulationNotice(`Simulated listing published for "${newListing.productName}"!`);
    setTimeout(() => setSimulationNotice(null), 4000);

    setNewListingForm({
      productName: '',
      sku: '',
      price: '',
      availableStock: '25',
      category: 'Audio',
      amazon: true,
      flipkart: true,
      meesho: false,
      shopify: true,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Listings
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            View and manage multi-channel publication status across Amazon, Flipkart, Meesho, and Shopify.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {onNavigateToProducts && (
            <button
              type="button"
              onClick={onNavigateToProducts}
              className="text-xs text-indigo-600 hover:text-indigo-800 bg-white border border-gray-200 px-3 py-2 rounded-lg font-medium cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Master Catalog</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCreateListingModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Create Listing</span>
          </button>
        </div>
      </div>

      {/* Simulation toast notice */}
      {simulationNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 rounded-xl flex items-center justify-between animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{simulationNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSimulationNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Total Listings</span>
            <div className="text-xl font-bold text-gray-900">{totalListings} Items</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-emerald-600 font-medium">Active Channels</span>
            <div className="text-xl font-bold text-gray-900">4 / 4 Live</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
            <Store className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-indigo-600 font-medium">Synced Products</span>
            <div className="text-xl font-bold text-gray-900">{activeCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Sync Mode</span>
            <div className="text-sm font-semibold text-gray-800">Local Simulation</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700">
            <Share2 className="w-4 h-4" />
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
              placeholder="Search listings by product, SKU, or category..."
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
          {(channelFilter !== 'All' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setChannelFilter('All');
                setSearchQuery('');
                onSearchChange?.('');
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium self-end md:self-auto cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Channel Active Filters */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-gray-100 text-xs">
          <span className="text-gray-500 font-medium mr-1">Show Active on:</span>
          {['All', 'Amazon', 'Flipkart', 'Meesho', 'Shopify'].map((channel) => (
            <button
              key={channel}
              type="button"
              onClick={() => setChannelFilter(channel)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                channelFilter === channel
                  ? 'bg-gray-900 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {channel}
            </button>
          ))}
        </div>
      </div>

      {/* Active Search Banner */}
      {searchQuery && (
        <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl px-4 py-3 flex items-center justify-between text-sm text-indigo-950 flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-gray-700">Search results for:</span>
            <span className="font-bold text-indigo-700 bg-white px-2.5 py-0.5 rounded-md border border-indigo-200 shadow-2xs">
              &ldquo;{searchQuery}&rdquo;
            </span>
            <span className="text-xs font-semibold text-indigo-600 bg-indigo-100/60 px-2 py-0.5 rounded-full">
              {filteredListings.length} {filteredListings.length === 1 ? 'listing' : 'listings'} found
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onSearchChange?.('');
            }}
            className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-white px-3 py-1 rounded-lg border border-indigo-200 hover:bg-indigo-50 cursor-pointer transition-colors shadow-2xs"
          >
            Clear Search
          </button>
        </div>
      )}

      {/* Listings Container: Desktop Table (md+) and Mobile Cards (phone) */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        {/* Desktop / Laptop PC Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-3 text-center">Amazon</th>
                <th className="py-3.5 px-3 text-center">Flipkart</th>
                <th className="py-3.5 px-3 text-center">Meesho</th>
                <th className="py-3.5 px-3 text-center">Shopify</th>
                <th className="py-3.5 px-4 text-center">Listing Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredListings.map((listing) => (
                <tr
                  key={listing.id}
                  onClick={() => setSelectedListing(listing)}
                  className="hover:bg-indigo-50/40 transition-colors cursor-pointer group"
                >
                  {/* Product */}
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-gray-900 group-hover:text-indigo-600 max-w-sm truncate text-sm sm:text-base" title={listing.productName}>
                      {listing.productName}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-gray-600 flex-wrap">
                      <span className="font-mono bg-gray-100 text-gray-800 px-2 py-0.5 rounded border border-gray-200">{listing.sku}</span>
                      <span>•</span>
                      <span className="text-gray-900 font-bold">{listing.price}</span>
                      <span>•</span>
                      <span className="font-medium text-gray-600">Stock: {listing.availableStock}</span>
                    </div>
                  </td>

                  {/* Amazon */}
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    {getChannelBadge(listing.amazonStatus)}
                  </td>

                  {/* Flipkart */}
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    {getChannelBadge(listing.flipkartStatus)}
                  </td>

                  {/* Meesho */}
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    {getChannelBadge(listing.meeshoStatus)}
                  </td>

                  {/* Shopify */}
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    {getChannelBadge(listing.shopifyStatus)}
                  </td>

                  {/* Overall Listing Status */}
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    {getOverallStatusBadge(listing.overallStatus)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Phone Screen Card View (<md) */}
        <div className="md:hidden divide-y divide-gray-100">
          {filteredListings.map((listing) => (
            <div
              key={listing.id}
              onClick={() => setSelectedListing(listing)}
              className="p-4 hover:bg-gray-50 transition-colors cursor-pointer space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-gray-900 block">
                    {listing.sku}
                  </span>
                  <div className="text-xs font-semibold text-gray-900 line-clamp-2 mt-0.5">
                    {listing.productName}
                  </div>
                </div>
                <div>{getOverallStatusBadge(listing.overallStatus)}</div>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-600">
                <span className="font-bold text-gray-900 text-sm">{listing.price}</span>
                <span className="text-[11px] text-gray-500 font-medium">
                  Available: {listing.availableStock} units
                </span>
              </div>

              {/* Marketplace badges row */}
              <div className="grid grid-cols-4 gap-1 pt-2 border-t border-gray-100 text-[10px] text-center">
                <div className="bg-gray-50 rounded p-1 border border-gray-200/60">
                  <span className="text-gray-400 block text-[9px]">AMZ</span>
                  {getChannelBadge(listing.amazonStatus)}
                </div>
                <div className="bg-gray-50 rounded p-1 border border-gray-200/60">
                  <span className="text-gray-400 block text-[9px]">FK</span>
                  {getChannelBadge(listing.flipkartStatus)}
                </div>
                <div className="bg-gray-50 rounded p-1 border border-gray-200/60">
                  <span className="text-gray-400 block text-[9px]">MSH</span>
                  {getChannelBadge(listing.meeshoStatus)}
                </div>
                <div className="bg-gray-50 rounded p-1 border border-gray-200/60">
                  <span className="text-gray-400 block text-[9px]">SHOP</span>
                  {getChannelBadge(listing.shopifyStatus)}
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredListings.length === 0 && (
          <div className="p-10 text-center text-gray-500">
            <p className="text-base font-semibold text-gray-800">No listings found</p>
            <p className="text-sm text-gray-500 mt-1">
              No channel listings match &ldquo;{searchQuery}&rdquo;. Try adjusting your channel filter or search term.
            </p>
            <button
              type="button"
              onClick={() => {
                setChannelFilter('All');
                setSearchQuery('');
                onSearchChange?.('');
              }}
              className="mt-4 px-4 py-2 text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer transition-colors"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Product Details Panel / Modal */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedListing(null)}
          />

          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Listing Details</h2>
                    <p className="text-[11px] text-gray-500 font-mono">{selectedListing.sku}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedListing(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Product Details Content */}
              <div className="py-4 space-y-4 text-xs">
                {/* Product Name */}
                <div className="bg-gray-50 rounded-lg p-3.5 border border-gray-200">
                  <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">
                    Product Name
                  </span>
                  <p className="text-sm font-bold text-gray-900">{selectedListing.productName}</p>
                  <div className="mt-1 text-gray-500 text-[11px]">Category: {selectedListing.category}</div>
                </div>

                {/* SKU, Price, Available stock */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 border border-gray-200 rounded-lg bg-white">
                    <span className="text-[10px] text-gray-500 font-medium block mb-1 uppercase tracking-wider">
                      SKU
                    </span>
                    <p className="font-mono font-semibold text-gray-900">{selectedListing.sku}</p>
                  </div>

                  <div className="p-3 border border-gray-200 rounded-lg bg-white">
                    <span className="text-[10px] text-gray-500 font-medium block mb-1 uppercase tracking-wider">
                      Price
                    </span>
                    <p className="font-semibold text-gray-900">{selectedListing.price}</p>
                  </div>

                  <div className="p-3 border border-gray-200 rounded-lg bg-white">
                    <span className="text-[10px] text-gray-500 font-medium block mb-1 uppercase tracking-wider">
                      Available Stock
                    </span>
                    <p className="font-semibold text-gray-900">{selectedListing.availableStock} units</p>
                  </div>
                </div>

                {/* Connected Marketplaces Status */}
                <div className="border border-gray-200 rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-900">Connected Marketplaces</span>
                    <span className="text-[10px] text-gray-400">Channel Statuses</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200/70 flex items-center justify-between">
                      <span className="font-medium text-gray-800">Amazon</span>
                      {getChannelBadge(selectedListing.amazonStatus)}
                    </div>
                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200/70 flex items-center justify-between">
                      <span className="font-medium text-gray-800">Flipkart</span>
                      {getChannelBadge(selectedListing.flipkartStatus)}
                    </div>
                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200/70 flex items-center justify-between">
                      <span className="font-medium text-gray-800">Meesho</span>
                      {getChannelBadge(selectedListing.meeshoStatus)}
                    </div>
                    <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200/70 flex items-center justify-between">
                      <span className="font-medium text-gray-800">Shopify</span>
                      {getChannelBadge(selectedListing.shopifyStatus)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedListing(null)}
                  className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Listing (Simulated) Modal */}
      {isCreateListingModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsCreateListingModalOpen(false)}
          />

          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Create Multi-Channel Listing</h2>
                    <p className="text-[11px] text-gray-500">Local simulation mode</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateListingModalOpen(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSimulateCreateListing} className="py-4 space-y-3.5 text-xs">
                {/* Product Name */}
                <div>
                  <label htmlFor="productName" className="block font-medium text-gray-700 mb-1">
                    Product Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="productName"
                    type="text"
                    required
                    value={newListingForm.productName}
                    onChange={(e) =>
                      setNewListingForm((prev) => ({ ...prev, productName: e.target.value }))
                    }
                    placeholder="e.g. Ergonomic Gel Wrist Rest Keyboard Pad"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>

                {/* SKU and Price */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sku" className="block font-medium text-gray-700 mb-1">
                      SKU <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="sku"
                      type="text"
                      required
                      value={newListingForm.sku}
                      onChange={(e) =>
                        setNewListingForm((prev) => ({ ...prev, sku: e.target.value }))
                      }
                      placeholder="FS-WRS-PAD"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="price" className="block font-medium text-gray-700 mb-1">
                      Listing Price (₹)
                    </label>
                    <input
                      id="price"
                      type="text"
                      value={newListingForm.price}
                      onChange={(e) =>
                        setNewListingForm((prev) => ({ ...prev, price: e.target.value }))
                      }
                      placeholder="699"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Target Marketplaces */}
                <div>
                  <span className="block font-medium text-gray-700 mb-2">
                    Publish to Channels (Select targets)
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newListingForm.amazon}
                        onChange={(e) =>
                          setNewListingForm((prev) => ({ ...prev, amazon: e.target.checked }))
                        }
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="font-medium text-gray-800">Amazon India</span>
                    </label>

                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newListingForm.flipkart}
                        onChange={(e) =>
                          setNewListingForm((prev) => ({ ...prev, flipkart: e.target.checked }))
                        }
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="font-medium text-gray-800">Flipkart</span>
                    </label>

                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newListingForm.meesho}
                        onChange={(e) =>
                          setNewListingForm((prev) => ({ ...prev, meesho: e.target.checked }))
                        }
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="font-medium text-gray-800">Meesho</span>
                    </label>

                    <label className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newListingForm.shopify}
                        onChange={(e) =>
                          setNewListingForm((prev) => ({ ...prev, shopify: e.target.checked }))
                        }
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="font-medium text-gray-800">Shopify Store</span>
                    </label>
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsCreateListingModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200 cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs"
                  >
                    Publish Listing (Simulated)
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
