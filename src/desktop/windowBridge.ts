import { WindowMode } from '../types/player';

export type DesktopMediaCommand =
  | 'toggle-play'
  | 'next-track'
  | 'prev-track'
  | 'stop'
  | 'show-full'
  | 'open-mini'
  | 'open-island';

export interface DesktopTrayPlaybackState {
  title: string;
  artist: string;
  isPlaying: boolean;
  windowMode: WindowMode;
}

export interface DesktopWindowBounds {
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  resizable: boolean;
  anchor: 'center' | 'top-center' | 'bottom-right';
  alwaysOnTopRecommended: boolean;
}

export interface NativeScannedAudioFile {
  name: string;
  relativePath: string;
  mimeType: string;
  size: number;
  lastModified: number;
  data: ArrayBuffer | Uint8Array;
}

export interface NativePickResult {
  canceled: boolean;
  folderPath?: string;
  files: NativeScannedAudioFile[];
}

export interface DesktopWindowState {
  isMaximized: boolean;
  isFullScreen: boolean;
  isAlwaysOnTop: boolean;
}

/**
 * Low-level IPC contract exposed by electron/preload.ts on `window.mmdElectron`.
 */
export interface MMDElectronAPI {
  readonly platform: string;
  readonly isElectron: true;

  // Custom frameless window controls
  minimize: () => Promise<void>;
  maximizeOrRestore: () => Promise<boolean>;
  close: (options?: { minimizeToTray?: boolean }) => Promise<void>;
  getWindowState: () => Promise<DesktopWindowState>;

  // Native window modes, resizing, repositioning & always-on-top
  setWindowMode: (
    mode: WindowMode,
    options?: {
      alwaysOnTop?: boolean;
      islandExpanded?: boolean;
      bounds?: DesktopWindowBounds;
    }
  ) => Promise<void>;
  resizeMiniIsland: (expanded: boolean) => Promise<void>;
  moveWindowBy: (deltaX: number, deltaY: number) => Promise<void>;
  setAlwaysOnTop: (flag: boolean) => Promise<void>;
  setLaunchOnStartup: (enabled: boolean) => Promise<void>;

  // System tray & global media key bridge
  syncTrayState: (state: DesktopTrayPlaybackState) => Promise<void>;
  onMediaCommand: (
    listener: (command: DesktopMediaCommand) => void
  ) => () => void;
  onWindowStateChange: (
    listener: (state: DesktopWindowState) => void
  ) => () => void;

  // Native Windows file/folder pickers with recursive audio scanning
  pickMusicFolder: () => Promise<NativePickResult>;
  pickMusicFiles: () => Promise<NativePickResult>;
}

declare global {
  interface Window {
    mmdElectron?: MMDElectronAPI;
    nexaElectron?: MMDElectronAPI;
  }
}

export interface MMDDesktopBridge {
  readonly isElectron: boolean;
  readonly runtimeName: 'electron' | 'browser';
  readonly platform: string;

  minimizeWindow: () => Promise<boolean>;
  maximizeOrRestoreWindow: () => Promise<boolean>;
  closeWindow: (minimizeToTray: boolean) => Promise<boolean>;
  applyWindowMode: (
    mode: WindowMode,
    options?: { alwaysOnTop?: boolean; islandExpanded?: boolean }
  ) => Promise<boolean>;
  resizeMiniIsland: (expanded: boolean) => Promise<boolean>;
  setAlwaysOnTop: (flag: boolean) => Promise<boolean>;
  setLaunchOnStartup: (enabled: boolean) => Promise<boolean>;
  syncTrayState: (state: DesktopTrayPlaybackState) => Promise<boolean>;
  subscribeMediaCommands: (
    listener: (command: DesktopMediaCommand) => void
  ) => () => void;
  subscribeWindowState: (
    listener: (state: DesktopWindowState) => void
  ) => () => void;

