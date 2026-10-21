import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  X,
  Filter,
  Layers,
  IndianRupee,
  Boxes,
  Edit2,
  Trash2,
  Eye,
  Loader2,
  Copy,
  Archive,
  Upload,
  Download,
  ExternalLink,
  Tag,
  Scale,
  Ruler,
  FileSpreadsheet,
  Check,
  Info
} from 'lucide-react';
import { ProductItem, ProductStatusType } from '../types';
import { initialProducts } from '../data/mockData';
import {
  fetchProductsApi,
  createProductApi,
  updateProductApi,
  deleteProductApi,
  duplicateProductApi,
  archiveProductApi,
} from '../services/api';
import { ProductFormModal } from './ProductFormModal';
import { BulkImportModal } from './BulkImportModal';

interface ProductsViewProps {
  globalSearchQuery?: string;
  onNavigateToListings?: (productId?: string) => void;
  onSearchChange?: (query: string) => void;
}

const CATEGORIES = [
  'All',
  'Audio',
  'Computer Accessories',
  'Cables & Power',
  'Office & Desk',
  'Adapters & Hubs',
  'Video & Cameras',
  'Electronics',
  'Accessories',
];

export const ProductsView: React.FC<ProductsViewProps> = ({
  globalSearchQuery = '',
  onNavigateToListings,
  onSearchChange,
}) => {
  const [products, setProducts] = useState<ProductItem[]>(initialProducts);
  const [searchQuery, setSearchQuery] = useState<string>(globalSearchQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStockFilter, setSelectedStockFilter] = useState<string>('All');
  
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState<boolean>(false);
  const [viewingProduct, setViewingProduct] = useState<ProductItem | null>(null);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<ProductItem | null>(null);
  
  // Action loading states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Sync search state when Header query changes
  useEffect(() => {
    setSearchQuery(globalSearchQuery);
  }, [globalSearchQuery]);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Load products from REST API
  const loadProducts = async () => {
    setIsLoading(true);
    try {
      const data = await fetchProductsApi();
      if (data && data.length > 0) {
        setProducts(data);
      }
    } catch (err) {
      // Retain optimistic state if offline
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  // Counts for summary metrics
  const totalCount = products.length;
  const inStockCount = products.filter((p) => p.status !== 'Archived' && p.stock >= 10).length;
  const lowStockCount = products.filter((p) => p.status !== 'Archived' && p.stock > 0 && p.stock < 10).length;
  const outOfStockCount = products.filter((p) => p.status !== 'Archived' && p.stock === 0).length;
  const archivedCount = products.filter((p) => p.status === 'Archived').length;

  // Filter products
  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === 'All' || product.category === selectedCategory;

    let matchesStock = true;
    if (selectedStockFilter === 'In Stock') {
      matchesStock = product.status !== 'Archived' && product.stock >= 10;
    } else if (selectedStockFilter === 'Low Stock') {
      matchesStock = product.status !== 'Archived' && product.stock > 0 && product.stock < 10;
    } else if (selectedStockFilter === 'Out of Stock') {
      matchesStock = product.status !== 'Archived' && product.stock === 0;
    } else if (selectedStockFilter === 'Archived') {
      matchesStock = product.status === 'Archived';
    } else if (selectedStockFilter === 'Active') {
      matchesStock = product.status === 'Active';
    }

    const effectiveQuery = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !effectiveQuery ||
      product.name.toLowerCase().includes(effectiveQuery) ||
      (product.title && product.title.toLowerCase().includes(effectiveQuery)) ||
      product.sku.toLowerCase().includes(effectiveQuery) ||
      (product.barcode && product.barcode.toLowerCase().includes(effectiveQuery)) ||
      (product.brand && product.brand.toLowerCase().includes(effectiveQuery)) ||
      product.category.toLowerCase().includes(effectiveQuery);

    return matchesCategory && matchesStock && matchesSearch;
  });

  const getStatusBadge = (status: ProductStatusType, stock: number) => {
    if (status === 'Archived') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-gray-100 text-gray-700 border border-gray-300 px-2.5 py-0.5 rounded-full">
          <Archive className="w-3 h-3 text-gray-500" />
          Archived
        </span>
      );
    }
    if (stock === 0) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full">
          <XCircle className="w-3 h-3 text-rose-600" />
          Out of Stock
        </span>
      );
    }
    if (stock < 10) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-full">
          <AlertTriangle className="w-3 h-3 text-amber-600" />
          Low Stock ({stock})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
        Active
      </span>
    );
  };

  // Save new product from ProductFormModal
  const handleSaveNewProduct = async (productData: Partial<ProductItem>) => {
    try {
      const created = await createProductApi(productData);
      setProducts([created, ...products]);
      setIsAddModalOpen(false);
      showToast(`Product "${created.name}" created successfully in master catalog.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to create product.', 'error');
      throw err;
    }
  };

  // Update existing product from ProductFormModal
  const handleSaveEditProduct = async (productData: Partial<ProductItem>) => {
    if (!editingProduct) return;
    try {
      const updated = await updateProductApi(editingProduct.id, productData);
      setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? updated : p)));
      setEditingProduct(null);
      showToast(`Product "${updated.name}" updated successfully.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to update product.', 'error');
      throw err;
    }
  };

  // Duplicate Product
  const handleDuplicateProduct = async (product: ProductItem) => {
    setIsActionLoading(true);
    try {
      const duplicated = await duplicateProductApi(product.id);
      setProducts([duplicated, ...products]);
      showToast(`Duplicated "${product.name}" as "${duplicated.name}".`);
    } catch (err: any) {
      // Local optimistic fallback
      const dup: ProductItem = {
        ...product,
        id: `prod-${Date.now()}`,
        name: `${product.name} (Copy)`,
        title: product.title ? `${product.title} (Copy)` : `${product.name} (Copy)`,
        sku: `${product.sku}-COPY-${Math.floor(100 + Math.random() * 900)}`,
        createdDate: 'Just now',
      };
      setProducts([dup, ...products]);
      showToast(`Duplicated "${product.name}" (local fallback).`);
    } finally {
      setIsActionLoading(false);
    }
  };

  // Archive Product
  const handleArchiveProduct = async (product: ProductItem) => {
    setIsActionLoading(true);
    try {
      await archiveProductApi(product.id);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, status: 'Archived' } : p))
      );
      showToast(`Archived "${product.name}". It is now hidden from active syncing.`);
    } catch (err: any) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, status: 'Archived' } : p))
      );
      showToast(`Archived "${product.name}".`);
    } finally {
      setIsActionLoading(false);
    }
  };

  // Delete Product
  const handleDeleteProduct = async () => {
    if (!deletingProduct) return;
    setIsActionLoading(true);
    try {
      await deleteProductApi(deletingProduct.id);
      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      showToast(`Deleted product "${deletingProduct.name}".`);
    } catch (err: any) {
      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      showToast(`Deleted product "${deletingProduct.name}".`);
    } finally {
      setDeletingProduct(null);
      setIsActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast message */}
      {toastMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between shadow-sm animate-in fade-in duration-200 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : toastMessage.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-indigo-50 border-indigo-200 text-indigo-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : toastMessage.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            )}
            <span className="font-medium">{toastMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-gray-500 hover:text-gray-800 cursor-pointer ml-3"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Central Product Catalog
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Single source of truth for products, images, SKUs, barcodes, variants, and multi-marketplace sync.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* Download CSV Template */}
          <a
            href="/api/products/template-csv"
            download="FlowSeller_Product_Import_Template.csv"
            className="text-xs text-gray-700 hover:text-gray-900 bg-white border border-gray-200 px-3 py-2 rounded-lg font-medium cursor-pointer flex items-center gap-1.5 shadow-xs hover:bg-gray-50 transition-colors"
            title="Download CSV Template for Bulk Upload"
          >
            <Download className="w-3.5 h-3.5 text-gray-500" />
            <span>Template</span>
          </a>

          {/* Bulk Import */}
          <button
            type="button"
            onClick={() => setIsBulkImportOpen(true)}
            className="text-xs text-indigo-700 hover:text-indigo-900 bg-indigo-50 border border-indigo-200 px-3 py-2 rounded-lg font-semibold cursor-pointer flex items-center gap-1.5 shadow-xs hover:bg-indigo-100 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
            <span>Bulk Import (CSV)</span>
          </button>

          {/* Channel Listings View Link */}
          {onNavigateToListings && (
            <button
              type="button"
              onClick={() => onNavigateToListings()}
              className="text-xs text-gray-700 hover:text-gray-900 bg-white border border-gray-200 px-3 py-2 rounded-lg font-medium cursor-pointer flex items-center gap-1.5 shadow-xs hover:bg-gray-50 transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Channel Listings</span>
            </button>
          )}

          {/* Add Product Button */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Total Catalog</span>
            <div className="text-xl font-bold text-gray-900">{totalCount} SKUs</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700">
            <Package className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-emerald-600 font-medium">In Stock</span>
            <div className="text-xl font-bold text-gray-900">{inStockCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-amber-600 font-medium">Low Stock</span>
            <div className="text-xl font-bold text-gray-900">{lowStockCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-rose-600 font-medium">Out of Stock</span>
            <div className="text-xl font-bold text-gray-900">{outOfStockCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-100">
            <XCircle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-medium">Archived</span>
            <div className="text-xl font-bold text-gray-800">{archivedCount}</div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center border border-gray-200">
            <Archive className="w-4 h-4" />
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
              placeholder="Search by name, title, SKU, barcode, brand, or category..."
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
          {(selectedCategory !== 'All' || selectedStockFilter !== 'All' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSelectedStockFilter('All');
                setSearchQuery('');
                onSearchChange?.('');
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium self-end md:self-auto cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-gray-100 text-xs">
          {/* Category Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-500 font-medium mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" />
              Category:
            </span>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-gray-900 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-500 font-medium mr-1 flex items-center gap-1">
              <Boxes className="w-3 h-3" />
              Status:
            </span>
            {['All', 'Active', 'In Stock', 'Low Stock', 'Out of Stock', 'Archived'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setSelectedStockFilter(status)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  selectedStockFilter === status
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
              {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'} found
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

      {/* Products Table (Desktop & Mobile) */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4">Product & SKU</th>
                <th className="py-3.5 px-3">Brand & Category</th>
                <th className="py-3.5 px-3 text-right">Selling Price</th>
                <th className="py-3.5 px-3 text-right">Cost & Margin</th>
                <th className="py-3.5 px-3 text-center">Stock</th>
                <th className="py-3.5 px-3 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredProducts.map((product) => {
                const numericPrice = product.numericPrice || parseFloat(product.price.replace(/[^0-9.]/g, '')) || 0;
                const numericCost = product.numericCostPrice || (product.costPrice ? parseFloat(product.costPrice.replace(/[^0-9.]/g, '')) : 0);
                const marginPct = numericPrice > 0 && numericCost > 0
                  ? Math.round(((numericPrice - numericCost) / numericPrice) * 100)
                  : null;
                const imagesCount = product.images ? product.images.length : (product.imageUrl ? 1 : 0);
                const thumb = (product.images && product.images[0]) || product.imageUrl;

                return (
                  <tr key={product.id} className="hover:bg-indigo-50/30 transition-colors group">
                    {/* Product & SKU */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg bg-gray-100 border border-gray-200 shrink-0 overflow-hidden relative flex items-center justify-center">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <Package className="w-5 h-5 text-gray-400" />
                          )}
                          {imagesCount > 1 && (
                            <span className="absolute bottom-0 right-0 bg-gray-900/80 text-white text-[9px] font-bold px-1 rounded-tl">
                              +{imagesCount - 1}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 max-w-xs">
                          <div className="font-semibold text-gray-900 truncate text-sm" title={product.title || product.name}>
                            {product.title || product.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-gray-500 flex-wrap">
                            <span className="font-mono font-medium text-gray-700 bg-gray-100 px-1.5 py-0.2 rounded border border-gray-200 text-[11px]">
                              {product.sku}
                            </span>
                            {product.barcode && (
                              <span className="text-[10px] text-gray-400 font-mono" title="Barcode / GTIN">
                                • {product.barcode}
                              </span>
                            )}
                            {product.variants && product.variants.length > 0 && (
                              <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.2 rounded font-medium">
                                {product.variants.length} variants
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Brand & Category */}
                    <td className="py-3.5 px-3">
                      <div className="text-xs font-medium text-gray-900">
                        {product.brand || 'Generic / Unbranded'}
                      </div>
                      <span className="inline-block mt-0.5 text-[11px] text-gray-500 bg-gray-50 border border-gray-200/80 px-2 py-0.5 rounded">
                        {product.category}
                      </span>
                    </td>

                    {/* Selling Price */}
                    <td className="py-3.5 px-3 text-right">
                      <div className="font-semibold text-gray-900 text-sm">
                        {product.price}
                      </div>
                      {product.taxInfo?.gstRate && (
                        <div className="text-[10px] text-gray-400">
                          {product.taxInfo.gstRate}% GST {product.taxInfo.taxInclusive ? 'incl.' : 'extra'}
                        </div>
                      )}
                    </td>

                    {/* Cost Price & Margin */}
                    <td className="py-3.5 px-3 text-right">
                      <div className="text-xs text-gray-600 font-medium">
                        {product.costPrice || '—'}
                      </div>
                      {marginPct !== null && (
                        <span className={`inline-block text-[10px] font-semibold mt-0.5 px-1.5 py-0.2 rounded ${
                          marginPct >= 30 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {marginPct}% margin
                        </span>
                      )}
                    </td>

                    {/* Stock */}
                    <td className="py-3.5 px-3 text-center">
                      <div className="font-bold text-gray-900 text-sm">
                        {product.stock}
                      </div>
                      <div className="text-[10px] text-gray-400">units</div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3 text-center">
                      {getStatusBadge(product.status, product.stock)}
                    </td>

                    {/* Action buttons */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* View Product Details */}
                        <button
                          type="button"
                          onClick={() => setViewingProduct(product)}
                          title="View Full Catalog Details"
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Edit Product */}
                        <button
                          type="button"
                          onClick={() => setEditingProduct(product)}
                          title="Edit Product"
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>

                        {/* Duplicate Product */}
                        <button
                          type="button"
                          onClick={() => handleDuplicateProduct(product)}
                          title="Duplicate Product"
                          disabled={isActionLoading}
                          className="p-1.5 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>

                        {/* Archive Product */}
                        {product.status !== 'Archived' ? (
                          <button
                            type="button"
                            onClick={() => handleArchiveProduct(product)}
                            title="Archive Product"
                            disabled={isActionLoading}
                            className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        ) : null}

                        {/* Manage Marketplace Listings */}
                        {onNavigateToListings && (
                          <button
                            type="button"
                            onClick={() => onNavigateToListings(product.id)}
                            title="Publish / Manage Marketplace Listings"
                            className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        )}

                        {/* Delete Product */}
                        <button
                          type="button"
                          onClick={() => setDeletingProduct(product)}
                          title="Delete Product"
                          disabled={isActionLoading}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile View (<md) */}
        <div className="md:hidden divide-y divide-gray-100">
          {filteredProducts.map((product) => {
            const thumb = (product.images && product.images[0]) || product.imageUrl;
            return (
              <div key={product.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-lg bg-gray-100 border border-gray-200 shrink-0 overflow-hidden flex items-center justify-center">
                    {thumb ? (
                      <img src={thumb} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-6 h-6 text-gray-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-900 text-sm truncate">{product.name}</span>
                      {getStatusBadge(product.status, product.stock)}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 font-mono">
                      <span>{product.sku}</span>
                      <span>•</span>
                      <span>{product.category}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-50">
                  <div>
                    <span className="text-gray-400">Price: </span>
                    <span className="font-bold text-gray-900">{product.price}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Stock: </span>
                    <span className="font-semibold text-gray-900">{product.stock} units</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewingProduct(product)}
                      className="p-1.5 text-gray-600 hover:bg-gray-100 rounded cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(product)}
                      className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateProduct(product)}
                      className="p-1.5 text-amber-600 hover:bg-amber-50 rounded cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProduct(product)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty state */}
        {filteredProducts.length === 0 && (
          <div className="py-12 text-center text-gray-500 px-4">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-gray-900">No products found</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? `No products match your search query "${searchQuery}".`
                : 'No products in this filter category yet.'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setSelectedStockFilter('All');
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                Reset filters
              </button>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer shadow-xs"
              >
                Add First Product
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Product Modal (ProductFormModal) */}
      <ProductFormModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveNewProduct}
        categories={CATEGORIES}
      />

      {/* Edit Product Modal (ProductFormModal) */}
      {editingProduct && (
        <ProductFormModal
          isOpen={Boolean(editingProduct)}
          onClose={() => setEditingProduct(null)}
          onSave={handleSaveEditProduct}
          initialData={editingProduct}
          categories={CATEGORIES}
        />
      )}

      {/* Bulk Import CSV Modal */}
      <BulkImportModal
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        onSuccess={() => {
          setIsBulkImportOpen(false);
          loadProducts();
          showToast('Bulk import completed. Products added to central catalog.');
        }}
        existingSkus={products.map((p) => p.sku)}
      />

      {/* View Product Details Modal */}
      {viewingProduct && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setViewingProduct(null)}
          />
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-2xl max-w-3xl w-full p-6 sm:p-7 shadow-2xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">{viewingProduct.name}</h2>
                    <p className="text-xs text-gray-500 font-mono">
                      SKU: <span className="font-semibold text-gray-800">{viewingProduct.sku}</span>
                      {viewingProduct.barcode && ` • Barcode: ${viewingProduct.barcode}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingProduct(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Image Gallery */}
              {((viewingProduct.images && viewingProduct.images.length > 0) || viewingProduct.imageUrl) && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider block">
                    Product Images ({viewingProduct.images?.length || 1})
                  </span>
                  <div className="flex items-center gap-3 overflow-x-auto pb-2">
                    {(viewingProduct.images && viewingProduct.images.length > 0
                      ? viewingProduct.images
                      : [viewingProduct.imageUrl!]
                    ).map((imgUrl, idx) => (
                      <div
                        key={idx}
                        className="w-24 h-24 rounded-xl border border-gray-200 bg-gray-50 shrink-0 overflow-hidden relative group"
                      >
                        <img src={imgUrl} alt={`Product ${idx}`} className="w-full h-full object-cover" />
                        {idx === 0 && (
                          <span className="absolute top-1 left-1 bg-indigo-600 text-white text-[9px] font-bold px-1.5 py-0.2 rounded shadow">
                            Primary
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Grid Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold block mb-0.5">Selling Price</span>
                  <span className="text-base font-bold text-gray-900">{viewingProduct.price}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold block mb-0.5">Cost Price</span>
                  <span className="text-base font-bold text-gray-700">{viewingProduct.costPrice || '—'}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold block mb-0.5">Available Stock</span>
                  <span className="text-base font-bold text-gray-900">{viewingProduct.stock} units</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold block mb-0.5">Brand & Category</span>
                  <span className="text-xs font-semibold text-gray-900 block truncate">{viewingProduct.brand || 'Generic'}</span>
                  <span className="text-[11px] text-gray-500">{viewingProduct.category}</span>
                </div>
              </div>

              {/* Physical Dimensions & Tax Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-gray-800">
                    <Scale className="w-3.5 h-3.5 text-gray-500" />
                    <span>Shipping & Dimensions</span>
                  </div>
                  <div className="text-gray-600 pt-1">
                    Weight: <span className="font-semibold text-gray-900">{viewingProduct.weight || '250g'}</span>
                  </div>
                  <div className="text-gray-600">
                    Dimensions (L x W x H):{' '}
                    <span className="font-semibold text-gray-900">
                      {viewingProduct.dimensions
                        ? `${viewingProduct.dimensions.length} x ${viewingProduct.dimensions.width} x ${viewingProduct.dimensions.height} ${viewingProduct.dimensions.unit}`
                        : '15 x 12 x 5 cm'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-gray-800">
                    <Tag className="w-3.5 h-3.5 text-gray-500" />
                    <span>Taxation & Compliance</span>
                  </div>
                  <div className="text-gray-600 pt-1">
                    HSN Code: <span className="font-mono font-semibold text-gray-900">{viewingProduct.taxInfo?.hsnCode || '85183000'}</span>
                  </div>
                  <div className="text-gray-600">
                    GST Rate:{' '}
                    <span className="font-semibold text-gray-900">
                      {viewingProduct.taxInfo?.gstRate ?? 18}% ({viewingProduct.taxInfo?.taxInclusive ?? true ? 'Inclusive' : 'Exclusive'})
                    </span>
                  </div>
                </div>
              </div>

              {/* Description */}
              {viewingProduct.description && (
                <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 text-xs">
                  <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">
                    Catalog Description
                  </span>
                  <p className="text-gray-700 leading-relaxed whitespace-pre-line">{viewingProduct.description}</p>
                </div>
              )}

              {/* Variants Table if present */}
              {viewingProduct.variants && viewingProduct.variants.length > 0 && (
                <div className="space-y-2 text-xs">
                  <span className="text-xs font-semibold text-gray-800">
                    Configured Variants ({viewingProduct.variants.length})
                  </span>
                  <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-gray-100 text-gray-600 font-semibold text-[11px]">
                        <tr>
                          <th className="py-2 px-3">Variant Name</th>
                          <th className="py-2 px-3">SKU</th>
                          <th className="py-2 px-2">Size / Color</th>
                          <th className="py-2 px-2 text-right">Price</th>
                          <th className="py-2 px-3 text-right">Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-gray-800">
                        {viewingProduct.variants.map((v) => (
                          <tr key={v.id}>
                            <td className="py-2 px-3 font-medium">{v.name}</td>
                            <td className="py-2 px-3 font-mono text-[11px]">{v.sku}</td>
                            <td className="py-2 px-2 text-gray-600">{v.size || '—'} / {v.color || '—'}</td>
                            <td className="py-2 px-2 text-right font-semibold">{v.price || viewingProduct.price}</td>
                            <td className="py-2 px-3 text-right">{v.stock}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                <div className="text-[11px] text-gray-400">
                  Created: {viewingProduct.createdDate || 'Recent'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const p = viewingProduct;
                      setViewingProduct(null);
                      setEditingProduct(p);
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg border border-gray-200 cursor-pointer flex items-center gap-1.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Product</span>
                  </button>

                  {onNavigateToListings && (
                    <button
                      type="button"
                      onClick={() => {
                        const pid = viewingProduct.id;
                        setViewingProduct(null);
                        onNavigateToListings(pid);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Prepare Marketplace Listings</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setDeletingProduct(null)}
          />
          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">Delete Product</h3>
                  <p className="text-xs text-gray-500">This action will remove the product and its associated inventory.</p>
                </div>
              </div>

              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs space-y-1">
                <div className="font-semibold text-gray-900">{deletingProduct.name}</div>
                <div className="text-gray-500 font-mono">
                  SKU: {deletingProduct.sku} • Price: {deletingProduct.price}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeletingProduct(null)}
                  className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg border border-gray-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteProduct}
                  disabled={isActionLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  {isActionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Delete Permanently</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
