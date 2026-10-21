import React, { useState, useEffect } from 'react';
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Store,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { AmazonConnectionCard } from './AmazonConnectionCard';
import { MyMarketplacesSection } from './marketplace/MyMarketplacesSection';
import { MarketplaceDetailView } from './marketplace/MarketplaceDetailView';
import { SharedProductWorkflowModal } from './marketplace/SharedProductWorkflowModal';
import { MarketplaceBrandAsset } from './marketplace/MarketplaceBrandAsset';

interface MarketplacesViewProps {
  initialMarketplace?: 'amazon' | 'flipkart' | 'meesho' | 'shopify' | null;
  onNavigateToTab?: (tab: any) => void;
}

export const MarketplacesView: React.FC<MarketplacesViewProps> = ({
  initialMarketplace,
  onNavigateToTab,
}) => {
  const [selectedMarketplace, setSelectedMarketplace] = useState<
    'amazon' | 'flipkart' | 'meesho' | 'shopify' | null
  >(initialMarketplace || null);

  const [isSharedPublisherOpen, setIsSharedPublisherOpen] = useState<boolean>(false);

  useEffect(() => {
    if (initialMarketplace) {
      setSelectedMarketplace(initialMarketplace);
    }
  }, [initialMarketplace]);

  // If a dedicated marketplace is selected, render its dedicated panel!
  if (selectedMarketplace) {
    return (
      <MarketplaceDetailView
        marketplaceCode={selectedMarketplace}
        onBackToDashboard={() => {
          setSelectedMarketplace(null);
          if (typeof window !== 'undefined') {
            window.location.hash = '#/marketplaces';
          }
        }}
        onNavigateToTab={onNavigateToTab}
        onOpenSharedPublisher={() => setIsSharedPublisherOpen(true)}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-gray-200 gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Multi-Marketplace Hub & Channels
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage your connected sales channels, official API authorizations, catalog publishing, and real-time order sync.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsSharedPublisherOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Zap className="w-3.5 h-3.5 text-white" />
          <span>Multi-Channel Publisher</span>
        </button>
      </div>

      {/* 1. Main Prominent "My Marketplaces" Cards Section */}
      <MyMarketplacesSection
        onNavigateToMarketplace={(code) => {
          setSelectedMarketplace(code);
          if (typeof window !== 'undefined') {
            window.location.hash = `#/marketplaces/${code}`;
          }
        }}
        onOpenSharedPublisher={() => setIsSharedPublisherOpen(true)}
      />

      {/* 2. Official Amazon SP-API Deep Card */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200">
              Primary Channel
            </span>
            <span className="text-xs text-gray-500 font-medium">Official Amazon Selling Partner API (SP-API)</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedMarketplace('amazon');
              if (typeof window !== 'undefined') {
                window.location.hash = '#/marketplaces/amazon';
              }
            }}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer flex items-center gap-1"
          >
            <span>Open Dedicated Amazon Panel</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <AmazonConnectionCard />
      </div>

      {/* Shared Product Workflow Modal */}
      <SharedProductWorkflowModal
        isOpen={isSharedPublisherOpen}
        onClose={() => setIsSharedPublisherOpen(false)}
        onSuccess={() => {
          setIsSharedPublisherOpen(false);
        }}
      />
    </div>
  );
};
