import React from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  Package,
  Layers,
  Store,
  BarChart3,
  TrendingUp,
  Truck,
  Box,
  Sparkles,
  Bell,
  Settings,
  ArrowLeft,
  Clock
} from 'lucide-react';
import { NavItemKey } from '../types';

interface ComingSoonViewProps {
  tabKey: NavItemKey;
  onBackToDashboard: () => void;
}

const tabDescriptions: Record<
  NavItemKey,
  { title: string; desc: string; icon: React.ElementType }
> = {
  Dashboard: {
    title: 'Dashboard',
    desc: 'Unified store analytics and overview.',
    icon: LayoutDashboard,
  },
  Orders: {
    title: 'Orders Management',
    desc: 'Centralized order tracking across Amazon, Flipkart, Meesho, and Shopify.',
    icon: ShoppingCart,
  },
  Inventory: {
    title: 'Inventory Sync',
    desc: 'Real-time multi-warehouse inventory levels with auto stock lock.',
    icon: Boxes,
  },
  Products: {
    title: 'Product Catalog',
    desc: 'Master SKU management, variants, barcode mapping, and bulk updates.',
    icon: Package,
  },
  Listings: {
    title: 'Marketplace Listings',
    desc: 'Publish and optimize listings across all channels from a single catalog.',
    icon: Layers,
  },
  Marketplaces: {
    title: 'Marketplaces Integration',
    desc: 'Official Amazon SP-API and multi-channel store connections.',
    icon: Store,
  },
  Automations: {
    title: 'Automation Center',
    desc: 'Autonomous multi-marketplace operational safeguards, low-stock triggers, and sync health.',
    icon: Store,
  },
  Analytics: {
    title: 'Sales & Market Analytics',
    desc: 'Multi-platform sales breakdowns, channel share, and demand forecasting.',
    icon: BarChart3,
  },
  Profit: {
    title: 'Profit & Settlement Calculator',
    desc: 'Accurate profit calculation accounting for marketplace commissions, return deductions, and shipping costs.',
    icon: TrendingUp,
  },
  Shipping: {
    title: 'Shipping & Logistics',
    desc: 'Courier integrations, rate comparison, and bulk label generation.',
    icon: Truck,
  },
  Packaging: {
    title: 'Packaging & Slips',
    desc: 'Barcode-enabled packing slips, box size recommendations, and manifest logs.',
    icon: Box,
  },
  'AI Assistant': {
    title: 'Utraj Seller Desk Assistant',
    desc: 'AI-driven pricing suggestions, stockout prediction, and automated listing copy optimization.',
    icon: Sparkles,
  },
  Alerts: {
    title: 'Critical Alerts',
    desc: 'Negative reviews, stockouts, pricing discrepancies, and policy warnings.',
    icon: Bell,
  },
  Settings: {
    title: 'Settings & Integrations',
    desc: 'API keys, connected seller accounts, user permissions, and billing.',
    icon: Settings,
  },
};

export const ComingSoonView: React.FC<ComingSoonViewProps> = ({
  tabKey,
  onBackToDashboard,
}) => {
  const config = tabDescriptions[tabKey] || {
    title: tabKey,
    desc: 'This module is scheduled for an upcoming release of Utraj Seller Desk.',
    icon: Clock,
  };
  const Icon = config.icon;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-8 sm:p-12 text-center max-w-xl mx-auto shadow-xs">
      <div className="w-14 h-14 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-center mx-auto text-indigo-600 mb-4">
        <Icon className="w-7 h-7" />
      </div>

      <span className="inline-block text-xs font-semibold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200 mb-3">
        Coming Soon
      </span>

      <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
        {config.title}
      </h2>

      <p className="text-sm text-gray-600 leading-relaxed mb-6">
        {config.desc}
      </p>

      <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={onBackToDashboard}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Dashboard</span>
        </button>
      </div>
    </div>
  );
};