  /**
   * Opens the native Electron folder dialog & scans recursively.
   * Returns `null` in browser preview so callers seamlessly trigger `<input webkitdirectory>`.
   */
  pickMusicFolderNative: () => Promise<File[] | null>;
  /**
   * Opens the native Electron multi-file audio picker.
   * Returns `null` in browser preview so callers seamlessly trigger `<input type="file">`.
   */
  pickMusicFilesNative: () => Promise<File[] | null>;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};

export function inferAudioMimeType(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot === -1) return 'application/octet-stream';
  const ext = fileName.slice(dot).toLowerCase();
  return MIME_BY_EXTENSION[ext] ?? 'application/octet-stream';
}

/**
 * Pure deterministic native window dimensions for each MMD Pulse window mode.
 */
export function getNativeWindowBounds(
  mode: WindowMode,
  islandExpanded = false
): DesktopWindowBounds {
  switch (mode) {
    case 'mini':
      return {
        width: 392,
        height: 248,
        minWidth: 360,
        minHeight: 224,
        resizable: false,
        anchor: 'bottom-right',
        alwaysOnTopRecommended: true,
      };
    case 'island':
      return islandExpanded
        ? {
            width: 436,
            height: 268,
            minWidth: 300,
            minHeight: 68,
            resizable: false,
            anchor: 'top-center',
            alwaysOnTopRecommended: true,
          }
        : {
            width: 316,
            height: 76,
            minWidth: 288,
            minHeight: 64,
            resizable: false,
            anchor: 'top-center',
            alwaysOnTopRecommended: true,
          };
    case 'fullscreen':
      return {
        width: 1280,
        height: 820,
        minWidth: 960,
        minHeight: 640,
        resizable: true,
        anchor: 'center',
        alwaysOnTopRecommended: false,
      };
    case 'full':
    default:
      return {
        width: 1200,
        height: 780,
        minWidth: 920,
        minHeight: 620,
        resizable: true,
        anchor: 'center',
        alwaysOnTopRecommended: false,
      };
  }
}

/**
 * Converts native Electron scanned audio buffers into browser-compatible `File` objects
 * with `webkitRelativePath` attached so they flow cleanly through the shared metadata parser.
 */
export function convertScannedFilesToBrowserFiles(
  scanned: NativeScannedAudioFile[]
): File[] {
  return scanned.map((entry) => {
    const mimeType = entry.mimeType || inferAudioMimeType(entry.name);
    const bytes =
      entry.data instanceof Uint8Array
        ? new Uint8Array(entry.data)
        : new Uint8Array(entry.data);
    const file = new File([bytes], entry.name, {
      type: mimeType,
      lastModified: entry.lastModified || Date.now(),
    });
    if (entry.relativePath) {
      try {
        Object.defineProperty(file, 'webkitRelativePath', {
          value: entry.relativePath,
          configurable: true,
        });
      } catch {
        // Ignore if runtime freezes File prototype properties
      }
    }
    return file;
  });
}

export function detectElectronApi(
  globalObj:
    | { mmdElectron?: MMDElectronAPI; nexaElectron?: MMDElectronAPI }
    | undefined = typeof window !== 'undefined' ? window : undefined
): MMDElectronAPI | null {
  if (globalObj?.nexaElectron?.isElectron) {
    return globalObj.nexaElectron;
  }
  if (globalObj?.mmdElectron?.isElectron) {
    return globalObj.mmdElectron;
  }
  return null;
}

export function isDesktopAppEnvironment(
  win: Record<string, unknown> | undefined = typeof window !== 'undefined'
    ? (window as unknown as Record<string, unknown>)
    : undefined,
  userAgent: string = typeof navigator !== 'undefined'
    ? navigator.userAgent
    : ''
): boolean {
  return Boolean(
    win?.mmdElectron ||
      win?.nexaElectron ||
      userAgent.toLowerCase().includes('electron')
  );
}

