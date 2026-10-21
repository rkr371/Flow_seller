import React, { useState, useEffect } from 'react';
import {
  Search,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Package,
  Layers,
  Filter,
  X,
  Loader2,
  Plus,
} from 'lucide-react';
import { InventoryItem, StockStatusType } from '../types';
import { initialInventory } from '../data/mockData';
import { fetchInventoryApi, updateInventoryStockApi } from '../services/api';

interface InventoryViewProps {
  globalSearchQuery?: string;
  onSearchChange?: (query: string) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  globalSearchQuery = '',
  onSearchChange,
}) => {
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null);
  const [newStockValue, setNewStockValue] = useState<string>('');
  const [isUpdatingStock, setIsUpdatingStock] = useState<boolean>(false);
  const [items, setItems] = useState<InventoryItem[]>(() => {
    // Ensure the stock rule is strictly evaluated:
    // If stock is 0 -> Out of Stock
    // If stock is below 10 -> Low Stock
    // Otherwise -> In Stock
    return initialInventory.map((item) => {
      let computedStatus: StockStatusType = 'In Stock';
      if (item.available === 0) {
        computedStatus = 'Out of Stock';
      } else if (item.available < 10) {
        computedStatus = 'Low Stock';
      } else {
        computedStatus = 'In Stock';
      }
      return {
        ...item,
        status: computedStatus,
      };
    });
  });

  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>(globalSearchQuery);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Sync search state when Header query changes
  useEffect(() => {
    setSearchQuery(globalSearchQuery);
  }, [globalSearchQuery]);

  // Load inventory from REST API
  useEffect(() => {
    let isMounted = true;
    async function loadInventory() {
      setIsLoading(true);
      try {
        const data = await fetchInventoryApi();
        if (isMounted && data && data.length > 0) {
          setItems(data);
        }
      } catch (err) {
        // Silently preserve state if network error occurs
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadInventory();
    return () => { isMounted = false; };
  }, []);

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;
    const stockNum = parseInt(newStockValue, 10);
    if (isNaN(stockNum) || stockNum < 0) return;

    setIsUpdatingStock(true);
    try {
      await updateInventoryStockApi(adjustingItem.id, stockNum);
    } catch {}

    const newAvailable = Math.max(0, stockNum - (adjustingItem.reserved || 0));
    const newStatus: StockStatusType = stockNum <= 0 ? 'Out of Stock' : stockNum < 10 ? 'Low Stock' : 'In Stock';

    setItems((prev) =>
      prev.map((item) =>
        item.id === adjustingItem.id
          ? {
              ...item,
              totalStock: stockNum,
              available: newAvailable,
              status: newStatus,
            }
          : item
      )
    );
    setAdjustingItem(null);
    setIsUpdatingStock(false);
  };

  // Compute summary card statistics
  const totalProducts = items.length;
  const inStockCount = items.filter((item) => item.status === 'In Stock').length;
  const lowStockCount = items.filter((item) => item.status === 'Low Stock').length;
  const outOfStockCount = items.filter((item) => item.status === 'Out of Stock').length;

  // Filter items based on selectedStatus and searchQuery
  const filteredItems = items.filter((item) => {
    const matchesStatus =
      selectedStatus === 'All' || item.status === selectedStatus;
    const effectiveQuery = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !effectiveQuery ||
      item.sku.toLowerCase().includes(effectiveQuery) ||
      item.product.toLowerCase().includes(effectiveQuery) ||
      item.marketplace.toLowerCase().includes(effectiveQuery) ||
      (item.category && item.category.toLowerCase().includes(effectiveQuery));

    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: StockStatusType, available: number) => {
    switch (status) {
      case 'In Stock':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            In Stock
          </span>
        );
      case 'Low Stock':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            Low Stock ({available})
          </span>
        );
      case 'Out of Stock':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full">
            <XCircle className="w-3 h-3 text-rose-600" />
            Out of Stock
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Inventory
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Monitor real-time stock levels, available buffers, and reserved units across marketplaces.
          </p>
        </div>
        <div className="text-xs text-gray-500 bg-white border border-gray-200 px-3 py-1.5 rounded-lg self-start sm:self-auto font-medium">
          Showing {filteredItems.length} of {totalProducts} SKUs
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Total Products */}
        <button
          type="button"
          onClick={() => setSelectedStatus('All')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer ${
            selectedStatus === 'All'
              ? 'border-indigo-500 ring-2 ring-indigo-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Total Products
            </span>
            <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-700 flex items-center justify-center">
              <Boxes className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {totalProducts}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">Active catalog SKUs</div>
          </div>
        </button>

        {/* In Stock */}
        <button
          type="button"
          onClick={() => setSelectedStatus('In Stock')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer ${
            selectedStatus === 'In Stock'
              ? 'border-emerald-500 ring-2 ring-emerald-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              In Stock
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {inStockCount}
            </div>
            <div className="text-[11px] text-emerald-600 font-medium mt-0.5">Healthy inventory</div>
          </div>
        </button>

        {/* Low Stock */}
        <button
          type="button"
          onClick={() => setSelectedStatus('Low Stock')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer ${
            selectedStatus === 'Low Stock'
              ? 'border-amber-500 ring-2 ring-amber-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Low Stock
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {lowStockCount}
            </div>
            <div className="text-[11px] text-amber-600 font-medium mt-0.5">Below 10 units</div>
          </div>
        </button>

        {/* Out of Stock */}
        <button
          type="button"
          onClick={() => setSelectedStatus('Out of Stock')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer ${
            selectedStatus === 'Out of Stock'
              ? 'border-rose-500 ring-2 ring-rose-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Out of Stock
            </span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-100">
              <XCircle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {outOfStockCount}
            </div>
            <div className="text-[11px] text-rose-600 font-medium mt-0.5">Stock replenishment needed</div>
          </div>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Simple Search Field */}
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
              placeholder="Search by SKU, Product, or Marketplace..."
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

          {/* Reset Filters button */}
          {(selectedStatus !== 'All' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedStatus('All');
                setSearchQuery('');
                onSearchChange?.('');
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium self-end md:self-auto cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Status Filter Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-gray-100 text-xs">
          <span className="text-gray-500 font-medium mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            Status:
          </span>
          {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setSelectedStatus(status)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                selectedStatus === status
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {status}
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
              {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'} found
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

      {/* Inventory Container: Desktop Table (md+) and Mobile Cards (phone) */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        {/* Desktop / Laptop PC Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4">SKU</th>
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-3 text-right">Total Stock</th>
                <th className="py-3.5 px-3 text-right">Available</th>
                <th className="py-3.5 px-3 text-right">Reserved</th>
                <th className="py-3.5 px-4">Marketplace</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredItems.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-gray-50/70 transition-colors"
                >
                  {/* SKU */}
                  <td className="py-3.5 px-4 font-mono font-bold text-gray-900">
                    {item.sku}
                  </td>

                  {/* Product */}
                  <td className="py-3.5 px-4 font-semibold text-gray-900 max-w-sm truncate" title={item.product}>
                    <div>{item.product}</div>
                    {item.category && (
                      <span className="text-xs text-gray-500 font-normal">
                        {item.category}
                      </span>
                    )}
                  </td>

                  {/* Total Stock */}
                  <td className="py-3.5 px-3 text-right font-medium text-gray-900">
                    {item.totalStock}
                  </td>

                  {/* Available */}
                  <td className="py-3.5 px-3 text-right font-bold text-gray-900 text-sm sm:text-base">
                    <span
                      className={
                        item.available === 0
                          ? 'text-rose-600 font-bold'
                          : item.available < 10
                          ? 'text-amber-600 font-semibold'
                          : 'text-gray-900'
                      }
                    >
                      {item.available}
                    </span>
                  </td>

                  {/* Reserved */}
                  <td className="py-3.5 px-3 text-right text-gray-500 font-medium">
                    {item.reserved}
                  </td>

                  {/* Marketplace */}
                  <td className="py-3.5 px-4 text-gray-700">
                    <span className="bg-gray-100 border border-gray-200 px-2.5 py-1 rounded text-xs font-semibold text-gray-800">
                      {item.marketplace}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    {getStatusBadge(item.status, item.available)}
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustingItem(item);
                        setNewStockValue(String(item.totalStock));
                      }}
                      className="px-2.5 py-1 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Boxes className="w-3.5 h-3.5" />
                      <span>Adjust Stock</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Phone Screen Card View (<md) */}
        <div className="md:hidden divide-y divide-gray-100">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="p-4 hover:bg-gray-50 transition-colors space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-gray-900">
                  {item.sku}
                </span>
                <div>{getStatusBadge(item.status, item.available)}</div>
              </div>

              <div className="text-xs font-semibold text-gray-900 line-clamp-2 leading-relaxed">
                {item.product}
              </div>

              {/* Stock breakdown bar */}
              <div className="bg-gray-50 rounded-lg p-2.5 border border-gray-200 grid grid-cols-3 gap-2 text-center text-xs">
                <div>
                  <span className="text-[10px] text-gray-500 block">Total</span>
                  <span className="font-bold text-gray-900">{item.totalStock}</span>
                </div>
                <div className="border-x border-gray-200">
                  <span className="text-[10px] text-gray-500 block">Available</span>
                  <span
                    className={`font-bold ${
                      item.available === 0
                        ? 'text-rose-600'
                        : item.available < 10
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    {item.available}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-500 block">Reserved</span>
                  <span className="font-medium text-gray-600">{item.reserved}</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-500 pt-0.5">
                <span className="text-[11px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                  {item.marketplace}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAdjustingItem(item);
                    setNewStockValue(String(item.totalStock));
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-md inline-flex items-center gap-1 cursor-pointer"
                >
                  <Boxes className="w-3.5 h-3.5" />
                  <span>Adjust Stock</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {filteredItems.length === 0 && (
          <div className="p-10 text-center text-gray-500">
            <p className="text-base font-semibold text-gray-800">No inventory items found</p>
            <p className="text-sm text-gray-500 mt-1">
              No inventory records matched &ldquo;{searchQuery}&rdquo;. Try adjusting your search query or status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedStatus('All');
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

      {/* Adjust Inventory Stock Modal */}
      {adjustingItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setAdjustingItem(null)}
          />
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Boxes className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Adjust Inventory Stock</h3>
                    <p className="text-xs text-gray-500 font-mono">SKU: {adjustingItem.sku}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustingItem(null)}
                  className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-xs space-y-1">
                <div className="font-semibold text-gray-900">{adjustingItem.product}</div>
                <div className="text-gray-500">Marketplace: {adjustingItem.marketplace} • Reserved: {adjustingItem.reserved} units</div>
              </div>

              <form onSubmit={handleSaveStock} className="space-y-4">
                <div>
                  <label htmlFor="newStockInput" className="block text-xs font-semibold text-gray-700 mb-1">
                    Total Warehouse Stock Units <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="newStockInput"
                    type="number"
                    min="0"
                    required
                    value={newStockValue}
                    onChange={(e) => setNewStockValue(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>

                {/* Quick Increment Chips */}
                <div>
                  <span className="text-[11px] font-medium text-gray-500 block mb-1.5">Quick Adjust:</span>
                  <div className="flex items-center gap-2">
                    {[10, 25, 50, 100].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() => {
                          const current = parseInt(newStockValue, 10) || 0;
                          setNewStockValue(String(current + inc));
                        }}
                        className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md border border-indigo-200 cursor-pointer"
                      >
                        +{inc}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAdjustingItem(null)}
                    className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg border border-gray-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdatingStock}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    {isUpdatingStock ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Save New Stock</span>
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
