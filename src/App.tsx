import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { NavItemKey, SellerProfile } from './types';
import { LoginPage } from './components/LoginPage';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { OrdersView } from './components/OrdersView';
import { InventoryView } from './components/InventoryView';
import { ProductsView } from './components/ProductsView';
import { ListingsView } from './components/ListingsView';
import { MarketplacesView } from './components/MarketplacesView';
import { AnalyticsView } from './components/AnalyticsView';
import { ProfitView } from './components/ProfitView';
import { ShippingView } from './components/ShippingView';
import { PackagingView } from './components/PackagingView';
import { AiAssistantView } from './components/AiAssistantView';
import { AlertsView } from './components/AlertsView';
import { SettingsView } from './components/SettingsView';
import { AutomationCenterView } from './components/AutomationCenterView';
import { ComingSoonView } from './components/ComingSoonView';
import { BottomNavBar } from './components/BottomNavBar';
import { getCurrentUser, logoutUser, redeemSupabaseAuthTicket } from './services/api';
import { UtrajIntroScreen } from './components/UtrajIntroScreen';
import { UtrajLogo } from './components/UtrajLogo';
import { ToastProvider } from './components/Toast';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [currentTab, setCurrentTab] = useState<NavItemKey>('Dashboard');
  const [targetListingProductId, setTargetListingProductId] = useState<string | undefined>(undefined);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('utraj_intro_seen') !== 'true';
    }
    return true;
  });
  const [isReplayingIntro, setIsReplayingIntro] = useState<boolean>(false);
  const [selectedMarketplace, setSelectedMarketplace] = useState<
    'amazon' | 'flipkart' | 'meesho' | 'shopify' | null
  >(null);

  // URL Hash routing for /marketplaces/amazon, /marketplaces/flipkart, etc.
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#/marketplaces/')) {
        const code = hash.replace('#/marketplaces/', '').toLowerCase();
        if (['amazon', 'flipkart', 'meesho', 'shopify'].includes(code)) {
          setSelectedMarketplace(code as any);
          setCurrentTab('Marketplaces');
        }
      } else if (hash === '#/marketplaces') {
        setSelectedMarketplace(null);
        setCurrentTab('Marketplaces');
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const handleNavigateToMarketplace = (code: 'amazon' | 'flipkart' | 'meesho' | 'shopify') => {
    setSelectedMarketplace(code);
    setCurrentTab('Marketplaces');
    if (typeof window !== 'undefined') {
      window.location.hash = `/marketplaces/${code}`;
    }
  };

  useEffect(() => {
    let isMounted = true;

    async function verifyInitialSession() {
      try {
        // Handle direct Gmail verification link redirect (/#auth_ticket=...)
        if (typeof window !== 'undefined' && window.location.hash.startsWith('#auth_ticket=')) {
          const ticket = decodeURIComponent(window.location.hash.replace('#auth_ticket=', '').split('&')[0] || '').trim();
          window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
          if (ticket) {
            try {
              const redeemed = await redeemSupabaseAuthTicket(ticket);
              if (!isMounted) return;
              if (redeemed?.sellerProfile) {
                setSellerProfile(redeemed.sellerProfile);
                setIsAuthenticated(true);
                return;
              }
            } catch {
              // Fall through to standard session check if ticket expired
            }
          }
        }

        const authData = await getCurrentUser();
        if (!isMounted) return;

        if (authData && authData.sellerProfile) {
          setSellerProfile(authData.sellerProfile);
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
          setSellerProfile(null);
        }
      } catch (err) {
        if (!isMounted) return;
        setIsAuthenticated(false);
        setSellerProfile(null);
      } finally {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      }
    }

    verifyInitialSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogin = (profile: SellerProfile) => {
    setSellerProfile(profile);
    setIsAuthenticated(true);
    setCurrentTab('Dashboard');
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {}
    setIsAuthenticated(false);
    setSellerProfile(null);
    setIsMobileMenuOpen(false);
    setCurrentTab('Dashboard');
  };

  // 1. Starting Page Loading Video Screen (plays uploaded gemini_generated_video_8d8d941a.mp4)
  if (showIntro) {
    return (
      <UtrajIntroScreen
        onComplete={() => {
          setShowIntro(false);
          setIsReplayingIntro(false);
          try {
            sessionStorage.setItem('utraj_intro_seen', 'true');
          } catch {}
        }}
        isReplay={isReplayingIntro}
      />
    );
  }

  // 2. Session Restoration Loading Screen (if video completed/skipped but auth check in flight)
  if (isAuthLoading) {
    return (
      <div
        style={{
          background: 'radial-gradient(circle at center, #1F4E78 0%, #15395b 45%, #0b1f33 100%)',
        }}
        className="min-h-screen flex flex-col items-center justify-center p-4 text-white"
      >
        <UtrajLogo variant="full" size={200} glow />
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 mt-6 tracking-wider uppercase">
          <Loader2 className="w-4 h-4 animate-spin text-[#00BCD4]" />
          <span>INITIALIZING UTRAJ SELLER DESK...</span>
        </div>
      </div>
    );
  }

  // 3. Unauthenticated State
  if (!isAuthenticated || !sellerProfile) {
    return (
      <LoginPage
        onLogin={handleLogin}
        onReplayIntro={() => {
          setIsReplayingIntro(true);
          setShowIntro(true);
        }}
      />
    );
  }

  const renderMainContent = () => {
    switch (currentTab) {
      case 'Dashboard':
        return (
          <DashboardView
            searchQuery={searchQuery}
            onNavigateToTab={(tab) => setCurrentTab(tab)}
            onNavigateToMarketplace={handleNavigateToMarketplace}
            onClearSearch={() => setSearchQuery('')}
          />
        );
      case 'Orders':
        return (
          <OrdersView
            globalSearchQuery={searchQuery}
            onSearchChange={(q) => setSearchQuery(q)}
          />
        );
      case 'Inventory':
        return (
          <InventoryView
            globalSearchQuery={searchQuery}
            onSearchChange={(q) => setSearchQuery(q)}
          />
        );
      case 'Products':
        return (
          <ProductsView
            globalSearchQuery={searchQuery}
            onNavigateToListings={(pid) => {
              setTargetListingProductId(pid);
              setCurrentTab('Listings');
            }}
            onSearchChange={(q) => setSearchQuery(q)}
          />
        );
      case 'Listings':
        return (
          <ListingsView
            globalSearchQuery={searchQuery}
            initialProductId={targetListingProductId}
            onNavigateToProducts={() => setCurrentTab('Products')}
            onSearchChange={(q) => setSearchQuery(q)}
          />
        );
      case 'Marketplaces':
        return (
          <MarketplacesView
            initialMarketplace={selectedMarketplace}
            onNavigateToTab={(tab) => {
              if (tab !== 'Marketplaces') {
                setSelectedMarketplace(null);
              }
              setCurrentTab(tab);
            }}
          />
        );
      case 'Automations':
        return <AutomationCenterView />;
      case 'Analytics':
        return (
          <AnalyticsView
            onNavigateToProfit={() => setCurrentTab('Profit')}
          />
        );
      case 'Profit':
        return <ProfitView />;
      case 'Shipping':
        return <ShippingView />;
      case 'Packaging':
        return <PackagingView />;
      case 'AI Assistant':
        return <AiAssistantView />;
      case 'Alerts':
        return <AlertsView onNavigateToTab={(tab) => setCurrentTab(tab)} />;
      case 'Settings':
        return <SettingsView sellerProfile={sellerProfile} />;
      default:
        return (
          <ComingSoonView
            tabKey={currentTab}
            onBackToDashboard={() => setCurrentTab('Dashboard')}
          />
        );
    }
  };

  return (
    <ToastProvider>
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col font-sans">
        {/* Animated UTRAJ Intro Overlay */}
        {showIntro && (
          <UtrajIntroScreen
            onComplete={() => {
              setShowIntro(false);
              setIsReplayingIntro(false);
              try {
                sessionStorage.setItem('utraj_intro_seen', 'true');
              } catch {}
            }}
            isReplay={isReplayingIntro}
          />
        )}

        {/* Top Header */}
        <Header
          sellerProfile={sellerProfile}
          onLogout={handleLogout}
          isMobileMenuOpen={isMobileMenuOpen}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onNavigateToTab={(tab) => setCurrentTab(tab)}
          onReplayIntro={() => {
            setIsReplayingIntro(true);
            setShowIntro(true);
          }}
        />

        {/* Main Layout Body */}
        <div className="flex-1 flex max-w-7xl w-full mx-auto">
          {/* Sidebar */}
          <Sidebar
            currentTab={currentTab}
            onSelectTab={(tab) => {
              setCurrentTab(tab);
            }}
            onLogout={handleLogout}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />

          {/* Main Content Area */}
          <main className="flex-1 min-w-0 p-3.5 sm:p-6 lg:p-8 pb-24 sm:pb-28 lg:pb-8">
            {renderMainContent()}
          </main>
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <BottomNavBar
          currentTab={currentTab}
          onSelectTab={(tab) => setCurrentTab(tab)}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />
      </div>
    </ToastProvider>
  );
}
