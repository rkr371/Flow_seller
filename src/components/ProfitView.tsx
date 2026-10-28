import React, { useState } from 'react';
import {
  TrendingUp,
  IndianRupee,
  Percent,
  Calculator,
  RotateCcw,
  Sparkles,
  HelpCircle,
  Package,
  Truck,
  Box,
  Tag,
  Receipt,
  ArrowRight
} from 'lucide-react';
import { ProfitCalculationInputs } from '../types';

interface PresetItem {
  name: string;
  marketplace: string;
  inputs: ProfitCalculationInputs;
}

const channelFeePresets: PresetItem[] = [
  {
    name: 'Amazon India FBA',
    marketplace: 'Amazon (15% Referral + FBA)',
    inputs: {
      sellingPrice: 1200,
      productCost: 450,
      platformFee: 180,
      shippingCost: 85,
      packagingCost: 25,
      discount: 0,
      otherCost: 15,
    },
  },
  {
    name: 'Flipkart Assured',
    marketplace: 'Flipkart (12% Commission + EKart)',
    inputs: {
      sellingPrice: 1000,
      productCost: 400,
      platformFee: 120,
      shippingCost: 70,
      packagingCost: 20,
      discount: 0,
      otherCost: 10,
    },
  },
  {
    name: 'Meesho (0% Comm)',
    marketplace: 'Meesho (0% Marketplace Fee)',
    inputs: {
      sellingPrice: 499,
      productCost: 180,
      platformFee: 0,
      shippingCost: 55,
      packagingCost: 15,
      discount: 0,
      otherCost: 5,
    },
  },
  {
    name: 'Shopify Direct',
    marketplace: 'Shopify (2% Gateway Fee)',
    inputs: {
      sellingPrice: 1500,
      productCost: 550,
      platformFee: 30,
      shippingCost: 85,
      packagingCost: 25,
      discount: 0,
      otherCost: 15,
    },
  },
];

