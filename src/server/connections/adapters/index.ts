import type { MarketplaceAdapter, MarketplaceId } from '../types.ts';
import { shopifyAdapter } from './shopifyAdapter.ts';
import { amazonAdapter } from './amazonAdapter.ts';
import { flipkartAdapter, meeshoAdapter, myntraAdapter, etsyAdapter } from './partnerAdapters.ts';

const ADAPTERS: Record<MarketplaceId, MarketplaceAdapter> = {
  shopify: shopifyAdapter,
  amazon: amazonAdapter,
  flipkart: flipkartAdapter,
  meesho: meeshoAdapter,
  myntra: myntraAdapter,
  etsy: etsyAdapter,
};

export function getMarketplaceAdapter(id: string): MarketplaceAdapter | undefined {
  return ADAPTERS[id.toLowerCase() as MarketplaceId];
}

export function getAllAdapters(): MarketplaceAdapter[] {
  return Object.values(ADAPTERS);
}
