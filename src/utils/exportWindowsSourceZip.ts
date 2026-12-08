import JSZip from 'jszip';

export const ELECTRON_MAIN_CJS = `const {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
} = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const SUPPORTED_EXTENSIONS = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};

const MAX_SCAN_DEPTH = 8;
const MAX_SCAN_FILES = 500;
const MAX_AUDIO_FILE_BYTES = 250 * 1024 * 1024;

let mainWindow = null;
let tray = null;
let isQuitting = false;
let currentMode = 'full';
let currentAlwaysOnTop = true;
let currentTrayState = {
  title: 'NEXA MUSIC',
  artist: 'Ready to play',
  isPlaying: false,
  windowMode: 'full',
};
let lastFullBounds = null;

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
}

function sendMediaCommand(command) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('mmd:media-command', command);
}

function emitWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('mmd:window-state', {
    isMaximized: mainWindow.isMaximized(),
    isFullScreen: mainWindow.isFullScreen(),
    isAlwaysOnTop: mainWindow.isAlwaysOnTop(),
  });
}

function createTrayIcon() {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">',
    '<circle cx="16" cy="16" r="14.5" fill="#070b10" stroke="#30e88d" stroke-width="2.2"/>',
    '<path d="M8.5 18.5v-5m4 8v-11m4 13v-15m4 11v-7m3 5v-3" stroke="#30e88d" stroke-width="2.2" stroke-linecap="round"/>',
    '</svg>',
  ].join('');
  const dataUrl = \`data:image/svg+xml;base64,\${Buffer.from(svg).toString('base64')}\`;
  return nativeImage.createFromDataURL(dataUrl).resize({ width: 20, height: 20 });
}

function showAndFocusWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function rebuildTrayMenu() {
  if (!tray) return;
  const trackLabel = \`\${currentTrayState.title} — \${currentTrayState.artist}\`;
  tray.setToolTip(\`NEXA MUSIC · \${trackLabel}\`);

  const contextMenu = Menu.buildFromTemplate([
    { label: trackLabel.slice(0, 64), enabled: false },
    { type: 'separator' },
    {
      label: currentTrayState.isPlaying ? 'Pause' : 'Play',
      click: () => sendMediaCommand('toggle-play'),
    },
    {
      label: 'Next Track',
      click: () => sendMediaCommand('next-track'),
    },
    {
      label: 'Previous Track',
      click: () => sendMediaCommand('prev-track'),
    },
    { type: 'separator' },
    {
      label: 'Show NEXA MUSIC',
      click: () => {
        showAndFocusWindow();
        sendMediaCommand('show-full');
      },
    },
    {
      label: 'Compact Mini Player',
      click: () => {
        showAndFocusWindow();
        sendMediaCommand('open-mini');
      },
    },
    {
      label: 'Floating Mini Island',
      click: () => {
        showAndFocusWindow();
        sendMediaCommand('open-island');
      },
    },
    { type: 'separator' },
    {
      label: 'Exit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function setupSystemTray() {
  if (tray) return;
  tray = new Tray(createTrayIcon());
  tray.setToolTip('NEXA MUSIC');
  rebuildTrayMenu();

  tray.on('double-click', () => {
    showAndFocusWindow();
    sendMediaCommand('show-full');
  });
}

function applyNativeWindowMode(mode, options) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const prevMode = currentMode;
  currentMode = mode;
  if (typeof options?.alwaysOnTop === 'boolean') {
    currentAlwaysOnTop = options.alwaysOnTop;
  }

  if (prevMode === 'full' && mode !== 'full' && !mainWindow.isFullScreen()) {
    lastFullBounds = mainWindow.getBounds();
  }

  const display = screen.getDisplayMatching(mainWindow.getBounds());
  const { workArea } = display;

  if (mode === 'fullscreen') {
    mainWindow.setAlwaysOnTop(false);
    mainWindow.setResizable(true);
    mainWindow.setFullScreen(true);
    emitWindowState();
    return;
  }

  if (mainWindow.isFullScreen()) {
    mainWindow.setFullScreen(false);
  }

  if (mode === 'mini') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    const width = 392;
    const height = 248;
    const x = workArea.x + workArea.width - width - 24;
    const y = workArea.y + workArea.height - height - 24;
    mainWindow.setMinimumSize(360, 224);
    mainWindow.setResizable(false);
    mainWindow.setBounds({ x, y, width, height }, true);
    mainWindow.setAlwaysOnTop(currentAlwaysOnTop, 'screen-saver');
    emitWindowState();
    return;
  }

  if (mode === 'island') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    const expanded = Boolean(options?.islandExpanded);
    const width = expanded ? 436 : 316;
    const height = expanded ? 268 : 76;
    const x = workArea.x + Math.round((workArea.width - width) / 2);
    const y = workArea.y + 18;
    mainWindow.setMinimumSize(288, 64);
    mainWindow.setResizable(false);
    mainWindow.setBounds({ x, y, width, height }, true);
    mainWindow.setAlwaysOnTop(currentAlwaysOnTop, 'screen-saver');
    emitWindowState();
    return;
  }

  mainWindow.setAlwaysOnTop(false);
  mainWindow.setMinimumSize(920, 620);
  mainWindow.setResizable(true);

  if (lastFullBounds) {
    mainWindow.setBounds(lastFullBounds, true);
  } else {
    const width = Math.min(1200, workArea.width - 48);
    const height = Math.min(780, workArea.height - 48);
    const x = workArea.x + Math.round((workArea.width - width) / 2);
    const y = workArea.y + Math.round((workArea.height - height) / 2);
    mainWindow.setBounds({ x, y, width, height }, true);
  }
  emitWindowState();
}

function resizeMiniIslandWindow(expanded) {
  if (!mainWindow || mainWindow.isDestroyed() || currentMode !== 'island') return;
  const bounds = mainWindow.getBounds();
  const { workArea } = screen.getDisplayMatching(bounds);
  const targetWidth = expanded ? 436 : 316;
  const targetHeight = expanded ? 268 : 76;
  const centerX = bounds.x + bounds.width / 2;
  const clampedX = Math.max(
    workArea.x + 12,
    Math.min(workArea.x + workArea.width - targetWidth - 12, Math.round(centerX - targetWidth / 2))
  );
  const clampedY = Math.max(
    workArea.y + 12,
    Math.min(workArea.y + workArea.height - targetHeight - 12, bounds.y)
  );
  mainWindow.setBounds({ x: clampedX, y: clampedY, width: targetWidth, height: targetHeight }, true);
}

async function scanAudioFilesRecursively(rootDir, currentDir, depth, collected) {
  if (depth > MAX_SCAN_DEPTH || collected.length >= MAX_SCAN_FILES) return;
  let entries;
  try {
    entries = await fs.readdir(currentDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (collected.length >= MAX_SCAN_FILES) break;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith('.')) {
        await scanAudioFilesRecursively(rootDir, fullPath, depth + 1, collected);
      }
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const mimeType = SUPPORTED_EXTENSIONS[ext];
    if (!mimeType) continue;
    try {
      const stat = await fs.stat(fullPath);
      if (stat.size <= 0 || stat.size > MAX_AUDIO_FILE_BYTES) continue;
      const buf = await fs.readFile(fullPath);
      const rel = path.relative(rootDir, fullPath).split(path.sep).join('/');
      collected.push({
        name: entry.name,
        relativePath: \`\${path.basename(rootDir)}/\${rel}\`,
        mimeType,
        size: stat.size,
        lastModified: stat.mtimeMs,
        data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      });
    } catch {
      // Skip unreadable file
    }
  }
}

function registerGlobalMediaKeys() {
  const bindings = [
    ['MediaPlayPause', 'toggle-play'],
    ['MediaNextTrack', 'next-track'],
    ['MediaPreviousTrack', 'prev-track'],
    ['MediaStop', 'stop'],
  ];
  for (const [accelerator, command] of bindings) {
    try {
      globalShortcut.register(accelerator, () => sendMediaCommand(command));
    } catch {
      // Ignore if claimed by OS
    }
  }
}

function registerIpcHandlers() {
  ipcMain.handle('mmd:window-minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
  });

  ipcMain.handle('mmd:window-maximize-toggle', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    if (mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
      emitWindowState();
      return false;
    }
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
    emitWindowState();
    return mainWindow.isMaximized();
  });

  ipcMain.handle('mmd:window-close', (_event, options) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (options?.minimizeToTray !== false) {
      mainWindow.hide();
    } else {
      isQuitting = true;
      app.quit();
    }
  });

  ipcMain.handle('mmd:window-get-state', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { isMaximized: false, isFullScreen: false, isAlwaysOnTop: false };
    }
    return {
      isMaximized: mainWindow.isMaximized(),
      isFullScreen: mainWindow.isFullScreen(),
      isAlwaysOnTop: mainWindow.isAlwaysOnTop(),
    };
  });

  ipcMain.handle('mmd:window-set-mode', (_event, mode, options) => {
    applyNativeWindowMode(mode, options);
  });

  ipcMain.handle('mmd:island-resize', (_event, expanded) => {
    resizeMiniIslandWindow(Boolean(expanded));
  });

  ipcMain.handle('mmd:window-move-by', (_event, deltaX, deltaY) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const bounds = mainWindow.getBounds();
    mainWindow.setPosition(
      Math.round(bounds.x + (Number(deltaX) || 0)),
      Math.round(bounds.y + (Number(deltaY) || 0))
    );
  });

  ipcMain.handle('mmd:window-always-on-top', (_event, flag) => {
    currentAlwaysOnTop = Boolean(flag);
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (currentMode === 'mini' || currentMode === 'island') {
      mainWindow.setAlwaysOnTop(currentAlwaysOnTop, 'screen-saver');
    } else {
      mainWindow.setAlwaysOnTop(false);
    }
    emitWindowState();
  });

  ipcMain.handle('mmd:set-startup', (_event, enabled) => {
    if (!app.isPackaged) return;
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    } catch {
      // Ignore on unsupported platforms
    }
  });

  ipcMain.handle('mmd:tray-sync', (_event, state) => {
    if (!state || typeof state !== 'object') return;
    currentTrayState = {
      title: String(state.title || 'NEXA MUSIC'),
      artist: String(state.artist || ''),
      isPlaying: Boolean(state.isPlaying),
      windowMode: state.windowMode || 'full',
    };
    rebuildTrayMenu();
  });

  ipcMain.handle('mmd:pick-music-folder', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true, files: [] };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Windows Music Folder',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, files: [] };
    }
    const folderPath = result.filePaths[0];
    const files = [];
    await scanAudioFilesRecursively(folderPath, folderPath, 0, files);
    return { canceled: false, folderPath, files };
  });

  ipcMain.handle('mmd:pick-music-files', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return { canceled: true, files: [] };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Local Audio Files',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio Files', extensions: ['mp3', 'wav', 'flac', 'ogg', 'm4a'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, files: [] };
    }
    const files = [];
    for (const filePath of result.filePaths.slice(0, MAX_SCAN_FILES)) {
      const ext = path.extname(filePath).toLowerCase();
      const mimeType = SUPPORTED_EXTENSIONS[ext];
      if (!mimeType) continue;
      try {
        const stat = await fs.stat(filePath);
        if (stat.size <= 0 || stat.size > MAX_AUDIO_FILE_BYTES) continue;
        const buf = await fs.readFile(filePath);
        files.push({
          name: path.basename(filePath),
          relativePath: path.basename(filePath),
          mimeType,
          size: stat.size,
          lastModified: stat.mtimeMs,
          data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
        });
      } catch {
        // Skip unreadable file
      }
    }
    return { canceled: false, files };
  });
}

function createMainWindow() {
  const isWindows = process.platform === 'win32';
  mainWindow = new BrowserWindow({
    title: 'NEXA MUSIC',
    width: 1200,
    height: 780,
    minWidth: 920,
    minHeight: 620,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#070b10',
    show: false,
    autoHideMenuBar: true,
    ...(isWindows ? { backgroundMaterial: 'mica' } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', emitWindowState);
  mainWindow.on('unmaximize', emitWindowState);
  mainWindow.on('enter-full-screen', emitWindowState);
  mainWindow.on('leave-full-screen', emitWindowState);

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  const devServerUrl =
    process.env.VITE_DEV_SERVER_URL ||
    (process.argv.includes('--dev') ? 'http://localhost:3000' : '');
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.on('second-instance', () => {
  showAndFocusWindow();
});

app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();
  setupSystemTray();
  registerGlobalMediaKeys();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    } else {
      showAndFocusWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  tray?.destroy();
  tray = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
`;

