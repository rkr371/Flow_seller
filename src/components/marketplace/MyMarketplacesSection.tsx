import React, { useState, useEffect } from 'react';
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ArrowRight,
  RefreshCw,
  ShoppingCart,
  Store,
  ExternalLink,
  ShieldCheck,
  Zap,
  Plus,
  PowerOff,
  Eye,
  Settings,
  X,
  FileText,
} from 'lucide-react';
import { MarketplaceCardData, MarketplaceConnectionStatus } from '../../types';
import {
  fetchMarketplacesApi,
  syncMarketplaceApi,
  disconnectMarketplaceApi,
  addMarketplaceStoreApi,
} from '../../services/api';
import { MarketplaceBrandAsset } from './MarketplaceBrandAsset';

interface MyMarketplacesSectionProps {
  onNavigateToMarketplace: (code: 'amazon' | 'flipkart' | 'meesho' | 'shopify') => void;
  onOpenSharedPublisher?: () => void;
}

export const MyMarketplacesSection: React.FC<MyMarketplacesSectionProps> = ({
  onNavigateToMarketplace,
  onOpenSharedPublisher,
}) => {
  const [marketplaces, setMarketplaces] = useState<MarketplaceCardData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [syncingCode, setSyncingCode] = useState<string | null>(null);

  // Multi-Store Modal state
  const [isAddStoreModalOpen, setIsAddStoreModalOpen] = useState<boolean>(false);
  const [addStoreData, setAddStoreData] = useState({
    code: 'shopify' as 'amazon' | 'flipkart' | 'meesho' | 'shopify',
    storeName: '',
    externalStoreId: '',
    accountName: '',
    isDemoMode: true,
  });
  const [isAddingStore, setIsAddingStore] = useState<boolean>(false);

  // Disconnect Confirmation Modal state
  const [disconnectTarget, setDisconnectTarget] = useState<MarketplaceCardData | null>(null);
  const [isDisconnecting, setIsDisconnecting] = useState<boolean>(false);

  const loadData = async () => {
    try {
      const data = await fetchMarketplacesApi();
      if (data && data.length > 0) {
        setMarketplaces(data);
      }
    } catch {
      // Retain fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQuickSync = async (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    setSyncingCode(code);
    try {
      await syncMarketplaceApi(code);
      await loadData();
    } catch {
      // Silent catch
    } finally {
      setSyncingCode(null);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget) return;
    setIsDisconnecting(true);
    try {
      await disconnectMarketplaceApi(disconnectTarget.code);
      setDisconnectTarget(null);
      await loadData();
    } catch (err: any) {
      alert(`Disconnect failed: ${err.message || 'Network error'}`);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleAddStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addStoreData.storeName.trim() || !addStoreData.externalStoreId.trim()) {
      alert('Please fill in Store Name and External Store Identifier.');
      return;
    }
    setIsAddingStore(true);
    try {
      await addMarketplaceStoreApi({
        code: addStoreData.code,
        storeName: addStoreData.storeName.trim(),
        externalStoreId: addStoreData.externalStoreId.trim(),
        accountName: addStoreData.accountName.trim() || addStoreData.externalStoreId.trim(),
        isDemoMode: addStoreData.isDemoMode,
      });
      setIsAddStoreModalOpen(false);
      setAddStoreData({
        code: 'shopify',
        storeName: '',
        externalStoreId: '',
        accountName: '',
        isDemoMode: true,
      });
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to connect new store');
    } finally {
      setIsAddingStore(false);
    }
  };

  // Module 2 Required 8 Connection Status Badges
  const getStatusBadge = (status: MarketplaceConnectionStatus, isDemoMode?: boolean) => {
    switch (status) {
      case 'Connected':
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Connected
            </span>
            {isDemoMode && (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200">
                Demo
              </span>
            )}
          </div>
        );
      case 'Authorization Pending':
      case 'Connecting':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
            <RefreshCw className="w-2.5 h-2.5 animate-spin" />
            Auth Pending
          </span>
        );
      case 'Synchronization in Progress':
      case 'Syncing':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            <RefreshCw className="w-2.5 h-2.5 animate-spin" />
            Sync in Progress
          </span>
        );
      case 'Synchronization Failed':
      case 'Sync Failed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-2.5 h-2.5" />
            Sync Failed
          </span>
        );
      case 'Permission Required':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="w-2.5 h-2.5" />
            Permission Required
          </span>
        );
      case 'Configuration Required':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
            <Settings className="w-2.5 h-2.5" />
            Config Required
          </span>
        );
      case 'Demo Mode':
      case 'Demo Connected':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            Demo Mode
          </span>
        );
      case 'Not Connected':
      case 'Disconnected':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
            <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
            Not Connected
          </span>
        );
    }
  };

  const getCardBorderHover = (code: string) => {
    switch (code.toLowerCase()) {
      case 'amazon':
        return 'hover:border-[#FF9900] hover:shadow-md';
      case 'flipkart':
        return 'hover:border-[#2874F0] hover:shadow-md';
      case 'meesho':
        return 'hover:border-[#9C27B0] hover:shadow-md';
      case 'shopify':
        return 'hover:border-[#96BF48] hover:shadow-md';
      default:
        return 'hover:border-indigo-400 hover:shadow-md';
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
      {/* Header with Title, Multi-Store Actions, and Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 tracking-tight">Marketplace Connections</h2>
              <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                {marketplaces.length} Connected Stores
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Centralized authorization, multi-store isolation, real-time inventory sync, and orders pipeline.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => setIsAddStoreModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Connect Additional Store</span>
          </button>

          {onOpenSharedPublisher && (
            <button
              type="button"
              onClick={onOpenSharedPublisher}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-indigo-600" />
              <span>Multi-Channel Publisher</span>
            </button>
          )}

          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
            title="Refresh marketplace status"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Marketplace Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {marketplaces.map((mktp) => {
          const isConnected =
            mktp.status === 'Connected' || mktp.status === 'Demo Mode' || mktp.status === 'Demo Connected';
          const total = mktp.totalListings ?? (mktp.activeListings + (mktp.pendingListings || 0));
          const published = mktp.publishedListings ?? mktp.activeListings;
          const pending = mktp.pendingListings ?? 0;
          const failed = mktp.failedListings ?? 0;
          const isSyncing = syncingCode === mktp.code;

          return (
            <div
              key={mktp.id || mktp.code}
              className={`bg-white border border-gray-200 rounded-xl p-4.5 transition-all flex flex-col justify-between group ${getCardBorderHover(
                mktp.code
              )}`}
            >
              <div>
                {/* Brand & Connection Status Row */}
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <MarketplaceBrandAsset code={mktp.code} size="md" showText />
                  <div className="shrink-0">{getStatusBadge(mktp.status, mktp.isDemoMode)}</div>
                </div>

                {/* Connected Store Name (Module 2) */}
                <div className="mb-2">
                  <div className="text-xs font-bold text-gray-900 truncate">
                    {mktp.storeName || mktp.name}
                  </div>
                  {/* Authorized Marketplace Identifier (Module 2) */}
                  <div className="text-[11px] font-mono text-gray-500 truncate bg-gray-50 px-2 py-0.5 rounded border border-gray-100 mt-1 flex items-center justify-between">
                    <span className="truncate">{mktp.externalStoreId || mktp.accountName || 'ID: Unassigned'}</span>
                    {mktp.credentialsRef && (
                      <span className="text-[9px] text-emerald-600 font-semibold uppercase">Vault</span>
                    )}
                  </div>
                </div>

                {/* Granted Permissions Badges (Module 2) */}
                {mktp.permissions && mktp.permissions.length > 0 && (
                  <div className="mb-3">
                    <div className="flex items-center gap-1 text-[10px] text-gray-400 font-medium mb-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>Permissions ({mktp.permissions.length}):</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {mktp.permissions.slice(0, 3).map((perm, idx) => (
                        <span
                          key={idx}
                          className="text-[9px] font-mono bg-slate-50 text-slate-600 border border-slate-200 px-1.5 py-0.2 rounded"
                        >
                          {perm}
                        </span>
                      ))}
                      {mktp.permissions.length > 3 && (
                        <span className="text-[9px] font-medium text-gray-400">
                          +{mktp.permissions.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Listing Stats 4-Grid */}
                <div className="grid grid-cols-4 gap-1.5 py-2 px-2 bg-gray-50/70 rounded-lg border border-gray-100 text-center text-xs">
                  <div>
                    <span className="text-[10px] text-gray-400 block font-medium">Total</span>
                    <span className="font-bold text-gray-900">{total}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-600 block font-medium">Live</span>
                    <span className="font-bold text-emerald-700">{published}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-amber-600 block font-medium">Draft</span>
                    <span className="font-bold text-amber-700">{pending}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-rose-500 block font-medium">Failed</span>
                    <span className="font-bold text-rose-600">{failed}</span>
                  </div>
                </div>

                {/* Orders & Low-Stock Alerts Row */}
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-gray-50/50 border border-gray-100">
                    <span className="text-[10px] text-gray-400 block">Orders</span>
                    <div className="flex items-center gap-1 font-bold text-gray-900">
                      <ShoppingCart className="w-3 h-3 text-gray-400" />
                      <span>{mktp.ordersCount}</span>
                      <span className="text-[10px] font-medium text-emerald-600 truncate ml-auto">
                        {mktp.salesVolume}
                      </span>
                    </div>
                  </div>

                  <div className="p-2 rounded-lg bg-gray-50/50 border border-gray-100">
                    <span className="text-[10px] text-gray-400 block">Low Stock</span>
                    <div className="flex items-center gap-1 font-bold text-gray-900">
                      {mktp.lowStockAlerts && mktp.lowStockAlerts > 0 ? (
                        <>
                          <AlertTriangle className="w-3 h-3 text-amber-600" />
                          <span className="text-amber-700">{mktp.lowStockAlerts} SKUs</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700 text-[11px] font-medium">Healthy</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Module 2 Required Action Buttons & Last Sync */}
              <div className="mt-3.5 pt-3 border-t border-gray-100 space-y-2">
                {/* Last Successful Synchronization */}
                <div className="flex items-center justify-between text-[11px] text-gray-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-gray-400" />
                    <span>Last Sync:</span>
                  </span>
                  <span className="font-medium text-gray-600">{mktp.lastSync || 'Never'}</span>
                </div>

                {/* Action Buttons Row */}
                <div className="flex items-center gap-1.5 pt-1">
                  {isConnected ? (
                    <>
                      {/* Sync Now Button */}
                      <button
                        type="button"
                        onClick={(e) => handleQuickSync(e, mktp.code)}
                        disabled={isSyncing}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors cursor-pointer"
                        title="Sync now"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-indigo-600' : ''}`} />
                        <span>Sync</span>
                      </button>

                      {/* Disconnect Button */}
                      <button
                        type="button"
                        onClick={() => setDisconnectTarget(mktp)}
                        className="inline-flex items-center justify-center p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                        title="Disconnect store"
                      >
                        <PowerOff className="w-3.5 h-3.5" />
                      </button>

                      {/* View Details Button */}
                      <button
                        type="button"
                        onClick={() => onNavigateToMarketplace(mktp.code)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Details</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {/* Connect Account Button */}
                      <button
                        type="button"
                        onClick={() => onNavigateToMarketplace(mktp.code)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shadow-xs"
                      >
                        <span>Connect Account</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>

                      {/* View Details Button */}
                      <button
                        type="button"
                        onClick={() => onNavigateToMarketplace(mktp.code)}
                        className="inline-flex items-center justify-center p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors cursor-pointer"
                        title="View setup details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Connect Additional Store (Module 4) */}
      {isAddStoreModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-gray-200">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-gray-900">Connect Additional Store</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddStoreModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddStoreSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Marketplace Provider</label>
                <select
                  value={addStoreData.code}
                  onChange={(e) => setAddStoreData({ ...addStoreData, code: e.target.value as any })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  <option value="shopify">Shopify Store (D2C)</option>
                  <option value="amazon">Amazon Seller Central (Multi-Account)</option>
                  <option value="flipkart">Flipkart Seller Hub</option>
                  <option value="meesho">Meesho Supplier Hub</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Store Display Name</label>
                <input
                  type="text"
                  placeholder="e.g. Apex US Export Store, Second Shopify Brand"
                  value={addStoreData.storeName}
                  onChange={(e) => setAddStoreData({ ...addStoreData, storeName: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  External Store Identifier (Merchant / Store ID)
                </label>
                <input
                  type="text"
                  placeholder="e.g. yourbrand-intl.myshopify.com or AMZ_SELLER_US_02"
                  value={addStoreData.externalStoreId}
                  onChange={(e) => setAddStoreData({ ...addStoreData, externalStoreId: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-[11px]"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Unique external store reference. Used for inventory and order isolation.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-100 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-indigo-950 block">Sandbox / Demo Simulation</span>
                  <span className="text-[10px] text-indigo-700">Test API operations without live customer charges.</span>
                </div>
                <input
                  type="checkbox"
                  checked={addStoreData.isDemoMode}
                  onChange={(e) => setAddStoreData({ ...addStoreData, isDemoMode: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddStoreModalOpen(false)}
                  className="px-3 py-1.5 font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingStore}
                  className="px-4 py-1.5 font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  {isAddingStore && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Connect Store</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Disconnect Confirmation */}
      {disconnectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 space-y-4 border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <PowerOff className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Disconnect {disconnectTarget.name}?</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Safe disconnect preserves all historical products, listings, and order logs.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              API tokens and sync webhooks will be deactivated. You can reconnect anytime.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setDisconnectTarget(null)}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              >
                Keep Connected
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnect}
                disabled={isDisconnecting}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                {isDisconnecting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Disconnect</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
