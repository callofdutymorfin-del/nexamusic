import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertScannedFilesToBrowserFiles,
  createDesktopBridge,
  DesktopMediaCommand,
  detectElectronApi,
  getNativeWindowBounds,
  inferAudioMimeType,
  MMDElectronAPI,
} from './windowBridge';

test('Phase 5 Electron desktop bridge abstraction', async (t) => {
  await t.test(
    'falls back cleanly in browser preview mode when window.mmdElectron is absent',
    async () => {
      assert.equal(detectElectronApi({}), null);

      const bridge = createDesktopBridge(null);
      assert.equal(bridge.isElectron, false);
      assert.equal(bridge.runtimeName, 'browser');

      assert.equal(await bridge.minimizeWindow(), false);
      assert.equal(await bridge.maximizeOrRestoreWindow(), false);
      assert.equal(await bridge.closeWindow(true), false);
      assert.equal(await bridge.applyWindowMode('mini', { alwaysOnTop: true }), false);
      assert.equal(await bridge.resizeMiniIsland(true), false);
      assert.equal(await bridge.setAlwaysOnTop(true), false);
      assert.equal(await bridge.setLaunchOnStartup(true), false);
      assert.equal(
        await bridge.syncTrayState({
          title: 'Midnight Echoes',
          artist: 'Luna Ray',
          isPlaying: true,
          windowMode: 'full',
        }),
        false
      );

      // Native pickers return null in browser mode so components trigger HTML <input> pickers
      assert.equal(await bridge.pickMusicFolderNative(), null);
      assert.equal(await bridge.pickMusicFilesNative(), null);

      const unsub = bridge.subscribeMediaCommands(() => {});
      assert.equal(typeof unsub, 'function');
      unsub();
    }
  );

  await t.test(
    'computes accurate native window bounds for all 4 window modes and Mini Island states',
    () => {
      const full = getNativeWindowBounds('full');
      assert.equal(full.resizable, true);
      assert.equal(full.alwaysOnTopRecommended, false);
      assert.ok(full.width >= 1000 && full.height >= 700);

      const mini = getNativeWindowBounds('mini');
      assert.equal(mini.resizable, false);
      assert.equal(mini.alwaysOnTopRecommended, true);
      assert.equal(mini.anchor, 'bottom-right');
      assert.ok(mini.width >= 360 && mini.width <= 420);

      const islandCollapsed = getNativeWindowBounds('island', false);
      const islandExpanded = getNativeWindowBounds('island', true);
      assert.equal(islandCollapsed.anchor, 'top-center');
      assert.equal(islandExpanded.anchor, 'top-center');
      assert.ok(islandExpanded.width > islandCollapsed.width);
      assert.ok(islandExpanded.height > islandCollapsed.height);

      const fs = getNativeWindowBounds('fullscreen');
      assert.equal(fs.resizable, true);
      assert.equal(fs.alwaysOnTopRecommended, false);
    }
  );

  await t.test(
    'delegates all window, tray, media key, startup, and native picker calls to Electron IPC',
    async () => {
      const calls: Array<{ name: string; args: unknown[] }> = [];
      const listenerBox: {
        current: ((cmd: DesktopMediaCommand) => void) | null;
      } = { current: null };

      const mockApi: MMDElectronAPI = {
        platform: 'win32',
        isElectron: true,
        minimize: async () => {
          calls.push({ name: 'minimize', args: [] });
        },
        maximizeOrRestore: async () => {
          calls.push({ name: 'maximizeOrRestore', args: [] });
          return true;
        },
        close: async (opts) => {
          calls.push({ name: 'close', args: [opts] });
        },
        getWindowState: async () => ({
          isMaximized: false,
          isFullScreen: false,
          isAlwaysOnTop: true,
        }),
        setWindowMode: async (mode, opts) => {
          calls.push({ name: 'setWindowMode', args: [mode, opts] });
        },
        resizeMiniIsland: async (expanded) => {
          calls.push({ name: 'resizeMiniIsland', args: [expanded] });
        },
        moveWindowBy: async (dx, dy) => {
          calls.push({ name: 'moveWindowBy', args: [dx, dy] });
        },
        setAlwaysOnTop: async (flag) => {
          calls.push({ name: 'setAlwaysOnTop', args: [flag] });
        },
        setLaunchOnStartup: async (enabled) => {
          calls.push({ name: 'setLaunchOnStartup', args: [enabled] });
        },
        syncTrayState: async (state) => {
          calls.push({ name: 'syncTrayState', args: [state] });
        },
        onMediaCommand: (listener) => {
          listenerBox.current = listener;
          return () => {
            listenerBox.current = null;
          };
        },
        onWindowStateChange: () => () => {},
        pickMusicFolder: async () => ({
          canceled: false,
          folderPath: 'C:\\Users\\Alex\\Music\\Synthwave',
          files: [
            {
              name: '01 - Night Drive.flac',
              relativePath: 'Synthwave/01 - Night Drive.flac',
              mimeType: '',
              size: 4,
              lastModified: 1700000000000,
              data: new Uint8Array([102, 76, 97, 67]),
            },
          ],
        }),
        pickMusicFiles: async () => ({
          canceled: true,
          files: [],
        }),
      };

      assert.equal(detectElectronApi({ mmdElectron: mockApi }), mockApi);

      const bridge = createDesktopBridge(mockApi);
      assert.equal(bridge.isElectron, true);
      assert.equal(bridge.runtimeName, 'electron');
      assert.equal(bridge.platform, 'win32');

      assert.equal(await bridge.minimizeWindow(), true);
      assert.equal(await bridge.maximizeOrRestoreWindow(), true);
      assert.equal(await bridge.closeWindow(true), true);
      assert.equal(
        await bridge.applyWindowMode('island', {
          alwaysOnTop: true,
          islandExpanded: false,
        }),
        true
      );
      assert.equal(await bridge.resizeMiniIsland(true), true);
      assert.equal(await bridge.setAlwaysOnTop(true), true);
      assert.equal(await bridge.setLaunchOnStartup(true), true);
      assert.equal(
        await bridge.syncTrayState({
          title: 'Solaris Drift',
          artist: 'Kairo',
          isPlaying: true,
          windowMode: 'island',
        }),
        true
      );

      // Verify media key / tray command subscription
      const received: DesktopMediaCommand[] = [];
      const unsub = bridge.subscribeMediaCommands((cmd) => received.push(cmd));
      listenerBox.current?.('toggle-play');
      listenerBox.current?.('next-track');
      unsub();
      assert.deepEqual(received, ['toggle-play', 'next-track']);
      assert.equal(listenerBox.current, null);

      // Verify native folder picker returns real File objects with webkitRelativePath & inferred MIME
      const pickedFolderFiles = await bridge.pickMusicFolderNative();
      assert.ok(Array.isArray(pickedFolderFiles));
      assert.equal(pickedFolderFiles.length, 1);
      assert.equal(pickedFolderFiles[0].name, '01 - Night Drive.flac');
      assert.equal(pickedFolderFiles[0].type, 'audio/flac');
      assert.equal(
        (pickedFolderFiles[0] as File & { webkitRelativePath?: string })
          .webkitRelativePath,
        'Synthwave/01 - Night Drive.flac'
      );

      // Canceled picker returns empty array (not null) in Electron
      const canceledFiles = await bridge.pickMusicFilesNative();
      assert.deepEqual(canceledFiles, []);

      assert.equal(calls.length, 8);
      assert.equal(calls[2].name, 'close');
      assert.deepEqual(calls[2].args[0], { minimizeToTray: true });
      assert.equal(calls[3].name, 'setWindowMode');
      assert.equal(calls[3].args[0], 'island');
    }
  );

  await t.test(
    'infers supported audio MIME types and converts ArrayBuffer payloads safely',
    () => {
      assert.equal(inferAudioMimeType('track.MP3'), 'audio/mpeg');
      assert.equal(inferAudioMimeType('track.wav'), 'audio/wav');
      assert.equal(inferAudioMimeType('track.flac'), 'audio/flac');
      assert.equal(inferAudioMimeType('track.ogg'), 'audio/ogg');
      assert.equal(inferAudioMimeType('track.m4a'), 'audio/mp4');
      assert.equal(inferAudioMimeType('readme'), 'application/octet-stream');

      const buf = new ArrayBuffer(3);
      new Uint8Array(buf).set([1, 2, 3]);
      const files = convertScannedFilesToBrowserFiles([
        {
          name: 'ambient.wav',
          relativePath: 'Ambient/ambient.wav',
          mimeType: 'audio/wav',
          size: 3,
          lastModified: 1700000000000,
          data: buf,
        },
      ]);
      assert.equal(files.length, 1);
      assert.equal(files[0].size, 3);
      assert.equal(files[0].type, 'audio/wav');
    }
  );
});
