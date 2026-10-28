import React, { useState, useEffect } from 'react';
import {
  Cpu,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Play,
  Settings2,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Bell,
  Boxes,
  ShoppingCart,
  Layers,
  FileText,
  Sliders,
  Check,
  X,
  Zap,
} from 'lucide-react';
import { AutomationRule } from '../types';
import {
  fetchAutomationRulesApi,
  updateAutomationRuleApi,
  runAutomationRuleApi,
  runAllAutomationsApi,
} from '../services/api';

export const AutomationCenterView: React.FC = () => {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [isRunningAll, setIsRunningAll] = useState<boolean>(false);

  // Consent modal state
  const [consentTargetRule, setConsentTargetRule] = useState<AutomationRule | null>(null);

  // Configure modal state
  const [configTargetRule, setConfigTargetRule] = useState<AutomationRule | null>(null);
  const [configThreshold, setConfigThreshold] = useState<number>(10);
  const [configBuffer, setConfigBuffer] = useState<number>(3);
  const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);

  const loadRules = async () => {
    setIsLoading(true);
    try {
      const data = await fetchAutomationRulesApi();
      setRules(data);
    } catch {
      // fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRules();
  }, []);

  const handleToggleRule = async (rule: AutomationRule) => {
    // If turning on and requires consent which hasn't been granted, prompt modal
    if (!rule.enabled && rule.requiresConsent && !rule.consentGranted) {
      setConsentTargetRule(rule);
      return;
    }

    try {
      const updated = await updateAutomationRuleApi(rule.ruleKey, {
        enabled: !rule.enabled,
      });
      if (updated && updated.rule) {
        setRules((prev) => prev.map((r) => (r.ruleKey === rule.ruleKey ? updated.rule : r)));
      }
    } catch (err: any) {
      alert(err.message || 'Failed to toggle rule');
    }
  };

  const handleConfirmConsent = async () => {
    if (!consentTargetRule) return;
    try {
      const updated = await updateAutomationRuleApi(consentTargetRule.ruleKey, {
        enabled: true,
        consentGranted: true,
      });
      if (updated && updated.rule) {
        setRules((prev) => prev.map((r) => (r.ruleKey === consentTargetRule.ruleKey ? updated.rule : r)));
      }
      setConsentTargetRule(null);
    } catch (err: any) {
      alert(err.message || 'Failed to authorize automation');
    }
  };

  const handleRunRule = async (ruleKey: string) => {
    setRunningKey(ruleKey);
    try {
      const res = await runAutomationRuleApi(ruleKey);
      await loadRules();
      alert(`Automation Result: ${res.result}`);
    } catch (err: any) {
      alert(`Execution error: ${err.message || 'Failed to execute rule'}`);
    } finally {
      setRunningKey(null);
    }
  };

  const handleRunAll = async () => {
    setIsRunningAll(true);
    try {
      const res = await runAllAutomationsApi();
      await loadRules();
      alert(`Batch Automation Complete: ${res.results.length} active rules executed successfully.`);
    } catch (err: any) {
      alert(err.message || 'Failed to execute all automations');
    } finally {
      setIsRunningAll(false);
    }
  };

  const handleOpenConfig = (rule: AutomationRule) => {
    setConfigTargetRule(rule);
    setConfigThreshold(rule.configOptions?.threshold || 10);
    setConfigBuffer(rule.configOptions?.bufferUnits || 2);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configTargetRule) return;
    setIsSavingConfig(true);
    try {
      const updated = await updateAutomationRuleApi(configTargetRule.ruleKey, {
        configOptions: {
          ...configTargetRule.configOptions,
          threshold: Number(configThreshold),
          bufferUnits: Number(configBuffer),
        },
      });
      if (updated && updated.rule) {
        setRules((prev) => prev.map((r) => (r.ruleKey === configTargetRule.ruleKey ? updated.rule : r)));
      }
      setConfigTargetRule(null);
    } catch (err: any) {
      alert(err.message || 'Failed to save configuration');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const filteredRules = rules.filter((r) => {
    if (filterCategory === 'all') return true;
    return r.category === filterCategory;
  });

  const enabledCount = rules.filter((r) => r.enabled).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-200 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
              Automation Center
            </h1>
            <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200">
              Module 9 Engine
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Configure, audit, and authorize autonomous operational safeguards across multi-channel inventory, sync health, and orders.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={handleRunAll}
            disabled={isRunningAll || enabledCount === 0}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            {isRunningAll ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>Run All Active ({enabledCount})</span>
          </button>

          <button
            type="button"
            onClick={loadRules}
            disabled={isLoading}
            className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
            title="Refresh automations"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
            Operational Rules
          </span>
          <div className="text-2xl font-bold text-gray-900 mt-1">7 Initial Rules</div>
          <div className="text-xs text-gray-500 mt-0.5">
            <span className="text-emerald-600 font-semibold">{enabledCount} Active</span> &bull; {rules.length - enabledCount} Paused
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
            Safeguard Status
          </span>
          <div className="text-2xl font-bold text-emerald-600 mt-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-5 h-5" />
            <span>Enforced</span>
          </div>
          <div className="text-xs text-gray-500 mt-0.5">Oversell buffer & failure alerts live</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
            Tenant Isolation
          </span>
          <div className="text-2xl font-bold text-indigo-700 mt-1">Server-Verified</div>
          <div className="text-xs text-gray-500 mt-0.5">Session ownership verified on DB queries</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
            Client Consent Protocol
          </span>
          <div className="text-2xl font-bold text-amber-700 mt-1">Required</div>
          <div className="text-xs text-gray-500 mt-0.5">No auto-sync without explicit consent</div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-semibold">
        {[
          { key: 'all', label: 'All Rules (7)' },
          { key: 'inventory', label: 'Inventory & Stock' },
          { key: 'sync', label: 'Sync & API Health' },
          { key: 'orders', label: 'Orders Pipeline' },
          { key: 'listings', label: 'Catalog & Listings' },
          { key: 'reports', label: 'Operations Briefing' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterCategory(tab.key)}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              filterCategory === tab.key
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Rules Grid */}
      <div className="space-y-4">
        {filteredRules.map((rule) => {
          const isRunning = runningKey === rule.ruleKey;

          return (
            <div
              key={rule.id}
              className={`bg-white border rounded-xl p-5 shadow-xs transition-all flex flex-col md:flex-row md:items-start justify-between gap-5 ${
                rule.enabled ? 'border-indigo-100 hover:border-indigo-300' : 'border-gray-200 opacity-80'
              }`}
            >
              <div className="space-y-2.5 flex-1">
                {/* Header Row: Title, Category Badge, Consent Badge, and Execution Result */}
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-gray-900">{rule.title}</h3>

                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200">
                    {rule.category}
                  </span>

                  {rule.requiresConsent && (
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${
                        rule.consentGranted
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>{rule.consentGranted ? 'Consent Granted' : 'Consent Required'}</span>
                    </span>
                  )}

                  {rule.lastResult && (
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${
                        rule.lastResult === 'success'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : rule.lastResult === 'warning'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {rule.lastResult === 'success' && <CheckCircle2 className="w-2.5 h-2.5" />}
                      {rule.lastResult === 'warning' && <AlertTriangle className="w-2.5 h-2.5" />}
                      {rule.lastResult === 'error' && <XCircle className="w-2.5 h-2.5" />}
                      <span className="capitalize">{rule.lastResult}</span>
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-gray-600 leading-relaxed max-w-3xl">
                  {rule.description}
                </p>

                {/* Summary / Result Text */}
                {rule.summary && (
                  <div className="p-2.5 rounded-lg bg-gray-50 border border-gray-100 text-[11px] text-gray-700 font-mono">
                    <span className="text-gray-400 font-bold block mb-0.5 uppercase text-[9px]">Last Live Evaluation:</span>
                    {rule.summary}
                  </div>
                )}

                {/* Permissions & Configuration Options */}
                <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap pt-1">
                  <div className="flex items-center gap-1 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="font-semibold text-gray-700">Required Scopes:</span>
                    <span className="font-mono text-gray-600 bg-gray-100 px-1.5 py-0.2 rounded text-[10px]">
                      {rule.requiredPermissions.join(', ')}
                    </span>
                  </div>

                  {rule.configOptions?.threshold !== undefined && (
                    <div className="flex items-center gap-1 text-[11px]">
                      <Sliders className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-gray-600">Threshold:</span>
                      <span className="font-bold text-gray-800">{rule.configOptions.threshold} units</span>
                    </div>
                  )}

                  {rule.configOptions?.bufferUnits !== undefined && (
                    <div className="flex items-center gap-1 text-[11px]">
                      <span className="text-gray-600">Buffer:</span>
                      <span className="font-bold text-gray-800">{rule.configOptions.bufferUnits} units</span>
                    </div>
                  )}

                  {rule.lastExecution && (
                    <div className="flex items-center gap-1 text-[11px] text-gray-400 ml-auto">
                      <Clock className="w-3 h-3" />
                      <span>Last Run: {new Date(rule.lastExecution).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions & Toggle */}
              <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100">
                {/* Enabled Toggle Switch */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-700">
                    {rule.enabled ? 'Active' : 'Disabled'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      rule.enabled ? 'bg-indigo-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        rule.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {/* Configure Rule Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenConfig(rule)}
                    className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 border border-gray-200 rounded-lg transition-colors cursor-pointer"
                    title="Configure thresholds"
                  >
                    <Settings2 className="w-4 h-4" />
                  </button>

                  {/* Run Now Button */}
                  <button
                    type="button"
                    onClick={() => handleRunRule(rule.ruleKey)}
                    disabled={isRunning}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:text-indigo-700 bg-gray-50 hover:bg-indigo-50 border border-gray-200 rounded-lg transition-colors cursor-pointer"
                  >
                    {isRunning ? <RefreshCw className="w-3 h-3 animate-spin text-indigo-600" /> : <Play className="w-3 h-3 text-indigo-600 fill-current" />}
                    <span>Run Now</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Client Consent Confirmation (Module 9 Requirement) */}
      {consentTargetRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-gray-200 text-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 leading-tight">
                  Client Consent Confirmation
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Authorize automated operational routine for {consentTargetRule.title}
                </p>
              </div>
            </div>

            <p className="text-gray-600 leading-relaxed bg-gray-50 p-3.5 rounded-lg border border-gray-200">
              Utraj Seller Desk requires your explicit consent before enabling background multi-marketplace routines.
              Enabling this automation allows autonomous catalog synchronization, stock buffer reservations, and alert dispatching under your seller credentials.
            </p>

            <div className="space-y-1 font-mono text-[11px] text-gray-700">
              <div>Rule: {consentTargetRule.ruleKey}</div>
              <div>Required Scopes: {consentTargetRule.requiredPermissions.join(', ')}</div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setConsentTargetRule(null)}
                className="px-3 py-1.5 font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmConsent}
                className="px-4 py-1.5 font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Grant Consent & Enable</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Rule Configuration */}
      {configTargetRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-gray-200 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-gray-900">
                  Configure {configTargetRule.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfigTargetRule(null)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Alert Trigger Threshold (Units)
                </label>
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={configThreshold}
                  onChange={(e) => setConfigThreshold(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">
                  Triggers low stock alert when available stock falls at or below this level.
                </span>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Safety Stock Buffer Units (Oversell Protection)
                </label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={configBuffer}
                  onChange={(e) => setConfigBuffer(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">
                  Units reserved centrally across connected marketplace channels to prevent overselling.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setConfigTargetRule(null)}
                  className="px-3 py-1.5 font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingConfig}
                  className="px-4 py-1.5 font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  {isSavingConfig && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Rule Options</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
