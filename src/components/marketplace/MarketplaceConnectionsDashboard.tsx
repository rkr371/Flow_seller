import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Unplug,
  X,
} from 'lucide-react';
import {
  MarketplaceConnectionView,
  MarketplaceId,
  disconnectConnectionApi,
  enableSandboxPreviewApi,
  fetchConnectionAuthUrl,
  fetchConnectionsOverview,
  isTrustedOAuthOrigin,
  syncConnectionApi,
  verifyConnectionApi,
} from '../../services/connectionsApi';

type FilterTab = 'all' | 'connected' | 'not_connected' | 'sandbox';

interface MarketplaceConnectionsDashboardProps {
  onOpenManage: (code: 'amazon' | 'flipkart' | 'meesho' | 'shopify') => void;
  onOpenSharedPublisher?: () => void;
}

interface ActiveFlowModal {
  marketplace: MarketplaceConnectionView;
  step: 'opening' | 'waiting' | 'verifying' | 'syncing' | 'done' | 'error';
  message: string;
}

const BRAND_MONOMARK: Record<MarketplaceId, { glyph: string; sub?: string }> = {
  shopify: { glyph: 'S' },
  amazon: { glyph: 'a', sub: 'smile' },
  flipkart: { glyph: 'fk' },
  meesho: { glyph: 'm' },
  myntra: { glyph: 'M' },
  etsy: { glyph: 'E' },
};

function BrandMark({ item }: { item: MarketplaceConnectionView['registry'] }) {
  const mark = BRAND_MONOMARK[item.id] || { glyph: item.shortName.slice(0, 2) };
  return (
    <div
      className="w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 relative font-extrabold select-none shadow-xs"
      style={{ backgroundColor: item.brandColor, color: item.brandTextColor }}
      aria-hidden="true"
    >
      <span className={item.id === 'flipkart' ? 'text-sm italic tracking-tight' : 'text-lg leading-none'}>
        {mark.glyph}
      </span>
      {item.id === 'amazon' && (
        <span className="absolute bottom-2 w-4 h-0.5 rounded-full bg-[#FF9900]" />
      )}
    </div>
  );
}

function StatusIndicator({ view }: { view: MarketplaceConnectionView }) {
  const { status, mode } = view.connection;

  if (mode === 'live' && status === 'connected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Connected
      </span>
    );
  }
  if (status === 'syncing') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 whitespace-nowrap">
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        Syncing now
      </span>
    );
  }
  if (status === 'authorizing' || status === 'verifying') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 whitespace-nowrap">
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        Completing sign-in
      </span>
    );
  }
  if (mode === 'sandbox' && status === 'sandbox_preview') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Preview mode
      </span>
    );
  }
  if (status === 'needs_attention' || status === 'expired') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        {status === 'expired' ? 'Sign-in expired' : 'Needs attention'}
      </span>
    );
  }
  if (status === 'configuration_required' || !view.isConfigured) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
        <Settings2 className="w-3.5 h-3.5 shrink-0" />
        {view.registry.protocol === 'partner_assisted' ? 'Assisted setup' : 'Ready for setup'}
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Not connected</span>
  );
}