export const ProfitView: React.FC = () => {
  // Standard multi-channel unit economics baseline
  const [inputs, setInputs] = useState<ProfitCalculationInputs>({
    sellingPrice: 1000,
    productCost: 400,
    platformFee: 120,
    shippingCost: 70,
    packagingCost: 20,
    discount: 0,
    otherCost: 10,
  });

  const handleInputChange = (field: keyof ProfitCalculationInputs, val: string) => {
    const numericValue = val === '' ? 0 : parseFloat(val) || 0;
    setInputs((prev) => ({
      ...prev,
      [field]: numericValue,
    }));
  };

  const handlePresetSelect = (preset: PresetItem) => {
    setInputs(preset.inputs);
  };

  const handleReset = () => {
    setInputs({
      sellingPrice: 0,
      productCost: 0,
      platformFee: 0,
      shippingCost: 0,
      packagingCost: 0,
      discount: 0,
      otherCost: 0,
    });
  };

  // Calculations:
  // Total Cost = Product Cost + Platform Fee + Shipping Cost + Packaging Cost + Discount + Other Cost
  const totalCost =
    inputs.productCost +
    inputs.platformFee +
    inputs.shippingCost +
    inputs.packagingCost +
    inputs.discount +
    inputs.otherCost;

  // Estimated Profit = Selling Price - Total Cost
  const estimatedProfit = inputs.sellingPrice - totalCost;

  // Profit Margin = Estimated Profit / Selling Price × 100
  const profitMargin =
    inputs.sellingPrice > 0
      ? (estimatedProfit / inputs.sellingPrice) * 100
      : 0;

  const isProfitable = estimatedProfit > 0;
  const isBreakEven = estimatedProfit === 0;

  // Cost breakdown percentages for visual bar
  const productCostPct = inputs.sellingPrice > 0 ? (inputs.productCost / inputs.sellingPrice) * 100 : 0;
  const platformFeePct = inputs.sellingPrice > 0 ? (inputs.platformFee / inputs.sellingPrice) * 100 : 0;
  const shippingPct = inputs.sellingPrice > 0 ? (inputs.shippingCost / inputs.sellingPrice) * 100 : 0;
  const packagingPct = inputs.sellingPrice > 0 ? (inputs.packagingCost / inputs.sellingPrice) * 100 : 0;
  const discountPct = inputs.sellingPrice > 0 ? (inputs.discount / inputs.sellingPrice) * 100 : 0;
  const otherPct = inputs.sellingPrice > 0 ? (inputs.otherCost / inputs.sellingPrice) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Profit Calculator
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Accurately calculate net seller profit and margins factoring in platform commissions, courier costs, and packaging.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors self-start sm:self-auto cursor-pointer shadow-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Inputs</span>
        </button>
      </div>

      {/* Preset Quick Loader Buttons */}
      <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <span>Channel Fee Benchmarks:</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {channelFeePresets.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => handlePresetSelect(preset)}
              className="text-xs px-2.5 py-1 rounded-md bg-gray-50 border border-gray-200 text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 font-medium transition-colors cursor-pointer"
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Result Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Cost Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Total Cost
            </span>
            <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-700 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              ₹{totalCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Sum of COGS, fees, logistics & packaging
            </p>
          </div>
        </div>

        {/* Estimated Profit Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Estimated Profit
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                isProfitable
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                  : isBreakEven
                  ? 'bg-gray-100 text-gray-700 border-gray-200'
                  : 'bg-rose-50 text-rose-700 border-rose-100'
              }`}
            >
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div
              className={`text-2xl font-bold tracking-tight ${
                isProfitable
                  ? 'text-emerald-600'
                  : isBreakEven
                  ? 'text-gray-900'
                  : 'text-rose-600'
              }`}
            >
              {estimatedProfit >= 0 ? '' : '-'}₹
              {Math.abs(estimatedProfit).toLocaleString('en-IN', {
                maximumFractionDigits: 2,
              })}
            </div>
            <p
              className={`text-xs mt-1 font-medium ${
                isProfitable
                  ? 'text-emerald-600'
                  : isBreakEven
                  ? 'text-gray-500'
                  : 'text-rose-600'
              }`}
            >
              {isProfitable
                ? 'Profitable sale per unit'
                : isBreakEven
                ? 'Break-even'
                : 'Loss per unit! Review pricing'}
            </p>
          </div>
        </div>

        {/* Profit Margin Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Profit Margin
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                isProfitable
                  ? 'bg-violet-50 text-violet-700 border-violet-100'
                  : 'bg-gray-100 text-gray-700 border-gray-200'
              }`}
            >
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div
              className={`text-2xl font-bold tracking-tight ${
                isProfitable
                  ? 'text-violet-700'
                  : isBreakEven
                  ? 'text-gray-900'
                  : 'text-rose-600'
              }`}
            >
              {profitMargin.toFixed(2)}%
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Estimated Profit / Selling Price × 100
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Inputs Form & Example Calculation Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Calculator Inputs (2 cols wide) */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Unit Economics Inputs</h2>
              <p className="text-xs text-gray-500">
                Modify values to recalculate net unit profit in real-time.
              </p>
            </div>
            <span className="text-xs text-indigo-600 font-medium">Real-Time Sync</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* 1. Selling Price */}
            <div>
              <label htmlFor="sellingPrice" className="block font-semibold text-gray-900 mb-1">
                Selling Price (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium">
                  ₹
                </span>
                <input
                  id="sellingPrice"
                  type="number"
                  min="0"
                  step="any"
                  value={inputs.sellingPrice === 0 ? '' : inputs.sellingPrice}
                  onChange={(e) => handleInputChange('sellingPrice', e.target.value)}
                  placeholder="1499"
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Final price listed on the marketplace
              </span>
            </div>

            {/* 2. Product Cost */}
            <div>
              <label htmlFor="productCost" className="block font-semibold text-gray-900 mb-1">
                Product Cost (COGS) (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium">
                  ₹
                </span>
                <input
                  id="productCost"
                  type="number"
                  min="0"
                  step="any"
                  value={inputs.productCost === 0 ? '' : inputs.productCost}
                  onChange={(e) => handleInputChange('productCost', e.target.value)}
                  placeholder="650"
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Manufacturing / Procurement cost per unit
              </span>
            </div>

            {/* 3. Platform Fee */}
            <div>
              <label htmlFor="platformFee" className="block font-semibold text-gray-900 mb-1">
                Platform Fee (₹)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium">
                  ₹
                </span>
                <input
                  id="platformFee"
                  type="number"
                  min="0"
                  step="any"
                  value={inputs.platformFee === 0 ? '' : inputs.platformFee}
                  onChange={(e) => handleInputChange('platformFee', e.target.value)}
                  placeholder="225"
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Marketplace referral fee, closing fee & GST
              </span>
            </div>

            {/* 4. Shipping Cost */}
            <div>
              <label htmlFor="shippingCost" className="block font-semibold text-gray-900 mb-1">
                Shipping Cost (₹)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium">
                  ₹
                </span>
                <input
                  id="shippingCost"
                  type="number"
                  min="0"
                  step="any"
                  value={inputs.shippingCost === 0 ? '' : inputs.shippingCost}
                  onChange={(e) => handleInputChange('shippingCost', e.target.value)}
                  placeholder="85"
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Forward courier & delivery partner charge
              </span>
            </div>

            {/* 5. Packaging Cost */}
            <div>
              <label htmlFor="packagingCost" className="block font-semibold text-gray-900 mb-1">
                Packaging Cost (₹)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium">
                  ₹
                </span>
                <input
                  id="packagingCost"
                  type="number"
                  min="0"
                  step="any"
                  value={inputs.packagingCost === 0 ? '' : inputs.packagingCost}
                  onChange={(e) => handleInputChange('packagingCost', e.target.value)}
                  placeholder="25"
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Box, bubble wrap, polybag, barcode tape
              </span>
            </div>

            {/* 6. Discount */}
            <div>
              <label htmlFor="discount" className="block font-semibold text-gray-900 mb-1">
                Discount (₹)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium">
                  ₹
                </span>
                <input
                  id="discount"
                  type="number"
                  min="0"
                  step="any"
                  value={inputs.discount === 0 ? '' : inputs.discount}
                  onChange={(e) => handleInputChange('discount', e.target.value)}
                  placeholder="100"
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Seller voucher, coupon, or deal promo deduction
              </span>
            </div>

            {/* 7. Other Cost */}
            <div className="sm:col-span-2">
              <label htmlFor="otherCost" className="block font-semibold text-gray-900 mb-1">
                Other Cost (₹)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-medium">
                  ₹
                </span>
                <input
                  id="otherCost"
                  type="number"
                  min="0"
                  step="any"
                  value={inputs.otherCost === 0 ? '' : inputs.otherCost}
                  onChange={(e) => handleInputChange('otherCost', e.target.value)}
                  placeholder="15"
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Advertising cost (ACOS allocation), damages buffer, handling
              </span>
            </div>
          </div>

          {/* Revenue Breakdown visual strip */}
          <div className="pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-gray-800">Visual Price Breakdown</span>
              <span className="text-gray-500">
                Total Cost: ₹{totalCost.toFixed(0)} ({inputs.sellingPrice > 0 ? ((totalCost / inputs.sellingPrice) * 100).toFixed(1) : 0}%)
              </span>
            </div>

            {/* Proportional color bar */}
            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden flex">
              <div
                style={{ width: `${Math.min(100, Math.max(0, productCostPct))}%` }}
                className="bg-blue-500 h-full"
                title={`Product Cost: ${productCostPct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${Math.min(100, Math.max(0, platformFeePct))}%` }}
                className="bg-amber-500 h-full"
                title={`Platform Fee: ${platformFeePct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${Math.min(100, Math.max(0, shippingPct))}%` }}
                className="bg-purple-500 h-full"
                title={`Shipping: ${shippingPct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${Math.min(100, Math.max(0, packagingPct))}%` }}
                className="bg-cyan-500 h-full"
                title={`Packaging: ${packagingPct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${Math.min(100, Math.max(0, discountPct))}%` }}
                className="bg-orange-500 h-full"
                title={`Discount: ${discountPct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${Math.min(100, Math.max(0, otherPct))}%` }}
                className="bg-gray-400 h-full"
                title={`Other: ${otherPct.toFixed(1)}%`}
              />
              {profitMargin > 0 && (
                <div
                  style={{ width: `${Math.min(100, profitMargin)}%` }}
                  className="bg-emerald-500 h-full"
                  title={`Net Profit: ${profitMargin.toFixed(1)}%`}
                />
              )}
            </div>

            <div className="flex items-center gap-3 flex-wrap mt-2 text-[10px] text-gray-500">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Product Cost</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Platform Fee</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500"></span> Shipping</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-cyan-500"></span> Packaging</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500"></span> Discount</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400"></span> Other</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Net Profit</span>
            </div>
          </div>
        </div>

        {/* Right Column: "Example Calculation" Card */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Calculator className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Example Calculation</h3>
                <p className="text-[11px] text-gray-500">Formulas & Step-by-Step</p>
              </div>
            </div>

            {/* Formula display */}
            <div className="space-y-3 text-xs">
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200 space-y-1">
                <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">
                  Formula 1: Total Cost
                </span>
                <p className="font-mono text-[11px] text-gray-800">
                  Product Cost + Fee + Shipping + Packaging + Discount + Other
                </p>
                <p className="text-indigo-600 font-semibold pt-1">
                  ₹{inputs.productCost} + ₹{inputs.platformFee} + ₹{inputs.shippingCost} + ₹{inputs.packagingCost} + ₹{inputs.discount} + ₹{inputs.otherCost} = <span className="font-bold">₹{totalCost}</span>
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200 space-y-1">
                <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">
                  Formula 2: Estimated Profit
                </span>
                <p className="font-mono text-[11px] text-gray-800">
                  Selling Price - Total Cost
                </p>
                <p className="text-indigo-600 font-semibold pt-1">
                  ₹{inputs.sellingPrice} - ₹{totalCost} = <span className={isProfitable ? 'font-bold text-emerald-600' : 'font-bold text-rose-600'}>₹{estimatedProfit.toFixed(2)}</span>
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200 space-y-1">
                <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">
                  Formula 3: Profit Margin
                </span>
                <p className="font-mono text-[11px] text-gray-800">
                  (Estimated Profit / Selling Price) × 100
                </p>
                <p className="text-indigo-600 font-semibold pt-1">
                  (₹{estimatedProfit.toFixed(0)} / ₹{inputs.sellingPrice || 1}) × 100 = <span className="font-bold text-violet-700">{profitMargin.toFixed(2)}%</span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
            <span>Utraj Seller Desk Margin Engine</span>
            <span className="text-emerald-600 font-medium">Dynamic Live Formula</span>
          </div>
        </div>
      </div>
    </div>
  );
};
