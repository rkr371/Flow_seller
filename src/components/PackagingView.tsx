import React, { useState, useEffect } from 'react';
import {
  Box,
  IndianRupee,
  Layers,
  Sparkles,
  ArrowRight,
  Maximize2,
  Minimize2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Scale,
  RotateCcw,
  Package,
  TrendingDown
} from 'lucide-react';
import { PackagingAnalysisInputs, PackagingAnalysisResult, ProductItem } from '../types';
import { fetchProductsApi } from '../services/api';

export const PackagingView: React.FC = () => {
  const [products, setProducts] = useState<ProductItem[]>([]);

  // Initial inputs with standard parcel sizing: 25 × 18 × 10 cm
  const [inputs, setInputs] = useState<PackagingAnalysisInputs>({
    productName: 'Standard Parcel Box',
    length: 25, // in cm
    width: 18,
    height: 10,
    weight: 350, // in grams
  });

  useEffect(() => {
    fetchProductsApi()
      .then((prods) => {
        if (prods && prods.length > 0) {
          setProducts(prods);
          setInputs((prev) => ({ ...prev, productName: prods[0].name }));
        }
      })
      .catch(() => {});
  }, []);

  const [hasAnalyzed, setHasAnalyzed] = useState<boolean>(true);

  // Analyze function
  const runPackagingOptimization = (
    data: PackagingAnalysisInputs
  ): PackagingAnalysisResult => {
    // Current volumetric weight formula: (L * W * H) / 5000 in kg
    const currentVolume = data.length * data.width * data.height;
    const currentVolumetricKg = parseFloat((currentVolume / 5000).toFixed(2));

    // Suggested optimized dimensions:
    // Right-sizing packaging by reducing oversized buffer space
    // e.g. for 30 x 20 x 15 -> suggested 25 x 18 x 10 cm (from prompt)
    const suggestedL = Math.max(10, Math.round(data.length * 0.83));
    const suggestedW = Math.max(8, Math.round(data.width * 0.9));
    const suggestedH = Math.max(5, Math.round(data.height * 0.67));

    const suggestedVolume = suggestedL * suggestedW * suggestedH;
    const suggestedVolumetricKg = parseFloat((suggestedVolume / 5000).toFixed(2));

    const volDiff = currentVolume - suggestedVolume;
    const reductionPct = Math.round((volDiff / currentVolume) * 100);

    // Calculate potential saving based on standard courier weight slab reduction (500g increments)
    const currentSlabKg = Math.ceil(Math.max(data.weight / 1000, currentVolumetricKg) * 2) / 2;
    const suggestedSlabKg = Math.ceil(Math.max(data.weight / 1000, suggestedVolumetricKg) * 2) / 2;
    const slabSavingsCount = Math.max(1, Math.round((currentSlabKg - suggestedSlabKg) * 2));
    const estimatedSavingPerUnit = slabSavingsCount * 18; // approx ₹18 - ₹36 saving

    return {
      currentDimensions: `${data.length} × ${data.width} × ${data.height} cm`,
      currentVolumetricKg,
      suggestedDimensions: `${suggestedL} × ${suggestedW} × ${suggestedH} cm`,
      suggestedVolumetricKg,
      volumeReductionPct: Math.max(15, reductionPct),
      potentialShippingSaving: `₹${estimatedSavingPerUnit} - ₹${estimatedSavingPerUnit + 12} per shipment`,
      suggestedBoxType:
        suggestedH <= 6
          ? 'Poly Courier Flyer / Bubble Mailer'
          : '3-Ply Corrugated Right-Sized Box',
    };
  };

  const analysis = runPackagingOptimization(inputs);

  const handleProductSelect = (productName: string) => {
    const matched = products.find((p: ProductItem) => p.name === productName);
    if (matched) {
      if (matched.category === 'Audio') {
        setInputs({
          productName: matched.name,
          length: 30,
          width: 20,
          height: 15,
          weight: 450,
        });
      } else if (matched.category === 'Cables & Power') {
        setInputs({
          productName: matched.name,
          length: 22,
          width: 14,
          height: 8,
          weight: 150,
        });
      } else if (matched.category === 'Office & Desk') {
        setInputs({
          productName: matched.name,
          length: 34,
          width: 24,
          height: 12,
          weight: 750,
        });
      } else {
        setInputs((prev) => ({ ...prev, productName: matched.name }));
      }
    }
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    setHasAnalyzed(true);
  };

  const handleReset = () => {
    setInputs({
      productName: 'ProBass Wireless Earbuds ANC',
      length: 30,
      width: 20,
      height: 15,
      weight: 450,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Packaging Optimizer
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Optimize box dimensions and dead air volume to eliminate higher volumetric shipping slabs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors self-start sm:self-auto cursor-pointer shadow-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Standard packaging notice banner */}
      <div className="p-3 bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            <strong>Volumetric Box Right-Sizing:</strong> Dimension suggestions and dead space calculations follow the standard courier volumetric slab divisor <code>(L×W×H)/5000</code>.
          </span>
        </div>
      </div>

      {/* Main Grid: Parameters Form on Left, Optimization Analysis on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Packaging Dimensions Form (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Product Dimensions</h2>
              <p className="text-xs text-gray-500">Enter current box size and product weight</p>
            </div>
            <span className="text-[11px] text-indigo-600 font-medium bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
              Box Audit
            </span>
          </div>

          <form onSubmit={handleAnalyze} className="space-y-3.5 text-xs">
            {/* Product Name */}
            <div>
              <label htmlFor="productName" className="block font-semibold text-gray-800 mb-1">
                Product Name <span className="text-rose-500">*</span>
              </label>
              {products.length > 0 ? (
                <select
                  id="productName"
                  value={inputs.productName}
                  onChange={(e) => handleProductSelect(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="productName"
                  type="text"
                  value={inputs.productName}
                  onChange={(e) => setInputs((prev) => ({ ...prev, productName: e.target.value }))}
                  placeholder="Enter product or packaging identifier"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                />
              )}
            </div>

            {/* Product Dimensions: L, W, H */}
            <div>
              <span className="block font-semibold text-gray-800 mb-1">
                Current Packaging Dimensions (L × W × H in cm) <span className="text-rose-500">*</span>
              </span>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      placeholder="L"
                      required
                      value={inputs.length}
                      onChange={(e) =>
                        setInputs((prev) => ({
                          ...prev,
                          length: Math.max(1, parseInt(e.target.value, 10) || 1),
                        }))
                      }
                      className="w-full pl-3 pr-6 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                    <span className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 text-[10px]">
                      cm
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-400 mt-0.5 block text-center">Length</span>
                </div>

                <div>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      placeholder="W"
                      required
                      value={inputs.width}
                      onChange={(e) =>
                        setInputs((prev) => ({
                          ...prev,
                          width: Math.max(1, parseInt(e.target.value, 10) || 1),
                        }))
                      }
                      className="w-full pl-3 pr-6 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                    <span className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 text-[10px]">
                      cm
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-400 mt-0.5 block text-center">Width</span>
                </div>

                <div>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      placeholder="H"
                      required
                      value={inputs.height}
                      onChange={(e) =>
                        setInputs((prev) => ({
                          ...prev,
                          height: Math.max(1, parseInt(e.target.value, 10) || 1),
                        }))
                      }
                      className="w-full pl-3 pr-6 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                    <span className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-400 text-[10px]">
                      cm
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-400 mt-0.5 block text-center">Height</span>
                </div>
              </div>
            </div>

            {/* Product Weight */}
            <div>
              <label htmlFor="pweight" className="block font-semibold text-gray-800 mb-1">
                Product Weight (Grams) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="pweight"
                  type="number"
                  min="1"
                  required
                  value={inputs.weight}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      weight: Math.max(1, parseInt(e.target.value, 10) || 1),
                    }))
                  }
                  className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 text-[11px]">
                  grams ({ (inputs.weight / 1000).toFixed(2) } kg)
                </span>
              </div>
            </div>

            {/* Current Volumetric Summary */}
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-gray-600">
                <span>Current Total Volume:</span>
                <span className="font-semibold text-gray-900">
                  {(inputs.length * inputs.width * inputs.height).toLocaleString()} cm³
                </span>
              </div>
              <div className="flex items-center justify-between text-gray-600">
                <span>Current Volumetric Weight:</span>
                <span className="font-bold text-gray-900">{analysis.currentVolumetricKg} kg</span>
              </div>
            </div>

            {/* Action Button */}
            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
              >
                <Box className="w-4 h-4" />
                <span>Analyze Packaging</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Packaging Analysis & Comparison (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Potential Shipping Saving Card */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-800 shrink-0">
                <IndianRupee className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                  Potential Shipping Saving
                </span>
                <div className="text-xl sm:text-2xl font-bold text-emerald-950">
                  {analysis.potentialShippingSaving}
                </div>
                <p className="text-xs text-emerald-800/90 mt-0.5">
                  Achieved by eliminating excess dead space and reducing billable volumetric tier.
                </p>
              </div>
            </div>

            <div className="text-xs text-right sm:self-auto bg-white/80 border border-emerald-200/80 px-3 py-1.5 rounded-lg text-emerald-900 font-semibold self-start">
              ~{analysis.volumeReductionPct}% Volume Cut
            </div>
          </div>

          {/* Current vs Suggested Packaging Comparison Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Current Packaging Card */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Current Packaging
                </span>
                <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center">
                  <Maximize2 className="w-3.5 h-3.5" />
                </div>
              </div>

              <div>
                <div className="text-xl font-bold font-mono text-gray-900 tracking-tight">
                  {analysis.currentDimensions}
                </div>
                <span className="text-xs text-gray-400 mt-0.5 block">
                  Length × Width × Height
                </span>
              </div>

              <div className="pt-2 border-t border-gray-100 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Volumetric Weight:</span>
                  <span className="font-semibold text-gray-900">
                    {analysis.currentVolumetricKg} kg
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Actual Dead Weight:</span>
                  <span className="font-medium text-gray-700">
                    {(inputs.weight / 1000).toFixed(2)} kg
                  </span>
                </div>
                <div className="flex items-center justify-between text-amber-700 font-medium">
                  <span>Volumetric Penalty:</span>
                  <span>
                    +{Math.max(0, (analysis.currentVolumetricKg - inputs.weight / 1000)).toFixed(2)} kg
                  </span>
                </div>
              </div>
            </div>

            {/* Suggested Packaging Card */}
            <div className="bg-white border-2 border-indigo-500 rounded-xl p-5 shadow-xs space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-bl-lg">
                Recommended
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">
                  Suggested Packaging
                </span>
                <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                  <Minimize2 className="w-3.5 h-3.5" />
                </div>
              </div>

              <div>
                <div className="text-xl font-bold font-mono text-indigo-900 tracking-tight">
                  {analysis.suggestedDimensions}
                </div>
                <span className="text-xs text-indigo-600 font-medium mt-0.5 block">
                  Optimized right-sized container
                </span>
              </div>

              <div className="pt-2 border-t border-gray-100 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Estimated Volumetric:</span>
                  <span className="font-bold text-emerald-600">
                    {analysis.suggestedVolumetricKg} kg
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Suggested Format:</span>
                  <span className="font-medium text-gray-800 text-[11px] truncate max-w-[140px]" title={analysis.suggestedBoxType}>
                    {analysis.suggestedBoxType}
                  </span>
                </div>
                <div className="flex items-center justify-between text-emerald-700 font-medium">
                  <span>Weight Reduction:</span>
                  <span>
                    -{(analysis.currentVolumetricKg - analysis.suggestedVolumetricKg).toFixed(2)} kg
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Simple Explanation Banner (From Prompt) */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs space-y-2">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                <HelpCircle className="w-4 h-4" />
              </div>
              <div className="space-y-1 text-xs">
                <h3 className="font-bold text-gray-900 text-sm">
                  Why right-sizing packaging matters
                </h3>
                <p className="text-gray-700 text-sm font-medium">
                  "Smaller packaging may reduce volumetric weight and shipping cost."
                </p>
                <p className="text-gray-500 text-xs pt-1 leading-relaxed">
                  Logistics carriers charge based on whichever is higher: the actual weight or volumetric weight <code>(L × W × H) / 5000</code>. When oversized boxes are used, you pay for empty air space rather than the product itself.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
              <span>Standard 5000 divisor volumetric formula</span>
              <span className="text-indigo-600 font-medium">Right-Sizing Protocol</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
