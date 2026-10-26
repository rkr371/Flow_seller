import React, { useState, useEffect } from 'react';
import {
  Truck,
  IndianRupee,
  Clock,
  Sparkles,
  MapPin,
  Scale,
  Maximize2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  RotateCcw,
  PackageCheck,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import { CourierOption, ShippingCalculationInputs, ProductItem } from '../types';
import { fetchProductsApi } from '../services/api';

export const ShippingView: React.FC = () => {
  const [products, setProducts] = useState<ProductItem[]>([]);

  // Inputs state
  const [inputs, setInputs] = useState<ShippingCalculationInputs>({
    product: 'Standard Parcel Box',
    weight: 250, // in grams
    length: 15, // in cm
    width: 10,
    height: 6,
    destinationPincode: '560001',
  });

  useEffect(() => {
    fetchProductsApi()
      .then((prods) => {
        if (prods && prods.length > 0) {
          setProducts(prods);
          setInputs((prev) => ({ ...prev, product: prods[0].name }));
        }
      })
      .catch(() => {});
  }, []);

  const [hasCalculated, setHasCalculated] = useState<boolean>(true);
  const [selectedCourier, setSelectedCourier] = useState<string>('courier-b');

  // Realistic mock couriers calculation based on weight, volumetric weight, and destination
  const calculateCouriers = (data: ShippingCalculationInputs): {
    couriers: CourierOption[];
    lowestCost: number;
    highestCost: number;
    estimatedSaving: number;
    billableWeightKg: number;
    volumetricWeightKg: number;
  } => {
    // Volumetric weight (L * W * H / 5000 in kg)
    const volKg = Math.max(0.1, (data.length * data.width * data.height) / 5000);
    const actualKg = Math.max(0.1, data.weight / 1000);
    const billableKg = Math.max(actualKg, volKg);

    // Dynamic base pricing driven by billable weight & mock zone from pincode
    const isMetro = data.destinationPincode.startsWith('11') || 
                    data.destinationPincode.startsWith('40') || 
                    data.destinationPincode.startsWith('56') || 
                    data.destinationPincode.startsWith('60');

    const baseRate = isMetro ? 52 : 64;
    const weightMultiplier = Math.ceil(billableKg * 2); // 500g slabs

    const costA = Math.round(baseRate + weightMultiplier * 10); // e.g. ₹72
    const costB = Math.round(baseRate - 7 + weightMultiplier * 10); // e.g. ₹65 (lowest)
    const costC = Math.round(baseRate + 9 + weightMultiplier * 10); // e.g. ₹81 (air/express)
    const costD = Math.round(baseRate + 3 + weightMultiplier * 10); // e.g. ₹75

    const couriersList: CourierOption[] = [
      {
        id: 'courier-b',
        courier: 'Courier B (Shadowfax Surface)',
        carrierCode: 'SFX-SURF',
        estimatedCost: costB,
        deliveryTime: '3-5 days',
        mode: 'Surface',
        isLowestCost: true,
      },
      {
        id: 'courier-a',
        courier: 'Courier A (Delhivery Ground)',
        carrierCode: 'DLV-GRD',
        estimatedCost: costA,
        deliveryTime: '2-4 days',
        mode: 'Surface',
      },
      {
        id: 'courier-d',
        courier: 'Courier D (Ekart Express)',
        carrierCode: 'EKT-EXP',
        estimatedCost: costD,
        deliveryTime: '2-3 days',
        mode: 'Standard',
      },
      {
        id: 'courier-c',
        courier: 'Courier C (Blue Dart Air)',
        carrierCode: 'BD-AIR',
        estimatedCost: costC,
        deliveryTime: '1-3 days',
        mode: 'Air',
      },
    ];

    // Sort so lowest is identified clearly
    const sorted = [...couriersList].sort((a, b) => a.estimatedCost - b.estimatedCost);
    const lowest = sorted[0].estimatedCost;
    const highest = sorted[sorted.length - 1].estimatedCost;
    const saving = highest - lowest;

    couriersList.forEach((c) => {
      c.isLowestCost = c.estimatedCost === lowest;
    });

    return {
      couriers: couriersList,
      lowestCost: lowest,
      highestCost: highest,
      estimatedSaving: saving,
      billableWeightKg: parseFloat(billableKg.toFixed(2)),
      volumetricWeightKg: parseFloat(volKg.toFixed(2)),
    };
  };

  const results = calculateCouriers(inputs);

  const handleProductSelect = (productName: string) => {
    const matched = products.find((p: ProductItem) => p.name === productName);
    if (matched) {
      // Estimate approximate dimensions/weight for preset product
      let w = 250;
      let l = 15;
      let wi = 10;
      let h = 6;

      if (matched.category === 'Office & Desk') {
        w = 680;
        l = 28;
        wi = 18;
        h = 8;
      } else if (matched.category === 'Cables & Power') {
        w = 120;
        l = 18;
        wi = 10;
        h = 3;
      } else if (matched.category === 'Video & Cameras') {
        w = 420;
        l = 22;
        wi = 14;
        h = 10;
      }

      setInputs((prev) => ({
        ...prev,
        product: matched.name,
        weight: w,
        length: l,
        width: wi,
        height: h,
      }));
    } else {
      setInputs((prev) => ({ ...prev, product: productName }));
    }
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    setHasCalculated(true);
  };

  const handleReset = () => {
    setInputs({
      product: 'ProBass Wireless Earbuds ANC',
      weight: 250,
      length: 15,
      width: 10,
      height: 6,
      destinationPincode: '560001',
    });
    setHasCalculated(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Shipping Optimizer
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Compare courier partners, estimate forward freight rates, and identify lowest shipping costs.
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

      {/* Standard rate notice banner */}
      <div className="p-3 bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            <strong>Estimated Courier Freight Rates:</strong> Dynamic rate comparison based on dead weight vs volumetric weight slabs (L×W×H / 5000) and delivery zone.
          </span>
        </div>
      </div>

      {/* Main Grid: Form on Left, Courier Comparison on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Shipment Parameters Form (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Shipment Details</h2>
              <p className="text-xs text-gray-500">Provide package dimensions and destination</p>
            </div>
            <span className="text-[11px] text-indigo-600 font-medium bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
              Rate Engine
            </span>
          </div>

          <form onSubmit={handleCalculate} className="space-y-3.5 text-xs">
            {/* Product Preset / Input */}
            <div>
              <label htmlFor="product" className="block font-semibold text-gray-800 mb-1">
                Product Name
              </label>
              {products.length > 0 ? (
                <select
                  id="product"
                  value={inputs.product}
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
                  id="product"
                  type="text"
                  value={inputs.product}
                  onChange={(e) => setInputs((prev) => ({ ...prev, product: e.target.value }))}
                  placeholder="Enter product or SKU name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                />
              )}
            </div>

            {/* Weight */}
            <div>
              <label htmlFor="weight" className="block font-semibold text-gray-800 mb-1">
                Dead Weight (Grams) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="weight"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={inputs.weight}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      weight: Math.max(0, parseInt(e.target.value, 10) || 0),
                    }))
                  }
                  className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 text-[11px]">
                  grams ({ (inputs.weight / 1000).toFixed(2) } kg)
                </span>
              </div>
            </div>

            {/* Dimensions: Length, Width, Height */}
            <div>
              <span className="block font-semibold text-gray-800 mb-1">
                Package Dimensions (L × W × H in cm) <span className="text-rose-500">*</span>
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

            {/* Destination Pincode */}
            <div>
              <label htmlFor="pincode" className="block font-semibold text-gray-800 mb-1">
                Destination Pincode <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <MapPin className="w-3.5 h-3.5" />
                </span>
                <input
                  id="pincode"
                  type="text"
                  maxLength={6}
                  required
                  value={inputs.destinationPincode}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      destinationPincode: e.target.value.replace(/\D/g, ''),
                    }))
                  }
                  placeholder="560001"
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <span className="text-[11px] text-gray-400 mt-0.5 block">
                Default: 560001 (Bengaluru Metro Hub)
              </span>
            </div>

            {/* Volumetric Weight preview */}
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-gray-600">
                <span>Volumetric Weight (L×W×H / 5000):</span>
                <span className="font-semibold text-gray-900">{results.volumetricWeightKg} kg</span>
              </div>
              <div className="flex items-center justify-between text-gray-600">
                <span>Billable Weight (Max of actual vs vol):</span>
                <span className="font-bold text-indigo-700">{results.billableWeightKg} kg</span>
              </div>
            </div>

            {/* Calculate Button */}
            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
              >
                <Truck className="w-4 h-4" />
                <span>Calculate Shipping</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Courier Comparison & Estimated Saving (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Estimated Saving Highlight Card */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-800 shrink-0">
                <IndianRupee className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                  Estimated Saving
                </span>
                <div className="text-xl sm:text-2xl font-bold text-emerald-950">
                  Save up to ₹{results.estimatedSaving} per package
                </div>
                <p className="text-xs text-emerald-800/90 mt-0.5">
                  Selecting Courier B (₹{results.lowestCost}) instead of standard express (₹{results.highestCost}).
                </p>
              </div>
            </div>

            <div className="text-xs text-right sm:self-auto bg-white/80 border border-emerald-200/80 px-3 py-1.5 rounded-lg text-emerald-900 font-semibold self-start">
              Lowest Rate: ₹{results.lowestCost}
            </div>
          </div>

          {/* Courier Comparison Cards / Table */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Courier Partner Comparison</h2>
                <p className="text-xs text-gray-500">
                  Estimated freight quotes for destination pincode <span className="font-mono font-medium text-gray-800">{inputs.destinationPincode || '560001'}</span>
                </p>
              </div>
              <span className="text-xs text-gray-500">4 Couriers Quoted</span>
            </div>

            <div className="space-y-2.5 pt-1">
              {results.couriers.map((courier) => {
                const isSelected = selectedCourier === courier.id;
                const isLowest = courier.isLowestCost;

                return (
                  <div
                    key={courier.id}
                    onClick={() => setSelectedCourier(courier.id)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLowest
                        ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/30'
                        : isSelected
                        ? 'border-indigo-500 bg-indigo-50/30'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isLowest
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        <Truck className="w-4 h-4" />
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs sm:text-sm text-gray-900">
                            {courier.courier}
                          </span>
                          {isLowest && (
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                              Lowest Estimated Cost
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-gray-400" />
                            Delivery: {courier.deliveryTime}
                          </span>
                          <span>•</span>
                          <span className="font-mono text-[11px] text-gray-400">
                            {courier.carrierCode}
                          </span>
                          <span>•</span>
                          <span className="text-[11px] text-gray-600 bg-gray-100 px-1.5 py-0.2 rounded">
                            {courier.mode}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2 sm:pt-0 border-gray-100">
                      <div className="text-lg font-bold text-gray-900">
                        ₹{courier.estimatedCost}
                      </div>
                      <span className="text-[11px] text-gray-400">
                        per {results.billableWeightKg} kg shipment
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Courier Info Footer */}
            <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-gray-500">
              <div className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Surface & Air API Mock Integration Layer</span>
              </div>
              <span className="text-gray-400">Billable slab: 500g steps</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
