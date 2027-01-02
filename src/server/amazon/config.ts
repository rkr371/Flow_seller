import type { AmazonEnvironment, AmazonRegion } from './types.ts';

/**
 * Official Amazon Selling Partner API (SP-API) Endpoints Registry.
 * NOTE: India (amazon.in, A21TJRUUN4KGV) belongs to the EUROPE (eu) region per official Amazon SP-API documentation.
 */
export const SP_API_LWA_TOKEN_ENDPOINT = 'https://api.amazon.com/auth/o2/token';

export const SP_API_PRODUCTION_ENDPOINTS: Record<
  AmazonRegion,
  { endpoint: string; awsRegion: string; lwaEndpoint: string; consentHost: string; label: string }
> = {
  eu: {
    endpoint: 'https://sellingpartnerapi-eu.amazon.com',
    awsRegion: 'eu-west-1',
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
    consentHost: 'https://sellercentral.amazon.in',
    label: 'Europe & India (EU)',
  },
  na: {
    endpoint: 'https://sellingpartnerapi-na.amazon.com',
    awsRegion: 'us-east-1',
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
    consentHost: 'https://sellercentral.amazon.com',
    label: 'North America (NA)',
  },
  fe: {
    endpoint: 'https://sellingpartnerapi-fe.amazon.com',
    awsRegion: 'us-west-2',
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
    consentHost: 'https://sellercentral.amazon.co.jp',
    label: 'Far East (FE)',
  },
};

export const SP_API_SANDBOX_ENDPOINTS: Record<
  AmazonRegion,
  { endpoint: string; awsRegion: string; lwaEndpoint: string; label: string }
> = {
  eu: {
    endpoint: 'https://sandbox.sellingpartnerapi-eu.amazon.com',
    awsRegion: 'eu-west-1',
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
    label: 'Sandbox — Europe & India (EU)',
  },
  na: {
    endpoint: 'https://sandbox.sellingpartnerapi-na.amazon.com',
    awsRegion: 'us-east-1',
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
    label: 'Sandbox — North America (NA)',
  },
  fe: {
    endpoint: 'https://sandbox.sellingpartnerapi-fe.amazon.com',
    awsRegion: 'us-west-2',
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
    label: 'Sandbox — Far East (FE)',
  },
};

export const AMAZON_MARKETPLACE_CATALOG = [
  { marketplaceId: 'A21TJRUUN4KGV', name: 'Amazon.in', country: 'India', countryCode: 'IN', currency: 'INR', region: 'eu' as AmazonRegion, consentHost: 'https://sellercentral.amazon.in' },
  { marketplaceId: 'ATVPDKIKX0DER', name: 'Amazon.com', country: 'United States', countryCode: 'US', currency: 'USD', region: 'na' as AmazonRegion, consentHost: 'https://sellercentral.amazon.com' },
  { marketplaceId: 'A1F83G8C2ARO7P', name: 'Amazon.co.uk', country: 'United Kingdom', countryCode: 'GB', currency: 'GBP', region: 'eu' as AmazonRegion, consentHost: 'https://sellercentral.amazon.co.uk' },
  { marketplaceId: 'A1PA6795UKMFR9', name: 'Amazon.de', country: 'Germany', countryCode: 'DE', currency: 'EUR', region: 'eu' as AmazonRegion, consentHost: 'https://sellercentral.amazon.de' },
  { marketplaceId: 'A2VIGQ35RCS4UG', name: 'Amazon.ae', country: 'United Arab Emirates', countryCode: 'AE', currency: 'AED', region: 'eu' as AmazonRegion, consentHost: 'https://sellercentral.amazon.ae' },
  { marketplaceId: 'A2EUQ1WTGCTBG2', name: 'Amazon.ca', country: 'Canada', countryCode: 'CA', currency: 'CAD', region: 'na' as AmazonRegion, consentHost: 'https://sellercentral.amazon.ca' },
  { marketplaceId: 'A1VC38T7YXB528', name: 'Amazon.co.jp', country: 'Japan', countryCode: 'JP', currency: 'JPY', region: 'fe' as AmazonRegion, consentHost: 'https://sellercentral.amazon.co.jp' },
  { marketplaceId: 'A19VAU5U5O7RUS', name: 'Amazon.sg', country: 'Singapore', countryCode: 'SG', currency: 'SGD', region: 'fe' as AmazonRegion, consentHost: 'https://sellercentral.amazon.sg' },
  { marketplaceId: 'A39IBJ37TRP1C6', name: 'Amazon.com.au', country: 'Australia', countryCode: 'AU', currency: 'AUD', region: 'fe' as AmazonRegion, consentHost: 'https://sellercentral.amazon.com.au' },
] as const;

