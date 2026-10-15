import React, { useState, useEffect } from 'react';
import {
  Search,
  ShoppingCart,
  Clock,
  Truck,
  CheckCircle2,
  RotateCcw,
  X,
  ExternalLink,
  PackageCheck,
  User,
  Calendar,
  Building2,
  Tag
} from 'lucide-react';
import { OrderItem, OrderStatus, MarketplaceType } from '../types';
import { initialOrders } from '../data/mockData';
import { fetchOrdersApi } from '../services/api';

interface OrdersViewProps {
  globalSearchQuery?: string;
  onSearchChange?: (query: string) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  globalSearchQuery = '',
  onSearchChange,
}) => {
  const [orders, setOrders] = useState<OrderItem[]>(initialOrders);
  const [selectedMarketplace, setSelectedMarketplace] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>(globalSearchQuery);
  const [activeOrder, setActiveOrder] = useState<OrderItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Sync search state when Header query changes
  useEffect(() => {
    setSearchQuery(globalSearchQuery);
  }, [globalSearchQuery]);

  // Load orders from REST API
  useEffect(() => {
    let isMounted = true;
    async function loadOrders() {
      setIsLoading(true);
      try {
        const data = await fetchOrdersApi();
        if (isMounted && data && data.length > 0) {
          setOrders(data);
        }
      } catch (err) {
        // Silently preserve state if network error occurs
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadOrders();
    return () => { isMounted = false; };
  }, []);

  // Compute counts for summary cards
  const totalOrdersCount = orders.length;
  const pendingCount = orders.filter((o) => o.status === 'Pending' || o.status === 'Processing').length;
  const shippedCount = orders.filter((o) => o.status === 'Shipped').length;
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
  const returnedCount = orders.filter((o) => o.status === 'Returned').length;

  // Filter orders based on marketplace, status, and search query
  const filteredOrders = orders.filter((order) => {
    const matchesMarketplace =
      selectedMarketplace === 'All' || order.marketplace === selectedMarketplace;
    const matchesStatus =
      selectedStatus === 'All' ||
      order.status === selectedStatus ||
      (selectedStatus === 'Pending' && order.status === 'Processing');
    const effectiveQuery = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !effectiveQuery ||
      order.orderId.toLowerCase().includes(effectiveQuery) ||
      order.product.toLowerCase().includes(effectiveQuery) ||
      order.customer.toLowerCase().includes(effectiveQuery) ||
      order.marketplace.toLowerCase().includes(effectiveQuery);

    return matchesMarketplace && matchesStatus && matchesSearch;
  });

  const getPlatformBadge = (platform: MarketplaceType) => {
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

  const getStatusBadge = (status: OrderStatus) => {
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
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-full">
            <Clock className="w-3 h-3 text-purple-600" />
            Processing
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
            <Clock className="w-3 h-3 text-amber-600" />
            Pending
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
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Orders
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Track and process orders across all connected marketplaces.
          </p>
        </div>
        <div className="text-xs text-gray-500 bg-white border border-gray-200 px-3 py-1.5 rounded-lg self-start sm:self-auto font-medium">
          Showing {filteredOrders.length} of {totalOrdersCount} orders
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* All Orders */}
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
              All Orders
            </span>
            <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-700 flex items-center justify-center">
              <ShoppingCart className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {totalOrdersCount}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">Total ingested</div>
          </div>
        </button>

        {/* Pending */}
        <button
          type="button"
          onClick={() => setSelectedStatus('Pending')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer ${
            selectedStatus === 'Pending'
              ? 'border-amber-500 ring-2 ring-amber-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Pending
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {pendingCount}
            </div>
            <div className="text-[11px] text-amber-600 font-medium mt-0.5">Awaiting dispatch</div>
          </div>
        </button>

        {/* Shipped */}
        <button
          type="button"
          onClick={() => setSelectedStatus('Shipped')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer ${
            selectedStatus === 'Shipped'
              ? 'border-blue-500 ring-2 ring-blue-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Shipped
            </span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100">
              <Truck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {shippedCount}
            </div>
            <div className="text-[11px] text-blue-600 font-medium mt-0.5">In transit</div>
          </div>
        </button>

        {/* Delivered */}
        <button
          type="button"
          onClick={() => setSelectedStatus('Delivered')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer ${
            selectedStatus === 'Delivered'
              ? 'border-emerald-500 ring-2 ring-emerald-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Delivered
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {deliveredCount}
            </div>
            <div className="text-[11px] text-emerald-600 font-medium mt-0.5">Fulfilled</div>
          </div>
        </button>

        {/* Returned */}
        <button
          type="button"
          onClick={() => setSelectedStatus('Returned')}
          className={`text-left bg-white border rounded-xl p-4 transition-all cursor-pointer col-span-2 sm:col-span-1 ${
            selectedStatus === 'Returned'
              ? 'border-rose-500 ring-2 ring-rose-100 shadow-xs'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Returned
            </span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-100">
              <RotateCcw className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {returnedCount}
            </div>
            <div className="text-[11px] text-rose-600 font-medium mt-0.5">Reverse pickups</div>
          </div>
        </button>
      </div>

      {/* Filters and Search Bar */}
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
              placeholder="Search by Order ID, Product, Customer..."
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

          {/* Quick reset filters button */}
          {(selectedMarketplace !== 'All' || selectedStatus !== 'All' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedMarketplace('All');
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

        {/* Filter Rows */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-gray-100 text-xs">
          {/* Marketplace Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-500 font-medium mr-1">Marketplace:</span>
            {['All', 'Amazon', 'Flipkart', 'Meesho', 'Shopify'].map((marketplace) => (
              <button
                key={marketplace}
                type="button"
                onClick={() => setSelectedMarketplace(marketplace)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  selectedMarketplace === marketplace
                    ? 'bg-gray-900 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {marketplace}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-500 font-medium mr-1">Status:</span>
            {['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Returned'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setSelectedStatus(status)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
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
              {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'} found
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

      {/* Orders Container: Desktop Table (md+) and Mobile Cards (phone) */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        {/* Desktop / Laptop PC Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4">Order ID</th>
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-3">Marketplace</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-3 text-right">Amount</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredOrders.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => setActiveOrder(order)}
                  className="hover:bg-indigo-50/40 transition-colors cursor-pointer group"
                >
                  {/* Order ID */}
                  <td className="py-3.5 px-4 font-mono font-bold text-gray-900 group-hover:text-indigo-600">
                    {order.orderId}
                  </td>

                  {/* Product */}
                  <td className="py-3.5 px-4 font-semibold text-gray-900 max-w-sm truncate" title={order.product}>
                    {order.product}
                  </td>

                  {/* Marketplace */}
                  <td className="py-3.5 px-3">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${getPlatformBadge(
                        order.marketplace
                      )}`}
                    >
                      {order.marketplace}
                    </span>
                  </td>

                  {/* Customer */}
                  <td className="py-3.5 px-4 text-gray-700">
                    <div className="font-semibold text-gray-900">{order.customer}</div>
                    {order.customerEmail && (
                      <div className="text-xs text-gray-500 truncate max-w-[150px]">
                        {order.customerEmail}
                      </div>
                    )}
                  </td>

                  {/* Amount */}
                  <td className="py-3.5 px-3 text-right font-bold text-gray-900 text-sm sm:text-base">
                    {order.amount}
                  </td>

                  {/* Date */}
                  <td className="py-3.5 px-4 text-xs sm:text-sm text-gray-600 whitespace-nowrap">
                    {order.date}
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    {getStatusBadge(order.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Phone Screen Card View (<md) */}
        <div className="md:hidden divide-y divide-gray-100">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              onClick={() => setActiveOrder(order)}
              className="p-4 hover:bg-gray-50 active:bg-indigo-50/50 transition-colors cursor-pointer space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-gray-900">
                    {order.orderId}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getPlatformBadge(
                      order.marketplace
                    )}`}
                  >
                    {order.marketplace}
                  </span>
                </div>
                <div>{getStatusBadge(order.status)}</div>
              </div>

              <div className="text-xs font-semibold text-gray-900 line-clamp-2 leading-relaxed">
                {order.product}
              </div>

              <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
                <div className="flex flex-col">
                  <span className="font-medium text-gray-800">{order.customer}</span>
                  <span className="text-[11px] text-gray-400">{order.date}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-gray-900 block">{order.amount}</span>
                  <span className="text-[10px] text-indigo-600 font-medium">View details &rarr;</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {filteredOrders.length === 0 && (
          <div className="p-10 text-center text-gray-500">
            <p className="text-base font-semibold text-gray-800">No orders found</p>
            <p className="text-sm text-gray-500 mt-1">
              No orders matched &ldquo;{searchQuery}&rdquo;. Try adjusting your search query, marketplace, or status filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedMarketplace('All');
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

      {/* Simple Order Details Modal / Panel */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setActiveOrder(null)}
          />

          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150">
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-gray-900">
                    {activeOrder.orderId}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getPlatformBadge(
                      activeOrder.marketplace
                    )}`}
                  >
                    {activeOrder.marketplace}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body: Required order details */}
              <div className="py-4 space-y-4 text-xs">
                {/* Product */}
                <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                  <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">
                    Product
                  </span>
                  <p className="text-sm font-semibold text-gray-900">
                    {activeOrder.product}
                  </p>
                  <div className="mt-1 text-gray-500 flex items-center gap-3">
                    <span>Quantity: {activeOrder.quantity || 1} unit</span>
                    <span>•</span>
                    <span className="font-semibold text-gray-900">Amount: {activeOrder.amount}</span>
                  </div>
                </div>

                {/* Grid details */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Customer */}
                  <div className="p-3 border border-gray-200 rounded-lg">
                    <span className="text-[11px] text-gray-500 font-medium block mb-0.5">
                      Customer
                    </span>
                    <p className="font-semibold text-gray-900">{activeOrder.customer}</p>
                    <p className="text-gray-500 text-[11px] truncate">{activeOrder.customerEmail}</p>
                  </div>

                  {/* Order Date */}
                  <div className="p-3 border border-gray-200 rounded-lg">
                    <span className="text-[11px] text-gray-500 font-medium block mb-0.5">
                      Order Date
                    </span>
                    <p className="font-semibold text-gray-900">{activeOrder.date}</p>
                  </div>

                  {/* Marketplace */}
                  <div className="p-3 border border-gray-200 rounded-lg">
                    <span className="text-[11px] text-gray-500 font-medium block mb-0.5">
                      Marketplace
                    </span>
                    <p className="font-semibold text-gray-900">{activeOrder.marketplace}</p>
                    <p className="text-[11px] text-emerald-600">Channel Verified</p>
                  </div>

                  {/* Shipping Status */}
                  <div className="p-3 border border-gray-200 rounded-lg">
                    <span className="text-[11px] text-gray-500 font-medium block mb-0.5">
                      Shipping Status
                    </span>
                    <div className="mt-1">{getStatusBadge(activeOrder.status)}</div>
                  </div>
                </div>

                {/* Additional logistics preview */}
                <div className="p-3 border border-gray-200 rounded-lg space-y-1">
                  <span className="text-[11px] text-gray-500 font-medium block">
                    Shipping Details
                  </span>
                  <p className="text-gray-700">{activeOrder.shippingAddress}</p>
                  <div className="pt-1.5 flex items-center justify-between text-[11px] text-gray-500 border-t border-gray-100 mt-1.5">
                    <span>Carrier: {activeOrder.shippingCarrier}</span>
                    <span className="font-mono">Tracking: {activeOrder.trackingNumber}</span>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