export const ELECTRON_PRELOAD_CJS = `const { contextBridge, ipcRenderer } = require('electron');

const nexaElectronApi = {
  platform: process.platform,
  isElectron: true,

  // Frameless window controls
  minimize: () => ipcRenderer.invoke('mmd:window-minimize'),
  maximizeOrRestore: () => ipcRenderer.invoke('mmd:window-maximize-toggle'),
  close: (options) => ipcRenderer.invoke('mmd:window-close', options),
  getWindowState: () => ipcRenderer.invoke('mmd:window-get-state'),

  // Window modes, native resizing, repositioning, always-on-top & startup
  setWindowMode: (mode, options) =>
    ipcRenderer.invoke('mmd:window-set-mode', mode, options),
  resizeMiniIsland: (expanded) =>
    ipcRenderer.invoke('mmd:island-resize', expanded),
  moveWindowBy: (deltaX, deltaY) =>
    ipcRenderer.invoke('mmd:window-move-by', deltaX, deltaY),
  setAlwaysOnTop: (flag) =>
    ipcRenderer.invoke('mmd:window-always-on-top', flag),
  setLaunchOnStartup: (enabled) =>
    ipcRenderer.invoke('mmd:set-startup', enabled),

  // System Tray synchronization & global media key listener
  syncTrayState: (state) => ipcRenderer.invoke('mmd:tray-sync', state),

  onMediaCommand: (listener) => {
    const wrapped = (_event, command) => listener(command);
    ipcRenderer.on('mmd:media-command', wrapped);
    return () => ipcRenderer.removeListener('mmd:media-command', wrapped);
  },

  onWindowStateChange: (listener) => {
    const wrapped = (_event, state) => listener(state);
    ipcRenderer.on('mmd:window-state', wrapped);
    return () => ipcRenderer.removeListener('mmd:window-state', wrapped);
  },

  // Native Windows folder/file pickers
  pickMusicFolder: () => ipcRenderer.invoke('mmd:pick-music-folder'),
  pickMusicFiles: () => ipcRenderer.invoke('mmd:pick-music-files'),
};

contextBridge.exposeInMainWorld('nexaElectron', nexaElectronApi);
contextBridge.exposeInMainWorld('mmdElectron', nexaElectronApi);
`;