export const MarketplaceConnectionsDashboard: React.FC<MarketplaceConnectionsDashboardProps> = ({
  onOpenManage,
  onOpenSharedPublisher,
}) => {
  const [marketplaces, setMarketplaces] = useState<MarketplaceConnectionView[]>([]);
  const [callbackUrl, setCallbackUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Per-card loading states
  const [syncingId, setSyncingId] = useState<MarketplaceId | null>(null);
  const [verifyingId, setVerifyingId] = useState<MarketplaceId | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<MarketplaceConnectionView | null>(null);
  const [isDisconnecting, setIsDisconnecting] = useState<boolean>(false);

  // Shopify shop address modal
  const [shopPromptTarget, setShopPromptTarget] = useState<MarketplaceConnectionView | null>(null);
  const [shopInput, setShopInput] = useState<string>('');
  const [shopError, setShopError] = useState<string | null>(null);

  // Live connection progress overlay & popup handle
  const [activeFlow, setActiveFlow] = useState<ActiveFlowModal | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Setup guide drawer (closed by default so non-technical owners see a calm screen)
  const [showAdminSetup, setShowAdminSetup] = useState<boolean>(false);
  const [copiedCallback, setCopiedCallback] = useState<boolean>(false);

  const stopPopupPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const loadMarketplaces = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    setLoadError(null);
    try {
      const data = await fetchConnectionsOverview();
      setMarketplaces(data.marketplaces);
      setCallbackUrl(data.callbackUrl || `${window.location.origin}/auth/callback`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load marketplaces.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarketplaces();
  }, [loadMarketplaces]);

  // Listen for same-origin postMessage from the official OAuth popup window
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const data = event.data as {
        type?: string;
        marketplaceId?: MarketplaceId;
        accountName?: string;
        error?: string;
      };

      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPopupPolling();
        popupRef.current = null;
        const mktpId = data.marketplaceId;

        setActiveFlow((prev) =>
          prev
            ? {
                ...prev,
                step: 'syncing',
                message: 'Your shop is verified. Bringing in your latest orders and stock...',
              }
            : null
        );

        await loadMarketplaces(true);
        setActiveFlow((prev) =>
          prev
            ? {
                ...prev,
                step: 'done',
                message: data.accountName
                  ? `${data.accountName} is connected and ready to manage.`
                  : 'Your shop is connected and syncing automatically.',
              }
            : null
        );
        setNotice({
          type: 'success',
          text: `${data.accountName || mktpId || 'Your shop'} connected successfully.`,
        });
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        stopPopupPolling();
        popupRef.current = null;
        setActiveFlow((prev) =>
          prev
            ? {
                ...prev,
                step: 'error',
                message: data.error || 'We could not finish signing in. Please try again.',
              }
            : null
        );
        await loadMarketplaces(true);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPopupPolling();
    };
  }, [loadMarketplaces]);

  const launchOAuthPopup = async (item: MarketplaceConnectionView, shopDomain?: string) => {
    setNotice(null);
    setActiveFlow({
      marketplace: item,
      step: 'opening',
      message: `Opening official ${item.registry.displayName} sign-in window...`,
    });

    try {
      const { url } = await fetchConnectionAuthUrl(item.registry.id, shopDomain);

      // Open the marketplace provider's authorization URL directly (never an internal container route)
      const width = 620;
      const height = 740;
      const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2);
      const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2);
      const popup = window.open(
        url,
        'oauth_popup',
        `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
      );

      if (!popup) {
        setActiveFlow({
          marketplace: item,
          step: 'error',
          message: 'Your browser blocked the sign-in window. Please allow popups for this site and click Connect again.',
        });
        return;
      }

      popupRef.current = popup;
      setActiveFlow({
        marketplace: item,
        step: 'waiting',
        message: `Sign in on ${item.registry.displayName} and click Approve. This window will update automatically.`,
      });

      stopPopupPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPopupPolling();
        popupRef.current = null;

        // Re-check server status in case the provider cleared window.opener (COOP)
        const latest = await fetchConnectionsOverview().catch(() => null);
        if (latest) {
          setMarketplaces(latest.marketplaces);
          const refreshed = latest.marketplaces.find((m) => m.registry.id === item.registry.id);
          if (refreshed?.connection.status === 'connected' && refreshed.connection.mode === 'live') {
            setActiveFlow({
              marketplace: refreshed,
              step: 'done',
              message: `${refreshed.connection.accountName || item.registry.displayName} is now connected.`,
            });
            return;
          }
        }
        setActiveFlow(null);
      }, 500);
    } catch (err) {
      setActiveFlow({
        marketplace: item,
        step: 'error',
        message: err instanceof Error ? err.message : 'Unable to start sign-in.',
      });
    }
  };

  const handleConnectClick = (item: MarketplaceConnectionView) => {
    setNotice(null);
    if (!item.isConfigured) {
      setShowAdminSetup(true);
      setNotice({
        type: 'info',
        text: `${item.registry.displayName} needs marketplace app setup by an admin before live sign-in opens. You can also try Preview Mode below.`,
      });
      return;
    }

    if (item.registry.requiresShopInput) {
      setShopInput('');
      setShopError(null);
      setShopPromptTarget(item);
      return;
    }

    void launchOAuthPopup(item);
  };

  const handleShopSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopPromptTarget) return;
    const cleaned = shopInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const stripped = cleaned.replace(/\.myshopify\.com$/, '');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(stripped)) {
      setShopError('Please enter only your store name (letters, numbers, and hyphens).');
      return;
    }
    const target = shopPromptTarget;
    setShopPromptTarget(null);
    void launchOAuthPopup(target, `${stripped}.myshopify.com`);
  };

  const handleSyncNow = async (item: MarketplaceConnectionView) => {
    setSyncingId(item.registry.id);
    setNotice(null);
    try {
      const { snapshot } = await syncConnectionApi(item.registry.id);
      await loadMarketplaces(true);
      if (snapshot.mode === 'sandbox') {
        setNotice({
          type: 'info',
          text: `${item.registry.displayName} is in Preview Mode. Connect a real account to sync live orders.`,
        });
      } else {
        setNotice({
          type: 'success',
          text: `${item.registry.displayName} synced: ${snapshot.ordersSynced} orders, ${snapshot.productsSynced} products updated.`,
        });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : `Could not sync ${item.registry.displayName}.`,
      });
      await loadMarketplaces(true);
    } finally {
      setSyncingId(null);
    }
  };

  const handleVerify = async (item: MarketplaceConnectionView) => {
    setVerifyingId(item.registry.id);
    setNotice(null);
    try {
      const { marketplace } = await verifyConnectionApi(item.registry.id);
      await loadMarketplaces(true);
      setNotice({
        type: marketplace.health.state === 'error' ? 'error' : 'success',
        text: `${item.registry.displayName}: ${marketplace.health.message}`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Verification failed.',
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const handleEnablePreview = async (item: MarketplaceConnectionView) => {
    setNotice(null);
    try {
      await enableSandboxPreviewApi(item.registry.id);
      await loadMarketplaces(true);
      setNotice({
        type: 'info',
        text: `${item.registry.displayName} opened in Preview Mode. No live store data or credentials are used.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not open preview mode.',
      });
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget) return;
    setIsDisconnecting(true);
    try {
      await disconnectConnectionApi(disconnectTarget.registry.id);
      setNotice({
        type: 'success',
        text: `${disconnectTarget.registry.displayName} disconnected. Your past orders and products are safely preserved.`,
      });
      setDisconnectTarget(null);
      await loadMarketplaces(true);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not disconnect shop.',
      });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleCopyCallbackUrl = async () => {
    const urlToCopy = callbackUrl || `${window.location.origin}/auth/callback`;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedCallback(true);
      setTimeout(() => setCopiedCallback(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const stats = useMemo(() => {
    const liveConnected = marketplaces.filter(
      (m) => m.connection.mode === 'live' && m.connection.status === 'connected'
    ).length;
    const syncing = marketplaces.filter((m) => m.connection.status === 'syncing').length;
    const attention = marketplaces.filter(
      (m) => m.connection.status === 'needs_attention' || m.connection.status === 'expired'
    ).length;
    const sandbox = marketplaces.filter((m) => m.connection.mode === 'sandbox').length;
    return { liveConnected, syncing, attention, sandbox, total: marketplaces.length };
  }, [marketplaces]);

  const filteredMarketplaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return marketplaces.filter((item) => {
      if (q) {
        const hay = `${item.registry.displayName} ${item.registry.tagline} ${item.connection.accountName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (activeFilter === 'connected') {
        return item.connection.mode === 'live' && item.connection.status === 'connected';
      }
      if (activeFilter === 'not_connected') {
        return item.connection.mode === 'none';
      }
      if (activeFilter === 'sandbox') {
        return item.connection.mode === 'sandbox';
      }
      return true;
    });
  }, [marketplaces, activeFilter, searchQuery]);

  const displayCallbackUrl = callbackUrl || `${window.location.origin}/auth/callback`;

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="max-w-2xl">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Connect your sales channels in one click
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Sign in directly on each marketplace&apos;s official page—just like signing in with Google.
              No passwords, API keys, or technical setup needed.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadMarketplaces()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh status
            </button>
            {onOpenSharedPublisher && (
              <button
                type="button"
                onClick={onOpenSharedPublisher}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Publish product
              </button>
            )}
          </div>
        </div>

        {/* Clean 4-column summary metrics with hairline dividers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 pt-4">
          <div className="pr-4 py-2 lg:py-0">
            <div className="text-xs text-slate-500">Connected live</div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
              {stats.liveConnected}
              <span className="text-sm font-normal text-slate-400"> / {stats.total}</span>
            </div>
          </div>
          <div className="lg:px-6 pl-4 py-2 lg:py-0">
            <div className="text-xs text-slate-500">Active sync jobs</div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
              {stats.syncing}
            </div>
          </div>
          <div className="lg:px-6 pr-4 py-2 lg:py-0">
            <div className="text-xs text-slate-500">Needs attention</div>
            <div className={`text-2xl font-semibold tabular-nums mt-0.5 ${stats.attention > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {stats.attention}
            </div>
          </div>
          <div className="lg:pl-6 pl-4 py-2 lg:py-0">
            <div className="text-xs text-slate-500">Preview mode</div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
              {stats.sandbox}
            </div>
          </div>
        </div>
      </section>

      {/* Inline Feedback Banner */}
      {notice && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
            ) : notice.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-slate-500 hover:text-slate-800 p-0.5 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(
            [
              { id: 'all', label: 'All channels' },
              { id: 'connected', label: 'Connected' },
              { id: 'not_connected', label: 'Not connected' },
              { id: 'sandbox', label: 'Preview' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find a marketplace..."
            aria-label="Search marketplaces"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
          />
        </div>
      </div>

      {/* Loading / Error / Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-slate-200" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-28 bg-slate-200 rounded" />
                  <div className="h-3 w-40 bg-slate-100 rounded" />
                </div>
              </div>
              <div className="h-10 bg-slate-100 rounded" />
              <div className="h-10 bg-slate-200 rounded-lg" />
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="bg-white border border-rose-200 rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-medium text-rose-700">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadMarketplaces()}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : filteredMarketplaces.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No marketplaces match your filter</p>
          <p className="text-xs text-slate-500">Switch back to all channels or clear your search term.</p>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('all');
              setSearchQuery('');
            }}
            className="mt-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Show all channels
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredMarketplaces.map((item) => {
            const { registry, connection, health } = item;
            const isLive = connection.mode === 'live' && connection.status === 'connected';
            const isSandbox = connection.mode === 'sandbox' && connection.status === 'sandbox_preview';
            const needsReconnect =
              connection.status === 'expired' || connection.status === 'needs_attention';
            const isSyncing = syncingId === registry.id || connection.status === 'syncing';
            const isVerifying = verifyingId === registry.id;
            const capabilityList = [
              registry.capabilities.orders ? 'Orders' : null,
              registry.capabilities.inventory ? 'Inventory' : null,
              registry.capabilities.catalog ? 'Listings' : null,
              registry.capabilities.returns ? 'Returns' : null,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <article
                key={registry.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between transition-shadow hover:shadow-sm"
              >
                <div className="space-y-4">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <BrandMark item={registry} />
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 truncate">
                          {registry.displayName}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">{registry.regionLabel}</p>
                      </div>
                    </div>
                    <StatusIndicator view={item} />
                  </div>

                  {/* Plain-language summary */}
                  <p className="text-sm text-slate-600 leading-relaxed">{registry.description}</p>

                  {/* Quiet unboxed capabilities */}
                  <div className="text-xs text-slate-500">{capabilityList}</div>

                  {/* Account & Sync summary (single hairline divider, no nested card box) */}
                  {(isLive || isSandbox || needsReconnect) && (
                    <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Account</span>
                        <span className="font-medium text-slate-900 truncate max-w-[190px]">
                          {connection.accountName || connection.accountId || 'Linked account'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Last synced</span>
                        <span className="font-medium text-slate-900 tabular-nums">
                          {connection.lastSyncLabel}
                        </span>
                      </div>
                      {isLive && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Synced items</span>
                          <span className="font-mono text-slate-800 tabular-nums">
                            {connection.lastSyncStats.orders} orders · {connection.lastSyncStats.products} products
                          </span>
                        </div>
                      )}
                      {isSandbox && (
                        <p className="text-xs text-amber-800 pt-1">
                          Preview only — no live store credentials or real orders are connected.
                        </p>
                      )}
                      {needsReconnect && (
                        <p className="text-xs text-rose-700 pt-1 leading-snug">
                          {connection.lastError || health.message}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Honest note when partner setup is required */}
                  {!isLive && !isSandbox && !needsReconnect && !item.isConfigured && (
                    <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                      {registry.connectionNote ||
                        'Live one-click sign-in turns on once marketplace app credentials are configured.'}
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="pt-5 mt-5 border-t border-slate-100 space-y-2">
                  {isLive || isSandbox ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => void handleSyncNow(item)}
                        disabled={isSyncing}
                        className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        {isSyncing ? 'Syncing' : 'Sync now'}
                      </button>

                      {isLive && (
                        <button
                          type="button"
                          onClick={() => void handleVerify(item)}
                          disabled={isVerifying}
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                          title="Verify account connection"
                        >
                          {isVerifying ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          Check
                        </button>
                      )}

                      {registry.supportsLegacyDetailView && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenManage(registry.id as 'amazon' | 'flipkart' | 'meesho' | 'shopify')
                          }
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Manage
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setDisconnectTarget(item)}
                        className="inline-flex items-center justify-center p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                        title={`Disconnect ${registry.displayName}`}
                        aria-label={`Disconnect ${registry.displayName}`}
                      >
                        <Unplug className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : needsReconnect ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleConnectClick(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Reconnect {registry.shortName}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisconnectTarget(item)}
                        className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Disconnect
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => handleConnectClick(item)}
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          item.isConfigured
                            ? 'bg-slate-900 hover:bg-slate-800 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <span>
                          {item.isConfigured
                            ? `Connect ${registry.shortName}`
                            : registry.protocol === 'partner_assisted'
                            ? 'View assisted options'
                            : `Set up ${registry.shortName}`}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                      </button>

                      <div className="flex items-center justify-between text-xs pt-0.5">
                        {registry.sandboxAvailable ? (
                          <button
                            type="button"
                            onClick={() => void handleEnablePreview(item)}
                            className="text-slate-500 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                          >
                            Try preview mode
                          </button>
                        ) : (
                          <span />
                        )}
                        {registry.supportsLegacyDetailView && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenManage(registry.id as 'amazon' | 'flipkart' | 'meesho' | 'shopify')
                            }
                            className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            Open workspace
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Calm Security Reassurance */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>
            Authorization tokens are encrypted on the server. Your marketplace passwords are never requested or stored.
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAdminSetup((prev) => !prev)}
          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          <span>Admin OAuth setup details</span>
          {showAdminSetup ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible Admin OAuth Setup Reference (hidden by default from shop owners) */}
      {showAdminSetup && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 text-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                One-time OAuth app setup (for store administrators)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Register this redirect URL once in your marketplace developer console, then save each provider&apos;s Client ID and Client Secret in server secrets.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <code className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 break-all">
              {displayCallbackUrl}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyCallbackUrl()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedCallback ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCallback ? 'Copied' : 'Copy URL'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-t border-slate-100">
              <thead>
                <tr className="text-slate-500 border-b border-slate-100">
                  <th className="py-2.5 pr-4 font-medium">Marketplace</th>
                  <th className="py-2.5 px-4 font-medium">Server status</th>
                  <th className="py-2.5 px-4 font-medium">Required secret names</th>
                  <th className="py-2.5 pl-4 font-medium text-right">Developer portal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {marketplaces.map((item) => (
                  <tr key={item.registry.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {item.registry.displayName}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {item.isConfigured ? (
                        <span className="text-emerald-700 font-medium">Ready</span>
                      ) : item.registry.protocol === 'partner_assisted' ? (
                        <span className="text-slate-500">Partner access only</span>
                      ) : (
                        <span className="text-amber-700">Needs server secrets</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">
                      {item.registry.requiredEnvVars.length > 0
                        ? item.registry.requiredEnvVars.join(', ')
                        : '—'}
                    </td>
                    <td className="py-2.5 pl-4 text-right whitespace-nowrap">
                      <a
                        href={item.registry.developerPortalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 underline underline-offset-2"
                      >
                        Open
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Shopify 1-Field Store Address Prompt */}
      {shopPromptTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrandMark item={shopPromptTarget.registry} />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Connect your Shopify store
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    We will open Shopify&apos;s official sign-in page next.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShopPromptTarget(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleShopSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {shopPromptTarget.registry.shopInputLabel || 'Store address'}
                </label>
                <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-slate-900/10 focus-within:border-slate-500">
                  <input
                    type="text"
                    value={shopInput}
                    onChange={(e) => {
                      setShopInput(e.target.value);
                      setShopError(null);
                    }}
                    placeholder={shopPromptTarget.registry.shopInputPlaceholder || 'my-shop'}
                    autoFocus
                    className="flex-1 px-3 py-2.5 text-sm text-slate-900 focus:outline-none"
                  />
                  <span className="px-3 py-2.5 bg-slate-50 border-l border-slate-200 text-xs text-slate-500 font-mono">
                    {shopPromptTarget.registry.shopInputSuffix || '.myshopify.com'}
                  </span>
                </div>
                {shopError && <p className="text-xs text-rose-600 mt-1.5">{shopError}</p>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShopPromptTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Continue to Shopify
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Guided Connection Progress Modal */}
      {activeFlow && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrandMark item={activeFlow.marketplace.registry} />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {activeFlow.step === 'done'
                      ? `${activeFlow.marketplace.registry.displayName} connected`
                      : activeFlow.step === 'error'
                      ? 'Could not complete sign-in'
                      : `Connecting ${activeFlow.marketplace.registry.displayName}`}
                  </h3>
                  <p className="text-xs text-slate-500">Official secure sign-in</p>
                </div>
              </div>
              {(activeFlow.step === 'done' || activeFlow.step === 'error') && (
                <button
                  type="button"
                  onClick={() => setActiveFlow(null)}
                  className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-3 text-xs">
              {(
                [
                  { id: 'waiting', label: `Approve access on ${activeFlow.marketplace.registry.displayName}` },
                  { id: 'verifying', label: 'Verify account and store permissions' },
                  { id: 'syncing', label: 'Start syncing orders, stock, and catalog' },
                ] as const
              ).map((stage, index) => {
                const order = { opening: 0, waiting: 0, verifying: 1, syncing: 2, done: 3, error: -1 };
                const currentIdx = order[activeFlow.step];
                const completed = activeFlow.step === 'done' || currentIdx > index;
                const active = activeFlow.step !== 'error' && activeFlow.step !== 'done' && currentIdx === index;

                return (
                  <div key={stage.id} className="flex items-center gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                        completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : active
                          ? 'border-slate-900 text-slate-900'
                          : 'border-slate-200 text-slate-400'
                      }`}
                    >
                      {completed ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : active ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span className="tabular-nums">{index + 1}</span>
                      )}
                    </div>
                    <span className={completed || active ? 'text-slate-900 font-medium' : 'text-slate-400'}>
                      {stage.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <p
              className={`text-sm leading-relaxed pt-2 border-t border-slate-100 ${
                activeFlow.step === 'error' ? 'text-rose-700' : 'text-slate-600'
              }`}
            >
              {activeFlow.message}
            </p>

            <div className="flex items-center justify-end gap-2">
              {activeFlow.step === 'waiting' && (
                <button
                  type="button"
                  onClick={() => {
                    stopPopupPolling();
                    popupRef.current = null;
                    setActiveFlow(null);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              )}
              {(activeFlow.step === 'done' || activeFlow.step === 'error') && (
                <button
                  type="button"
                  onClick={() => setActiveFlow(null)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Safe Disconnect Confirmation Modal */}
      {disconnectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-sm w-full p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Disconnect {disconnectTarget.registry.displayName}?
              </h3>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                Your saved access tokens will be removed immediately. All past orders, products, and reports stay safe in your account.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDisconnectTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Keep connected
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDisconnect()}
                disabled={isDisconnecting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {isDisconnecting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
