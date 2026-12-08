import { useEffect } from 'react';
import {
  Heart,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RepeatMode, Track } from '../types/player';
import { formatTime, toPercentage } from '../utils/playerLogic';
import { AlbumArtwork } from './AlbumArtwork';
import { EqualizerIcon } from './EqualizerIcon';

interface FullscreenPlayerProps {
  track: Track;
  accentColor: string;
  secondaryColor: string;
  accentGlowRgba: string;
  isPlaying: boolean;
  currentTime: number;
  isLiked: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  volume: number;
  isMuted: boolean;
  eqEnabled: boolean;
  getFrequencyLevels: () => [number, number, number, number];
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onToggleLike: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onOpenEqualizer: () => void;
  onExitFullscreen: () => void;
}

export function FullscreenPlayer({
  track,
  accentColor,
  secondaryColor,
  accentGlowRgba,
  isPlaying,
  currentTime,
  isLiked,
  shuffle,
  repeatMode,
  volume,
  isMuted,
  eqEnabled,
  getFrequencyLevels,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleLike,
  onToggleShuffle,
  onCycleRepeat,
  onVolumeChange,
  onToggleMute,
  onOpenEqualizer,
  onExitFullscreen,
}: FullscreenPlayerProps) {
  const progressPercent = toPercentage(currentTime, track.duration);
  const effectiveVolume = isMuted ? 0 : volume;
  const volumePercent = toPercentage(effectiveVolume, 100);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExitFullscreen]);

  const renderVolumeIcon = () => {
    if (isMuted || effectiveVolume === 0) return <VolumeX className="h-4 w-4" />;
    if (effectiveVolume < 45) return <Volume1 className="h-4 w-4" />;
    return <Volume2 className="h-4 w-4" />;
  };

  return (
    <section
      aria-label="Fullscreen Now Playing"
      data-testid="fullscreen-player"
      className="relative z-20 flex h-full w-full flex-col items-center justify-between px-6 py-7 sm:px-12 sm:py-10"
    >
      {/* Minimal Top Bar: Playing Source & Exit Fullscreen */}
      <div className="flex w-full max-w-[1040px] items-center justify-between">
        <div className="flex items-center gap-2.5">
          <EqualizerIcon
            isPlaying={isPlaying}
            accentColor={accentColor}
            getFrequencyLevels={getFrequencyLevels}
          />
          <span className="text-[11px] font-semibold tracking-[0.2em] text-white/65 uppercase">
            {track.album}
          </span>
        </div>

        <button
          type="button"
          onClick={onExitFullscreen}
          aria-label="Exit Fullscreen"
          className="mmd-glass inline-flex items-center gap-2 rounded-full border border-white/16 bg-black/35 px-4 py-2 text-xs font-semibold text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span>Exit Fullscreen</span>
          <span className="hidden rounded border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/65 sm:inline">
            Esc
          </span>
        </button>
      </div>

      {/* Cinematic Centerpiece: Enlarged Artwork + Bold Editorial Typography */}
      <div className="my-auto flex w-full max-w-[1040px] flex-col items-center justify-center gap-7 py-4 md:flex-row md:gap-14">
        <div
          className="relative aspect-square w-[min(64vw,300px)] shrink-0 overflow-hidden rounded-[28px] ring-1 ring-white/18 sm:w-[min(42vh,380px)]"
          style={{
            boxShadow: `0 38px 95px rgba(0, 0, 0, 0.72), 0 0 80px ${track.palette.glowRgba}`,
          }}
        >
          <AlbumArtwork track={track} />
        </div>

        <div className="flex min-w-0 max-w-[480px] flex-col items-center text-center md:items-start md:text-left">
          <p className="text-xs font-semibold tracking-[0.22em] text-white/55 uppercase">
            NOW PLAYING
          </p>
          <h1 className="mt-2.5 line-clamp-2 text-3xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl">
            {track.title}
          </h1>
          <p className="mt-3 text-lg font-medium text-white/75 sm:text-xl">
            {track.artist}
          </p>
          <p className="mt-1.5 text-xs font-medium tracking-wide text-white/45">
            {track.album} · {track.year} · {track.genre}
          </p>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleLike}
              aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
              aria-pressed={isLiked}
              className="mmd-glass inline-flex items-center gap-2 rounded-full border border-white/14 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white/90 transition-colors hover:bg-white/[0.16]"
            >
              <Heart
                className="h-4 w-4"
                style={{
                  color: isLiked ? accentColor : 'rgba(255,255,255,0.8)',
                  fill: isLiked ? accentColor : 'transparent',
                }}
              />
              <span>{isLiked ? 'Liked' : 'Add to Liked'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenEqualizer}
              aria-label="Open 10-Band Equalizer"
              className="mmd-glass inline-flex items-center gap-2 rounded-full border border-white/14 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.16]"
            >
              <SlidersHorizontal
                className="h-3.5 w-3.5"
                style={{ color: eqEnabled ? accentColor : undefined }}
              />
              <span>Equalizer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Floating Glass Playback Dock */}
      <div className="mmd-glass w-full max-w-[820px] rounded-3xl border border-white/14 bg-[#080d16]/62 px-6 py-4 shadow-[0_28px_80px_rgba(0,0,0,0.62)] sm:px-8 sm:py-5">
        {/* Progress bar */}
        <div className="group relative flex h-5 items-center">
          <div className="h-[4px] w-full overflow-hidden rounded-full bg-white/16">
            <div
              className="h-full rounded-full"
              style={{
                width: `${progressPercent}%`,
                background: `linear-gradient(90deg, ${secondaryColor} 0%, ${accentColor} 100%)`,
              }}
            />
          </div>
          <div
            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${progressPercent}%`,
              backgroundColor: accentColor,
              boxShadow: `0 0 16px ${accentGlowRgba}`,
            }}
          />
          <input
            type="range"
            min={0}
            max={track.duration}
            step={1}
            value={Math.floor(currentTime)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Fullscreen seek position"
            className="pulse-slider absolute inset-0 h-full w-full"
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-white/55">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(track.duration)}</span>
        </div>

        {/* Transport & Volume Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="hidden w-32 items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute volume' : 'Mute volume'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            >
              {renderVolumeIcon()}
            </button>
            <div className="relative flex h-4 flex-1 items-center">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/16">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${volumePercent}%`,
                    backgroundColor: secondaryColor,
                  }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={effectiveVolume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Fullscreen volume"
                className="pulse-slider absolute inset-0 h-full w-full"
              />
            </div>
          </div>

          <div className="mx-auto flex items-center gap-6 sm:mx-0">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label={shuffle ? 'Disable Shuffle' : 'Enable Shuffle'}
              aria-pressed={shuffle}
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: shuffle ? accentColor : 'rgba(255,255,255,0.6)' }}
            >
              <Shuffle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/10 hover:text-white"
            >
              <SkipBack className="h-5 w-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#070b10] shadow-[0_0_32px_rgba(255,255,255,0.34)] transition-transform hover:scale-105 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-6 w-6 fill-current" />
              ) : (
                <Play className="h-6 w-6 translate-x-[1.5px] fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/10 hover:text-white"
            >
              <SkipForward className="h-5 w-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              aria-pressed={repeatMode !== 'off'}
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{
                color:
                  repeatMode !== 'off' ? accentColor : 'rgba(255,255,255,0.6)',
              }}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="hidden w-32 justify-end sm:flex">
            <button
              type="button"
              onClick={onExitFullscreen}
              className="text-xs font-medium text-white/55 transition-colors hover:text-white"
            >
              Back to Player
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
