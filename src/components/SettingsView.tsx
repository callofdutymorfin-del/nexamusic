import { ChangeEvent, useRef, useState } from 'react';
import {
  AppWindow,
  ArrowLeft,
  Check,
  FileAudio,
  FolderOpen,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getDesktopBridge } from '../desktop/windowBridge';
import {
  AmbientAnimationSpeed,
  PlayerSettings,
  Track,
  WindowMode,
} from '../types/player';
import {
  computeGlassBlurPx,
  FALLBACK_THEME_OPTIONS,
} from '../utils/settingsLogic';
import { AlbumArtwork } from './AlbumArtwork';

interface SettingsViewProps {
  settings: PlayerSettings;
  accentColor: string;
  currentTrack: Track;
  isPlaying: boolean;
  windowMode: WindowMode;
  localTrackCount: number;
  playlistCount: number;
  isImporting: boolean;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onSetWindowMode: (mode: WindowMode) => void;
  onOpenEqualizer: () => void;
  onImportFiles: (files: FileList | File[]) => Promise<void>;
  onClearLibraryCache: () => Promise<void>;
  onResetSettingsDefaults: () => void;
  onTogglePlay: () => void;
  onBackToNowPlaying: () => void;
}

const SPEED_OPTIONS: Array<{ id: AmbientAnimationSpeed; label: string }> = [
  { id: 'static', label: 'Static' },
  { id: 'slow', label: 'Slow' },
  { id: 'normal', label: 'Normal' },
];

