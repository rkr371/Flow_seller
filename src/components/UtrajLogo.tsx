import React from 'react';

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
  if (variant === 'icon') {
    return (
      <div
        style={{ width: size, height: size }}
        className={`shrink-0 flex items-center justify-center relative ${className}`}
      >
        {glow && (
          <div className="absolute inset-0 rounded-full bg-cyan-400/30 blur-md pointer-events-none animate-pulse" />
        )}
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]"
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
      </div>
    );
  }

  if (variant === 'full') {
    return (
      <div className={`flex flex-col items-center justify-center ${className}`}>
        {/* Central Geometric 3D Emblem */}
        <div
          style={{ width: size, height: size * 0.7 }}
          className="relative flex items-center justify-center"
        >
          {glow && (
            <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 via-sky-400/30 to-orange-500/20 rounded-full blur-2xl pointer-events-none" />
          )}
          <svg
            viewBox="0 0 300 240"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full drop-shadow-[0_8px_24px_rgba(0,180,255,0.35)]"
          >
            <defs>
              <linearGradient id="fullBlueBox" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="50%" stopColor="#0284C7" />
                <stop offset="100%" stopColor="#0047BA" />
              </linearGradient>
              <linearGradient id="fullArrowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF9E44" />
                <stop offset="100%" stopColor="#FF6B35" />
              </linearGradient>
              <linearGradient id="baseFacet" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00BCD4" />
                <stop offset="100%" stopColor="#00E5FF" />
              </linearGradient>
            </defs>
            {/* Mountain / Geometric Desk Form */}
            <polygon points="150,20 195,85 240,200 60,200 105,95" fill="url(#fullBlueBox)" />
            <path
              d="M150 20 L132 85 L156 105 L114 165 L150 200"
              stroke="#00E5FF"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M150 20 L204 125 L174 140 L240 200"
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Orange Energy Facet */}
            <polygon points="186,105 246,55 225,130 264,115 210,200" fill="url(#fullArrowGrad)" />
            {/* Cyan Base Foundation */}
            <polygon points="78,180 150,225 222,180 195,170 150,198 105,170" fill="url(#baseFacet)" />
          </svg>
        </div>

        {/* Brand Typography */}
        <div className="w-full mt-2 flex items-center justify-center tracking-[0.25em] font-black text-3xl sm:text-4xl">
          <span className="font-mono font-extrabold bg-gradient-to-b from-white via-slate-200 to-slate-400 bg-clip-text text-transparent drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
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
        className="shrink-0 flex items-center justify-center"
      >
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]"
        >
          <polygon points="50,10 65,38 78,82 22,82 35,42" fill="url(#hdrMtnGrad2)" />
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
            <linearGradient id="hdrMtnGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="60%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0047BA" />
            </linearGradient>
          </defs>
        </svg>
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
