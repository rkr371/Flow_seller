import React, { useState, useEffect } from 'react';
import { Store, Loader2 } from 'lucide-react';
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
import { ComingSoonView } from './components/ComingSoonView';
import { BottomNavBar } from './components/BottomNavBar';
import { getCurrentUser, logoutUser } from './services/api';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [currentTab, setCurrentTab] = useState<NavItemKey>('Dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    let isMounted = true;

    async function verifyInitialSession() {
      try {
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

  // 1. Session Restoration Loading Screen
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
            <Store className="w-6 h-6 animate-pulse" />
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Verifying seller session...</span>
          </div>
          <p className="text-xs text-gray-400">FlowSeller AI • Unified Commerce</p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated State
  if (!isAuthenticated || !sellerProfile) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const renderMainContent = () => {
    switch (currentTab) {
      case 'Dashboard':
        return (
          <DashboardView
            searchQuery={searchQuery}
            onNavigateToTab={(tab) => setCurrentTab(tab)}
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
            onNavigateToListings={() => setCurrentTab('Listings')}
            onSearchChange={(q) => setSearchQuery(q)}
          />
        );
      case 'Listings':
        return (
          <ListingsView
            globalSearchQuery={searchQuery}
            onNavigateToProducts={() => setCurrentTab('Products')}
            onSearchChange={(q) => setSearchQuery(q)}
          />
        );
      case 'Marketplaces':
        return <MarketplacesView />;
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
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Top Header */}
      <Header
        sellerProfile={sellerProfile}
        onLogout={handleLogout}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onNavigateToTab={(tab) => setCurrentTab(tab)}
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
  );
}
