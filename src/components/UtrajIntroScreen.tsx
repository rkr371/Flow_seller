import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, FastForward, CheckCircle2 } from 'lucide-react';
import { soundFx } from '../services/soundEffects';
import { UtrajLogo } from './UtrajLogo';

export interface UtrajIntroScreenProps {
  onComplete: () => void;
  isReplay?: boolean;
}

interface OrbitalMarketplace {
  id: string;
  name: string;
  shortName: string;
  color: string;
  secondaryColor: string;
  glowColor: string;
  angle: number;
  badge: string;
  status: 'active' | 'connected';
}

const ORBITAL_MARKETPLACES: OrbitalMarketplace[] = [
  {
    id: 'meesho',
    name: 'Meesho',
    shortName: 'Meesho',
    color: '#FF6B35',
    secondaryColor: '#FF8C42',
    glowColor: 'rgba(255, 107, 53, 0.85)',
    angle: 270,
    badge: 'Active ✓',
    status: 'active',
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    shortName: 'Flipkart',
    color: '#FFD200',
    secondaryColor: '#0066FF',
    glowColor: 'rgba(255, 210, 0, 0.85)',
    angle: 315,
    badge: 'Live SP',
    status: 'connected',
  },
  {
    id: 'amazon',
    name: 'Amazon',
    shortName: 'Amazon',
    color: '#FF9900',
    secondaryColor: '#131921',
    glowColor: 'rgba(255, 153, 0, 0.85)',
    angle: 0,
    badge: 'SP-API',
    status: 'connected',
  },
  {
    id: 'shopify',
    name: 'Shopify',
    shortName: 'Shopify',
    color: '#95BF47',
    secondaryColor: '#5E8E3E',
    glowColor: 'rgba(149, 191, 71, 0.85)',
    angle: 45,
    badge: 'Synced',
    status: 'connected',
  },
  {
    id: 'woocommerce',
    name: 'WooCommerce',
    shortName: 'Woo',
    color: '#743B90',
    secondaryColor: '#96588A',
    glowColor: 'rgba(116, 59, 144, 0.85)',
    angle: 90,
    badge: 'Ready',
    status: 'active',
  },
  {
    id: 'etsy',
    name: 'Etsy',
    shortName: 'Etsy',
    color: '#EB5310',
    secondaryColor: '#FF6B35',
    glowColor: 'rgba(235, 83, 16, 0.85)',
    angle: 135,
    badge: 'Global',
    status: 'active',
  },
  {
    id: 'myntra',
    name: 'Myntra',
    shortName: 'Myntra',
    color: '#E80071',
    secondaryColor: '#FF5722',
    glowColor: 'rgba(232, 0, 113, 0.85)',
    angle: 180,
    badge: 'Fashion',
    status: 'active',
  },
  {
    id: 'jiomart',
    name: 'JioMart',
    shortName: 'JioMart',
    color: '#E31E24',
    secondaryColor: '#0078AD',
    glowColor: 'rgba(227, 30, 36, 0.85)',
    angle: 225,
    badge: 'Retail',
    status: 'active',
  },
];

