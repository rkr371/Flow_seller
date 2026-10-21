import React from 'react';

interface MarketplaceBrandAssetProps {
  code: 'amazon' | 'flipkart' | 'meesho' | 'shopify' | string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
}

export const MarketplaceBrandAsset: React.FC<MarketplaceBrandAssetProps> = ({
  code,
  size = 'md',
  showText = false,
  className = '',
}) => {
  const normalized = code.toLowerCase();

  const iconSizes = {
    sm: 'w-6 h-6 text-[10px]',
    md: 'w-8 h-8 text-xs',
    lg: 'w-10 h-10 text-sm',
    xl: 'w-12 h-12 text-base',
  };

  if (normalized === 'amazon') {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div
          className={`${iconSizes[size]} rounded-lg bg-[#232F3E] text-white flex items-center justify-center font-black tracking-tighter shadow-xs border border-[#37475A] shrink-0 relative overflow-hidden`}
          title="Amazon Selling Partner"
        >
          <span className="text-white font-bold">a</span>
          <span className="absolute bottom-1 w-3 h-0.5 bg-[#FF9900] rounded-full"></span>
        </div>
        {showText && (
          <div className="leading-tight">
            <span className="font-bold text-gray-900 block text-sm">Amazon</span>
            <span className="text-[10px] text-gray-500 font-medium">SP-API India</span>
          </div>
        )}
      </div>
    );
  }

  if (normalized === 'flipkart') {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div
          className={`${iconSizes[size]} rounded-lg bg-[#2874F0] text-[#FFE500] flex items-center justify-center font-black tracking-tighter shadow-xs border border-blue-600 shrink-0`}
          title="Flipkart Seller Hub"
        >
          <span className="font-extrabold italic">fk</span>
        </div>
        {showText && (
          <div className="leading-tight">
            <span className="font-bold text-gray-900 block text-sm">Flipkart</span>
            <span className="text-[10px] text-gray-500 font-medium">Seller Hub</span>
          </div>
        )}
      </div>
    );
  }

  if (normalized === 'meesho') {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div
          className={`${iconSizes[size]} rounded-lg bg-[#9C27B0] text-white flex items-center justify-center font-black tracking-tighter shadow-xs border border-purple-700 shrink-0`}
          title="Meesho Supplier Panel"
        >
          <span className="font-bold tracking-tight">m</span>
        </div>
        {showText && (
          <div className="leading-tight">
            <span className="font-bold text-gray-900 block text-sm">Meesho</span>
            <span className="text-[10px] text-gray-500 font-medium">Supplier Panel</span>
          </div>
        )}
      </div>
    );
  }

  if (normalized === 'shopify') {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <div
          className={`${iconSizes[size]} rounded-lg bg-[#96BF48] text-[#13220A] flex items-center justify-center font-black tracking-tighter shadow-xs border border-emerald-600 shrink-0`}
          title="Shopify Storefront"
        >
          <span className="font-black text-white">S</span>
        </div>
        {showText && (
          <div className="leading-tight">
            <span className="font-bold text-gray-900 block text-sm">Shopify</span>
            <span className="text-[10px] text-gray-500 font-medium">Storefront API</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div
        className={`${iconSizes[size]} rounded-lg bg-gray-800 text-white flex items-center justify-center font-bold text-xs shrink-0`}
      >
        {code.substring(0, 2).toUpperCase()}
      </div>
      {showText && <span className="font-bold text-gray-900 text-sm capitalize">{code}</span>}
    </div>
  );
};
