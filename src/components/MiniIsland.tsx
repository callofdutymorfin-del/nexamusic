import { PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import {
  GripHorizontal,
  Heart,
  Maximize2,
  Pause,
  PictureInPicture2,
  Pin,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getDesktopBridge } from '../desktop/windowBridge';
import { Track } from '../types/player';
import { formatTime, toPercentage } from '../utils/playerLogic';
import { clampFloatingPosition } from '../utils/settingsLogic';
import { AlbumArtwork } from './AlbumArtwork';
import { EqualizerIcon } from './EqualizerIcon';

interface MiniIslandProps {
  track: Track;
  accentColor: string;
  secondaryColor: string;
  isPlaying: boolean;
  currentTime: number;
  isLiked: boolean;
  isMuted: boolean;
  alwaysOnTop: boolean;
  getFrequencyLevels: () => [number, number, number, number];
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onToggleLike: () => void;
  onToggleMute: () => void;
  onToggleAlwaysOnTop: () => void;
  onSwitchToMini: () => void;
  onExpandToFull: () => void;
}

export function MiniIsland({
  track,
  accentColor,
  secondaryColor,
  isPlaying,
  currentTime,
  isLiked,
  isMuted,
  alwaysOnTop,
  getFrequencyLevels,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleLike,
  onToggleMute,
  onToggleAlwaysOnTop,
  onSwitchToMini,
  onExpandToFull,
}: MiniIslandProps) {
  const desktopBridge = getDesktopBridge();
  const isElectron = desktopBridge.isElectron;

  const islandRef = useRef<HTMLElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isPinnedExpanded, setIsPinnedExpanded] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(
    null
  );
  const [isDragging, setIsDragging] = useState(false);
  const didDragRef = useRef(false);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
    lastScreenX: number;
    lastScreenY: number;
  } | null>(null);

  const isExpanded = isHovered || isPinnedExpanded;
  const progressPercent = toPercentage(currentTime, track.duration);

  useEffect(() => {
    if (isElectron) return;
    const onResize = () => {
      setPosition((prev) => {
        if (!prev || !islandRef.current) return prev;
        const rect = islandRef.current.getBoundingClientRect();
        return clampFloatingPosition(
          prev.x,
          prev.y,
          rect.width,
          rect.height,
          window.innerWidth,
          window.innerHeight
        );
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isElectron]);

  useEffect(() => {
    if (!isDragging) return;
    const onPointerMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;

      if (isElectron) {
        const dx = e.screenX - origin.lastScreenX;
        const dy = e.screenY - origin.lastScreenY;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          didDragRef.current = true;
          origin.lastScreenX = e.screenX;
          origin.lastScreenY = e.screenY;
          const api = (
            window as unknown as {
              nexaElectron?: {
                moveWindowBy?: (x: number, y: number) => Promise<void>;
              };
            }
          ).nexaElectron;
          void api?.moveWindowBy?.(dx, dy);
        }
        return;
      }

      const el = islandRef.current;
      if (!el) return;
      const dx = e.clientX - origin.pointerX;
      const dy = e.clientY - origin.pointerY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        didDragRef.current = true;
      }
      const rect = el.getBoundingClientRect();
      const next = clampFloatingPosition(
        origin.startX + dx,
        origin.startY + dy,
        rect.width,
        rect.height,
        window.innerWidth,
        window.innerHeight
      );
      setPosition(next);
    };

    const onPointerUp = () => {
      setIsDragging(false);
      dragOriginRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isDragging, isElectron]);

  const handleDragStart = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, a')) return;
    const el = islandRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    didDragRef.current = false;
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: position ? position.x : rect.left,
      startY: position ? position.y : rect.top,
      lastScreenX: e.screenX,
      lastScreenY: e.screenY,
    };
    if (!isElectron) {
      setPosition({ x: rect.left, y: rect.top });
    }
    setIsDragging(true);
  };

  return (
    <section
      ref={islandRef}
      aria-label="Floating Mini Island"
      data-testid="mini-island"
      data-expanded={isExpanded ? 'true' : 'false'}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        if (!isDragging) setIsHovered(false);
      }}
      onPointerDown={handleDragStart}
      onDoubleClick={() => {
        if (!isElectron) setPosition(null);
      }}
      style={
        !isElectron && position
          ? {
              position: 'fixed',
              left: `${position.x}px`,
              top: `${position.y}px`,
              zIndex: alwaysOnTop ? 55 : 30,
            }
          : {
              position: 'fixed',
              top: isElectron ? '10px' : '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: alwaysOnTop ? 55 : 30,
            }
      }
      className={`mmd-glass overflow-hidden border border-white/18 bg-[#080d16]/88 text-left shadow-[0_18px_48px_rgba(0,0,0,0.65)] transition-[width,max-height,border-radius,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none ${
        isExpanded
          ? 'max-h-[260px] w-[404px] max-w-[calc(100vw-24px)] rounded-[28px] p-4'
          : 'max-h-[52px] w-[288px] max-w-[calc(100vw-24px)] rounded-[24px] px-3 py-2'
      } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
    >
      {/* Collapsed Capsule View */}
      {!isExpanded ? (
        <div
          onClick={() => {
            if (!didDragRef.current) setIsPinnedExpanded(true);
          }}
          className="flex items-center gap-3"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-white/20">
              <AlbumArtwork track={track} showTypography={false} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {track.title}
              </p>
              <p className="truncate text-[10px] text-white/55">
                {track.artist}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pr-1">
            <EqualizerIcon
              isPlaying={isPlaying}
              accentColor={accentColor}
              getFrequencyLevels={getFrequencyLevels}
            />
          </div>
        </div>
      ) : (
        /* Expanded Dynamic Island View */
        <div className="space-y-3.5">
          {/* Top micro-bar with drag grip + mode switches */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-white/45">
              <GripHorizontal className="h-3.5 w-3.5" />
              <span className="text-[10px] font-semibold tracking-[0.14em] uppercase">
                Mini Island
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleAlwaysOnTop}
                aria-label={
                  alwaysOnTop ? 'Unpin Mini Island' : 'Pin Mini Island on top'
                }
                aria-pressed={alwaysOnTop}
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  alwaysOnTop
                    ? 'bg-white/15 text-white'
                    : 'text-white/55 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Pin
                  className="h-3.5 w-3.5"
                  style={{ color: alwaysOnTop ? accentColor : undefined }}
                />
              </button>

              <button
                type="button"
                onClick={onSwitchToMini}
                aria-label="Switch to Compact Mini Player"
                title="Compact Mini Player"
                className="flex h-7 w-7 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white"
              >
                <PictureInPicture2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onExpandToFull}
                aria-label="Return to Full Mode"
                title="Return to Full App"
                className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.08] px-2.5 py-1 text-[10px] font-semibold text-white/90 transition-colors hover:bg-white/[0.18]"
              >
                <Maximize2 className="h-3 w-3" />
                <span>Full</span>
              </button>
            </div>
          </div>

          {/* Track Identity */}
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15">
              <AlbumArtwork track={track} showTypography={false} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-bold text-white">
                  {track.title}
                </p>
                <EqualizerIcon
                  isPlaying={isPlaying}
                  accentColor={accentColor}
                  getFrequencyLevels={getFrequencyLevels}
                />
              </div>
              <p className="mt-0.5 truncate text-xs text-white/60">
                {track.artist} · {track.album}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleLike}
              aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
              aria-pressed={isLiked}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-white/10"
            >
              <Heart
                className="h-4 w-4"
                style={{
                  color: isLiked ? accentColor : 'rgba(255,255,255,0.65)',
                  fill: isLiked ? accentColor : 'transparent',
                }}
              />
            </button>
          </div>

          {/* Interactive Progress Scrub Bar */}
          <div>
            <div className="relative flex h-4 items-center">
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${progressPercent}%`,
                    background: `linear-gradient(90deg, ${secondaryColor} 0%, ${accentColor} 100%)`,
                  }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={track.duration}
                step={1}
                value={Math.floor(currentTime)}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Mini Island progress"
                className="pulse-slider absolute inset-0 h-full w-full"
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-medium tabular-nums text-white/50">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(track.duration)}</span>
            </div>
          </div>

          {/* Playback Controls Row */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous track"
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white"
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#070b10] shadow-[0_0_20px_rgba(255,255,255,0.28)] transition-transform hover:scale-105"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 translate-x-[1px] fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Next track"
                className="flex h-8 w-8 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white"
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsPinnedExpanded(false);
                setIsHovered(false);
              }}
              aria-label="Collapse Mini Island"
              className="rounded-full px-2 py-1 text-[10px] font-medium text-white/50 hover:bg-white/10 hover:text-white"
            >
              Collapse
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
