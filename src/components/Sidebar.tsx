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
  LogOut,
  ChevronRight,
  X,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import { NavItemKey } from '../types';
import { UtrajLogo } from './UtrajLogo';

interface SidebarProps {
  currentTab: NavItemKey;
  onSelectTab: (tab: NavItemKey) => void;
  onLogout: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavSection {
  title: string;
  items: Array<{
    key: NavItemKey;
    label: string;
    icon: React.ElementType;
    badge?: string;
    badgeColor?: string;
  }>;
}

const navSections: NavSection[] = [
  {
    title: 'Operations',
    items: [
      { key: 'Dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { key: 'Orders', label: 'Central Orders', icon: ShoppingCart, badge: '126' },
      { key: 'Inventory', label: 'Stock & Inventory', icon: Boxes, badge: '2 Low', badgeColor: 'bg-amber-100 text-amber-800' },
      { key: 'Products', label: 'Master Catalog', icon: Package },
      { key: 'Listings', label: 'Marketplace Listings', icon: Layers },
    ],
  },
  {
    title: 'Marketplaces & AI',
    items: [
      { key: 'Marketplaces', label: 'Channel Connections', icon: Store, badge: '4 Live', badgeColor: 'bg-emerald-100 text-emerald-800' },
      { key: 'Automations', label: 'Automation Center', icon: Cpu, badge: '7 Rules', badgeColor: 'bg-indigo-100 text-indigo-800' },
      { key: 'AI Assistant', label: 'AI Seller Copilot', icon: Sparkles, badge: 'AI', badgeColor: 'bg-purple-100 text-purple-800' },
    ],
  },
  {
    title: 'Financials & Logistics',
    items: [
      { key: 'Profit', label: 'Profit & Margins', icon: TrendingUp },
      { key: 'Analytics', label: 'Sales Analytics', icon: BarChart3 },
      { key: 'Shipping', label: 'Shipping & Manifests', icon: Truck },
      { key: 'Packaging', label: 'Smart Packaging', icon: Box },
    ],
  },
  {
    title: 'Preferences',
    items: [
      { key: 'Alerts', label: 'Activity & Alerts', icon: Bell, badge: '3', badgeColor: 'bg-rose-100 text-rose-800' },
      { key: 'Settings', label: 'Store Settings', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  onLogout,
  isMobileOpen,
  onCloseMobile,
}) => {
  const handleNavClick = (tabKey: NavItemKey) => {
    if (tabKey === 'Marketplaces' && typeof window !== 'undefined') {
      window.location.hash = '#/marketplaces';
    }
    onSelectTab(tabKey);
    onCloseMobile();
  };

  const handleSubMarketplaceClick = (code: string) => {
    onSelectTab('Marketplaces');
    if (typeof window !== 'undefined') {
      window.location.hash = `/marketplaces/${code}`;
    }
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Mobile Drawer Header */}
      {isMobile ? (
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <UtrajLogo variant="icon" size={28} glow />
            <div>
              <div className="text-xs font-bold text-slate-900 leading-tight">Utraj Seller Desk</div>
              <div className="text-[10px] text-slate-500">Multi-Marketplace Operating Desk</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="Close navigation drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      ) : (
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Navigation</span>
          <span className="text-[10px] font-mono text-slate-400">14 Modules</span>
        </div>
      )}

      {/* Nav Items List with Organized Sections */}
      <div className="flex-1 px-3 py-3 overflow-y-auto space-y-4">
        {navSections.map((section) => (
          <div key={section.title} className="space-y-1">
            <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {section.title}
            </div>

            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.key;

              return (
                <div key={item.key} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.key)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer text-left ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200/80 shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {item.badge && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-medium tabular-nums ${
                            item.badgeColor || (isActive ? 'bg-indigo-200 text-indigo-900' : 'bg-slate-100 text-slate-600')
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                      {isActive && <ChevronRight className="w-3.5 h-3.5 text-indigo-500" />}
                    </div>
                  </button>

                  {/* Sub-marketplaces sub-list when Marketplaces is selected */}
                  {isActive && item.key === 'Marketplaces' && (
                    <div className="pl-6 pr-2 py-1 space-y-1 text-xs border-l-2 border-indigo-200 ml-3">
                      {[
                        { code: 'amazon', label: 'Amazon India' },
                        { code: 'flipkart', label: 'Flipkart Hub' },
                        { code: 'meesho', label: 'Meesho Panel' },
                        { code: 'shopify', label: 'Shopify Store' },
                      ].map((sub) => (
                        <button
                          key={sub.code}
                          type="button"
                          onClick={() => handleSubMarketplaceClick(sub.code)}
                          className="w-full text-left py-1 px-2 rounded-lg text-[11px] text-slate-600 hover:text-indigo-700 hover:bg-indigo-50/60 font-medium cursor-pointer transition-colors flex items-center justify-between"
                        >
                          <span>{sub.label}</span>
                          <ChevronRight className="w-2.5 h-2.5 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Connected Channels Summary Widget */}
      <div className="p-3 mx-3 mb-2 bg-slate-50/90 rounded-xl border border-slate-200 text-xs text-slate-600">
        <div className="flex items-center justify-between font-semibold text-slate-800 mb-1">
          <span className="text-xs">Live Channel Sync</span>
          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-mono font-medium px-1.5 py-0.5 rounded">
            4 / 4 Healthy
          </span>
        </div>
        <p className="text-[11px] text-slate-500">
          Amazon · Flipkart · Meesho · Shopify
        </p>
      </div>

      {/* Logout Button */}
      <div className="p-3 border-t border-slate-200 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)]">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors border border-transparent cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-slate-400 hover:text-rose-500" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-[calc(100vh-4rem)] sticky top-16">
        {renderContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 left-0 max-w-xs w-full bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-left duration-200">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
