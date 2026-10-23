import React, { useState, useEffect } from 'react';
import {
  X,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Boxes,
  IndianRupee,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Check,
} from 'lucide-react';
import { ProductItem } from '../../types';
import {
  fetchProductsApi,
  bulkPrepareMarketplaceListingsApi,
  bulkPublishMarketplaceListingsApi,
} from '../../services/api';
import { MarketplaceBrandAsset } from './MarketplaceBrandAsset';

interface SharedProductWorkflowModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialProductId?: string;
  onSuccess?: () => void;
}

export const SharedProductWorkflowModal: React.FC<SharedProductWorkflowModalProps> = ({
  isOpen,
  onClose,
  initialProductId,
  onSuccess,
}) => {
  const [step, setStep] = useState<'select' | 'configure' | 'validate' | 'report'>('select');
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProductId || '');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Target marketplaces selected
  const [selectedMarketplaces, setSelectedMarketplaces] = useState<{
    amazon: boolean;
    flipkart: boolean;
    meesho: boolean;
    shopify: boolean;
  }>({
    amazon: true,
    flipkart: true,
    meesho: true,
    shopify: true,
  });

  // Custom per-marketplace pricing
  const [customPricing, setCustomPricing] = useState<Record<string, number>>({});
  const [preparedListings, setPreparedListings] = useState<any[]>([]);
  const [publishResults, setPublishResults] = useState<any[]>([]);
  const [confirmPublish, setConfirmPublish] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    fetchProductsApi()
      .then((prods) => {
        if (prods && prods.length > 0) {
          setProducts(prods);
          if (!selectedProductId && prods[0]) {
            setSelectedProductId(prods[0].id);
          }
        }
      })
      .finally(() => setIsLoading(false));
  }, [isOpen]);

  useEffect(() => {
    if (initialProductId) {
      setSelectedProductId(initialProductId);
    }
  }, [initialProductId]);

  const currentProduct = products.find((p) => p.id === selectedProductId);

  // Update default pricing whenever current product changes (must be called unconditionally before early return)
  useEffect(() => {
    if (isOpen && currentProduct) {
      const base = currentProduct.numericPrice || 1000;
      setCustomPricing({
        Amazon: base,
        Flipkart: Math.round(base * 0.98),
        Meesho: Math.round(base * 0.92),
        Shopify: base,
      });
    }
  }, [isOpen, selectedProductId, currentProduct]);

  if (!isOpen) return null;

  const toggleMarketplace = (key: 'amazon' | 'flipkart' | 'meesho' | 'shopify') => {
    setSelectedMarketplaces((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrepareListings = async () => {
    if (!selectedProductId) return;
    const targetKeys = Object.entries(selectedMarketplaces)
      .filter(([_, checked]) => checked)
      .map(([code]) => code.charAt(0).toUpperCase() + code.slice(1));

    if (targetKeys.length === 0) {
      alert('Please select at least one marketplace channel.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await bulkPrepareMarketplaceListingsApi(selectedProductId, targetKeys, customPricing);
      if (res && res.listings) {
        setPreparedListings(res.listings);
        setStep('validate');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to prepare marketplace listings');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBulkPublish = async () => {
    const listingIds = preparedListings.map((l) => l.id);
    if (listingIds.length === 0) return;

    setIsLoading(true);
    try {
      const res = await bulkPublishMarketplaceListingsApi(listingIds);
      if (res && res.results) {
        setPublishResults(res.results);
        setStep('report');
        onSuccess?.();
      }
    } catch (err: any) {
      alert(err.message || 'Bulk publishing execution failed');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 leading-tight">
                Shared Multi-Marketplace Product Workflow
              </h3>
              <p className="text-xs text-gray-500">
                Prepare 1 central master product for Amazon, Flipkart, Meesho, and Shopify simultaneously
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200/50 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator Progress */}
        <div className="px-6 py-2.5 bg-indigo-50/50 border-b border-indigo-100/70 flex items-center justify-between text-xs">
          <div className="flex items-center gap-4 text-gray-500 font-medium">
            <span
              className={`flex items-center gap-1.5 ${
                step === 'select' ? 'text-indigo-700 font-bold' : 'text-gray-700'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                1
              </span>
              Select Central Product
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
            <span
              className={`flex items-center gap-1.5 ${
                step === 'configure' ? 'text-indigo-700 font-bold' : ''
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                2
              </span>
              Configure Channels
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
            <span
              className={`flex items-center gap-1.5 ${
                step === 'validate' || step === 'report' ? 'text-indigo-700 font-bold' : ''
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                3
              </span>
              Validate & Publish
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* STEP 1: Select Central Product */}
          {step === 'select' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1">
                  1. Choose Central Catalog Product
                </label>
                <input
                  type="text"
                  placeholder="Search products by title or SKU..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
                {filteredProducts.map((p) => {
                  const isSelected = selectedProductId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedProductId(p.id)}
                      className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-indigo-50/70 border-l-4 border-l-indigo-600' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt=""
                            className="w-10 h-10 rounded-lg object-cover border border-gray-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 shrink-0">
                            <Boxes className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-gray-900 text-xs truncate">{p.name}</div>
                          <div className="flex items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                            <span className="font-mono">{p.sku}</span>
                            <span>•</span>
                            <span className="font-semibold text-gray-800">{p.price}</span>
                            <span>•</span>
                            <span>Stock: {p.stock}</span>
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!selectedProductId}
                  onClick={() => setStep('configure')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Continue to Channel Setup</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Configure Channels & Pricing */}
          {step === 'configure' && currentProduct && (
            <div className="space-y-5">
              {/* Product Summary banner */}
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-gray-500 font-medium">Selected Central Product:</div>
                  <div className="font-bold text-gray-900 text-sm">{currentProduct.name}</div>
                  <div className="text-xs text-gray-600 mt-0.5 font-mono">
                    SKU: {currentProduct.sku} | Base Price: {currentProduct.price} | Master Stock:{' '}
                    {currentProduct.stock}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                >
                  Change &rarr;
                </button>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-2">
                  2. Select Target Marketplaces & Configure Channel Pricing
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Amazon */}
                  <div
                    className={`p-3.5 rounded-xl border transition-all ${
                      selectedMarketplaces.amazon
                        ? 'border-indigo-400 bg-indigo-50/20'
                        : 'border-gray-200 bg-gray-50/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="chk-amz"
                          checked={selectedMarketplaces.amazon}
                          onChange={() => toggleMarketplace('amazon')}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <MarketplaceBrandAsset code="amazon" size="sm" showText />
                      </div>
                    </div>
                    {selectedMarketplaces.amazon && (
                      <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                        <span className="text-gray-500">Channel Price (₹):</span>
                        <input
                          type="number"
                          value={customPricing['Amazon'] || currentProduct.numericPrice}
                          onChange={(e) =>
                            setCustomPricing((prev) => ({
                              ...prev,
                              Amazon: Number(e.target.value),
                            }))
                          }
                          className="w-24 text-right px-2 py-1 text-xs border border-gray-200 rounded font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    )}
                  </div>

                  {/* Flipkart */}
                  <div
                    className={`p-3.5 rounded-xl border transition-all ${
                      selectedMarketplaces.flipkart
                        ? 'border-indigo-400 bg-indigo-50/20'
                        : 'border-gray-200 bg-gray-50/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="chk-fk"
                          checked={selectedMarketplaces.flipkart}
                          onChange={() => toggleMarketplace('flipkart')}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <MarketplaceBrandAsset code="flipkart" size="sm" showText />
                      </div>
                    </div>
                    {selectedMarketplaces.flipkart && (
                      <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                        <span className="text-gray-500">Channel Price (₹):</span>
                        <input
                          type="number"
                          value={customPricing['Flipkart'] || currentProduct.numericPrice}
                          onChange={(e) =>
                            setCustomPricing((prev) => ({
                              ...prev,
                              Flipkart: Number(e.target.value),
                            }))
                          }
                          className="w-24 text-right px-2 py-1 text-xs border border-gray-200 rounded font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    )}
                  </div>

                  {/* Meesho */}
                  <div
                    className={`p-3.5 rounded-xl border transition-all ${
                      selectedMarketplaces.meesho
                        ? 'border-indigo-400 bg-indigo-50/20'
                        : 'border-gray-200 bg-gray-50/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="chk-msh"
                          checked={selectedMarketplaces.meesho}
                          onChange={() => toggleMarketplace('meesho')}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <MarketplaceBrandAsset code="meesho" size="sm" showText />
                      </div>
                    </div>
                    {selectedMarketplaces.meesho && (
                      <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                        <span className="text-gray-500">Channel Price (₹):</span>
                        <input
                          type="number"
                          value={customPricing['Meesho'] || currentProduct.numericPrice}
                          onChange={(e) =>
                            setCustomPricing((prev) => ({
                              ...prev,
                              Meesho: Number(e.target.value),
                            }))
                          }
                          className="w-24 text-right px-2 py-1 text-xs border border-gray-200 rounded font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    )}
                  </div>

                  {/* Shopify */}
                  <div
                    className={`p-3.5 rounded-xl border transition-all ${
                      selectedMarketplaces.shopify
                        ? 'border-indigo-400 bg-indigo-50/20'
                        : 'border-gray-200 bg-gray-50/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="chk-shp"
                          checked={selectedMarketplaces.shopify}
                          onChange={() => toggleMarketplace('shopify')}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <MarketplaceBrandAsset code="shopify" size="sm" showText />
                      </div>
                    </div>
                    {selectedMarketplaces.shopify && (
                      <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                        <span className="text-gray-500">Channel Price (₹):</span>
                        <input
                          type="number"
                          value={customPricing['Shopify'] || currentProduct.numericPrice}
                          onChange={(e) =>
                            setCustomPricing((prev) => ({
                              ...prev,
                              Shopify: Number(e.target.value),
                            }))
                          }
                          className="w-24 text-right px-2 py-1 text-xs border border-gray-200 rounded font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  &larr; Back
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handlePrepareListings}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Prepare Draft Listings &rarr;</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Validate Independent Listings */}
          {step === 'validate' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                    Prepared Marketplace Listings Overview
                  </h4>
                  <p className="text-xs text-gray-500">
                    Each channel has its own marketplace-specific fields and publication pipeline.
                  </p>
                </div>
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {preparedListings.length} Channels Prepared
                </span>
              </div>

              <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100 text-xs">
                {preparedListings.map((l) => (
                  <div key={l.id} className="p-3.5 flex items-center justify-between bg-white hover:bg-gray-50">
                    <div className="flex items-center gap-3">
                      <MarketplaceBrandAsset code={l.marketplace} size="sm" showText />
                      <div>
                        <div className="font-semibold text-gray-900 truncate max-w-sm">{l.title}</div>
                        <div className="flex items-center gap-2 text-[11px] text-gray-500 font-mono mt-0.5">
                          <span>SKU: {l.sku}</span>
                          <span>•</span>
                          <span className="font-semibold text-gray-800">{l.price}</span>
                          <span>•</span>
                          <span>Stock: {l.stock}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        <CheckCircle2 className="w-3 h-3 text-blue-600" />
                        Ready to Publish
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Confirmation Box */}
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl text-xs space-y-2">
                <div className="flex items-start gap-2 text-amber-900 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>Confirmation Required Before Live Publication</span>
                </div>
                <p className="text-amber-800 leading-relaxed text-[11px]">
                  Publishing will submit listings to the official authorized marketplace APIs. For channels in
                  Demo Mode, verified sandbox simulation will run. For disconnected channels, a compliant catalog
                  export will be prepared.
                </p>
                <label className="flex items-center gap-2 text-xs font-medium text-amber-900 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={confirmPublish}
                    onChange={(e) => setConfirmPublish(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>I confirm and authorize publication to selected marketplaces</span>
                </label>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep('configure')}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 cursor-pointer"
                >
                  &larr; Reconfigure
                </button>
                <button
                  type="button"
                  disabled={!confirmPublish || isLoading}
                  onClick={handleBulkPublish}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Publish to Marketplaces Now</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Separate Results Report */}
          {step === 'report' && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-900">Multi-Channel Publishing Completed</h4>
                  <p className="text-xs text-emerald-700">
                    Results are verified and reported independently per marketplace below.
                  </p>
                </div>
              </div>

              <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100 text-xs">
                {publishResults.map((r, i) => (
                  <div key={i} className="p-3.5 space-y-1.5 bg-white">
                    <div className="flex items-center justify-between">
                      <MarketplaceBrandAsset code={r.marketplace} size="sm" showText />
                      {r.success ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Published
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3 text-rose-600" />
                          Action Required
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-gray-700 leading-relaxed">{r.message}</div>

                    {r.externalId && (
                      <div className="text-[11px] font-mono text-indigo-700 bg-indigo-50/50 px-2 py-0.5 rounded inline-block">
                        Marketplace Identifier: {r.externalId}
                      </div>
                    )}

                    {r.errors && r.errors.length > 0 && (
                      <div className="text-[11px] text-rose-600 bg-rose-50 px-2.5 py-1 rounded border border-rose-100 mt-1">
                        {r.errors.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
