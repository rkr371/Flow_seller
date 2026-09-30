import React, { useState } from 'react';
import {
  Search,
  Bell,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Store,
  CheckCircle2,
  AlertCircle,
  Settings as SettingsIcon
} from 'lucide-react';
import { SellerProfile, NavItemKey } from '../types';

interface HeaderProps {
  sellerProfile: SellerProfile;
  onLogout: () => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onNavigateToTab?: (tab: NavItemKey) => void;
}

export const Header: React.FC<HeaderProps> = ({
  sellerProfile,
  onLogout,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  searchQuery,
  setSearchQuery,
  onNavigateToTab,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const notifications = [
    {
      id: 1,
      title: 'Amazon Sync completed',
      time: '10m ago',
      unread: true,
      type: 'success',
    },
    {
      id: 2,
      title: 'Flipkart low stock alert on 3 SKUs',
      time: '1h ago',
      unread: true,
      type: 'warning',
    },
    {
      id: 3,
      title: '14 new Meesho orders received',
      time: '2h ago',
      unread: false,
      type: 'info',
    },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Left section: Mobile menu button & Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg focus:outline-none"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center text-white font-bold shadow-sm">
                <Store className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold tracking-tight text-gray-900">
                  FlowSeller <span className="text-indigo-600">AI</span>
                </span>
                <span className="hidden sm:inline-block text-[11px] font-medium bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded border border-gray-200">
                  Seller Hub
                </span>
              </div>
            </div>
          </div>

          {/* Center: Search Field */}
          <div className="flex-1 max-w-md mx-2">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search orders, products, SKUs, or marketplaces..."
                className="w-full pl-9 pr-4 py-1.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-xs text-gray-400 hover:text-gray-600"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Right section: Notification & Seller Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notification Icon */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowProfileMenu(false);
                }}
                className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg focus:outline-none transition-colors"
                aria-label="View notifications"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-indigo-600 rounded-full ring-2 ring-white"></span>
              </button>

              {/* Notification Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50 animate-in fade-in duration-150">
                  <div className="px-4 py-2 border-b border-gray-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-900">Notifications</span>
                    <span className="text-[11px] text-indigo-600 font-medium">2 new</span>
                  </div>
                  <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`px-4 py-2.5 text-xs hover:bg-gray-50 transition-colors ${
                          n.unread ? 'bg-indigo-50/40' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {n.type === 'success' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                          )}
                          {n.type === 'warning' && (
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                          )}
                          {n.type === 'info' && (
                            <div className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                          )}
                          <div className="flex-1">
                            <p className="text-gray-800 font-medium">{n.title}</p>
                            <p className="text-gray-400 text-[10px] mt-0.5">{n.time}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="px-4 py-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                    {onNavigateToTab && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotifications(false);
                          onNavigateToTab('Alerts');
                        }}
                        className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                      >
                        View all in Alerts &rarr;
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Seller Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu);
                  setShowNotifications(false);
                }}
                className="flex items-center gap-2 p-1.5 text-left rounded-lg hover:bg-gray-100 focus:outline-none transition-colors border border-transparent hover:border-gray-200"
              >
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-semibold text-xs border border-indigo-200">
                  {sellerProfile.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .substring(0, 2)}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold text-gray-900">{sellerProfile.name}</div>
                  <div className="text-[11px] text-gray-500 truncate max-w-[120px]">
                    {sellerProfile.storeName}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 hidden sm:block" />
              </button>

              {/* Profile Dropdown */}
              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-1.5 z-50 animate-in fade-in duration-150">
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="text-xs font-semibold text-gray-900">{sellerProfile.name}</p>
                    <p className="text-[11px] text-gray-500">{sellerProfile.email}</p>
                    <div className="mt-1.5">
                      <span className="inline-block text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded font-medium">
                        {sellerProfile.tier}
                      </span>
                    </div>
                  </div>

                  <div className="py-1">
                    {onNavigateToTab && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          onNavigateToTab('Settings');
                        }}
                        className="w-full px-4 py-2 text-left text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <SettingsIcon className="w-3.5 h-3.5 text-gray-500" />
                        <span>Store Settings</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onLogout();
                      }}
                      className="w-full px-4 py-2 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
