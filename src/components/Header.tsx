import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  Menu,
  X,
  LogOut,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Settings as SettingsIcon,
  Package,
  ShoppingCart,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SellerProfile, NavItemKey, ProductItem, OrderItem } from '../types';
import { fetchProductsApi, fetchOrdersApi } from '../services/api';
import { UtrajLogo } from './UtrajLogo';
import { soundFx } from '../services/soundEffects';

interface HeaderProps {
  sellerProfile: SellerProfile;
  onLogout: () => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onNavigateToTab?: (tab: NavItemKey) => void;
  onReplayIntro?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  sellerProfile,
  onLogout,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  searchQuery,
  setSearchQuery,
  onNavigateToTab,
  onReplayIntro,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(soundFx.getMuted());
  const [headerProducts, setHeaderProducts] = useState<ProductItem[]>([]);
  const [headerOrders, setHeaderOrders] = useState<OrderItem[]>([]);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([fetchProductsApi(), fetchOrdersApi()])
      .then(([prods, ords]) => {
        if (isMounted) {
          setHeaderProducts(prods || []);
          setHeaderOrders(ords || []);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Global keyboard shortcut for quick search focus (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchFocused(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Close search dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const showSearchDropdown = isSearchFocused && trimmedQuery.length > 0;

  const matchedProducts = headerProducts.filter(
    (p) =>
      p.name.toLowerCase().includes(trimmedQuery) ||
      p.sku.toLowerCase().includes(trimmedQuery) ||
      p.category.toLowerCase().includes(trimmedQuery)
  ).slice(0, 4);

  const matchedOrders = headerOrders.filter(
    (o) =>
      o.orderId.toLowerCase().includes(trimmedQuery) ||
      o.product.toLowerCase().includes(trimmedQuery) ||
      o.customer.toLowerCase().includes(trimmedQuery) ||
      o.marketplace.toLowerCase().includes(trimmedQuery)
  ).slice(0, 4);

  const handleSelectProduct = (name: string) => {
    setSearchQuery(name);
    setIsSearchFocused(false);
    onNavigateToTab?.('Products');
  };

  const handleSelectOrder = (orderId: string) => {
    setSearchQuery(orderId);
    setIsSearchFocused(false);
    onNavigateToTab?.('Orders');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsSearchFocused(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      setIsSearchFocused(false);
      if (
        trimmedQuery.includes('ord') ||
        (matchedOrders.length > 0 && matchedProducts.length === 0)
      ) {
        onNavigateToTab?.('Orders');
      } else {
        onNavigateToTab?.('Products');
      }
    }
  };

  const lowStockCount = headerProducts.filter((p) => p.status !== 'Archived' && p.stock > 0 && p.stock < 10).length;
  const processingCount = headerOrders.filter((o) => o.status === 'Processing' || o.status === 'Pending').length;

  const notifications = [
    ...(lowStockCount > 0
      ? [
          {
            id: 1,
            title: `Low stock alert on ${lowStockCount} SKU${lowStockCount > 1 ? 's' : ''}`,
            time: 'Live',
            unread: true,
            type: 'warning' as const,
          },
        ]
      : []),
    ...(processingCount > 0
      ? [
          {
            id: 2,
            title: `${processingCount} order${processingCount > 1 ? 's' : ''} awaiting dispatch`,
            time: 'Live',
            unread: true,
            type: 'info' as const,
          },
        ]
      : []),
    {
      id: 3,
      title: 'Channel synchronization operational',
      time: 'Just now',
      unread: false,
      type: 'success' as const,
    },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200">
      <div className="px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
          {/* Left section: Mobile menu button & Brand */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg focus:outline-none cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            <div className="flex items-center gap-2.5">
              <UtrajLogo variant="icon" size={32} glow />
              <div className="flex flex-col text-left">
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="text-sm sm:text-base font-extrabold tracking-tight text-gray-900 font-['Montserrat',sans-serif]">
                    FlowSeller <span className="text-indigo-600">AI</span>
                  </span>
                  <span className="hidden xl:inline-block text-[9px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200">
                    UTRAJ Suite
                  </span>
                </div>
                <span className="hidden sm:inline-block text-[10px] text-gray-500 font-medium tracking-tight mt-0.5">
                  Multi-Marketplace Operating Desk
                </span>
              </div>
            </div>
          </div>

          {/* Center: Search Field */}
          <div ref={searchContainerRef} className="flex-1 max-w-xl mx-1 sm:mx-4 relative">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              </div>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchFocused(true);
                }}
                onFocus={() => setIsSearchFocused(true)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search orders, products, SKUs across all channels..."
                className="w-full pl-9 pr-14 py-2 sm:py-2.5 text-xs sm:text-sm bg-gray-50/90 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-2xs"
              />
              <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center gap-1">
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setIsSearchFocused(false);
                    }}
                    className="text-xs font-medium text-gray-400 hover:text-gray-700 cursor-pointer px-1"
                  >
                    Clear
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-block text-[10px] font-mono text-gray-400 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded select-none pointer-events-none">
                    ⌘K
                  </kbd>
                )}
              </div>
            </div>

            {/* Live Search Results Dropdown */}
            {showSearchDropdown && (
              <div className="absolute left-0 right-0 top-full mt-2.5 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-50 animate-in fade-in duration-100 max-h-[80vh] flex flex-col">
                {/* Summary bar */}
                <div className="px-4 sm:px-5 py-3 bg-gray-50/95 border-b border-gray-200 flex items-center justify-between text-xs sm:text-sm text-gray-700">
                  <span className="font-medium">
                    Search results for <strong className="text-indigo-700 font-bold">&ldquo;{searchQuery}&rdquo;</strong>
                  </span>
                  <span className="text-xs text-gray-500 font-normal">Press Enter to view • ESC to close</span>
                </div>

                <div className="overflow-y-auto divide-y divide-gray-100 p-2 space-y-2">
                  {/* Products Matches */}
                  {matchedProducts.length > 0 && (
                    <div className="p-2">
                      <div className="flex items-center justify-between px-2 pb-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        <span className="flex items-center gap-2">
                          <Package className="w-4 h-4 text-indigo-600" />
                          Products ({matchedProducts.length})
                        </span>
                        {onNavigateToTab && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsSearchFocused(false);
                              onNavigateToTab('Products');
                            }}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 lowercase cursor-pointer"
                          >
                            view all in products &rarr;
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {matchedProducts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSelectProduct(p.name)}
                            className="w-full text-left p-3 rounded-xl hover:bg-indigo-50/60 border border-transparent hover:border-indigo-100 flex items-center justify-between gap-4 transition-all cursor-pointer group"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm sm:text-base font-semibold text-gray-900 group-hover:text-indigo-600 truncate">
                                {p.name}
                              </p>
                              <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-600 flex-wrap">
                                <span className="font-mono font-medium bg-gray-100 text-gray-800 px-2 py-0.5 rounded border border-gray-200 text-xs">
                                  {p.sku}
                                </span>
                                <span className="text-gray-500">•</span>
                                <span className="font-medium text-gray-600">{p.category}</span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-sm sm:text-base font-bold text-gray-900 block">
                                {p.price}
                              </span>
                              <span
                                className={`inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                                  p.stock > 0
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                {p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Orders Matches */}
                  {matchedOrders.length > 0 && (
                    <div className="p-2">
                      <div className="flex items-center justify-between px-2 pb-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        <span className="flex items-center gap-2">
                          <ShoppingCart className="w-4 h-4 text-indigo-600" />
                          Orders ({matchedOrders.length})
                        </span>
                        {onNavigateToTab && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsSearchFocused(false);
                              onNavigateToTab('Orders');
                            }}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 lowercase cursor-pointer"
                          >
                            view all in orders &rarr;
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {matchedOrders.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => handleSelectOrder(o.orderId)}
                            className="w-full text-left p-3 rounded-xl hover:bg-indigo-50/60 border border-transparent hover:border-indigo-100 flex items-center justify-between gap-4 transition-all cursor-pointer group"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm sm:text-base font-semibold text-gray-900 group-hover:text-indigo-600 truncate">
                                <span className="font-mono font-bold text-indigo-600 mr-2 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 text-xs sm:text-sm">
                                  {o.orderId}
                                </span>
                                {o.product}
                              </p>
                              <div className="flex items-center gap-2.5 mt-1.5 text-xs text-gray-600 flex-wrap">
                                <span className="font-medium text-gray-900">Customer: {o.customer}</span>
                                <span className="text-gray-400">•</span>
                                <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded font-medium text-xs">
                                  {o.marketplace}
                                </span>
                                <span className="text-gray-400">•</span>
                                <span className="text-gray-500">{o.date}</span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-sm sm:text-base font-bold text-gray-900 block">
                                {o.amount}
                              </span>
                              <span className="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                                {o.status}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* No matches */}
                  {matchedProducts.length === 0 && matchedOrders.length === 0 && (
                    <div className="p-8 text-center">
                      <p className="text-base font-semibold text-gray-900">No items found</p>
                      <p className="text-sm text-gray-500 mt-1">
                        No products or orders matching &ldquo;{searchQuery}&rdquo;.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setIsSearchFocused(false);
                        }}
                        className="mt-4 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
                      >
                        Clear search query
                      </button>
                    </div>
                  )}
                </div>

                {/* Footer with quick action tabs */}
                <div className="px-4 sm:px-5 py-3 bg-gray-50/95 border-t border-gray-200 flex items-center justify-between text-xs sm:text-sm text-gray-600">
                  <span className="font-medium">Browse module:</span>
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
                    {onNavigateToTab && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSearchFocused(false);
                            onNavigateToTab('Orders');
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-gray-100 text-indigo-600 rounded-md border border-gray-200 cursor-pointer transition-colors shadow-2xs"
                        >
                          Orders
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSearchFocused(false);
                            onNavigateToTab('Products');
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-gray-100 text-indigo-600 rounded-md border border-gray-200 cursor-pointer transition-colors shadow-2xs"
                        >
                          Products
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSearchFocused(false);
                            onNavigateToTab('Inventory');
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-gray-100 text-indigo-600 rounded-md border border-gray-200 cursor-pointer transition-colors shadow-2xs"
                        >
                          Inventory
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right section: Intro Tour, Sound, Notification & Seller Profile */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            {/* Replay Intro Button */}
            {onReplayIntro && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick(620);
                  onReplayIntro();
                }}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-50 via-indigo-50 to-orange-50 hover:from-sky-100 hover:to-orange-100 border border-sky-200 text-sky-900 text-xs font-bold shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                title="Replay UTRAJ Seller Desk Animated Intro"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FF6B35] animate-pulse" />
                <span className="hidden sm:inline">Intro Tour</span>
                <span className="sm:hidden">Intro</span>
              </button>
            )}

            {/* Audio Mute/Unmute Button */}
            <button
              type="button"
              onClick={() => {
                const muted = soundFx.toggleMute();
                setIsMuted(muted);
              }}
              className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
              aria-label={isMuted ? 'Unmute Sound' : 'Mute Sound'}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-gray-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#00BCD4]" />
              )}
            </button>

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
                <div className="absolute right-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50 animate-in fade-in duration-150">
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