export const GITHUB_ACTIONS_BUILD_WINDOWS_YML = `name: Build NEXA MUSIC Windows Desktop (.exe)

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-windows:
    runs-on: windows-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install dependencies
        run: npm install

      - name: Install Electron & electron-builder
        run: npm install --save-dev electron electron-builder

      - name: Build Vite frontend for Electron
        run: npx vite build --mode electron

      - name: Package Windows NSIS Installer & Portable .exe
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: npx electron-builder --win --x64 --publish never

      - name: Upload Windows .exe Artifacts
        uses: actions/upload-artifact@v4
        with:
          name: NEXA-MUSIC-Windows-Installer
          path: |
            release/**/*.exe
`;

export function transformPackageJsonForWindowsZip(rawPackageJson: string): string {
  try {
    const pkg = JSON.parse(rawPackageJson) as Record<string, unknown>;
    pkg.name = 'nexa-music';
    pkg.productName = 'NEXA MUSIC';
    pkg.description =
      'NEXA MUSIC — Dark Glassmorphic Music Player for Web & Windows Desktop';
    pkg.author = 'NEXA MUSIC';
    pkg.main = 'electron/main.cjs';

    const scripts = (pkg.scripts as Record<string, string>) || {};
    pkg.scripts = {
      ...scripts,
      dev: 'vite --port=3000 --host=0.0.0.0',
      build: 'vite build',
      'electron:dev': 'electron . --dev',
      'electron:build': 'vite build --mode electron && electron-builder --win --x64',
    };

    const devDeps = (pkg.devDependencies as Record<string, string>) || {};
    pkg.devDependencies = {
      ...devDeps,
      electron: '^33.2.0',
      'electron-builder': '^25.1.8',
    };

    pkg.build = {
      appId: 'com.nexamusic.player',
      productName: 'NEXA MUSIC',
      copyright: 'Copyright © 2026 NEXA MUSIC',
      asar: true,
      directories: {
        output: 'release',
      },
      files: ['dist/**/*', 'electron/*.cjs', 'package.json'],
      win: {
        target: [
          { target: 'nsis', arch: ['x64'] },
          { target: 'portable', arch: ['x64'] },
        ],
        artifactName: '${productName}-${version}-${arch}.${ext}',
      },
      nsis: {
        oneClick: false,
        perMachine: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: 'NEXA MUSIC',
      },
    };

    return JSON.stringify(pkg, null, 2);
  } catch {
    return rawPackageJson;
  }
}

export async function buildWindowsSourceZipBlob(
  rawFiles: Record<string, string>
): Promise<Blob> {
  const zip = new JSZip();

  for (const [rawPath, content] of Object.entries(rawFiles)) {
    if (typeof content !== 'string') continue;
    const normalizedPath = rawPath.replace(/^\/+/, '');
    if (!normalizedPath) continue;

    if (normalizedPath === 'package.json') {
      zip.file(normalizedPath, transformPackageJsonForWindowsZip(content));
    } else {
      zip.file(normalizedPath, content);
    }
  }

  zip.file('electron/main.cjs', ELECTRON_MAIN_CJS);
  zip.file('electron/preload.cjs', ELECTRON_PRELOAD_CJS);
  zip.file('.github/workflows/build-windows.yml', GITHUB_ACTIONS_BUILD_WINDOWS_YML);

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
