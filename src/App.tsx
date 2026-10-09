import React, { useState } from 'react';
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

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [currentTab, setCurrentTab] = useState<NavItemKey>('Dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [sellerProfile, setSellerProfile] = useState<SellerProfile>({
    name: 'Rajesh Sharma',
    storeName: 'Apex Retailers India',
    email: 'seller@flowseller.ai',
    tier: 'Multi-Channel Pro',
  });

  const handleLogin = (profile?: SellerProfile) => {
    if (profile) {
      setSellerProfile(profile);
    }
    setIsAuthenticated(true);
    setCurrentTab('Dashboard');
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('flowseller_auth_token');
    } catch {}
    setIsAuthenticated(false);
    setIsMobileMenuOpen(false);
  };

  if (!isAuthenticated) {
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
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          {renderMainContent()}
        </main>
      </div>
    </div>
  );
}
