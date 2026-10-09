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
  ChevronRight
} from 'lucide-react';
import { NavItemKey } from '../types';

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
  { key: 'Marketplaces', label: 'Marketplaces', icon: Store, badge: 'SP-API' },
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
    onSelectTab(tabKey);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-gray-200">
      {/* Sidebar Label / Context */}
      <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between text-xs text-gray-500 font-medium uppercase tracking-wider">
        <span>Navigation</span>
        <span className="text-[10px] text-gray-400">12 Modules</span>
      </div>

      {/* Nav List */}
      <div className="flex-1 px-3 py-3 overflow-y-auto space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.key;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNavClick(item.key)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${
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
          );
        })}
      </div>

      {/* Connected channels summary snippet in sidebar */}
      <div className="p-3 mx-3 mb-3 bg-gray-50 rounded-lg border border-gray-200 text-xs text-gray-600">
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

      {/* Logout button at bottom */}
      <div className="p-3 border-t border-gray-200">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-transparent cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-gray-400 hover:text-red-500" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-[calc(100vh-4rem)] sticky top-16">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop and Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-gray-900/50 transition-opacity"
            onClick={onCloseMobile}
          />
          {/* Drawer content */}
          <div className="fixed inset-y-0 left-0 max-w-xs w-full bg-white shadow-xl z-50 flex flex-col">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
