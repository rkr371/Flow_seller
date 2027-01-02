import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  FlaskConical,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Store,
  Unplug,
  XCircle,
} from 'lucide-react';
import {
  AmazonConnectionDTO,
  AmazonEnvironment,
  AmazonOverviewResponse,
  AmazonRegion,
  SandboxRunReport,
  disconnectAmazonConnection,
  fetchAmazonOAuthUrl,
  fetchAmazonOverview,
  runAmazonSandboxVerification,
  syncAmazonConnection,
  verifyAmazonConnection,
} from '../services/amazonApi';

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusLabel({
  status,
  flowStep,
}: {
  status: AmazonConnectionDTO['status'];
  flowStep?: 'authorizing' | 'verifying' | null;
}) {
  const effective = flowStep || status;

  switch (effective) {
    case 'connected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Connected
        </span>
      );
    case 'authorizing':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Authorizing
        </span>
      );
    case 'verifying':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Verifying
        </span>
      );
    case 'expired':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <AlertTriangle className="w-3.5 h-3.5" />
          Connection expired
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
          <XCircle className="w-3.5 h-3.5" />
          Needs attention
        </span>
      );
    case 'disconnected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Unplug className="w-3.5 h-3.5" />
          Disconnected
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          Not connected
        </span>
      );
  }
}

