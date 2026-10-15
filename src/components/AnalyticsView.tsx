import React, { useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  ShoppingCart,
  RotateCcw,
  IndianRupee,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  Percent,
  Package
} from 'lucide-react';
import {
  AnalyticsTimeframe,
  PlatformAnalyticsItem,
  ProductPerformanceItem
} from '../types';

interface AnalyticsViewProps {
  onNavigateToProfit?: () => void;
}

interface TimeframeData {
  totalRevenue: string;
  revenueChange: string;
  totalOrders: number;
  ordersChange: string;
  returnRate: string;
  avgOrderValue: string;
  chartData: { label: string; amount: number; formatted: string }[];
  platformPerformance: PlatformAnalyticsItem[];
  productPerformance: ProductPerformanceItem[];
}

const analyticsByTimeframe: Record<AnalyticsTimeframe, TimeframeData> = {
  '7 Days': {
    totalRevenue: '₹48,500',
    revenueChange: '+12.4%',
    totalOrders: 126,
    ordersChange: '+8.2%',
    returnRate: '6.3%',
    avgOrderValue: '₹384.92',
    chartData: [
      { label: 'Mon', amount: 5200, formatted: '₹5,200' },
      { label: 'Tue', amount: 6400, formatted: '₹6,400' },
      { label: 'Wed', amount: 4800, formatted: '₹4,800' },
      { label: 'Thu', amount: 7200, formatted: '₹7,200' },
      { label: 'Fri', amount: 8100, formatted: '₹8,100' },
      { label: 'Sat', amount: 9300, formatted: '₹9,300' },
      { label: 'Sun', amount: 7500, formatted: '₹7,500' },
    ],
    platformPerformance: [
      {
        platform: 'Amazon',
        orders: 52,
        revenue: 21450,
        revenueFormatted: '₹21,450',
        returns: 3,
        aov: '₹412.50',
      },
      {
        platform: 'Flipkart',
        orders: 41,
        revenue: 15200,
        revenueFormatted: '₹15,200',
        returns: 2,
        aov: '₹370.73',
      },
      {
        platform: 'Meesho',
        orders: 22,
        revenue: 7150,
        revenueFormatted: '₹7,150',
        returns: 2,
        aov: '₹325.00',
      },
      {
        platform: 'Shopify',
        orders: 11,
        revenue: 4700,
        revenueFormatted: '₹4,700',
        returns: 1,
        aov: '₹427.27',
      },
    ],
    productPerformance: [
      {
        id: '1',
        product: 'ProBass Wireless Earbuds ANC',
        unitsSold: 68,
        revenue: '₹18,360',
        returns: 2,
        estimatedProfit: '₹5,400',
      },
      {
        id: '2',
        product: 'Ergonomic Optical Mouse (Dual Mode)',
        unitsSold: 44,
        revenue: '₹9,680',
        returns: 1,
        estimatedProfit: '₹2,800',
      },
      {
        id: '3',
        product: 'Braided Fast Charging Type-C Cable (2m)',
        unitsSold: 35,
        revenue: '₹4,900',
        returns: 1,
        estimatedProfit: '₹1,950',
      },
      {
        id: '4',
        product: 'Aluminum Foldable Laptop Stand',
        unitsSold: 21,
        revenue: '₹8,400',
        returns: 1,
        estimatedProfit: '₹2,100',
      },
      {
        id: '5',
        product: '7-in-1 Aluminum USB-C Hub',
        unitsSold: 15,
        revenue: '₹7,160',
        returns: 0,
        estimatedProfit: '₹1,850',
      },
    ],
  },
  '30 Days': {
    totalRevenue: '₹2,18,400',
    revenueChange: '+18.6%',
    totalOrders: 548,
    ordersChange: '+14.2%',
    returnRate: '5.8%',
    avgOrderValue: '₹398.54',
    chartData: [
      { label: 'Week 1', amount: 48200, formatted: '₹48,200' },
      { label: 'Week 2', amount: 54600, formatted: '₹54,600' },
      { label: 'Week 3', amount: 51800, formatted: '₹51,800' },
      { label: 'Week 4', amount: 63800, formatted: '₹63,800' },
    ],
    platformPerformance: [
      {
        platform: 'Amazon',
        orders: 228,
        revenue: 96500,
        revenueFormatted: '₹96,500',
        returns: 14,
        aov: '₹423.25',
      },
      {
        platform: 'Flipkart',
        orders: 174,
        revenue: 68400,
        revenueFormatted: '₹68,400',
        returns: 10,
        aov: '₹393.10',
      },
      {
        platform: 'Meesho',
        orders: 98,
        revenue: 32700,
        revenueFormatted: '₹32,700',
        returns: 6,
        aov: '₹333.67',
      },
      {
        platform: 'Shopify',
        orders: 48,
        revenue: 20800,
        revenueFormatted: '₹20,800',
        returns: 2,
        aov: '₹433.33',
      },
    ],
    productPerformance: [
      {
        id: '1',
        product: 'ProBass Wireless Earbuds ANC',
        unitsSold: 284,
        revenue: '₹76,680',
        returns: 9,
        estimatedProfit: '₹22,500',
      },
      {
        id: '2',
        product: 'Ergonomic Optical Mouse (Dual Mode)',
        unitsSold: 182,
        revenue: '₹40,040',
        returns: 6,
        estimatedProfit: '₹11,600',
      },
      {
        id: '3',
        product: 'Braided Fast Charging Type-C Cable (2m)',
        unitsSold: 156,
        revenue: '₹21,840',
        returns: 4,
        estimatedProfit: '₹8,700',
      },
      {
        id: '4',
        product: 'Aluminum Foldable Laptop Stand',
        unitsSold: 94,
        revenue: '₹37,600',
        returns: 3,
        estimatedProfit: '₹9,400',
      },
      {
        id: '5',
        product: '7-in-1 Aluminum USB-C Hub',
        unitsSold: 68,
        revenue: '₹32,640',
        returns: 1,
        estimatedProfit: '₹8,400',
      },
    ],
  },
  '90 Days': {
    totalRevenue: '₹6,84,000',
    revenueChange: '+24.1%',
    totalOrders: 1690,
    ordersChange: '+19.5%',
    returnRate: '5.2%',
    avgOrderValue: '₹404.73',
    chartData: [
      { label: 'Month 1', amount: 205000, formatted: '₹2,05,000' },
      { label: 'Month 2', amount: 228000, formatted: '₹2,28,000' },
      { label: 'Month 3', amount: 251000, formatted: '₹2,51,000' },
    ],
    platformPerformance: [
      {
        platform: 'Amazon',
        orders: 720,
        revenue: 308000,
        revenueFormatted: '₹3,08,000',
        returns: 38,
        aov: '₹427.78',
      },
      {
        platform: 'Flipkart',
        orders: 535,
        revenue: 212500,
        revenueFormatted: '₹2,12,500',
        returns: 28,
        aov: '₹397.20',
      },
      {
        platform: 'Meesho',
        orders: 295,
        revenue: 99500,
        revenueFormatted: '₹99,500',
        returns: 16,
        aov: '₹337.29',
      },
      {
        platform: 'Shopify',
        orders: 140,
        revenue: 64000,
        revenueFormatted: '₹64,000',
        returns: 6,
        aov: '₹457.14',
      },
    ],
    productPerformance: [
      {
        id: '1',
        product: 'ProBass Wireless Earbuds ANC',
        unitsSold: 860,
        revenue: '₹2,32,200',
        returns: 26,
        estimatedProfit: '₹68,000',
      },
      {
        id: '2',
        product: 'Ergonomic Optical Mouse (Dual Mode)',
        unitsSold: 540,
        revenue: '₹1,18,800',
        returns: 16,
        estimatedProfit: '₹34,500',
      },
      {
        id: '3',
        product: 'Braided Fast Charging Type-C Cable (2m)',
        unitsSold: 490,
        revenue: '₹68,600',
        returns: 12,
        estimatedProfit: '₹27,300',
      },
      {
        id: '4',
        product: 'Aluminum Foldable Laptop Stand',
        unitsSold: 280,
        revenue: '₹1,12,000',
        returns: 8,
        estimatedProfit: '₹28,000',
      },
      {
        id: '5',
        product: '7-in-1 Aluminum USB-C Hub',
        unitsSold: 210,
        revenue: '₹1,00,800',
        returns: 4,
        estimatedProfit: '₹26,000',
      },
    ],
  },
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ onNavigateToProfit }) => {
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('7 Days');
  const [hoveredPoint, setHoveredPoint] = useState<{
    label: string;
    amount: number;
    formatted: string;
  } | null>(null);

  const currentData = analyticsByTimeframe[timeframe];
  const maxAmount = Math.max(...currentData.chartData.map((d) => d.amount)) * 1.15;

  const getPlatformBadge = (platform: PlatformAnalyticsItem['platform']) => {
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

  return (
    <div className="space-y-6">
      {/* Top Header & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Analytics
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Cross-marketplace revenue trends, order volume, and channel profitability.
          </p>
        </div>

        {/* Date Filter Tabs */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 p-1 rounded-xl shadow-xs self-start sm:self-auto">
          {(['7 Days', '30 Days', '90 Days'] as AnalyticsTimeframe[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setTimeframe(tf);
                setHoveredPoint(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                timeframe === tf
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Overview Cards: 2-col on phone, 4-col on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Sales Overview Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Sales Overview
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {currentData.totalRevenue}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-medium">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{currentData.revenueChange} vs previous {timeframe}</span>
            </div>
          </div>
        </div>

        {/* Orders Overview Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Orders Overview
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {currentData.totalOrders}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-medium">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{currentData.ordersChange} growth</span>
            </div>
          </div>
        </div>

        {/* Average Order Value (AOV) */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Average Order Value
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {currentData.avgOrderValue}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Basket size across 4 channels
            </div>
          </div>
        </div>

        {/* Return Rate */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Return Rate
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-100">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {currentData.returnRate}
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600 font-medium">
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>Low return incidence</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sales Chart: Revenue Over Time */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-2">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Revenue Over Time</h2>
            <p className="text-xs text-gray-500">
              Showing total channel revenue for {timeframe}
            </p>
          </div>
          <div className="text-xs text-gray-600 font-medium">
            {hoveredPoint ? (
              <span className="text-indigo-600 font-bold">
                {hoveredPoint.label}: {hoveredPoint.formatted}
              </span>
            ) : (
              <span className="text-gray-500">Period Total: {currentData.totalRevenue}</span>
            )}
          </div>
        </div>

        {/* Simple Bar Chart */}
        <div className="mt-6">
          <div className="h-52 flex items-end justify-between gap-3 sm:gap-6 pt-4 pb-2 border-b border-gray-200">
            {currentData.chartData.map((d) => {
              const heightPercent = Math.max(12, Math.round((d.amount / maxAmount) * 100));
              const isHovered = hoveredPoint?.label === d.label;

              return (
                <div
                  key={d.label}
                  className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                  onMouseEnter={() => setHoveredPoint(d)}
                  onMouseLeave={() => setHoveredPoint(null)}
                >
                  {/* Amount label */}
                  <div
                    className={`text-[11px] font-semibold mb-1.5 transition-colors whitespace-nowrap ${
                      isHovered ? 'text-indigo-600 scale-105' : 'text-gray-500'
                    }`}
                  >
                    {d.formatted}
                  </div>

                  {/* Chart Bar */}
                  <div className="w-full max-w-[56px] bg-gray-100 rounded-t-md h-full flex items-end">
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t-md transition-colors ${
                        isHovered ? 'bg-indigo-600' : 'bg-indigo-500 hover:bg-indigo-600'
                      }`}
                    />
                  </div>

                  {/* X-axis Label */}
                  <span
                    className={`mt-2 text-xs font-medium transition-colors ${
                      isHovered ? 'text-indigo-600 font-semibold' : 'text-gray-600'
                    }`}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-gray-400 mt-2 px-1">
            <span>Aggregated Gross Sales</span>
            <span className="text-indigo-600 font-medium">4 Channels Combined</span>
          </div>
        </div>
      </div>

      {/* Grid: Platform Table + Product Performance Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Platform Performance Table */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Platform Performance</h2>
              <p className="text-xs text-gray-500">Breakdown by selling channel ({timeframe})</p>
            </div>
            <span className="text-xs text-gray-500">4 Marketplaces</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 font-medium">
                  <th className="py-2.5 pr-3">Platform</th>
                  <th className="py-2.5 px-2 text-right">Orders</th>
                  <th className="py-2.5 px-2 text-right">Revenue</th>
                  <th className="py-2.5 px-2 text-right">Returns</th>
                  <th className="py-2.5 pl-2 text-right">Average Order Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800">
                {currentData.platformPerformance.map((row) => (
                  <tr key={row.platform} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 pr-3 font-medium">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getPlatformBadge(
                          row.platform
                        )}`}
                      >
                        {row.platform}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right font-medium">{row.orders}</td>
                    <td className="py-3 px-2 text-right font-semibold text-gray-900">
                      {row.revenueFormatted}
                    </td>
                    <td className="py-3 px-2 text-right text-gray-600">{row.returns}</td>
                    <td className="py-3 pl-2 text-right font-medium text-gray-900">{row.aov}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Product Performance Table */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Product Performance</h2>
              <p className="text-xs text-gray-500">Top 5 revenue generating items ({timeframe})</p>
            </div>
            {onNavigateToProfit && (
              <button
                type="button"
                onClick={onNavigateToProfit}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
              >
                Profit Calculator &rarr;
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 font-medium">
                  <th className="py-2.5 pr-2">Product</th>
                  <th className="py-2.5 px-2 text-right">Units Sold</th>
                  <th className="py-2.5 px-2 text-right">Revenue</th>
                  <th className="py-2.5 px-2 text-right">Returns</th>
                  <th className="py-2.5 pl-2 text-right">Estimated Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-800">
                {currentData.productPerformance.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 pr-2 font-medium text-gray-900 max-w-[150px] truncate" title={row.product}>
                      {row.product}
                    </td>
                    <td className="py-3 px-2 text-right font-medium">{row.unitsSold}</td>
                    <td className="py-3 px-2 text-right font-semibold text-gray-900">
                      {row.revenue}
                    </td>
                    <td className="py-3 px-2 text-right text-gray-600">{row.returns}</td>
                    <td className="py-3 pl-2 text-right font-bold text-emerald-600">
                      {row.estimatedProfit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