export const UtrajIntroScreen: React.FC<UtrajIntroScreenProps> = ({
  onComplete,
  isReplay = false,
}) => {
  const [stage, setStage] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(soundFx.getMuted());
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const timeoutsRef = useRef<NodeJS.Timeout[]>([]);

  useEffect(() => {
    // Stage Timeline
    const t1 = setTimeout(() => {
      setStage(1);
      soundFx.playClick(520);
    }, 500);

    const t2 = setTimeout(() => {
      setStage(2);
      soundFx.playWhoosh();
    }, 1100);

    const t3 = setTimeout(() => {
      setStage(3);
      soundFx.playPop(540);
    }, 1700);

    const t4 = setTimeout(() => {
      setStage(4);
      soundFx.playPowerUp();
    }, 2300);

    const t5 = setTimeout(() => {
      setStage(5);
    }, 3100);

    const t6 = setTimeout(() => {
      handleComplete();
    }, 3700);

    timeoutsRef.current = [t1, t2, t3, t4, t5, t6];

    // Smooth Progress Bar ticker (0 to 3.7s)
    const progressInterval = setInterval(() => {
      setProgress((prev) => Math.min(3.7, prev + 0.05));
    }, 50);

    return () => {
      timeoutsRef.current.forEach(clearTimeout);
      clearInterval(progressInterval);
    };
  }, []);

  const handleComplete = () => {
    timeoutsRef.current.forEach(clearTimeout);
    setIsExiting(true);
    setTimeout(() => {
      onComplete();
    }, 450);
  };

  const handleSkip = () => {
    timeoutsRef.current.forEach(clearTimeout);
    soundFx.playClick(750);
    setIsExiting(true);
    setTimeout(() => {
      onComplete();
    }, 300);
  };

  const toggleSound = () => {
    const muted = soundFx.toggleMute();
    setIsMuted(muted);
  };

  const center = { x: 250, y: 250 };
  const radius = 175;

  const stageMessages = [
    'INITIALIZING SELLER ENGINE...',
    'SYNCHRONIZING PLATFORM CORES...',
    'ROUTING ENERGY CONDUITS...',
    'CONNECTING MULTI-MARKETPLACES...',
    'UTRAJ MULTI-CHANNEL SUITE ARMED & READY!',
    'ENTERING UTRAJ SELLER DESK...',
  ];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden select-none transition-all duration-500 ${
        isExiting ? 'opacity-0 scale-105 blur-md pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background: 'radial-gradient(circle at center, #1F4E78 0%, #15395b 45%, #0b1f33 100%)',
      }}
    >
      {/* Dynamic Background Glow Orbs */}
      <div className="absolute inset-0 opacity-40 pointer-events-none">
        <div className="absolute top-1/4 left-1/5 w-80 h-80 bg-[#00BCD4]/25 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/5 w-96 h-96 bg-[#1F4E78]/60 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] bg-[#FF6B35]/20 rounded-full blur-3xl" />
      </div>

      {/* Top Controls: Sound Toggle & Skip Intro */}
      <div className="absolute top-5 right-5 sm:top-6 sm:right-6 z-30 flex items-center gap-3">
        <button
          type="button"
          onClick={toggleSound}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#122e49]/90 border border-sky-800/70 text-slate-200 text-xs hover:text-white hover:bg-[#163a5c] transition-all shadow-lg backdrop-blur-md cursor-pointer"
          title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4 text-slate-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#00BCD4] animate-pulse" />
          )}
          <span className="font-medium">{isMuted ? 'Muted' : 'Sound ON'}</span>
        </button>

        <button
          type="button"
          onClick={handleSkip}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FF6B35] hover:bg-[#e85a26] text-white text-xs font-bold shadow-lg shadow-[#FF6B35]/40 transition-all hover:scale-105 active:scale-95 cursor-pointer"
        >
          <span>Skip Intro</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Orbital Arena Container */}
      <div className="relative w-[340px] h-[340px] sm:w-[500px] sm:h-[500px] flex items-center justify-center">
        {/* SVG Energy Conduits Connecting Center to Marketplaces */}
        <svg
          viewBox="0 0 500 500"
          className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
        >
          <defs>
            <linearGradient id="energyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#7C4DFF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#FF6B35" stopOpacity="0.95" />
            </linearGradient>
            <filter id="glowFilter" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {ORBITAL_MARKETPLACES.map((item, idx) => {
            const rad = (item.angle * Math.PI) / 180;
            const targetX = center.x + radius * Math.cos(rad);
            const targetY = center.y + radius * Math.sin(rad);
            const isLineActive = stage >= 2;
            const isEnergyCharged = stage >= 4;

            return (
              <g key={item.id}>
                {/* Conduit Line */}
                <line
                  x1={center.x}
                  y1={center.y}
                  x2={targetX}
                  y2={targetY}
                  stroke={isEnergyCharged ? item.color : 'url(#energyGrad)'}
                  strokeWidth={isEnergyCharged ? '3.5' : '2'}
                  strokeDasharray={isLineActive ? '6, 6' : '0, 100'}
                  filter="url(#glowFilter)"
                  className={isLineActive ? 'transition-all duration-500' : 'opacity-0'}
                  style={{
                    opacity: isLineActive ? (isEnergyCharged ? 0.95 : 0.7) : 0,
                    strokeDashoffset: isLineActive ? -idx * 12 : 0,
                  }}
                />

                {/* Animated Data Pulses */}
                {stage >= 3 && (
                  <circle
                    r="4.5"
                    fill={isEnergyCharged ? item.color : '#00E5FF'}
                    filter="url(#glowFilter)"
                    className="animate-ping"
                    style={{
                      cx: isEnergyCharged ? targetX : center.x + (targetX - center.x) * 0.5,
                      cy: isEnergyCharged ? targetY : center.y + (targetY - center.y) * 0.5,
                      opacity: 0.85,
                    }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Central Hub Pedestal */}
        <div
          className={`relative z-20 flex flex-col items-center justify-center transition-all duration-700 ${
            stage >= 5
              ? 'scale-110 opacity-90'
              : stage >= 1
              ? 'scale-100 opacity-100'
              : 'scale-90 opacity-70'
          }`}
        >
          {/* Animated Energy Halo Rings */}
          {stage >= 1 && (
            <>
              <div className="absolute w-48 h-48 rounded-full bg-gradient-to-tr from-cyan-500/30 via-purple-600/30 to-orange-500/30 blur-xl pointer-events-none animate-pulse" />
              <div className="absolute w-40 h-40 rounded-full border border-cyan-400/40 pointer-events-none animate-[spin_10s_linear_infinite]" />
            </>
          )}

          {/* Central Logo Box */}
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-3xl bg-slate-950/95 border-2 border-sky-400/50 shadow-[0_0_60px_rgba(0,180,255,0.45)] backdrop-blur-2xl flex flex-col items-center justify-center p-4 text-center overflow-hidden">
            {/* Shimmer Sweep Animation */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full animate-[shimmer_2.5s_infinite]" />
            <div className="absolute inset-0 bg-gradient-to-b from-sky-500/10 via-transparent to-blue-600/15 pointer-events-none" />

            <UtrajLogo variant="full" size={240} glow={stage >= 1} />
          </div>
        </div>

        {/* Surrounding Marketplace Orbital Badges */}
        {ORBITAL_MARKETPLACES.map((item, idx) => {
          const rad = (item.angle * Math.PI) / 180;
          const posX = 50 + 35 * Math.cos(rad);
          const posY = 50 + 35 * Math.sin(rad);
          const isNodeVisible = stage >= 3;
          const isCharged = stage >= 4;

          return (
            <div
              key={item.id}
              style={{
                position: 'absolute',
                left: `${posX}%`,
                top: `${posY}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="z-20 pointer-events-none transition-all duration-500"
            >
              {isNodeVisible && (
                <div
                  className={`group relative flex flex-col items-center transition-all duration-500 ${
                    isCharged ? 'scale-105' : 'scale-95'
                  }`}
                  style={{
                    animation: `fadeInUp 0.4s ease-out ${idx * 0.05}s both`,
                  }}
                >
                  {/* Glowing Back-pulse */}
                  {isCharged && (
                    <div
                      style={{
                        backgroundColor: item.color,
                        boxShadow: `0 0 25px ${item.color}`,
                      }}
                      className="absolute inset-0 rounded-2xl blur-lg pointer-events-none opacity-80 animate-pulse"
                    />
                  )}

                  {/* Marketplace Card Badge */}
                  <div
                    style={{
                      borderColor: isCharged ? item.color : 'rgba(255, 255, 255, 0.45)',
                      boxShadow: isCharged
                        ? `0 0 25px ${item.glowColor}`
                        : '0 4px 12px rgba(0,0,0,0.5)',
                      backgroundColor: '#FFFFFF',
                    }}
                    className="relative w-13 h-13 sm:w-16 sm:h-16 rounded-2xl border-2 p-1.5 flex flex-col items-center justify-center shadow-lg transition-all duration-300"
                  >
                    <span
                      style={{ color: item.color }}
                      className="font-black text-xs sm:text-sm tracking-tight text-center leading-tight truncate px-1"
                    >
                      {item.shortName}
                    </span>

                    <span
                      style={{ backgroundColor: `${item.color}15`, color: item.color }}
                      className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full mt-0.5 uppercase tracking-tighter"
                    >
                      {item.badge}
                    </span>

                    {/* Active Suite Blinking Pip */}
                    {item.status === 'active' && isCharged && (
                      <div
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#FFD700] border-2 border-slate-950 flex items-center justify-center shadow-md animate-pulse"
                        title="Active Channel"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Status Ticker & Progress Bar */}
      <div className="absolute bottom-8 inset-x-0 flex flex-col items-center justify-center gap-2.5 pointer-events-none px-4">
        <div className="text-xs sm:text-sm font-mono text-[#FFD700] tracking-wider uppercase font-bold text-center drop-shadow-md animate-pulse">
          {stageMessages[Math.min(stage, stageMessages.length - 1)]}
        </div>

        <div className="w-64 sm:w-80 h-1.5 bg-[#0b1f33] rounded-full overflow-hidden border border-sky-900/40 shadow-inner">
          <div
            style={{ width: `${(progress / 3.7) * 100}%` }}
            className="h-full bg-gradient-to-r from-[#00BCD4] via-[#1F4E78] to-[#FF6B35] rounded-full transition-all duration-100 ease-linear shadow-[0_0_12px_#00BCD4]"
          />
        </div>

        <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono tracking-tight">
          <CheckCircle2 className="w-3 h-3 text-[#00BCD4]" />
          <span>UTRAJ Seller Desk · Multi-Marketplace Engine</span>
        </div>
      </div>
    </div>
  );
};