export const AmazonConnectionCard: React.FC = () => {
  const [activeEnv, setActiveEnv] = useState<AmazonEnvironment>('production');
  const [overview, setOverview] = useState<AmazonOverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedMarketplaceId, setSelectedMarketplaceId] = useState<string>('A21TJRUUN4KGV');
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const [flowStep, setFlowStep] = useState<'authorizing' | 'verifying' | null>(null);
  const [busyConnectionId, setBusyConnectionId] = useState<string | null>(null);
  const [sandboxLoading, setSandboxLoading] = useState<boolean>(false);
  const [sandboxReport, setSandboxReport] = useState<SandboxRunReport | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<AmazonConnectionDTO | null>(null);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [copiedCallback, setCopiedCallback] = useState<boolean>(false);

  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const data = await fetchAmazonOverview();
      setOverview(data);
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Unable to load Amazon connection status.' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;

      const data = event.data as {
        type?: string;
        marketplaceId?: string;
        accountName?: string;
        error?: string;
      };

      if (data?.marketplaceId && data.marketplaceId !== 'amazon') return;

      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setFlowStep('verifying');
        await loadOverview(true);
        setFlowStep(null);
        setNotice({
          type: 'success',
          text: `${data.accountName || 'Amazon account'} verified and connected successfully.`,
        });
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setFlowStep(null);
        setNotice({
          type: 'error',
          text: data.error || 'Amazon authorization could not be completed.',
        });
        await loadOverview(true);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [loadOverview]);

  const selectedMarketplace = useMemo(() => {
    return (
      overview?.marketplaceCatalog.find((m) => m.marketplaceId === selectedMarketplaceId) || {
        marketplaceId: 'A21TJRUUN4KGV',
        name: 'Amazon.in',
        country: 'India',
        countryCode: 'IN',
        currency: 'INR',
        region: 'eu' as AmazonRegion,
      }
    );
  }, [overview, selectedMarketplaceId]);

  const visibleConnections = useMemo(() => {
    if (!overview) return [];
    return overview.connections.filter((c) => c.environment === activeEnv);
  }, [overview, activeEnv]);

  const visibleHistory = useMemo(() => {
    if (!overview) return [];
    return overview.syncHistory.filter((h) => h.environment === activeEnv);
  }, [overview, activeEnv]);

  const handleConnectAmazon = async (reconnectConnectionId?: string, overrideMarketplaceId?: string, overrideRegion?: AmazonRegion) => {
    setNotice(null);

    if (!overview?.productionConfig.configured) {
      setNotice({
        type: 'info',
        text: `Production Amazon OAuth is awaiting developer approval credentials (${overview?.productionConfig.missing.join(', ') || 'AMAZON_APP_ID, AMAZON_CLIENT_ID, AMAZON_CLIENT_SECRET'}). Switch to Sandbox (TEST DATA) to test SP-API endpoints now.`,
      });
      return;
    }

    const width = 560;
    const height = 720;
    const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
    const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);

    const popup = window.open(
      'about:blank',
      'amazon_spapi_oauth',
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,status=no`
    );

    if (!popup) {
      setNotice({
        type: 'error',
        text: 'Popup was blocked by your browser. Please allow popups for this site and click Connect Amazon again.',
      });
      return;
    }

    popupRef.current = popup;
    setFlowStep('authorizing');

    try {
      const data = await fetchAmazonOAuthUrl({
        marketplaceId: overrideMarketplaceId || selectedMarketplace.marketplaceId,
        region: overrideRegion || selectedMarketplace.region,
        reconnectConnectionId,
      });

      popup.location.href = data.url;

      stopPolling();
      pollRef.current = window.setInterval(() => {
        if (!popupRef.current || popupRef.current.closed) {
          stopPolling();
          popupRef.current = null;
          setFlowStep((prev) => (prev === 'authorizing' ? null : prev));
          void loadOverview(true);
        }
      }, 650);
    } catch (err: any) {
      stopPolling();
      try {
        popup.close();
      } catch {}
      popupRef.current = null;
      setFlowStep(null);
      setNotice({ type: 'error', text: err?.message || 'Unable to start Amazon authorization.' });
    }
  };

  const handleRunSandboxTest = async () => {
    setNotice(null);
    setSandboxLoading(true);
    try {
      const report = await runAmazonSandboxVerification();
      setSandboxReport(report);
      await loadOverview(true);
      setNotice({
        type: report.overallStatus === 'failed' ? 'error' : 'success',
        text:
          report.overallStatus === 'passed'
            ? 'All Amazon Sandbox SP-API checks passed [TEST DATA].'
            : report.overallStatus === 'partial'
            ? 'Some Amazon Sandbox checks succeeded. Inspect details below [TEST DATA].'
            : 'Amazon Sandbox checks failed. Verify your sandbox credentials and region.',
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Sandbox verification failed.' });
    } finally {
      setSandboxLoading(false);
    }
  };

  const handleVerify = async (conn: AmazonConnectionDTO) => {
    setNotice(null);
    setBusyConnectionId(conn.connectionId);
    try {
      await verifyAmazonConnection(conn.connectionId);
      await loadOverview(true);
      setNotice({
        type: 'success',
        text: `${conn.accountLabel} verified successfully.${conn.isTestData ? ' [TEST DATA]' : ''}`,
      });
    } catch (err: any) {
      await loadOverview(true);
      setNotice({ type: 'error', text: err?.message || 'Verification failed.' });
    } finally {
      setBusyConnectionId(null);
    }
  };

  const handleSync = async (conn: AmazonConnectionDTO) => {
    setNotice(null);
    setBusyConnectionId(conn.connectionId);
    try {
      const res = await syncAmazonConnection(conn.connectionId);
      if (res.report) setSandboxReport(res.report);
      await loadOverview(true);
      setNotice({
        type: 'success',
        text: res.isTestData
          ? 'Sandbox sync completed [TEST DATA].'
          : `Synced ${res.ordersCount ?? 0} order(s) and ${res.inventoryCount ?? 0} inventory record(s).`,
      });
    } catch (err: any) {
      await loadOverview(true);
      setNotice({ type: 'error', text: err?.message || 'Sync failed.' });
    } finally {
      setBusyConnectionId(null);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget) return;
    setBusyConnectionId(disconnectTarget.connectionId);
    setNotice(null);
    try {
      await disconnectAmazonConnection(disconnectTarget.connectionId);
      setDisconnectTarget(null);
      await loadOverview(true);
      setNotice({
        type: 'info',
        text: 'Amazon account disconnected and stored refresh token cleared. Historical synced data is preserved.',
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Could not disconnect account.' });
    } finally {
      setBusyConnectionId(null);
    }
  };

  const handleCopyCallback = async () => {
    const url = overview?.callbackUrl || `${window.location.origin}/auth/callback`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 2000);
    } catch {}
  };

  if (isLoading && !overview) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center justify-center gap-2.5 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
        <span>Loading Amazon SP-API connections...</span>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#232F3E] text-[#FF9900] flex items-center justify-center font-extrabold text-lg shrink-0 select-none">
            a
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Amazon Selling Partner (SP-API)</h2>
            <p className="text-xs text-slate-500">
              Multi-seller OAuth connection manager — no manual API keys or seller passwords required.
            </p>
          </div>
        </div>

        {/* Strict Environment Switcher */}
        <div className="inline-flex rounded-lg bg-slate-100 p-1 self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeEnv === 'production'}
            onClick={() => {
              setActiveEnv('production');
              setNotice(null);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeEnv === 'production'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Production (Live)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeEnv === 'sandbox'}
            onClick={() => {
              setActiveEnv('sandbox');
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeEnv === 'sandbox'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Sandbox (Test Data)
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Persistence Notice */}
        {overview && !overview.persistedInMongo && (
          <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
            <Database className="w-4 h-4 shrink-0" />
            <span>
              MongoDB Atlas is not connected yet (<span className="font-mono font-semibold">MONGODB_URI</span> missing). Connections shown here are temporary until MongoDB Atlas is configured.
            </span>
          </div>
        )}

        {/* Active Feedback Banner */}
        {notice && (
          <div
            className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-start gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : notice.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-sky-50 border-sky-200 text-sky-800'
            }`}
          >
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : notice.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{notice.text}</span>
          </div>
        )}

        {/* Live Flow Indicator */}
        {flowStep && (
          <div className="px-4 py-3 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-medium text-sky-900">
              <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
              <span>
                {flowStep === 'authorizing'
                  ? 'Authorizing — complete sign-in and approval in the Amazon Seller Central popup.'
                  : 'Verifying your authorized Amazon Seller Central account...'}
              </span>
            </div>
          </div>
        )}

        {/* ----------------- PRODUCTION TAB ----------------- */}
        {activeEnv === 'production' ? (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    Connect a Live Amazon Seller Account
                  </span>
                  {overview?.productionConfig.configured ? (
                    <span className="text-xs font-medium text-emerald-700">OAuth ready</span>
                  ) : (
                    <span className="text-xs font-medium text-amber-700">
                      Awaiting public developer approval
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  You will be redirected to Amazon’s official Seller Central approval page to sign in directly. We never ask for your password, OTP, or API keys.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <label htmlFor="amz-marketplace-select" className="text-xs font-medium text-slate-600">
                    Primary marketplace:
                  </label>
                  <select
                    id="amz-marketplace-select"
                    value={selectedMarketplaceId}
                    onChange={(e) => setSelectedMarketplaceId(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {(overview?.marketplaceCatalog || []).map((m) => (
                      <option key={m.marketplaceId} value={m.marketplaceId}>
                        {m.country} — {m.name} ({m.region.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleConnectAmazon()}
                disabled={flowStep !== null}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#232F3E] hover:bg-[#1a2430] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {flowStep === 'authorizing' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF9900]" />
                    Authorizing...
                  </>
                ) : flowStep === 'verifying' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF9900]" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Store className="w-4 h-4 text-[#FF9900]" />
                    Connect Amazon
                  </>
                )}
              </button>
            </div>

            {!overview?.productionConfig.configured && (
              <div className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3.5 space-y-2 bg-white">
                <p className="font-semibold text-slate-800">
                  Production OAuth setup pending approval
                </p>
                <p>
                  Once Amazon approves your public developer profile, add{' '}
                  <span className="font-mono font-semibold">AMAZON_APP_ID</span>,{' '}
                  <span className="font-mono font-semibold">AMAZON_CLIENT_ID</span>, and{' '}
                  <span className="font-mono font-semibold">AMAZON_CLIENT_SECRET</span> in Settings &gt; Secrets. India (<span className="font-mono">amazon.in</span>) automatically routes to the official <span className="font-mono">eu</span> SP-API region.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-slate-500">Registered callback URL:</span>
                  <code className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[11px] break-all">
                    {overview?.callbackUrl || `${window.location.origin}/auth/callback`}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCallback}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    {copiedCallback ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCallback ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ----------------- SANDBOX TAB ----------------- */
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-amber-700" />
                  <span className="text-sm font-semibold text-amber-950">
                    Isolated Amazon SP-API Sandbox — TEST DATA
                  </span>
                </div>
                <p className="text-xs text-amber-900/80 leading-relaxed">
                  Calls official Amazon Sandbox endpoints only (<span className="font-mono">{overview?.sandboxConfig.endpoint}</span>). Never mixes with production credentials or shows as a live seller connection.
                </p>
                {overview && !overview.sandboxConfig.configured && (
                  <p className="text-xs text-rose-700 font-medium pt-1">
                    Missing server secrets: <span className="font-mono">{overview.sandboxConfig.missing.join(', ')}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleRunSandboxTest}
                disabled={sandboxLoading || !overview?.sandboxConfig.configured}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {sandboxLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Testing Sandbox...
                  </>
                ) : (
                  <>
                    <FlaskConical className="w-4 h-4" />
                    Run Sandbox Test
                  </>
                )}
              </button>
            </div>

            {sandboxReport && (
              <div className="border border-amber-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-amber-100/70 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-950">
                    TEST DATA — Sandbox Report ({sandboxReport.overallStatus.toUpperCase()})
                  </span>
                  <span className="text-amber-900/80 font-mono">
                    {sandboxReport.sandboxEndpoint} · {sandboxReport.marketplaceId}
                  </span>
                </div>
                <div className="divide-y divide-slate-200">
                  {sandboxReport.operations.map((op) => (
                    <div key={op.operation} className="px-4 py-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-800">{op.operation}</span>
                        <span
                          className={`font-semibold ${
                            op.status === 'passed' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {op.status === 'passed' ? 'PASSED' : 'FAILED'} · {op.durationMs}ms
                        </span>
                      </div>
                      <p className="text-slate-600">{op.summary}</p>
                      {op.error && <p className="text-rose-700 font-medium">{op.error}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ----------------- CONNECTED ACCOUNTS LIST ----------------- */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {activeEnv === 'sandbox'
                ? 'Sandbox Test Records (TEST DATA)'
                : 'Connected Amazon Seller Accounts'}
            </h3>
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              {showHistory ? 'Hide sync history' : 'Sync history'}
            </button>
          </div>

          {visibleConnections.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
              {activeEnv === 'sandbox'
                ? 'No Sandbox verification run yet. Configure AMAZON_SANDBOX_* secrets and click Run Sandbox Test.'
                : 'No live Amazon seller account connected yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleConnections.map((conn) => {
                const isBusy = busyConnectionId === conn.connectionId;
                return (
                  <div
                    key={conn.connectionId}
                    className={`rounded-lg border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                      conn.isTestData ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {conn.accountLabel}
                        </span>
                        <StatusLabel
                          status={conn.status}
                          flowStep={isBusy && conn.status === 'verifying' ? 'verifying' : null}
                        />
                        {conn.isTestData && (
                          <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800">
                            TEST DATA
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span>
                          Seller ID: <strong className="font-mono text-slate-700">{conn.amazonSellerId}</strong>
                        </span>
                        <span>
                          Region: <strong className="uppercase text-slate-700">{conn.region}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Last synchronization: <strong className="text-slate-700">{formatTimestamp(conn.lastSyncAt)}</strong>
                        </span>
                      </div>

                      {conn.lastSyncError && (
                        <p className="text-xs text-rose-700 pt-0.5">{conn.lastSyncError}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(conn.status === 'expired' || conn.status === 'error' || conn.status === 'disconnected') &&
                        conn.environment === 'production' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleConnectAmazon(
                                conn.connectionId,
                                conn.marketplaceIds[0],
                                conn.region
                              )
                            }
                            disabled={isBusy || flowStep !== null}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#232F3E] hover:bg-[#1a2430] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Reconnect
                          </button>
                        )}

                      {conn.status !== 'disconnected' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleVerify(conn)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                            Verify
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleSync(conn)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                            Sync now
                          </button>

                          <button
                            type="button"
                            onClick={() => setDisconnectTarget(conn)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Unplug className="w-3.5 h-3.5" />
                            Disconnect
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Sync History */}
          {showHistory && (
            <div className="border border-slate-200 rounded-lg overflow-hidden mt-3">
              <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                Recent synchronization history ({activeEnv === 'sandbox' ? 'SANDBOX TEST DATA' : 'PRODUCTION'})
              </div>
              {visibleHistory.length === 0 ? (
                <div className="px-4 py-4 text-xs text-slate-500">No synchronization events recorded yet.</div>
              ) : (
                <div className="divide-y divide-slate-200 max-h-60 overflow-y-auto">
                  {visibleHistory.map((item) => (
                    <div key={item.syncId} className="px-4 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-800">{item.operation}</span>
                        {item.isTestData && (
                          <span className="ml-2 text-[10px] font-bold text-amber-700">TEST DATA</span>
                        )}
                        <p className="text-slate-600">{item.summary || item.error || 'Completed'}</p>
                      </div>
                      <div className="text-slate-500 whitespace-nowrap">
                        <span className={item.status === 'success' ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                          {item.status}
                        </span>{' '}
                        · {formatTimestamp(item.startedAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Disconnect Confirmation Modal */}
      {disconnectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Disconnect Amazon Account?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This removes the stored authorization token for <strong>{disconnectTarget.accountLabel}</strong>. Your historical orders and sync logs will stay preserved.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisconnectTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDisconnect()}
                disabled={busyConnectionId === disconnectTarget.connectionId}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Disconnect Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
