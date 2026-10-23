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

interface NavItemConfig {
  key: NavItemKey;
  label: string;
  icon: React.ElementType;
  badge?: string;
}

const navItems: NavItemConfig[] = [
  { key: 'Dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'Orders', label: 'Orders', icon: ShoppingCart, badge: '126' },
  { key: 'Inventory', label: 'Inventory', icon: Boxes },
  { key: 'Products', label: 'Products', icon: Package },
  { key: 'Listings', label: 'Listings', icon: Layers },
  { key: 'Marketplaces', label: 'Marketplaces', icon: Store, badge: '4 Channels' },
  { key: 'Automations', label: 'Automation Center', icon: Cpu, badge: '7 Rules' },
  { key: 'Analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'Profit', label: 'Profit', icon: TrendingUp },
  { key: 'Shipping', label: 'Shipping', icon: Truck },
  { key: 'Packaging', label: 'Packaging', icon: Box },
  { key: 'AI Assistant', label: 'AI Assistant', icon: Sparkles, badge: 'AI' },
  { key: 'Alerts', label: 'Alerts', icon: Bell, badge: '3' },
  { key: 'Settings', label: 'Settings', icon: Settings },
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
    <div className="flex flex-col h-full bg-white border-r border-gray-200">
      {/* Mobile Drawer Header with Close Button */}
      {isMobile ? (
        <div className="px-4 py-3.5 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
          <div className="flex items-center gap-2.5">
            <UtrajLogo variant="icon" size={28} glow />
            <div>
              <div className="text-xs font-bold text-gray-900 leading-tight">UTRAJ Seller Desk</div>
              <div className="text-[10px] text-gray-500">All E-commerce Tools, One Desk</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-200/60 transition-colors cursor-pointer"
            aria-label="Close navigation drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      ) : (
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between text-xs text-gray-500 font-medium uppercase tracking-wider">
          <span>Navigation</span>
          <span className="text-[10px] text-gray-400">12 Modules</span>
        </div>
      )}

      {/* Nav Items List */}
      <div className="flex-1 px-3 py-3 overflow-y-auto space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.key;

          return (
            <div key={item.key} className="space-y-1">
              <button
                type="button"
                onClick={() => handleNavClick(item.key)}
                className={`w-full flex items-center justify-between px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200/70'
                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-indigo-600' : 'text-gray-400 group-hover:text-gray-600'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  {item.badge && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                        item.key === 'AI Assistant'
                          ? 'bg-purple-100 text-purple-700'
                          : isActive
                          ? 'bg-indigo-200 text-indigo-800'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-indigo-500" />}
                </div>
              </button>

              {/* Sub-marketplaces dropdown when Marketplaces is active */}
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
                      className="w-full text-left py-1 px-2 rounded text-[11px] text-gray-600 hover:text-indigo-700 hover:bg-indigo-50/60 font-medium cursor-pointer transition-colors flex items-center justify-between"
                    >
                      <span>{sub.label}</span>
                      <ChevronRight className="w-2.5 h-2.5 text-gray-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Channels Card */}
      <div className="p-3 mx-3 mb-2 bg-gray-50 rounded-lg border border-gray-200 text-xs text-gray-600">
        <div className="flex items-center justify-between font-semibold text-gray-800 mb-1">
          <span>Active Channels</span>
          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-medium">
            4 / 4 Live
          </span>
        </div>
        <p className="text-[11px] text-gray-500">
          Amazon, Flipkart, Meesho, Shopify
        </p>
      </div>

      {/* Logout Button */}
      <div className="p-3 border-t border-gray-200 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)]">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-medium text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-transparent cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-gray-400 hover:text-red-500" />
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

      {/* Mobile Slide-Over Drawer with Backdrop */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={onCloseMobile}
          />
          {/* Drawer content */}
          <div className="fixed inset-y-0 left-0 max-w-xs w-full bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-left duration-200">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