/**
 * Factory creating a unified MMDDesktopBridge.
 * Automatically delegates to Electron IPC when `window.mmdElectron` is present,
 * and falls back cleanly to no-op/in-viewport browser behavior in web preview.
 */
export function createDesktopBridge(
  electronApi: MMDElectronAPI | null = detectElectronApi()
): MMDDesktopBridge {
  const isElectron = Boolean(electronApi);
  const platform =
    electronApi?.platform ??
    (typeof navigator !== 'undefined' ? navigator.platform || 'web' : 'web');

  return {
    isElectron,
    runtimeName: isElectron ? 'electron' : 'browser',
    platform,

    async minimizeWindow(): Promise<boolean> {
      if (!electronApi) return false;
      try {
        await electronApi.minimize();
        return true;
      } catch {
        return false;
      }
    },

    async maximizeOrRestoreWindow(): Promise<boolean> {
      if (!electronApi) return false;
      try {
        await electronApi.maximizeOrRestore();
        return true;
      } catch {
        return false;
      }
    },

    async closeWindow(minimizeToTray: boolean): Promise<boolean> {
      if (!electronApi) return false;
      try {
        await electronApi.close({ minimizeToTray });
        return true;
      } catch {
        return false;
      }
    },

    async applyWindowMode(
      mode: WindowMode,
      options?: { alwaysOnTop?: boolean; islandExpanded?: boolean }
    ): Promise<boolean> {
      if (!electronApi) return false;
      try {
        const bounds = getNativeWindowBounds(
          mode,
          Boolean(options?.islandExpanded)
        );
        await electronApi.setWindowMode(mode, {
          alwaysOnTop: options?.alwaysOnTop,
          islandExpanded: options?.islandExpanded,
          bounds,
        });
        return true;
      } catch {
        return false;
      }
    },

    async resizeMiniIsland(expanded: boolean): Promise<boolean> {
      if (!electronApi) return false;
      try {
        await electronApi.resizeMiniIsland(expanded);
        return true;
      } catch {
        return false;
      }
    },

    async setAlwaysOnTop(flag: boolean): Promise<boolean> {
      if (!electronApi) return false;
      try {
        await electronApi.setAlwaysOnTop(flag);
        return true;
      } catch {
        return false;
      }
    },

    async setLaunchOnStartup(enabled: boolean): Promise<boolean> {
      if (!electronApi) return false;
      try {
        await electronApi.setLaunchOnStartup(enabled);
        return true;
      } catch {
        return false;
      }
    },

    async syncTrayState(state: DesktopTrayPlaybackState): Promise<boolean> {
      if (!electronApi) return false;
      try {
        await electronApi.syncTrayState(state);
        return true;
      } catch {
        return false;
      }
    },

    subscribeMediaCommands(
      listener: (command: DesktopMediaCommand) => void
    ): () => void {
      if (!electronApi) return () => {};
      try {
        return electronApi.onMediaCommand(listener);
      } catch {
        return () => {};
      }
    },

    subscribeWindowState(
      listener: (state: DesktopWindowState) => void
    ): () => void {
      if (!electronApi) return () => {};
      try {
        return electronApi.onWindowStateChange(listener);
      } catch {
        return () => {};
      }
    },

    async pickMusicFolderNative(): Promise<File[] | null> {
      if (!electronApi) return null;
      const result = await electronApi.pickMusicFolder();
      if (result.canceled) return [];
      return convertScannedFilesToBrowserFiles(result.files);
    },

    async pickMusicFilesNative(): Promise<File[] | null> {
      if (!electronApi) return null;
      const result = await electronApi.pickMusicFiles();
      if (result.canceled) return [];
      return convertScannedFilesToBrowserFiles(result.files);
    },
  };
}

let cachedBridge: MMDDesktopBridge | null = null;

/**
 * Shared singleton desktop bridge for the React application.
 */
export function getDesktopBridge(): MMDDesktopBridge {
  if (!cachedBridge) {
    cachedBridge = createDesktopBridge();
  }
  return cachedBridge;
}