function SettingSwitch({
  label,
  description,
  checked,
  accentColor,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  accentColor: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="mt-0.5 text-xs text-white/55">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white/70"
        style={{
          backgroundColor: checked ? accentColor : 'rgba(255,255,255,0.16)',
        }}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsView({
  settings,
  accentColor,
  currentTrack,
  isPlaying,
  windowMode,
  localTrackCount,
  playlistCount,
  isImporting,
  onUpdateSettings,
  onSetWindowMode,
  onOpenEqualizer,
  onImportFiles,
  onClearLibraryCache,
  onResetSettingsDefaults,
  onTogglePlay,
  onBackToNowPlaying,
}: SettingsViewProps) {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);

  const blurPx = computeGlassBlurPx(settings.glassBlurIntensity);
  const speedIndex = SPEED_OPTIONS.findIndex(
    (s) => s.id === settings.ambientSpeed
  );

  const handleFileInput = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = input.files ? Array.from(input.files) : [];
    try {
      if (files.length > 0) {
        await onImportFiles(files);
        setStatusMessage(`Imported ${files.length} selected file(s) into your library.`);
      }
    } finally {
      input.value = '';
    }
  };

  const handleChooseFolder = async () => {
    const nativeFiles = await getDesktopBridge().pickMusicFolderNative();
    if (nativeFiles === null) {
      folderInputRef.current?.click();
      return;
    }
    if (nativeFiles.length > 0) {
      await onImportFiles(nativeFiles);
      setStatusMessage(
        `Imported ${nativeFiles.length} audio file(s) from selected folder.`
      );
    }
  };

  const handleChooseFiles = async () => {
    const nativeFiles = await getDesktopBridge().pickMusicFilesNative();
    if (nativeFiles === null) {
      filesInputRef.current?.click();
      return;
    }
    if (nativeFiles.length > 0) {
      await onImportFiles(nativeFiles);
      setStatusMessage(
        `Imported ${nativeFiles.length} selected file(s) into your library.`
      );
    }
  };

  const handleConfirmClear = async () => {
    setIsClearing(true);
    try {
      await onClearLibraryCache();
      setConfirmClear(false);
      setStatusMessage(
        'Cleared cached local files, cover overrides, playlists, and listening history.'
      );
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <section
      aria-label="NEXA MUSIC Settings"
      data-testid="settings-view"
      className="mmd-glass relative z-10 flex max-h-[calc(100vh-5.5rem)] w-full max-w-[1000px] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0a1019]/64 shadow-[0_34px_95px_rgba(0,0,0,0.68)]"
    >
      {/* Hidden native folder & files pickers */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={handleFileInput}
        aria-label="Import folder from settings"
        className="sr-only"
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept=".mp3,.wav,.flac,.ogg,.m4a,audio/mpeg,audio/wav,audio/flac,audio/ogg,audio/mp4"
        onChange={handleFileInput}
        aria-label="Add files from settings"
        className="sr-only"
      />

      {/* Header */}
      <div className="shrink-0 border-b border-white/10 px-6 pt-6 pb-5 sm:px-8 sm:pt-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              NEXA MUSIC Settings
            </h1>
            <p className="mt-1 text-xs text-white/55 sm:text-sm">
              Visual controls update live across NEXA MUSIC and save automatically
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetSettingsDefaults();
                setStatusMessage('Visual and app preferences restored to defaults.');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/12 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              onClick={onBackToNowPlaying}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/14 bg-black/30 px-4 py-2 text-xs font-semibold text-white/90 transition-colors hover:bg-white/12"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Now Playing</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-white/12 bg-black/35 px-3.5 py-2 text-xs text-white/85">
            <Check
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: accentColor }}
            />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Scrollable Settings Body */}
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6 sm:px-8">
        {/* 1. APPEARANCE & ATMOSPHERE */}
        <div>
          <h2 className="text-xs font-semibold tracking-[0.18em] text-white/50 uppercase">
            Appearance &amp; Atmosphere
          </h2>

          <div className="mt-3.5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Ambient Background Intensity */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="ambient-intensity-slider"
                  className="text-sm font-semibold text-white"
                >
                  Ambient Background Intensity
                </label>
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-xs font-semibold tabular-nums text-white/85">
                  {settings.ambientIntensity}%
                </span>
              </div>
              <p className="mt-1 text-xs text-white/50">
                Richness of artwork-reactive glow and atmospheric gradients
              </p>
              <input
                id="ambient-intensity-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={settings.ambientIntensity}
                onChange={(e) =>
                  onUpdateSettings({
                    ambientIntensity: Number(e.target.value),
                  })
                }
                aria-label="Ambient Background Intensity"
                className="mt-3.5 w-full cursor-pointer"
                style={{ accentColor }}
              />
              <div className="mt-1 flex justify-between text-[10px] text-white/40">
                <span>0% Subtle</span>
                <span>75% Default</span>
                <span>100% Vivid</span>
              </div>
            </div>

            {/* Glass Blur Intensity */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="glass-blur-slider"
                  className="text-sm font-semibold text-white"
                >
                  Glass Blur Intensity
                </label>
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-xs font-semibold tabular-nums text-white/85">
                  {settings.glassBlurIntensity}% · {blurPx}px
                </span>
              </div>
              <p className="mt-1 text-xs text-white/50">
                Real-time frosted translucency across cards, sidebar, and pills
              </p>
              <input
                id="glass-blur-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={settings.glassBlurIntensity}
                onChange={(e) =>
                  onUpdateSettings({
                    glassBlurIntensity: Number(e.target.value),
                  })
                }
                aria-label="Glass Blur Intensity"
                className="mt-3.5 w-full cursor-pointer"
                style={{ accentColor }}
              />
              <div className="mt-1 flex justify-between text-[10px] text-white/40">
                <span>Clear</span>
                <span>Balanced</span>
                <span>Deep Frost</span>
              </div>
            </div>

            {/* Ambient Animation Speed */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="ambient-speed-slider"
                  className="text-sm font-semibold text-white"
                >
                  Ambient Animation Speed
                </label>
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-xs font-semibold capitalize text-white/85">
                  {settings.ambientSpeed}
                </span>
              </div>
              <p className="mt-1 text-xs text-white/50">
                Control how quickly the background aura drifts behind the player
              </p>
              <input
                id="ambient-speed-slider"
                type="range"
                min={0}
                max={2}
                step={1}
                value={speedIndex === -1 ? 2 : speedIndex}
                onChange={(e) => {
                  const chosen = SPEED_OPTIONS[Number(e.target.value)]?.id ?? 'normal';
                  onUpdateSettings({
                    ambientSpeed: chosen,
                    ambientMotion: chosen !== 'static',
                  });
                }}
                aria-label="Ambient Animation Speed"
                className="mt-3 w-full cursor-pointer"
                style={{ accentColor }}
              />
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {SPEED_OPTIONS.map((opt) => {
                  const active = settings.ambientSpeed === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ambientSpeed: opt.id,
                          ambientMotion: opt.id !== 'static',
                        })
                      }
                      aria-pressed={active}
                      className={`rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'text-[#061214]'
                          : 'border border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/10 hover:text-white'
                      }`}
                      style={active ? { backgroundColor: accentColor } : undefined}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Artwork-Reactive Accent Toggle */}
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Artwork-Reactive Accent
                  </p>
                  <p className="mt-1 text-xs text-white/50">
                    Automatically harmonize buttons, progress bar, and highlights with the playing album art
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.dynamicAccent}
                  aria-label="Artwork-Reactive Accent"
                  onClick={() =>
                    onUpdateSettings({ dynamicAccent: !settings.dynamicAccent })
                  }
                  className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors"
                  style={{
                    backgroundColor: settings.dynamicAccent
                      ? accentColor
                      : 'rgba(255,255,255,0.16)',
                  }}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      settings.dynamicAccent ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-white/50">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
                <span>Active accent color synced live</span>
              </div>
            </div>
          </div>

          {/* Default Fallback Artwork Theme */}
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-white">
                  Default Fallback Artwork Theme
                </p>
                <p className="mt-0.5 text-xs text-white/50">
                  Procedural cover style used for imported local tracks without embedded album art
                </p>
              </div>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {FALLBACK_THEME_OPTIONS.map((theme) => {
                const selected = settings.fallbackArtworkTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ fallbackArtworkTheme: theme.id })
                    }
                    aria-pressed={selected}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all ${
                      selected
                        ? 'border-white/35 bg-white/[0.12] text-white'
                        : 'border-white/10 bg-black/25 text-white/70 hover:border-white/20 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded-lg ring-1 ring-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${theme.swatchA}, ${theme.swatchB})`,
                      }}
                    />
                    <span className="truncate">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. WINDOW MODES & MINI PLAYER BEHAVIOR */}
        <div>
          <h2 className="text-xs font-semibold tracking-[0.18em] text-white/50 uppercase">
            Window Modes &amp; Behavior
          </h2>

          {/* Quick Window Mode Launcher */}
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(
              [
                { id: 'full', label: 'Full App', icon: AppWindow },
                { id: 'mini', label: 'Compact Mini', icon: PictureInPicture2 },
                { id: 'island', label: 'Mini Island', icon: Sparkles },
                { id: 'fullscreen', label: 'Fullscreen', icon: Maximize2 },
              ] as Array<{ id: WindowMode; label: string; icon: typeof AppWindow }>
            ).map((mode) => {
              const Icon = mode.icon;
              const isActive = windowMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onSetWindowMode(mode.id)}
                  className={`flex items-center justify-center gap-2 rounded-2xl border px-3.5 py-3 text-xs font-semibold transition-all ${
                    isActive
                      ? 'border-white/30 bg-white/[0.14] text-white'
                      : 'border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <Icon
                    className="h-4 w-4"
                    style={{ color: isActive ? accentColor : undefined }}
                  />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 space-y-2.5">
            <SettingSwitch
              label="Always-on-Top for Mini Player & Island"
              description="Keep floating Compact Mini Player and Mini Island pinned above workspace layers"
              checked={settings.alwaysOnTopMini}
              accentColor={accentColor}
              onChange={(checked) =>
                onUpdateSettings({ alwaysOnTopMini: checked })
              }
            />
            <SettingSwitch
              label="Minimize to System Tray on Close"
              description="Clicking the window close button minimizes seamlessly into the Mini Island tray capsule"
              checked={settings.minimizeToTrayOnClose}
              accentColor={accentColor}
              onChange={(checked) =>
                onUpdateSettings({ minimizeToTrayOnClose: checked })
              }
            />
            <SettingSwitch
              label="Launch on Windows Startup"
              description="Start NEXA MUSIC automatically in the background when signing into Windows"
              checked={settings.launchOnWindowsStartup}
              accentColor={accentColor}
              onChange={(checked) =>
                onUpdateSettings({ launchOnWindowsStartup: checked })
              }
            />
          </div>
        </div>

        {/* 3. AUDIO & EQUALIZER */}
        <div>
          <h2 className="text-xs font-semibold tracking-[0.18em] text-white/50 uppercase">
            Audio &amp; Equalizer
          </h2>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="crossfade-slider"
                  className="text-sm font-semibold text-white"
                >
                  Crossfade Transitions
                </label>
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-xs font-semibold tabular-nums text-white/85">
                  {settings.crossfadeSeconds === 0
                    ? 'Off'
                    : `${settings.crossfadeSeconds}s`}
                </span>
              </div>
              <p className="mt-1 text-xs text-white/50">
                Smoothly blend the end of one track into the next
              </p>
              <input
                id="crossfade-slider"
                type="range"
                min={0}
                max={12}
                step={2}
                value={settings.crossfadeSeconds}
                onChange={(e) =>
                  onUpdateSettings({
                    crossfadeSeconds: Number(e.target.value),
                  })
                }
                aria-label="Crossfade duration"
                className="mt-3.5 w-full cursor-pointer"
                style={{ accentColor }}
              />
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Persist 10-Band EQ Settings
                  </p>
                  <p className="mt-0.5 text-xs text-white/50">
                    Remember your custom 10-band curve and preset across reloads
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.persistEqSettings}
                  aria-label="Persist 10-Band EQ Settings"
                  onClick={() =>
                    onUpdateSettings({
                      persistEqSettings: !settings.persistEqSettings,
                    })
                  }
                  className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors"
                  style={{
                    backgroundColor: settings.persistEqSettings
                      ? accentColor
                      : 'rgba(255,255,255,0.16)',
                  }}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      settings.persistEqSettings
                        ? 'translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <button
                type="button"
                onClick={onOpenEqualizer}
                className="inline-flex w-fit items-center gap-2 rounded-full border border-white/14 bg-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-white/90 transition-colors hover:bg-white/[0.16]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Open 10-Band Equalizer</span>
              </button>
            </div>
          </div>

          <div className="mt-3">
            <SettingSwitch
              label="Lossless Hi-Res Audio Output"
              description="Preserve full Web Audio floating-point headroom across the 10-band EQ chain"
              checked={settings.highResAudio}
              accentColor={accentColor}
              onChange={(checked) =>
                onUpdateSettings({ highResAudio: checked })
              }
            />
          </div>
        </div>

        {/* 4. MUSIC LIBRARY MANAGEMENT */}
        <div>
          <h2 className="text-xs font-semibold tracking-[0.18em] text-white/50 uppercase">
            Music Library Management
          </h2>

          <div className="mt-3.5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-white">
                  Local Storage &amp; IndexedDB Cache
                </p>
                <p className="mt-0.5 text-xs text-white/55">
                  {localTrackCount} imported local{' '}
                  {localTrackCount === 1 ? 'track' : 'tracks'} · {playlistCount}{' '}
                  custom {playlistCount === 1 ? 'playlist' : 'playlists'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => void handleChooseFolder()}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#061214] transition-transform hover:scale-[1.02] disabled:opacity-60"
                  style={{ backgroundColor: accentColor }}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>Import Folder</span>
                </button>
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => void handleChooseFiles()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/[0.16] disabled:opacity-60"
                >
                  <FileAudio className="h-3.5 w-3.5" />
                  <span>Add Files</span>
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div>
                <p className="text-xs font-semibold text-white/85">
                  Clear Cache &amp; Reset Library
                </p>
                <p className="mt-0.5 text-[11px] text-white/50">
                  Removes imported local audio blobs, custom covers, playlists, and listening history.
                </p>
              </div>

              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isClearing}
                    onClick={handleConfirmClear}
                    className="rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-400 disabled:opacity-60"
                  >
                    {isClearing ? 'Clearing...' : 'Confirm Reset'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-rose-500/10 px-4 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Cache / Reset Library</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Uninterrupted Playback Strip */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 bg-black/30 px-6 py-3 sm:px-8">
        <button
          type="button"
          onClick={onBackToNowPlaying}
          className="flex min-w-0 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-white/70"
        >
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg ring-1 ring-white/15">
            <AlbumArtwork track={currentTrack} showTypography={false} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {currentTrack.title}
            </p>
            <p className="truncate text-[11px] text-white/55">
              {currentTrack.artist} · {isPlaying ? 'Playing' : 'Paused'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause current track' : 'Play current track'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#070b10] transition-transform hover:scale-105"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="h-4 w-4 translate-x-[1px] fill-current" />
          )}
        </button>
      </div>
    </section>
  );
}
