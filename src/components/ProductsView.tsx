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
  Boxes
} from 'lucide-react';
import { ProductItem, ProductStatusType } from '../types';
import { initialProducts } from '../data/mockData';
import { fetchProductsApi, createProductApi } from '../services/api';

interface ProductsViewProps {
  globalSearchQuery?: string;
  onNavigateToListings?: () => void;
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
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Sync search state when Header query changes
  useEffect(() => {
    setSearchQuery(globalSearchQuery);
  }, [globalSearchQuery]);

  // Load products from REST API
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setIsLoading(true);
      try {
        const data = await fetchProductsApi();
        if (isMounted && data && data.length > 0) {
          setProducts(data);
        }
      } catch (err) {
        // Silently preserve local state if network is unavailable
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadData();
    return () => { isMounted = false; };
  }, []);

  // Form state for adding new product
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: 'Audio',
    price: '',
    costPrice: '',
    stock: '',
    description: '',
  });

  const [formError, setFormError] = useState<string>('');

  // Counts for summary metrics
  const totalCount = products.length;
  const inStockCount = products.filter((p) => p.stock >= 10).length;
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock < 10).length;
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  // Filter products
  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === 'All' || product.category === selectedCategory;

    let matchesStock = true;
    if (selectedStockFilter === 'In Stock') {
      matchesStock = product.stock >= 10;
    } else if (selectedStockFilter === 'Low Stock') {
      matchesStock = product.stock > 0 && product.stock < 10;
    } else if (selectedStockFilter === 'Out of Stock') {
      matchesStock = product.stock === 0;
    }

    const effectiveQuery = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !effectiveQuery ||
      product.name.toLowerCase().includes(effectiveQuery) ||
      product.sku.toLowerCase().includes(effectiveQuery) ||
      product.category.toLowerCase().includes(effectiveQuery);

    return matchesCategory && matchesStock && matchesSearch;
  });

  const getStatusBadge = (status: ProductStatusType, stock: number) => {
    if (stock === 0) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full">
          <XCircle className="w-3 h-3 text-rose-600" />
          Out of Stock
        </span>
      );
    }
    if (stock < 10) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
          <AlertTriangle className="w-3 h-3 text-amber-600" />
          Low Stock ({stock})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
        Active
      </span>
    );
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.sku.trim() || !formData.price.trim()) {
      setFormError('Product Name, SKU, and Price are required.');
      return;
    }

    const numericStock = parseInt(formData.stock, 10) || 0;
    let computedStatus: ProductStatusType = 'Active';
    if (numericStock === 0) {
      computedStatus = 'Out of Stock';
    } else if (numericStock < 10) {
      computedStatus = 'Low Stock';
    }

    const formattedPrice = formData.price.startsWith('₹')
      ? formData.price
      : `₹${formData.price}`;

    const formattedCost = formData.costPrice
      ? formData.costPrice.startsWith('₹')
        ? formData.costPrice
        : `₹${formData.costPrice}`
      : undefined;

    const newProduct: ProductItem = {
      id: `prod-${Date.now()}`,
      name: formData.name.trim(),
      sku: formData.sku.trim().toUpperCase(),
      category: formData.category,
      price: formattedPrice,
      costPrice: formattedCost,
      stock: numericStock,
      status: computedStatus,
      description: formData.description.trim() || undefined,
      createdDate: 'Just now',
    };

    setProducts([newProduct, ...products]);
    setIsAddModalOpen(false);
    setFormError('');
    createProductApi({
      name: newProduct.name,
      sku: newProduct.sku,
      category: newProduct.category,
      price: newProduct.price,
      stock: newProduct.stock,
      description: newProduct.description,
    }).catch(() => {
      // Local optimistic state is retained
    });
    setFormData({
      name: '',
      sku: '',
      category: 'Audio',
      price: '',
      costPrice: '',
      stock: '',
      description: '',
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Products
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage your master product catalog, SKUs, pricing, and stock status.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {onNavigateToListings && (
            <button
              type="button"
              onClick={onNavigateToListings}
              className="text-xs text-indigo-600 hover:text-indigo-800 bg-white border border-gray-200 px-3 py-2 rounded-lg font-medium cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Channel Listings</span>
            </button>
          )}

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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
              placeholder="Search by product name, SKU, or category..."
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

          {/* Stock Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-500 font-medium mr-1">Stock:</span>
            {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((stockStatus) => (
              <button
                key={stockStatus}
                type="button"
                onClick={() => setSelectedStockFilter(stockStatus)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  selectedStockFilter === stockStatus
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {stockStatus}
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

      {/* Products Container: Desktop Table (md+) and Mobile Cards (phone) */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
        {/* Desktop / Laptop PC Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold text-xs uppercase tracking-wider">
                <th className="py-3.5 px-4 w-14">Image</th>
                <th className="py-3.5 px-4">Product Name</th>
                <th className="py-3.5 px-3">SKU</th>
                <th className="py-3.5 px-3">Category</th>
                <th className="py-3.5 px-3 text-right">Price</th>
                <th className="py-3.5 px-3 text-right">Stock</th>
                <th className="py-3.5 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-800">
              {filteredProducts.map((product) => (
                <tr
                  key={product.id}
                  className="hover:bg-gray-50/70 transition-colors"
                >
                  {/* Product Image */}
                  <td className="py-3.5 px-4">
                    <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-500 shrink-0">
                      <Package className="w-5 h-5 text-indigo-500" />
                    </div>
                  </td>

                  {/* Product Name & Description */}
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-gray-900 max-w-sm truncate text-sm sm:text-base" title={product.name}>
                      {product.name}
                    </div>
                    {product.description && (
                      <p className="text-xs text-gray-500 max-w-sm truncate mt-0.5">
                        {product.description}
                      </p>
                    )}
                  </td>

                  {/* SKU */}
                  <td className="py-3.5 px-3 font-mono font-bold text-gray-800">
                    {product.sku}
                  </td>

                  {/* Category */}
                  <td className="py-3.5 px-3">
                    <span className="bg-gray-100 text-gray-700 text-xs font-semibold px-2.5 py-1 rounded border border-gray-200">
                      {product.category}
                    </span>
                  </td>

                  {/* Price */}
                  <td className="py-3.5 px-3 text-right font-bold text-gray-900 text-sm sm:text-base">
                    <div>{product.price}</div>
                    {product.costPrice && (
                      <div className="text-xs text-gray-400 font-normal">Cost: {product.costPrice}</div>
                    )}
                  </td>

                  {/* Stock */}
                  <td className="py-3.5 px-3 text-right font-semibold">
                    <span
                      className={
                        product.stock === 0
                          ? 'text-rose-600 font-bold'
                          : product.stock < 10
                          ? 'text-amber-600 font-semibold'
                          : 'text-gray-900'
                      }
                    >
                      {product.stock} units
                    </span>
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    {getStatusBadge(product.status, product.stock)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Phone Screen Card View (<md) */}
        <div className="md:hidden divide-y divide-gray-100">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="p-4 hover:bg-gray-50 transition-colors space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-indigo-500 shrink-0">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-mono text-xs font-bold text-gray-900 block">
                      {product.sku}
                    </span>
                    <span className="text-[11px] text-gray-500">{product.category}</span>
                  </div>
                </div>
                <div>{getStatusBadge(product.status, product.stock)}</div>
              </div>

              <div className="text-xs font-semibold text-gray-900 line-clamp-2 leading-relaxed">
                {product.name}
              </div>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-50">
                <div>
                  <span className="text-[10px] text-gray-400 block">Selling Price</span>
                  <span className="text-sm font-bold text-gray-900">{product.price}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-gray-400 block">Current Stock</span>
                  <span
                    className={`font-semibold ${
                      product.stock === 0
                        ? 'text-rose-600 font-bold'
                        : product.stock < 10
                        ? 'text-amber-600'
                        : 'text-gray-800'
                    }`}
                  >
                    {product.stock} units
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredProducts.length === 0 && (
          <div className="p-10 text-center text-gray-500">
            <p className="text-base font-semibold text-gray-800">No products found</p>
            <p className="text-sm text-gray-500 mt-1">
              No products match &ldquo;{searchQuery}&rdquo;. Try adjusting your search criteria or add a new product.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSelectedStockFilter('All');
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

      {/* Add Product Modal Form */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsAddModalOpen(false)}
          />

          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200 z-10 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <Plus className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold text-gray-900">Add New Product</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formError && (
                <div className="mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSaveProduct} className="py-4 space-y-3.5 text-xs">
                {/* Product Name */}
                <div>
                  <label htmlFor="name" className="block font-medium text-gray-700 mb-1">
                    Product Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g. Ultra-Light Noise Cancelling Headphones"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>

                {/* SKU and Category */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sku" className="block font-medium text-gray-700 mb-1">
                      SKU <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="sku"
                      name="sku"
                      type="text"
                      required
                      value={formData.sku}
                      onChange={handleInputChange}
                      placeholder="e.g. FS-HDP-01"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="category" className="block font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <select
                      id="category"
                      name="category"
                      value={formData.category}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                    >
                      {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Price, Cost Price, Stock */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="price" className="block font-medium text-gray-700 mb-1">
                      Selling Price (₹) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="price"
                      name="price"
                      type="text"
                      required
                      value={formData.price}
                      onChange={handleInputChange}
                      placeholder="1499"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="costPrice" className="block font-medium text-gray-700 mb-1">
                      Cost Price (₹)
                    </label>
                    <input
                      id="costPrice"
                      name="costPrice"
                      type="text"
                      value={formData.costPrice}
                      onChange={handleInputChange}
                      placeholder="750"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="stock" className="block font-medium text-gray-700 mb-1">
                      Initial Stock
                    </label>
                    <input
                      id="stock"
                      name="stock"
                      type="number"
                      min="0"
                      value={formData.stock}
                      onChange={handleInputChange}
                      placeholder="25"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label htmlFor="description" className="block font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    rows={2}
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Short product overview, key specs, or package inclusions..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                  />
                </div>

                {/* Modal Buttons */}
                <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setFormError('');
                    }}
                    className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200 cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs"
                  >
                    Save Product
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
