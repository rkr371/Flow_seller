import React, { useState } from 'react';
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Store,
  ArrowRight
} from 'lucide-react';
import { AmazonConnectionCard } from './AmazonConnectionCard';

export const MarketplacesView: React.FC = () => {
  const [channels, setChannels] = useState([
    {
      id: 'flipkart',
      name: 'Flipkart Seller Hub',
      code: 'flipkart',
      status: 'Connected',
      ordersCount: 41,
      salesVolume: '₹15,200',
      activeListings: 10,
      lastSync: '5 mins ago',
      accountName: 'APEX_FK_BLR',
    },
    {
      id: 'meesho',
      name: 'Meesho Supplier Panel',
      code: 'meesho',
      status: 'Connected',
      ordersCount: 22,
      salesVolume: '₹7,150',
      activeListings: 8,
      lastSync: '12 mins ago',
      accountName: 'Supplier ID: 894120',
    },
    {
      id: 'shopify',
      name: 'Shopify Storefront',
      code: 'shopify',
      status: 'Connected',
      ordersCount: 11,
      salesVolume: '₹4,700',
      activeListings: 12,
      lastSync: '15 mins ago',
      accountName: 'apex-retail-in.myshopify.com',
    },
  ]);

  const [syncingId, setSyncingId] = useState<string | null>(null);

  const handleSyncChannel = (id: string) => {
    setSyncingId(id);
    setTimeout(() => {
      setSyncingId(null);
      setChannels((prev) =>
        prev.map((c) => (c.id === id ? { ...c, lastSync: 'Just now' } : c))
      );
    }, 700);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Page Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
          Marketplace Integrations
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage your connected sales channels, official API authorizations, and real-time catalog & order sync.
        </p>
      </div>

      {/* Feature Section 1: Official Amazon SP-API Integration Card */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200">
            Primary Channel
          </span>
          <span className="text-xs text-gray-500 font-medium">Official Amazon Selling Partner API</span>
        </div>
        <AmazonConnectionCard />
      </div>

      {/* Feature Section 2: Other Connected Channels */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Additional Sales Channels</h2>
              <p className="text-xs text-gray-500">Connected e-commerce platforms</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
            3 Active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="p-4 border border-gray-200 rounded-xl bg-gray-50/40 hover:bg-white hover:border-gray-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-gray-900 text-sm">{ch.name}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {ch.status}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 font-mono truncate">{ch.accountName}</p>

                <div className="mt-3 pt-3 border-t border-gray-200/70 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] text-gray-400 block">Orders</span>
                    <span className="font-semibold text-gray-900">{ch.ordersCount}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block">Sales Volume</span>
                    <span className="font-semibold text-emerald-700">{ch.salesVolume}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-2 flex items-center justify-between text-xs">
                <span className="text-[11px] text-gray-400">Synced: {ch.lastSync}</span>
                <button
                  type="button"
                  onClick={() => handleSyncChannel(ch.id)}
                  disabled={syncingId === ch.id}
                  className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                  title="Sync channel now"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingId === ch.id ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
