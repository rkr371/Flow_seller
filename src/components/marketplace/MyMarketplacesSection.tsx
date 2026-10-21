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
} from 'lucide-react';
import { MarketplaceCardData, MarketplaceConnectionStatus } from '../../types';
import { fetchMarketplacesApi, syncMarketplaceApi } from '../../services/api';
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

  const getStatusBadge = (status: MarketplaceConnectionStatus, isDemoMode?: boolean) => {
    switch (status) {
      case 'Connected':
        return (
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Connected
            </span>
            {isDemoMode && (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200">
                Demo Data
              </span>
            )}
          </div>
        );
      case 'Demo Mode':
      case 'Demo Connected':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            Demo Mode
          </span>
        );
      case 'Syncing':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            <RefreshCw className="w-2.5 h-2.5 animate-spin" />
            Syncing
          </span>
        );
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
            Auth Required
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
      {/* Header with Title and Shared Product Workflow Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 tracking-tight">My Marketplaces</h2>
              <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                4 Channels
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Live operational health, listing synchronization, and multi-channel order pipelines.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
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

      {/* 4 Clickable Marketplace Cards Grid */}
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
              key={mktp.code}
              onClick={() => onNavigateToMarketplace(mktp.code as any)}
              className={`bg-white border border-gray-200 rounded-xl p-4.5 transition-all cursor-pointer flex flex-col justify-between group ${getCardBorderHover(
                mktp.code
              )}`}
            >
              <div>
                {/* Brand & Connection Status Row */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <MarketplaceBrandAsset code={mktp.code} size="md" showText />
                  <div className="shrink-0">{getStatusBadge(mktp.status, mktp.isDemoMode)}</div>
                </div>

                {/* Account / Store Identifier */}
                {mktp.accountName && (
                  <div className="text-[11px] font-mono text-gray-500 truncate mb-3 bg-gray-50 px-2 py-1 rounded border border-gray-100">
                    {mktp.accountName}
                  </div>
                )}

                {/* Listing Stats 4-Grid */}
                <div className="grid grid-cols-4 gap-1.5 py-2.5 px-2 bg-gray-50/70 rounded-lg border border-gray-100 text-center text-xs">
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
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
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

              {/* Bottom Actions and Last Sync */}
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-1 text-[11px] text-gray-400">
                  <Clock className="w-3 h-3 text-gray-400" />
                  <span>Sync: {mktp.lastSync}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {isConnected && (
                    <button
                      type="button"
                      onClick={(e) => handleQuickSync(e, mktp.code)}
                      disabled={isSyncing}
                      className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors cursor-pointer"
                      title="Sync channel now"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-indigo-600' : ''}`} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onNavigateToMarketplace(mktp.code as any)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 group-hover:bg-indigo-600 group-hover:text-white rounded-md transition-all cursor-pointer"
                  >
                    <span>{isConnected ? 'Manage' : 'Connect'}</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
