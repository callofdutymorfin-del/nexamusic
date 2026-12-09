const { contextBridge, ipcRenderer } = require('electron');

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

  // Open With / Double-click audio files from Windows
  consumePendingFiles: () => ipcRenderer.invoke('mmd:consume-pending-files'),

  onOpenAudioFiles: (listener) => {
    const wrapped = (_event, files) => listener(files);
    ipcRenderer.on('mmd:open-audio-files', wrapped);
    return () => ipcRenderer.removeListener('mmd:open-audio-files', wrapped);
  },

  // Native Windows folder/file pickers
  pickMusicFolder: () => ipcRenderer.invoke('mmd:pick-music-folder'),
  pickMusicFiles: () => ipcRenderer.invoke('mmd:pick-music-files'),
};

contextBridge.exposeInMainWorld('nexaElectron', nexaElectronApi);
contextBridge.exposeInMainWorld('mmdElectron', nexaElectronApi);
