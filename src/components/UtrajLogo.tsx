import React from 'react';

interface UtrajLogoProps {
  variant?: 'header' | 'full' | 'compact' | 'icon';
  size?: number;
  glow?: boolean;
  className?: string;
  showSubtitle?: boolean;
}

// Exact uploaded logo asset from user (file_000000008768821080b077f14c165699.png)
export const UTRAJ_LOGO_PATH = '/assets/aistudio/file_000000008768821080b077f14c165699_3fc32ce9.png';
export const UTRAJ_LOGO_FALLBACK = '/utraj-logo.png';

export const UtrajLogo: React.FC<UtrajLogoProps> = ({
  variant = 'header',
  size = 36,
  glow = false,
  className = '',
  showSubtitle = true,
}) => {
  // Direct render of the real uploaded logo asset (no code-drawn logos)
  const renderLogoImage = (imgSize: number, customClass = '') => {
    return (
      <img
        src={UTRAJ_LOGO_PATH}
        onError={(e) => {
          // Fallback to copied root path if needed
          const target = e.currentTarget;
          if (target.src !== window.location.origin + UTRAJ_LOGO_FALLBACK) {
            target.src = UTRAJ_LOGO_FALLBACK;
          }
        }}
        alt="Utraj Seller Desk Logo"
        style={{ width: imgSize, height: imgSize }}
        className={`object-contain rounded-xl shadow-sm select-none ${customClass}`}
      />
    );
  };

  if (variant === 'icon') {
    return (
      <div
        style={{ width: size, height: size }}
        className={`shrink-0 flex items-center justify-center relative ${className}`}
      >
        {glow && (
          <div className="absolute inset-0 rounded-xl bg-orange-400/30 blur-md pointer-events-none animate-pulse" />
        )}
        {renderLogoImage(size, 'drop-shadow-md hover:scale-105 transition-transform duration-200')}
      </div>
    );
  }

  if (variant === 'full') {
    const emblemSize = Math.min(Math.max(size, 160), 260);
    return (
      <div className={`flex flex-col items-center justify-center text-center ${className}`}>
        {/* Real uploaded logo centerpiece */}
        <div
          style={{ width: emblemSize, height: emblemSize }}
          className="relative flex items-center justify-center bg-white p-2.5 rounded-3xl shadow-2xl border border-slate-200/80"
        >
          {glow && (
            <div className="absolute -inset-2 bg-gradient-to-tr from-cyan-500/25 via-blue-500/30 to-orange-500/30 rounded-3xl blur-xl pointer-events-none" />
          )}
          {renderLogoImage(
            emblemSize - 20,
            'drop-shadow-sm transition-transform duration-300 hover:scale-[1.02]'
          )}
        </div>

        {/* Brand Subtitle & Tagline */}
        {showSubtitle && (
          <div className="mt-4 flex flex-col items-center">
            <div className="flex items-center gap-2">
              <span className="h-0.5 w-6 sm:w-10 bg-gradient-to-r from-transparent to-[#00BCD4] rounded-full" />
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold tracking-widest">
                <span className="text-slate-200 font-extrabold uppercase">SELLER</span>
                <span className="text-[#FF6B35] font-black uppercase">DESK</span>
              </div>
              <span className="h-0.5 w-6 sm:w-10 bg-gradient-to-l from-transparent to-[#FF6B35] rounded-full" />
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 tracking-wider font-medium mt-1">
              All E-commerce Tools, One Desk
            </p>
          </div>
        )}
      </div>
    );
  }

  // Header / Compact Variant
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        style={{ width: size, height: size }}
        className="shrink-0 flex items-center justify-center relative bg-white p-1 rounded-xl shadow-md border border-slate-200/60"
      >
        {glow && (
          <div className="absolute inset-0 rounded-xl bg-orange-400/30 blur-sm pointer-events-none" />
        )}
        {renderLogoImage(size - 8)}
      </div>
      <div className="flex flex-col text-left">
        <div className="flex items-center gap-1.5 leading-none">
          <span className="font-extrabold tracking-tight text-white font-['Montserrat',sans-serif] text-base sm:text-lg">
            UTRAJ <span className="text-[#FF6B35]">Seller Desk</span>
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[10px] text-slate-300 font-medium tracking-tight mt-0.5 hidden sm:inline-block">
            All E-commerce Tools, One Desk
          </span>
        )}
      </div>
    </div>
  );
};