export function normalizeAmazonRegion(raw?: string | null, marketplaceId?: string | null): AmazonRegion {
  if (marketplaceId) {
    const match = AMAZON_MARKETPLACE_CATALOG.find((m) => m.marketplaceId === marketplaceId.trim());
    if (match) return match.region;
  }
  const value = (raw || '').trim().toLowerCase();
  if (value === 'na' || value === 'eu' || value === 'fe') return value;
  // Default to EU because India (amazon.in / A21TJRUUN4KGV) is hosted in the EU SP-API region.
  return 'eu';
}

export function getConsentHostForMarketplace(region: AmazonRegion, marketplaceId?: string): string {
  if (marketplaceId) {
    const match = AMAZON_MARKETPLACE_CATALOG.find((m) => m.marketplaceId === marketplaceId.trim());
    if (match) return match.consentHost;
  }
  return SP_API_PRODUCTION_ENDPOINTS[region].consentHost;
}

export function getDefaultMarketplaceIdForRegion(region: AmazonRegion): string {
  if (region === 'na') return 'ATVPDKIKX0DER';
  if (region === 'fe') return 'A1VC38T7YXB528';
  return 'A21TJRUUN4KGV'; // India (EU region)
}

export function getSpApiBaseUrl(environment: AmazonEnvironment, region: AmazonRegion): string {
  return environment === 'sandbox'
    ? SP_API_SANDBOX_ENDPOINTS[region].endpoint
    : SP_API_PRODUCTION_ENDPOINTS[region].endpoint;
}

export interface AmazonSandboxEnvConfig {
  configured: boolean;
  missing: string[];
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  region: AmazonRegion;
  marketplaceId: string;
  endpoint: string;
  lwaEndpoint: string;
}

export interface AmazonProductionEnvConfig {
  configured: boolean;
  missing: string[];
  appId?: string;
  clientId?: string;
  clientSecret?: string;
  defaultRegion: AmazonRegion;
  defaultMarketplaceId: string;
  useBetaVersion: boolean;
  lwaEndpoint: string;
}

/**
 * Strictly reads ONLY AMAZON_SANDBOX_* credentials. Never falls back to production keys.
 */
export function getAmazonSandboxConfig(): AmazonSandboxEnvConfig {
  const clientId = process.env['AMAZON_SANDBOX_CLIENT_ID']?.trim() || '';
  const clientSecret = process.env['AMAZON_SANDBOX_CLIENT_SECRET']?.trim() || '';
  const refreshToken = process.env['AMAZON_SANDBOX_REFRESH_TOKEN']?.trim() || '';
  const rawMarketplace = process.env['AMAZON_SANDBOX_MARKETPLACE_ID']?.trim() || '';
  const rawRegion = process.env['AMAZON_SANDBOX_REGION']?.trim() || '';
  const region = normalizeAmazonRegion(rawRegion, rawMarketplace);
  const marketplaceId = rawMarketplace || getDefaultMarketplaceIdForRegion(region);

  const missing: string[] = [];
  if (!clientId) missing.push('AMAZON_SANDBOX_CLIENT_ID');
  if (!clientSecret) missing.push('AMAZON_SANDBOX_CLIENT_SECRET');
  if (!refreshToken) missing.push('AMAZON_SANDBOX_REFRESH_TOKEN');

  return {
    configured: missing.length === 0,
    missing,
    clientId: clientId || undefined,
    clientSecret: clientSecret || undefined,
    refreshToken: refreshToken || undefined,
    region,
    marketplaceId,
    endpoint: SP_API_SANDBOX_ENDPOINTS[region].endpoint,
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
  };
}

/**
 * Strictly reads ONLY Production public app credentials. Never falls back to sandbox keys.
 */
export function getAmazonProductionConfig(): AmazonProductionEnvConfig {
  const appId = process.env['AMAZON_APP_ID']?.trim() || '';
  const clientId = process.env['AMAZON_CLIENT_ID']?.trim() || '';
  const clientSecret = process.env['AMAZON_CLIENT_SECRET']?.trim() || '';
  const defaultRegion = normalizeAmazonRegion(
    process.env['AMAZON_DEFAULT_REGION'] || process.env['AMAZON_REGION']
  );
  const defaultMarketplaceId = getDefaultMarketplaceIdForRegion(defaultRegion);
  const useBetaVersion = (process.env['AMAZON_APP_VERSION'] || '').trim().toLowerCase() === 'beta';

  const missing: string[] = [];
  if (!appId) missing.push('AMAZON_APP_ID');
  if (!clientId) missing.push('AMAZON_CLIENT_ID');
  if (!clientSecret) missing.push('AMAZON_CLIENT_SECRET');

  return {
    configured: missing.length === 0,
    missing,
    appId: appId || undefined,
    clientId: clientId || undefined,
    clientSecret: clientSecret || undefined,
    defaultRegion,
    defaultMarketplaceId,
    useBetaVersion,
    lwaEndpoint: SP_API_LWA_TOKEN_ENDPOINT,
  };
}
