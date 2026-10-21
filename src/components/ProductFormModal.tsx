import React, { useState, useRef } from 'react';
import {
  X,
  Package,
  Layers,
  IndianRupee,
  Boxes,
  Image as ImageIcon,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Star,
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Tag,
  Info
} from 'lucide-react';
import { ProductItem, ProductVariant, ProductDimensions, ProductTaxInfo } from '../types';
import { uploadProductImageApi } from '../services/api';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (productData: Partial<ProductItem>) => Promise<void>;
  initialData?: ProductItem | null;
  categories: string[];
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  categories,
}) => {
  const isEditing = Boolean(initialData);
  const [activeTab, setActiveTab] = useState<'basic' | 'pricing' | 'inventory' | 'variants' | 'images'>('basic');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState<string>(initialData?.name || '');
  const [title, setTitle] = useState<string>(initialData?.title || initialData?.name || '');
  const [sku, setSku] = useState<string>(initialData?.sku || '');
  const [barcode, setBarcode] = useState<string>(initialData?.barcode || '');
  const [brand, setBrand] = useState<string>(initialData?.brand || '');
  const [category, setCategory] = useState<string>(initialData?.category || categories[1] || 'Audio');
  const [status, setStatus] = useState<ProductItem['status']>(initialData?.status || 'Active');
  const [description, setDescription] = useState<string>(initialData?.description || '');

  // Pricing & Tax
  const [price, setPrice] = useState<string>(
    initialData?.numericPrice ? String(initialData.numericPrice) : (initialData?.price ? initialData.price.replace(/[^0-9.]/g, '') : '')
  );
  const [costPrice, setCostPrice] = useState<string>(
    initialData?.numericCostPrice ? String(initialData.numericCostPrice) : (initialData?.costPrice ? initialData.costPrice.replace(/[^0-9.]/g, '') : '')
  );
  const [hsnCode, setHsnCode] = useState<string>(initialData?.taxInfo?.hsnCode || '85183000');
  const [gstRate, setGstRate] = useState<string>(initialData?.taxInfo?.gstRate ? String(initialData.taxInfo.gstRate) : '18');
  const [taxInclusive, setTaxInclusive] = useState<boolean>(initialData?.taxInfo?.taxInclusive ?? true);

  // Stock & Dimensions
  const [stock, setStock] = useState<string>(String(initialData?.stock ?? 25));
  const [weight, setWeight] = useState<string>(initialData?.weight || '250g');
  const [dimLength, setDimLength] = useState<string>(String(initialData?.dimensions?.length || 15));
  const [dimWidth, setDimWidth] = useState<string>(String(initialData?.dimensions?.width || 12));
  const [dimHeight, setDimHeight] = useState<string>(String(initialData?.dimensions?.height || 5));
  const [dimUnit, setDimUnit] = useState<'cm' | 'in'>(initialData?.dimensions?.unit || 'cm');

  // Variants
  const [variants, setVariants] = useState<ProductVariant[]>(initialData?.variants || []);

  // Images
  const [images, setImages] = useState<string[]>(
    initialData?.images && initialData.images.length > 0
      ? initialData.images
      : (initialData?.imageUrl ? [initialData.imageUrl] : [])
  );
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Add a variant
  const handleAddVariant = () => {
    const newVar: ProductVariant = {
      id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${name || 'Product'} - Variant ${variants.length + 1}`,
      sku: `${sku || 'SKU'}-V${variants.length + 1}`,
      stock: 10,
      price: price ? `₹${price}` : '₹999',
      size: 'Standard',
      color: 'Black',
      material: 'Standard',
    };
    setVariants([...variants, newVar]);
  };

  const handleRemoveVariant = (id: string) => {
    setVariants(variants.filter((v) => v.id !== id));
  };

  const handleUpdateVariant = (id: string, field: keyof ProductVariant, val: any) => {
    setVariants(
      variants.map((v) => (v.id === id ? { ...v, [field]: val } : v))
    );
  };

  // Image Upload Handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setImageUploadError(null);
    setIsUploadingImage(true);

    try {
      const newUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        // Client-side file size check (5MB)
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 5MB maximum file size limit.`);
        }

        // Client-side file type check
        const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!validTypes.includes(file.type)) {
          throw new Error(`"${file.name}" has an unsupported format. Please upload JPG, PNG, WEBP, or GIF.`);
        }

        // Convert to base64
        const base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(file);
        });

        // Upload to server endpoint /api/products/upload-image
        const result = await uploadProductImageApi(base64Data, file.name, file.type);
        if (result && result.url) {
          newUrls.push(result.url);
        }
      }

      setImages([...images, ...newUrls]);
    } catch (err: any) {
      setImageUploadError(err.message || 'Image upload failed.');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Move image left/right or set as primary
  const handleSetPrimaryImage = (index: number) => {
    if (index === 0) return;
    const target = images[index];
    const filtered = images.filter((_, i) => i !== index);
    setImages([target, ...filtered]);
  };

  const handleMoveImage = (index: number, direction: 'left' | 'right') => {
    const targetIdx = direction === 'left' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= images.length) return;
    const updated = [...images];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    setImages(updated);
  };

  const handleRemoveImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage('Product Name is required.');
      setActiveTab('basic');
      return;
    }
    if (!sku.trim()) {
      setErrorMessage('SKU is required.');
      setActiveTab('basic');
      return;
    }
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) {
      setErrorMessage('Selling Price must be a valid number greater than 0.');
      setActiveTab('pricing');
      return;
    }

    setIsSubmitting(true);
    try {
      const dimensions: ProductDimensions = {
        length: parseFloat(dimLength) || 10,
        width: parseFloat(dimWidth) || 10,
        height: parseFloat(dimHeight) || 5,
        unit: dimUnit,
      };

      const taxInfo: ProductTaxInfo = {
        hsnCode: hsnCode.trim() || undefined,
        gstRate: parseFloat(gstRate) || 18,
        taxInclusive,
      };

      await onSave({
        name: name.trim(),
        title: title.trim() || name.trim(),
        sku: sku.trim().toUpperCase(),
        barcode: barcode.trim() || undefined,
        brand: brand.trim() || undefined,
        category,
        price: `₹${numPrice.toLocaleString('en-IN')}`,
        numericPrice: numPrice,
        costPrice: costPrice ? `₹${parseFloat(costPrice).toLocaleString('en-IN')}` : undefined,
        numericCostPrice: costPrice ? parseFloat(costPrice) : undefined,
        stock: parseInt(stock, 10) || 0,
        status,
        description: description.trim(),
        imageUrl: images.length > 0 ? images[0] : undefined,
        images,
        weight: weight.trim() || undefined,
        dimensions,
        taxInfo,
        variants,
      });

      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs transition-opacity" onClick={onClose} />

      <div className="min-h-full flex items-center justify-center p-3 sm:p-4">
        <div className="relative bg-white rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {isEditing ? 'Edit Central Product' : 'Create Central Product'}
                </h3>
                <p className="text-xs text-gray-500">
                  {isEditing ? `Catalog SKU: ${sku}` : 'Master product record for multi-channel listings'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form Tabs */}
          <div className="flex items-center gap-1 border-b border-gray-200 overflow-x-auto pb-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('basic')}
              className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'basic' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>1. Basic Info</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'pricing' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <IndianRupee className="w-3.5 h-3.5" />
              <span>2. Pricing & Tax</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'inventory' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>3. Stock & Dimensions</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('variants')}
              className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'variants' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>4. Variants ({variants.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('images')}
              className={`px-3 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'images' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>5. Images ({images.length})</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* TAB 1: BASIC INFO */}
            {activeTab === 'basic' && (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Product Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (!title || title === name) setTitle(e.target.value);
                      }}
                      placeholder="e.g. Ergonomic Optical Wireless Mouse"
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      SKU (Stock Keeping Unit) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value.toUpperCase())}
                      placeholder="e.g. SKU-MOUSE-01"
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Marketplace Title <span className="text-gray-400 font-normal">(Display title shown on product page)</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Full marketing title with key specifications and keywords..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Brand Name</label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="e.g. ApexTech or Generic"
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Barcode / GTIN / UPC</label>
                    <input
                      type="text"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="e.g. 8901234567890"
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                    >
                      {categories.filter((c) => c !== 'All').map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as any)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                    >
                      <option value="Active">Active (Available for listing)</option>
                      <option value="Draft">Draft (Internal preparation)</option>
                      <option value="Archived">Archived (Delisted from catalog)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Comprehensive description of product highlights, technical specs, and compatibility..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: PRICING & TAX */}
            {activeTab === 'pricing' && (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Selling Price (₹) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-gray-400 font-bold">₹</span>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="1499"
                        className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Cost Price (₹)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-gray-400 font-bold">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={costPrice}
                        onChange={(e) => setCostPrice(e.target.value)}
                        placeholder="750"
                        className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
                  <h4 className="font-bold text-gray-800 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Indian GST Tax Compliance Information</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-medium text-gray-700 mb-1">HSN Code</label>
                      <input
                        type="text"
                        value={hsnCode}
                        onChange={(e) => setHsnCode(e.target.value)}
                        placeholder="85183000"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-gray-700 mb-1">GST Tax Rate</label>
                      <select
                        value={gstRate}
                        onChange={(e) => setGstRate(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                      >
                        <option value="0">0% (Nil / Exempted)</option>
                        <option value="5">5% GST</option>
                        <option value="12">12% GST</option>
                        <option value="18">18% GST (Standard Electronics)</option>
                        <option value="28">28% GST</option>
                      </select>
                    </div>

                    <div className="flex items-center pt-5">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={taxInclusive}
                          onChange={(e) => setTaxInclusive(e.target.checked)}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="font-semibold text-gray-800">Selling Price includes GST</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: STOCK & DIMENSIONS */}
            {activeTab === 'inventory' && (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Available Warehouse Stock Units <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="50"
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Shipping Package Weight</label>
                    <input
                      type="text"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      placeholder="e.g. 250g or 1.2kg"
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Package Dimensions */}
                <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-gray-800 flex items-center gap-1.5">
                      <Boxes className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Volumetric Shipping Dimensions</span>
                    </h4>
                    <span className="text-[11px] text-gray-500">Used by Amazon Easy Ship & Delhivery</span>
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label className="block font-medium text-gray-700 mb-1">Length</label>
                      <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={dimLength}
                        onChange={(e) => setDimLength(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-gray-700 mb-1">Width</label>
                      <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={dimWidth}
                        onChange={(e) => setDimWidth(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-gray-700 mb-1">Height</label>
                      <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={dimHeight}
                        onChange={(e) => setDimHeight(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-gray-700 mb-1">Unit</label>
                      <select
                        value={dimUnit}
                        onChange={(e) => setDimUnit(e.target.value as any)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 bg-white"
                      >
                        <option value="cm">cm (Centimeters)</option>
                        <option value="in">in (Inches)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: VARIANTS */}
            {activeTab === 'variants' && (
              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-gray-900">Product Variants</h4>
                    <p className="text-gray-500">Configure different colors, sizes, or materials for this item.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddVariant}
                    className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Variant</span>
                  </button>
                </div>

                {variants.length === 0 ? (
                  <div className="p-8 border border-dashed border-gray-300 rounded-xl text-center text-gray-500">
                    <Layers className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="font-semibold text-gray-700">No variants added yet</p>
                    <p className="text-gray-400 mt-0.5">This product is managed as a standalone single-SKU item.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {variants.map((v, idx) => (
                      <div key={v.id} className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-gray-900">Variant #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveVariant(v.id)}
                            className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">Variant SKU</label>
                            <input
                              type="text"
                              value={v.sku}
                              onChange={(e) => handleUpdateVariant(v.id, 'sku', e.target.value)}
                              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">Size / Spec</label>
                            <input
                              type="text"
                              value={v.size || ''}
                              onChange={(e) => handleUpdateVariant(v.id, 'size', e.target.value)}
                              placeholder="e.g. M, L, XL or 64GB"
                              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">Color / Finish</label>
                            <input
                              type="text"
                              value={v.color || ''}
                              onChange={(e) => handleUpdateVariant(v.id, 'color', e.target.value)}
                              placeholder="e.g. Matte Black"
                              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">Variant Stock</label>
                            <input
                              type="number"
                              min="0"
                              value={v.stock}
                              onChange={(e) => handleUpdateVariant(v.id, 'stock', parseInt(e.target.value, 10) || 0)}
                              className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: IMAGES & MEDIA */}
            {activeTab === 'images' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="font-bold text-gray-900">Product Images</h4>
                  <p className="text-gray-500">
                    Upload multiple high-resolution photos. The first image will be set as primary thumbnail.
                  </p>
                </div>

                {imageUploadError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{imageUploadError}</span>
                  </div>
                )}

                {/* Upload Button & Dropzone */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 hover:border-indigo-500 rounded-xl p-5 text-center cursor-pointer bg-gray-50 hover:bg-indigo-50/20 transition-colors"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <div className="w-10 h-10 rounded-lg bg-white border border-gray-200 text-indigo-600 flex items-center justify-center mx-auto mb-2 shadow-xs">
                    {isUploadingImage ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                  </div>
                  <span className="font-semibold text-gray-800 block">
                    {isUploadingImage ? 'Uploading & validating image...' : 'Click to upload product images'}
                  </span>
                  <span className="text-[11px] text-gray-500 mt-0.5 block">
                    JPG, PNG, WEBP, or GIF. Max 5MB per file.
                  </span>
                </div>

                {/* Image Thumbnails Gallery */}
                {images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {images.map((imgUrl, idx) => (
                      <div
                        key={idx}
                        className={`relative rounded-xl border overflow-hidden group bg-gray-50 flex flex-col justify-between ${
                          idx === 0 ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-gray-200'
                        }`}
                      >
                        <div className="aspect-square bg-white flex items-center justify-center p-2 relative">
                          <img
                            src={imgUrl}
                            alt={`Preview ${idx + 1}`}
                            className="max-h-full max-w-full object-contain"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1.5 left-1.5 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
                              <Star className="w-3 h-3 fill-white" />
                              Primary
                            </span>
                          )}
                        </div>

                        {/* Controls */}
                        <div className="p-1.5 bg-gray-100 border-t border-gray-200 flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            {idx > 0 && (
                              <button
                                type="button"
                                title="Move Left / Set Earlier"
                                onClick={() => handleMoveImage(idx, 'left')}
                                className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded cursor-pointer"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                            )}
                            {idx < images.length - 1 && (
                              <button
                                type="button"
                                title="Move Right"
                                onClick={() => handleMoveImage(idx, 'right')}
                                className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded cursor-pointer"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                            {idx !== 0 && (
                              <button
                                type="button"
                                title="Make Primary Image"
                                onClick={() => handleSetPrimaryImage(idx)}
                                className="p-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded cursor-pointer text-[10px] font-semibold"
                              >
                                Set Primary
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            title="Remove image"
                            onClick={() => handleRemoveImage(idx)}
                            className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Modal Footer */}
            <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
              <span className="text-[11px] text-gray-500">
                {activeTab === 'basic' && 'Step 1 of 5'}
                {activeTab === 'pricing' && 'Step 2 of 5'}
                {activeTab === 'inventory' && 'Step 3 of 5'}
                {activeTab === 'variants' && 'Step 4 of 5'}
                {activeTab === 'images' && 'Step 5 of 5'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>{isEditing ? 'Save Changes' : 'Create Product'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
