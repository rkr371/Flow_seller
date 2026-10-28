import React, { useState } from 'react';

interface UtrajLogoProps {
  variant?: 'header' | 'full' | 'compact' | 'icon';
  size?: number;
  glow?: boolean;
  className?: string;
}

export const UtrajLogo: React.FC<UtrajLogoProps> = ({
  variant = 'header',
  size = 32,
  glow = false,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  // Renders the Rudrix 3D logo asset or geometric SVG emblem fallback
  const renderLogoImage = (imgSize: number, customClass = '') => {
    if (!imgError) {
      return (
        <img
          src="/rudrix-logo.png"
          alt="Utraj Seller Desk Emblem"
          style={{ width: imgSize, height: imgSize }}
          className={`object-contain transition-transform duration-300 ${customClass}`}
          onError={() => setImgError(true)}
        />
      );
    }

    return (
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: imgSize, height: imgSize }}
        className={`drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)] ${customClass}`}
      >
        <polygon points="50,10 65,38 78,82 22,82 35,42" fill="url(#hdrMtnGrad)" />
        <path
          d="M50 10 L44 38 L52 46 L38 68 L50 82"
          stroke="#00E5FF"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M50 10 L68 52 L58 58 L78 82"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <polygon points="62,45 82,24 75,54 88,48 70,82" fill="#FF6B35" />
        <polygon points="26,74 50,92 74,74 65,70 50,81 35,70" fill="#00BCD4" />
        <defs>
          <linearGradient id="hdrMtnGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="60%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#0047BA" />
          </linearGradient>
        </defs>
      </svg>
    );
  };

  if (variant === 'icon') {
    return (
      <div
        style={{ width: size, height: size }}
        className={`shrink-0 flex items-center justify-center relative ${className}`}
      >
        {glow && (
          <div className="absolute inset-0 rounded-full bg-cyan-400/30 blur-md pointer-events-none animate-pulse" />
        )}
        {renderLogoImage(size, 'drop-shadow-[0_2px_6px_rgba(0,180,255,0.4)]')}
      </div>
    );
  }

  if (variant === 'full') {
    const emblemSize = Math.min(size * 0.7, 180);
    return (
      <div className={`flex flex-col items-center justify-center ${className}`}>
        {/* Central Geometric 3D Emblem with Rudrix asset */}
        <div
          style={{ width: emblemSize, height: emblemSize }}
          className="relative flex items-center justify-center"
        >
          {glow && (
            <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 via-sky-400/30 to-orange-500/20 rounded-full blur-2xl pointer-events-none" />
          )}
          {renderLogoImage(emblemSize, 'drop-shadow-[0_8px_24px_rgba(0,180,255,0.45)]')}
        </div>

        {/* Brand Typography */}
        <div className="w-full mt-3 flex items-center justify-center tracking-[0.25em] font-black text-2xl sm:text-3xl">
          <span className="font-mono font-extrabold bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            UTRAJ
          </span>
        </div>

        {/* Subtitle Bar */}
        <div className="w-full flex items-center justify-center gap-2 mt-1.5">
          <span className="h-0.5 w-6 sm:w-10 bg-gradient-to-r from-transparent to-[#00BCD4] rounded-full" />
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold tracking-widest">
            <span className="text-slate-300 font-extrabold">SELLER</span>
            <span className="text-[#00BCD4] font-black">DESK</span>
          </div>
          <span className="h-0.5 w-6 sm:w-10 bg-gradient-to-l from-transparent to-[#FF6B35] rounded-full" />
        </div>

        <p className="text-[11px] sm:text-xs text-slate-400 tracking-wider font-medium mt-1">
          All E-commerce Tools, One Desk
        </p>
      </div>
    );
  }

  // Header / Compact Variant
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div
        style={{ width: size, height: size }}
        className="shrink-0 flex items-center justify-center relative"
      >
        {glow && (
          <div className="absolute inset-0 rounded-full bg-cyan-400/25 blur-sm pointer-events-none" />
        )}
        {renderLogoImage(size)}
      </div>
      <div className="flex flex-col text-left">
        <div className="flex items-center gap-1.5 leading-none">
          <span className="font-extrabold tracking-tight text-white font-['Montserrat',sans-serif] text-base sm:text-lg">
            UTRAJ <span className="text-[#FF6B35]">Seller Desk</span>
          </span>
        </div>
        <span className="text-[10px] text-slate-300 font-medium tracking-tight mt-0.5 hidden sm:inline-block">
          All E-commerce Tools, One Desk
        </span>
      </div>
    </div>
  );
};
