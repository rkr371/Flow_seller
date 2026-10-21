import React, { useState } from 'react';
import {
  Settings,
  Store,
  User,
  ShieldCheck,
  CheckCircle2,
  Bell,
  RefreshCw,
  ExternalLink,
  Save,
  Check,
  Building,
  Mail,
  Phone,
  Layers,
  Cpu,
  Zap,
  Sparkles
} from 'lucide-react';
import { SellerProfile } from '../types';
import { AmazonConnectionCard } from './AmazonConnectionCard';
import { updateUserProfileApi } from '../services/api';

interface SettingsViewProps {
  sellerProfile: SellerProfile;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ sellerProfile }) => {
  const [formData, setFormData] = useState({
    name: sellerProfile.name,
    storeName: sellerProfile.storeName,
    email: sellerProfile.email,
    phone: '+91 98765 43210',
    gstin: '29ABCDE1234F1Z5',
    warehousePincode: '560103',
    city: 'Bengaluru, Karnataka',
  });

  const [notifications, setNotifications] = useState({
    lowStock: true,
    orders: true,
    weeklyReport: true,
    returns: true,
  });

  const [syncStatus, setSyncStatus] = useState<Record<string, string>>({
    amazon: 'Connected',
    flipkart: 'Connected',
    meesho: 'Connected',
    shopify: 'Connected',
  });

  const [isSyncing, setIsSyncing] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNotificationToggle = (key: keyof typeof notifications) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    try {
      await updateUserProfileApi({
        storeName: formData.storeName,
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        gstin: formData.gstin,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncChannel = (channel: string) => {
    setIsSyncing(channel);
    setTimeout(() => {
      setIsSyncing(null);
      setSyncStatus((prev) => ({ ...prev, [channel]: 'Synced Just Now' }));
    }, 800);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Settings & Store Profile
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Configure merchant information, connected marketplace channels, and operational notifications.
          </p>
        </div>

        {savedSuccess && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Settings saved successfully!</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Merchant & Store Profile */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Merchant Profile</h2>
              <p className="text-xs text-gray-500">Business identity and registered tax information</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* Merchant Name */}
            <div>
              <label htmlFor="name" className="block font-semibold text-gray-700 mb-1">
                Account Owner Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                value={formData.name}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {/* Store Name */}
            <div>
              <label htmlFor="storeName" className="block font-semibold text-gray-700 mb-1">
                Business / Store Trade Name
              </label>
              <input
                id="storeName"
                name="storeName"
                type="text"
                value={formData.storeName}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="email" className="block font-semibold text-gray-700 mb-1">
                Registered Contact Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {/* Phone */}
            <div>
              <label htmlFor="phone" className="block font-semibold text-gray-700 mb-1">
                Support Phone Number
              </label>
              <input
                id="phone"
                name="phone"
                type="text"
                value={formData.phone}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {/* GSTIN */}
            <div>
              <label htmlFor="gstin" className="block font-semibold text-gray-700 mb-1">
                GSTIN / Tax ID
              </label>
              <input
                id="gstin"
                name="gstin"
                type="text"
                value={formData.gstin}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {/* Primary Warehouse Pincode */}
            <div>
              <label htmlFor="warehousePincode" className="block font-semibold text-gray-700 mb-1">
                Dispatch Warehouse Pincode
              </label>
              <input
                id="warehousePincode"
                name="warehousePincode"
                type="text"
                value={formData.warehousePincode}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Marketplace Integrations */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900">Connected Marketplaces</h2>
                <p className="text-xs text-gray-500">Live order and inventory sync status</p>
              </div>
            </div>
            <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              4 / 4 Channels Live
            </span>
          </div>

          {/* Official Amazon SP-API Card */}
          <AmazonConnectionCard />

          <div className="pt-2">
            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Other Connected Channels</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Amazon */}
            <div className="p-3.5 border border-gray-200 rounded-xl flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900">Amazon India (SP-API)</span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.2 rounded-full border border-emerald-200">
                    {syncStatus.amazon}
                  </span>
                </div>
                <p className="text-[11px] text-gray-400">Account: ApexRetail_IN • 52 SKUs Synced</p>
              </div>
              <button
                type="button"
                onClick={() => handleSyncChannel('amazon')}
                disabled={isSyncing === 'amazon'}
                className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Sync now"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing === 'amazon' ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Flipkart */}
            <div className="p-3.5 border border-gray-200 rounded-xl flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900">Flipkart Seller Hub</span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.2 rounded-full border border-emerald-200">
                    {syncStatus.flipkart}
                  </span>
                </div>
                <p className="text-[11px] text-gray-400">Account: APEX_FK_BLR • 41 SKUs Synced</p>
              </div>
              <button
                type="button"
                onClick={() => handleSyncChannel('flipkart')}
                disabled={isSyncing === 'flipkart'}
                className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Sync now"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing === 'flipkart' ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Meesho */}
            <div className="p-3.5 border border-gray-200 rounded-xl flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900">Meesho Supplier Panel</span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.2 rounded-full border border-emerald-200">
                    {syncStatus.meesho}
                  </span>
                </div>
                <p className="text-[11px] text-gray-400">Supplier ID: 894120 • 22 SKUs Synced</p>
              </div>
              <button
                type="button"
                onClick={() => handleSyncChannel('meesho')}
                disabled={isSyncing === 'meesho'}
                className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Sync now"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing === 'meesho' ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Shopify */}
            <div className="p-3.5 border border-gray-200 rounded-xl flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900">Shopify Online Store</span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.2 rounded-full border border-emerald-200">
                    {syncStatus.shopify}
                  </span>
                </div>
                <p className="text-[11px] text-gray-400">Store: apexretail.myshopify.com • 11 SKUs Synced</p>
              </div>
              <button
                type="button"
                onClick={() => handleSyncChannel('shopify')}
                disabled={isSyncing === 'shopify'}
                className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Sync now"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing === 'shopify' ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: Notification Preferences */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-700">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Notification Alerts</h2>
              <p className="text-xs text-gray-500">Configure trigger conditions for automated warnings</p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 border border-gray-200 rounded-xl hover:bg-gray-50/50 cursor-pointer">
              <div>
                <span className="font-semibold text-gray-900 block">Critical Low Stock Warnings</span>
                <span className="text-gray-500 text-[11px]">Notify when inventory for any SKU drops below 10 units</span>
              </div>
              <input
                type="checkbox"
                checked={notifications.lowStock}
                onChange={() => handleNotificationToggle('lowStock')}
                className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
              />
            </label>

            <label className="flex items-center justify-between p-3 border border-gray-200 rounded-xl hover:bg-gray-50/50 cursor-pointer">
              <div>
                <span className="font-semibold text-gray-900 block">Dispatch SLA Cutoff Reminders</span>
                <span className="text-gray-500 text-[11px]">Daily 04:00 PM notice for packages awaiting courier pickup</span>
              </div>
              <input
                type="checkbox"
                checked={notifications.orders}
                onChange={() => handleNotificationToggle('orders')}
                className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
              />
            </label>

            <label className="flex items-center justify-between p-3 border border-gray-200 rounded-xl hover:bg-gray-50/50 cursor-pointer">
              <div>
                <span className="font-semibold text-gray-900 block">Weekly Multi-Channel Profit Summary</span>
                <span className="text-gray-500 text-[11px]">Digest of gross revenue, estimated profit, and return costs</span>
              </div>
              <input
                type="checkbox"
                checked={notifications.weeklyReport}
                onChange={() => handleNotificationToggle('weeklyReport')}
                className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
              />
            </label>
          </div>
        </div>

        {/* Section 4: AI Model & Autonomous Operations Engine */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-gray-900">AI Model & Automation API</h2>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                    Connected
                  </span>
                </div>
                <p className="text-xs text-gray-500">Autonomous multi-marketplace e-commerce copilot</p>
              </div>
            </div>

            <span className="text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-lg font-medium flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
              Autonomous Engine Active
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
              <span className="text-[11px] text-gray-500 uppercase tracking-wider font-semibold">Configured AI Model Endpoint</span>
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-900 text-sm">OpenRouter / NVIDIA AI API</span>
                <span className="px-2 py-0.5 rounded bg-white border border-gray-200 font-mono text-[11px] text-gray-700">
                  openai/gpt-4o
                </span>
              </div>
              <p className="text-[11px] text-gray-500">
                Primary model: <code className="text-indigo-600 font-semibold">openai/gpt-4o</code> • Fallback: <code className="text-indigo-600 font-semibold">nvidia/nemotron-3.5-lightning</code>
              </p>
            </div>

            <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
              <span className="text-[11px] text-gray-500 uppercase tracking-wider font-semibold">API Key Status</span>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-gray-800 bg-white px-2 py-1 rounded border border-gray-200">
                  sk-or-v1-67b8••••••••495590b3
                </span>
                <span className="text-emerald-700 font-semibold flex items-center gap-1 text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Verified
                </span>
              </div>
              <p className="text-[11px] text-gray-500">
                AES-256 encrypted on server • Token allowance budget: 1,200 max tokens/turn
              </p>
            </div>
          </div>

          <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl flex items-start gap-2 text-xs text-indigo-900">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">Full Automation Enabled</span>
              <span className="text-indigo-700 text-[11px]">
                Your AI Copilot can execute Amazon SP-API synchronization, automated inventory replenishment for low-stock SKUs, and batch order packaging directly from the AI Assistant view.
              </span>
            </div>
          </div>
        </div>

        {/* Section 5: Action Footer */}
        {saveError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
            {saveError}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            {isSaving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Saving to Database...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Settings</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
