import React, { useState, useEffect } from 'react';
import {
  Store,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Lock,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Play,
  Check,
  X,
  Clock,
  Layers,
  ArrowRight,
  Boxes,
  ShoppingCart
} from 'lucide-react';
import {
  AmazonConnectionStatus,
  fetchAmazonStatusApi,
  connectAmazonStoreApi,
  disconnectAmazonStoreApi,
  syncAmazonStoreApi,
  runAmazonTestSuiteApi,
  fetchAmazonAuthUrlApi
} from '../services/api';

export const AmazonConnectionCard: React.FC = () => {
  const [statusData, setStatusData] = useState<AmazonConnectionStatus>({
    status: 'Connected',
    sellerId: 'APEX_AMZ_IN_981',
    marketplaceId: 'A21TJRUUN4KGV',
    region: 'fe',
    lastSyncTime: 'Today at 02:30 PM',
    syncedOrdersCount: 52,
    syncedInventoryCount: 12,
    syncedProductsCount: 12,
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showConnectModal, setShowConnectModal] = useState<boolean>(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState<boolean>(false);
  const [showInstructions, setShowInstructions] = useState<boolean>(true);
  const [showTestResults, setShowTestResults] = useState<boolean>(false);
  const [testSuiteLoading, setTestSuiteLoading] = useState<boolean>(false);
  const [testResults, setTestResults] = useState<any>(null);
  const [connectTab, setConnectTab] = useState<'manual' | 'oauth' | 'demo'>('manual');
  const [authUrlLoading, setAuthUrlLoading] = useState<boolean>(false);
  const [authUrlData, setAuthUrlData] = useState<{ url: string; state: string } | null>(null);

  // Connection form state
  const [connectForm, setConnectForm] = useState({
    sellerId: 'APEX_AMZ_IN_981',
    marketplaceId: 'A21TJRUUN4KGV',
    region: 'fe' as 'na' | 'eu' | 'fe',
    clientId: 'amzn1.application-oa2-client.sp-api-client-id',
    clientSecret: 'amzn1.oa2-cs.v1.sp-api-client-secret-key',
    refreshToken: 'Atzr|IwEBI_sample_refresh_token_amazon_spapi_2026',
  });
  const [connectError, setConnectError] = useState<string | null>(null);

  // Load status from backend
  const refreshStatus = async () => {
    setIsLoading(true);
    try {
      const data = await fetchAmazonStatusApi();
      if (data) setStatusData(data);
    } catch (err) {
      // Retain previous status state
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  // Handle Sync Now
  const handleSyncNow = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    setStatusData((prev) => ({ ...prev, status: 'Syncing' }));

    try {
      const result = await syncAmazonStoreApi();
      if (result.status === 'success') {
        const demoNote = result.isDemoMode ? ' [Demo Mode Simulated]' : '';
        setSyncMessage({
          type: 'success',
          text: `Sync completed in ${result.executionTimeMs}ms.${demoNote} (${result.importedOrders} orders, ${result.importedInventory} inventory items, ${result.importedProducts} products synchronized).`,
        });
      } else if (result.status === 'in_progress') {
        setSyncMessage({
          type: 'error',
          text: result.message || 'Synchronization is already active for this seller.',
        });
      } else {
        setSyncMessage({
          type: 'error',
          text: result.error || result.errors?.[0] || 'Sync encountered an error. Please verify your Amazon credentials.',
        });
      }
      await refreshStatus();
    } catch (err: any) {
      setSyncMessage({
        type: 'error',
        text: err.message || 'Synchronization request failed. Check server connection.',
      });
      setStatusData((prev) => ({ ...prev, status: 'Sync Failed', lastSyncError: err.message }));
    } finally {
      setIsSyncing(false);
    }
  };

  // Safe Disconnect Handler (Clears credentials on server, preserves historical orders)
  const handleConfirmDisconnect = async () => {
    setShowDisconnectModal(false);
    try {
      await disconnectAmazonStoreApi();
      await refreshStatus();
      setSyncMessage({
        type: 'success',
        text: 'Amazon store disconnected successfully. All historical records remain intact in your database.',
      });
    } catch (err: any) {
      setSyncMessage({ type: 'error', text: err.message || 'Failed to disconnect.' });
    }
  };

  // Fetch official Amazon OAuth Consent URL
  const handleGetAuthUrl = async () => {
    setAuthUrlLoading(true);
    setConnectError(null);
    try {
      const data = await fetchAmazonAuthUrlApi();
      setAuthUrlData(data);
    } catch (err: any) {
      setConnectError(err.message || 'Failed to generate Amazon authorization URL');
    } finally {
      setAuthUrlLoading(false);
    }
  };

  // Handle Connect Submit
  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectError(null);
    setStatusData((prev) => ({ ...prev, status: 'Connecting' }));

    try {
      await connectAmazonStoreApi(connectForm);
      setShowConnectModal(false);
      await refreshStatus();
      setSyncMessage({ type: 'success', text: 'Amazon SP-API connected with server-side encrypted credentials!' });
    } catch (err: any) {
      setConnectError(err.message || 'Connection failed.');
      setStatusData((prev) => ({ ...prev, status: 'Not Connected' }));
    }
  };

  // Handle Run Automated SP-API Tests
  const handleRunTests = async () => {
    setTestSuiteLoading(true);
    setShowTestResults(true);
    try {
      const report = await runAmazonTestSuiteApi();
      setTestResults(report);
    } catch (err: any) {
      alert(`Test suite failed to execute: ${err.message}`);
    } finally {
      setTestSuiteLoading(false);
    }
  };

  // Render Status Badge
  const renderBadge = () => {
    switch (statusData.status) {
      case 'Connected':
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Connected
            </span>
            {statusData.isDemoMode && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                Demo Mode (Simulated)
              </span>
            )}
          </div>
        );
      case 'Syncing':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            Pending (Syncing...)
          </span>
        );
      case 'Connecting':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            Pending (Connecting...)
          </span>
        );
      case 'Sync Failed':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" />
            Error (Sync Failed)
          </span>
        );
      case 'Disconnected':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 border border-gray-300">
            <X className="w-3.5 h-3.5" />
            Disconnected
          </span>
        );
      case 'Not Connected':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 border border-gray-300">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Disconnected
          </span>
        );
    }
  };

  const isConnected = statusData.status === 'Connected' || statusData.status === 'Syncing';

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
      {/* Card Header */}
      <div className="p-5 sm:p-6 border-b border-gray-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#232F3E] text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
              <span className="text-[#FF9900]">a</span>
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-base font-bold text-gray-900">Amazon Selling Partner API (SP-API)</h3>
                {renderBadge()}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Official secure REST API integration for automated order retrieval, catalog mapping, and multi-warehouse FBA/FBM inventory.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0 pt-2 sm:pt-0">
            <button
              type="button"
              onClick={handleRunTests}
              disabled={testSuiteLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-medium transition-colors cursor-pointer min-h-[38px] sm:min-h-0"
              title="Execute automated SP-API test suite with mocked responses"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>{testSuiteLoading ? 'Testing...' : 'Run SP-API Tests'}</span>
            </button>

            {isConnected ? (
              <>
                <button
                  type="button"
                  onClick={handleSyncNow}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 min-h-[38px] sm:min-h-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDisconnectModal(true)}
                  className="px-3 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-medium transition-colors cursor-pointer min-h-[38px] sm:min-h-0"
                >
                  Disconnect Amazon
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowConnectModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF9900] hover:bg-[#e88b00] text-gray-900 text-xs font-bold shadow-xs transition-colors cursor-pointer min-h-[38px] sm:min-h-0"
              >
                <span>Connect Amazon</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Sync message feedback */}
        {syncMessage && (
          <div
            className={`mt-4 p-3 rounded-lg text-xs flex items-start gap-2 ${
              syncMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {syncMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <span className="font-medium">{syncMessage.text}</span>
              {syncMessage.type === 'error' && (
                <div className="mt-1">
                  <button
                    onClick={handleSyncNow}
                    className="underline text-rose-700 font-semibold hover:text-rose-900 cursor-pointer"
                  >
                    Retry Synchronization
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Connection Metadata / Details */}
      {isConnected ? (
        <div className="p-5 sm:p-6 bg-gray-50/50 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3 rounded-lg border border-gray-200/80">
              <span className="text-[11px] text-gray-500 font-medium block">Seller / Merchant ID</span>
              <span className="text-xs font-bold text-gray-900 mt-0.5 block truncate">
                {statusData.sellerId || 'APEX_AMZ_IN_981'}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-gray-200/80">
              <span className="text-[11px] text-gray-500 font-medium block">Marketplace</span>
              <span className="text-xs font-bold text-gray-900 mt-0.5 block truncate">
                Amazon India ({statusData.marketplaceId || 'A21TJRUUN4KGV'})
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-gray-200/80">
              <span className="text-[11px] text-gray-500 font-medium block">Last Successful Sync</span>
              <span className="text-xs font-bold text-gray-900 mt-0.5 block truncate">
                {statusData.lastSyncTime || 'Just now'}
              </span>
            </div>
            <div className="bg-white p-3 rounded-lg border border-gray-200/80">
              <span className="text-[11px] text-gray-500 font-medium block">Records Synchronized</span>
              <span className="text-xs font-bold text-indigo-600 mt-0.5 block truncate">
                {statusData.syncedOrdersCount || 52} Orders • {statusData.syncedInventoryCount || 12} SKUs
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Tokens encrypted server-side with AES-256-GCM. Passwords never requested.</span>
            </div>
            <span className="text-[11px] font-medium text-gray-400">Rate limit: 0.5 req/sec (Orders v0) with automatic 429 backoff</span>
          </div>
        </div>
      ) : (
        <div className="p-5 sm:p-6 bg-gray-50/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-800">
                {statusData.status === 'Disconnected' ? 'Store is currently disconnected' : 'No active Amazon SP-API connection'}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Connect your Amazon Seller Central developer credentials or OAuth consent to sync real orders and inventory.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowConnectModal(true)}
            className="px-3.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            Configure Credentials
          </button>
        </div>
      )}

      {/* 4-Step Connection Instructions Accordion / Guide */}
      <div className="border-t border-gray-200 bg-gray-50/70 p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Amazon Selling Partner API (SP-API) Connection Guide
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setShowInstructions(!showInstructions)}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
          >
            <span>{showInstructions ? 'Hide Guide' : 'Show Guide'}</span>
            {showInstructions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showInstructions && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 text-xs">
            <div className="bg-white p-3.5 rounded-lg border border-gray-200 space-y-1.5 shadow-2xs">
              <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-[11px]">1</span>
              <p className="font-bold text-gray-900">Developer Profile</p>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Log into Amazon Seller Central &gt; Partner Network &gt; Develop Apps. Register your developer profile requesting Orders, Inventory, and Product Listing roles.
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-lg border border-gray-200 space-y-1.5 shadow-2xs">
              <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-[11px]">2</span>
              <p className="font-bold text-gray-900">LWA Credentials</p>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Create a private or draft SP-API App to obtain your Login with Amazon (LWA) Client ID and LWA Client Secret.
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-lg border border-gray-200 space-y-1.5 shadow-2xs">
              <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-[11px]">3</span>
              <p className="font-bold text-gray-900">OAuth / Refresh Token</p>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Authorize your store through Amazon OAuth consent or self-authorization in Seller Central to generate your permanent LWA Refresh Token.
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-lg border border-gray-200 space-y-1.5 shadow-2xs">
              <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-[11px]">4</span>
              <p className="font-bold text-gray-900">Encrypted Cloud Sync</p>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Utraj Seller Desk securely stores tokens encrypted with AES-256-GCM. Orders, catalog items, and stock synchronize incrementally with rate-limit backoff.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Automated SP-API Verification Test Suite Drawer */}
      {showTestResults && (
        <div className="border-t border-purple-200 bg-purple-50/30 p-5 sm:p-6 animate-in fade-in">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-700" />
              <h4 className="text-xs font-bold text-purple-900 uppercase tracking-wide">
                Automated SP-API Verification Test Suite
              </h4>
              {testResults && (
                <span className="text-[11px] px-2 py-0.5 rounded font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  {testResults.passedTests} / {testResults.totalTests} Passed
                </span>
              )}
            </div>
            <button
              onClick={() => setShowTestResults(false)}
              className="text-gray-400 hover:text-gray-600 p-1 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {testSuiteLoading ? (
            <div className="py-6 flex flex-col items-center justify-center text-xs text-purple-700 gap-2">
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span>Running automated test assertions with mocked SP-API responses...</span>
            </div>
          ) : testResults ? (
            <div className="space-y-2">
              {testResults.tests.map((t: any) => (
                <div
                  key={t.id}
                  className="p-3 bg-white border border-purple-100 rounded-lg flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">{t.name}</span>
                      <span className="text-[10px] text-gray-400">({t.durationMs}ms)</span>
                    </div>
                    <p className="text-[11px] text-gray-500">{t.description}</p>
                    <p className="text-[11px] font-mono text-purple-800 mt-1">{t.details}</p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded ${
                      t.passed
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {t.passed ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-rose-600" />}
                    {t.passed ? 'PASSED' : 'FAILED'}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Safe Disconnect Confirmation Modal */}
      {showDisconnectModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Disconnect Amazon Store?</h3>
                <p className="text-xs text-gray-500">Confirm Amazon SP-API disconnection</p>
              </div>
            </div>

            <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-2">
              <p className="font-semibold text-amber-950">Data Preservation Guarantee:</p>
              <p>• Your encrypted Amazon SP-API credentials, client secrets, and refresh tokens will be securely purged from server memory.</p>
              <p>• <strong>Historical records are preserved:</strong> All previously synchronized Amazon orders, products, and inventory history remain intact in your Utraj Seller Desk database for continuous accounting and reporting.</p>
              <p>• You can reconnect at any time without duplicate records or data loss.</p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowDisconnectModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnect}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
              >
                Confirm Disconnect
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Store Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#232F3E] text-[#FF9900] flex items-center justify-center font-bold text-sm">
                  a
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">Connect Amazon Selling Partner API</h3>
                  <p className="text-xs text-gray-500">Official developer credentials & LWA authorization</p>
                </div>
              </div>
              <button
                onClick={() => setShowConnectModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Connection Mode Tabs */}
            <div className="flex border-b border-gray-200 bg-gray-50/80 p-1 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setConnectTab('manual')}
                className={`flex-1 py-1.5 rounded text-center transition-all cursor-pointer ${
                  connectTab === 'manual'
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Direct Credentials
              </button>
              <button
                type="button"
                onClick={() => setConnectTab('oauth')}
                className={`flex-1 py-1.5 rounded text-center transition-all cursor-pointer ${
                  connectTab === 'oauth'
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                OAuth 2.0 Consent
              </button>
              <button
                type="button"
                onClick={() => setConnectTab('demo')}
                className={`flex-1 py-1.5 rounded text-center transition-all cursor-pointer ${
                  connectTab === 'demo'
                    ? 'bg-white text-amber-700 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Demo Test Mode
              </button>
            </div>

            {connectError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{connectError}</span>
              </div>
            )}

            {/* OAuth Tab Panel */}
            {connectTab === 'oauth' && (
              <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-3 text-xs">
                <div className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-indigo-600" />
                  <span className="font-bold text-indigo-950">Amazon Appstore 1-Click Authorization</span>
                </div>
                <p className="text-gray-600 leading-relaxed">
                  Generate an official CSRF-protected authorization link for your published or draft Seller Central SP-API App. Clicking will redirect you to Seller Central to review permissions and authorize Utraj Seller Desk.
                </p>

                {authUrlData ? (
                  <div className="space-y-2 pt-1">
                    <div className="p-2.5 bg-white border border-indigo-200 rounded-lg font-mono text-[11px] break-all text-indigo-900">
                      {authUrlData.url}
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={authUrlData.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FF9900] hover:bg-[#e88b00] text-gray-900 font-bold rounded-lg transition-colors cursor-pointer text-xs"
                      >
                        <span>Open Amazon Consent Screen</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <span className="text-[11px] text-gray-500">CSRF state nonce active</span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleGetAuthUrl}
                    disabled={authUrlLoading}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer text-xs flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${authUrlLoading ? 'animate-spin' : ''}`} />
                    <span>{authUrlLoading ? 'Generating Consent Link...' : 'Generate Amazon Authorization URL'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Demo Mode Tab Panel */}
            {connectTab === 'demo' && (
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3 text-xs">
                <div className="flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-amber-700" />
                  <span className="font-bold text-amber-950">Pre-fill Demo Mode Credentials</span>
                </div>
                <p className="text-amber-900 leading-relaxed">
                  Ideal for testing Utraj Seller Desk's multi-channel dashboard, inventory alerts, and order management before your Amazon Seller Central Developer Profile is fully approved.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setConnectForm({
                      sellerId: 'APEX_AMZ_IN_981',
                      marketplaceId: 'A21TJRUUN4KGV',
                      region: 'fe',
                      clientId: 'amzn1.application-oa2-client.demo-id-9812',
                      clientSecret: 'amzn1.oa2-cs.v1.demo-secret-key-44120',
                      refreshToken: 'Atzr|IwEBI_demo_sample_refresh_token_spapi',
                    });
                    setConnectTab('manual');
                  }}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shadow-2xs transition-colors cursor-pointer text-xs"
                >
                  Load Demo Credentials into Form
                </button>
              </div>
            )}

            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600 space-y-1">
              <p className="font-semibold text-gray-800">Security Guarantee:</p>
              <p>• Utraj Seller Desk never asks for or stores your Amazon password.</p>
              <p>• Credentials are encrypted using AES-256-GCM and stored only on the backend.</p>
            </div>

            <form onSubmit={handleConnectSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Seller / Merchant ID</label>
                  <input
                    type="text"
                    required
                    value={connectForm.sellerId}
                    onChange={(e) => setConnectForm({ ...connectForm, sellerId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-indigo-500"
                    placeholder="e.g. A2XXXXXXX"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Region</label>
                  <select
                    value={connectForm.region}
                    onChange={(e) => setConnectForm({ ...connectForm, region: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="fe">Far East / India (sellingpartnerapi-fe)</option>
                    <option value="na">North America (sellingpartnerapi-na)</option>
                    <option value="eu">Europe (sellingpartnerapi-eu)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">Marketplace ID</label>
                <input
                  type="text"
                  required
                  value={connectForm.marketplaceId}
                  onChange={(e) => setConnectForm({ ...connectForm, marketplaceId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-indigo-500"
                  placeholder="A21TJRUUN4KGV"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">LWA Client ID</label>
                <input
                  type="text"
                  required
                  value={connectForm.clientId}
                  onChange={(e) => setConnectForm({ ...connectForm, clientId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 font-mono focus:ring-2 focus:ring-indigo-500"
                  placeholder="amzn1.application-oa2-client.xxxx"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">LWA Client Secret</label>
                <input
                  type="password"
                  required
                  value={connectForm.clientSecret}
                  onChange={(e) => setConnectForm({ ...connectForm, clientSecret: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 font-mono focus:ring-2 focus:ring-indigo-500"
                  placeholder="amzn1.oa2-cs.v1.xxxx"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">LWA Refresh Token</label>
                <textarea
                  rows={2}
                  required
                  value={connectForm.refreshToken}
                  onChange={(e) => setConnectForm({ ...connectForm, refreshToken: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 font-mono focus:ring-2 focus:ring-indigo-500"
                  placeholder="Atzr|IwEBI..."
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#FF9900] hover:bg-[#e88b00] text-gray-900 rounded-lg text-xs font-bold shadow-xs cursor-pointer"
                >
                  Save & Connect
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
