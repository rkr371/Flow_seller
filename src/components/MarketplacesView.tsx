import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { AmazonConnectionCard } from './AmazonConnectionCard';
import { MarketplaceConnectionsDashboard } from './marketplace/MarketplaceConnectionsDashboard';
import { MarketplaceDetailView } from './marketplace/MarketplaceDetailView';
import { SharedProductWorkflowModal } from './marketplace/SharedProductWorkflowModal';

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
  const [showAdvancedAmazonPanel, setShowAdvancedAmazonPanel] = useState<boolean>(false);

  useEffect(() => {
    if (initialMarketplace) {
      setSelectedMarketplace(initialMarketplace);
    }
  }, [initialMarketplace]);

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
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Marketplace Connections
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Connect, verify, and sync all your online shops from one simple dashboard.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsSharedPublisherOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Zap className="w-3.5 h-3.5" />
          Multi-channel publisher
        </button>
      </div>

      {/* Primary One-Click Marketplace Connections Dashboard */}
      <MarketplaceConnectionsDashboard
        onOpenManage={(code) => {
          setSelectedMarketplace(code);
          if (typeof window !== 'undefined') {
            window.location.hash = `#/marketplaces/${code}`;
          }
        }}
        onOpenSharedPublisher={() => setIsSharedPublisherOpen(true)}
      />

      {/* Optional Advanced Amazon SP-API Diagnostics (collapsed by default so shop owners never see API keys) */}
      <div className="border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={() => setShowAdvancedAmazonPanel((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          <span>Advanced Amazon SP-API diagnostics</span>
          {showAdvancedAmazonPanel ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>

        {showAdvancedAmazonPanel && (
          <div className="mt-4">
            <AmazonConnectionCard />
          </div>
        )}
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
