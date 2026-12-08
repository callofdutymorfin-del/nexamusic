import { Track } from '../types/player';
import { ImportedTrackBundle } from './musicMetadata';

const DB_NAME = 'mmd-pulse-library-db';
const DB_VERSION = 1;
const STORE_LOCAL_TRACKS = 'localTracks';
const STORE_COVER_OVERRIDES = 'coverOverrides';

interface StoredLocalTrackRecord {
  id: string;
  metadata: Omit<Track, 'audioUrl' | 'customCoverUrl' | 'embeddedCoverUrl'>;
  audioBlob: Blob;
  embeddedCoverBlob: Blob | null;
  importedAt: number;
}

interface StoredCoverOverrideRecord {
  trackId: string;
  dataUrl: string;
  updatedAt: number;
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_LOCAL_TRACKS)) {
          db.createObjectStore(STORE_LOCAL_TRACKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_COVER_OVERRIDES)) {
          db.createObjectStore(STORE_COVER_OVERRIDES, { keyPath: 'trackId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function stripTransientUrls(
  track: Track
): Omit<Track, 'audioUrl' | 'customCoverUrl' | 'embeddedCoverUrl'> {
  const {
    audioUrl: _audioUrl,
    customCoverUrl: _customCoverUrl,
    embeddedCoverUrl: _embeddedCoverUrl,
    ...rest
  } = track;
  return rest;
}

/**
 * Persists imported local audio track metadata + real audio Blob (+ optional embedded cover Blob)
 * into IndexedDB so imported tracks stay playable after refreshing the app.
 */
export async function saveImportedTracksToDb(
  bundles: ImportedTrackBundle[]
): Promise<void> {
  if (bundles.length === 0) return;
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_LOCAL_TRACKS, 'readwrite');
      const store = tx.objectStore(STORE_LOCAL_TRACKS);
      const baseTime = Date.now();

      bundles.forEach((bundle, index) => {
        const record: StoredLocalTrackRecord = {
          id: bundle.track.id,
          metadata: stripTransientUrls(bundle.track),
          audioBlob: bundle.audioBlob,
          embeddedCoverBlob: bundle.embeddedCoverBlob,
          importedAt: baseTime + index,
        };
        store.put(record);
      });

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Hydrates persisted local audio tracks from IndexedDB and recreates live object URLs
 * for their stored audio blobs and embedded cover art.
 */
export async function loadImportedTracksFromDb(): Promise<Track[]> {
  const db = await openDatabase();
  if (!db) return [];

  return new Promise<Track[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_LOCAL_TRACKS, 'readonly');
      const store = tx.objectStore(STORE_LOCAL_TRACKS);
      const req = store.getAll();

      req.onsuccess = () => {
        const records = (req.result as StoredLocalTrackRecord[]) || [];
        records.sort((a, b) => (a.importedAt || 0) - (b.importedAt || 0));

        const hydrated: Track[] = [];
        for (const rec of records) {
          if (!rec?.audioBlob || !rec?.metadata) continue;
          const audioUrl = URL.createObjectURL(rec.audioBlob);
          const embeddedCoverUrl = rec.embeddedCoverBlob
            ? URL.createObjectURL(rec.embeddedCoverBlob)
            : null;
          hydrated.push({
            ...rec.metadata,
            audioUrl,
            embeddedCoverUrl,
            customCoverUrl: embeddedCoverUrl,
            isLocalImport: true,
            isSynthesizedSample: false,
          });
        }

        db.close();
        resolve(hydrated);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function deleteLocalTrackFromDb(trackId: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_LOCAL_TRACKS, 'readwrite');
      tx.objectStore(STORE_LOCAL_TRACKS).delete(trackId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Persists a user's manual cover art override data URL in IndexedDB so it survives page reloads
 * without exhausting localStorage quota.
 */
export async function saveCoverOverrideToDb(
  trackId: string,
  dataUrl: string
): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_COVER_OVERRIDES, 'readwrite');
      const record: StoredCoverOverrideRecord = {
        trackId,
        dataUrl,
        updatedAt: Date.now(),
      };
      tx.objectStore(STORE_COVER_OVERRIDES).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function deleteCoverOverrideFromDb(trackId: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_COVER_OVERRIDES, 'readwrite');
      tx.objectStore(STORE_COVER_OVERRIDES).delete(trackId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadAllCoverOverridesFromDb(): Promise<
  Record<string, string>
> {
  const db = await openDatabase();
  if (!db) return {};

  return new Promise<Record<string, string>>((resolve) => {
    try {
      const tx = db.transaction(STORE_COVER_OVERRIDES, 'readonly');
      const req = tx.objectStore(STORE_COVER_OVERRIDES).getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredCoverOverrideRecord[]) || [];
        const map: Record<string, string> = {};
        for (const rec of records) {
          if (rec?.trackId && rec?.dataUrl) {
            map[rec.trackId] = rec.dataUrl;
          }
        }
        db.close();
        resolve(map);
      };
      req.onerror = () => {
        db.close();
        resolve({});
      };
    } catch {
      db.close();
      resolve({});
    }
  });
}

/**
 * Clears all stored local audio Blobs and manual cover overrides from IndexedDB.
 */
export async function clearAllLibraryDb(): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(
        [STORE_LOCAL_TRACKS, STORE_COVER_OVERRIDES],
        'readwrite'
      );
      tx.objectStore(STORE_LOCAL_TRACKS).clear();
      tx.objectStore(STORE_COVER_OVERRIDES).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
