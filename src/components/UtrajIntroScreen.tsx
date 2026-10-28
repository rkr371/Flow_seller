import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, FastForward, Play, Pause, RotateCcw } from 'lucide-react';
import { UtrajLogo } from './UtrajLogo';

export interface UtrajIntroScreenProps {
  onComplete: () => void;
  isReplay?: boolean;
}

// Uploaded video paths from user (exact file embed, no code generation)
const VIDEO_PATH_PRIMARY = '/assets/aistudio/gemini_generated_video_8d8d941a_18604e8e.mp4';
const VIDEO_PATH_FALLBACK = '/utraj-intro.mp4';

export const UtrajIntroScreen: React.FC<UtrajIntroScreenProps> = ({
  onComplete,
  isReplay = false,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [hasStartedPlaying, setHasStartedPlaying] = useState<boolean>(false);

  // Auto-play the uploaded video on mount
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Reset video state
    video.currentTime = 0;

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setHasStartedPlaying(true);
        })
        .catch((err) => {
          console.warn('[Utraj Video Intro] Autoplay blocked, will play on user interaction:', err);
          setIsPlaying(false);
        });
    }

    // Safety fallback: ensure user is never blocked if video fails to load or play
    const fallbackTimer = setTimeout(() => {
      if (!hasStartedPlaying && !isLoaded) {
        console.warn('[Utraj Video Intro] Video load timed out, permitting skip');
      }
    }, 8000);

    return () => {
      clearTimeout(fallbackTimer);
    };
  }, []);

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      if (videoRef.current.duration && !duration) {
        setDuration(videoRef.current.duration);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 0);
      setIsLoaded(true);
    }
  };

  const handleVideoEnded = () => {
    handleComplete();
  };

  const handleComplete = () => {
    setIsExiting(true);
    setTimeout(() => {
      onComplete();
    }, 450);
  };

  const handleSkip = () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    handleComplete();
  };

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;

    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;

    video.currentTime = 0;
    video.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black overflow-hidden select-none transition-all duration-500 ${
        isExiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient background glow matching the video palette */}
      <div className="absolute inset-0 bg-gradient-to-tr from-slate-950 via-[#0a1826] to-slate-950 opacity-90 pointer-events-none" />

      {/* Top Header Bar with Brand Badge, Audio Toggle & Skip Button */}
      <header className="absolute top-0 inset-x-0 z-30 flex items-center justify-between p-4 sm:p-6 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        <div className="flex items-center gap-3">
          <UtrajLogo variant="header" size={38} showSubtitle={false} />
          <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-sky-950/80 border border-sky-600/40 text-cyan-300">
            Official Intro
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Audio Mute/Unmute toggle */}
          <button
            type="button"
            onClick={toggleMute}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/80 border border-slate-700/80 text-slate-200 text-xs hover:text-white hover:bg-slate-800 transition-all shadow-lg backdrop-blur-md cursor-pointer"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#FF6B35] animate-pulse" />
            )}
            <span className="font-medium hidden sm:inline">
              {isMuted ? 'Muted' : 'Sound ON'}
            </span>
          </button>

          {/* Skip Intro Button */}
          <button
            type="button"
            onClick={handleSkip}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FF6B35] hover:bg-[#e85a26] text-white text-xs font-bold shadow-lg shadow-[#FF6B35]/40 transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span>Skip to Desk</span>
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Video Container (Centers the uploaded video with crisp aspect-ratio) */}
      <div
        className="relative w-full h-full max-w-6xl max-h-[90vh] flex items-center justify-center p-2 sm:p-6 cursor-pointer"
        onClick={togglePlayPause}
      >
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted={isMuted}
          preload="auto"
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleVideoEnded}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="w-full h-full object-contain max-h-[82vh] rounded-2xl shadow-[0_10px_50px_rgba(0,0,0,0.85)] border border-slate-800/60"
        >
          <source src={VIDEO_PATH_PRIMARY} type="video/mp4" />
          <source src={VIDEO_PATH_FALLBACK} type="video/mp4" />
          Your browser does not support HTML5 video playback.
        </video>

        {/* Play overlay if paused */}
        {!isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#FF6B35]/90 text-white flex items-center justify-center shadow-2xl backdrop-blur-md transform scale-100 animate-pulse">
              <Play className="w-9 h-9 fill-current translate-x-0.5" />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Floating Control Bar */}
      <footer className="absolute bottom-0 inset-x-0 z-30 p-4 sm:p-6 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex flex-col gap-2.5">
        {/* Progress Bar */}
        <div
          className="relative w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden cursor-pointer group"
          onClick={(e) => {
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            const clickPos = (e.clientX - rect.left) / rect.width;
            if (videoRef.current && duration) {
              videoRef.current.currentTime = clickPos * duration;
            }
          }}
        >
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full bg-gradient-to-r from-[#00BCD4] via-[#1F4E78] to-[#FF6B35] rounded-full transition-[width] duration-150 ease-linear shadow-[0_0_12px_#FF6B35]"
          />
        </div>

        {/* Playback Controls & Status Info */}
        <div className="flex items-center justify-between text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlayPause();
              }}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-white transition-colors cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleReplay();
              }}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Replay from start"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <span className="font-mono text-[11px] text-slate-400">
              {Math.floor(currentTime)}s / {duration > 0 ? Math.floor(duration) : '--'}s
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Utraj Seller Desk Video Stream</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
