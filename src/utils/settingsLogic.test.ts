import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_TRACKS } from '../data/tracks.ts';
import {
  clampFloatingPosition,
  computeAmbientDurations,
  computeGlassBlurPx,
  DEFAULT_PLAYER_SETTINGS,
  resolveFallbackArtworkVariant,
  sanitizePlayerSettings,
  toggleLiveAmbientSetting,
} from './settingsLogic.ts';

describe('Phase 4 settings sanitization, live visual math, and drag bounds', () => {
  it('returns clean defaults and clamps invalid or out-of-range settings', () => {
    const defaults = sanitizePlayerSettings(null);
    assert.deepEqual(defaults, DEFAULT_PLAYER_SETTINGS);
    assert.equal(defaults.ambientIntensity, 75);
    assert.equal(defaults.ambientSpeed, 'normal');

    const sanitized = sanitizePlayerSettings({
      ambientIntensity: 180,
      glassBlurIntensity: -20,
      ambientSpeed: 'slow',
      fallbackArtworkTheme: 'kyoto-rain',
      alwaysOnTopMini: false,
      minimizeToTrayOnClose: false,
      launchOnWindowsStartup: true,
      persistEqSettings: false,
      crossfadeSeconds: 99,
    });

    assert.equal(sanitized.ambientIntensity, 100);
    assert.equal(sanitized.glassBlurIntensity, 0);
    assert.equal(sanitized.ambientSpeed, 'slow');
    assert.equal(sanitized.ambientMotion, true);
    assert.equal(sanitized.fallbackArtworkTheme, 'kyoto-rain');
    assert.equal(sanitized.alwaysOnTopMini, false);
    assert.equal(sanitized.minimizeToTrayOnClose, false);
    assert.equal(sanitized.launchOnWindowsStartup, true);
    assert.equal(sanitized.persistEqSettings, false);
    assert.equal(sanitized.crossfadeSeconds, 12);
  });

  it('maps glass blur intensity and ambient speeds deterministically', () => {
    assert.equal(computeGlassBlurPx(0), 6);
    assert.equal(computeGlassBlurPx(100), 44);
    assert.ok(computeGlassBlurPx(70) > 25);

    assert.equal(computeAmbientDurations('static'), null);
    const slow = computeAmbientDurations('slow');
    const normal = computeAmbientDurations('normal');
    assert.ok(slow && normal);
    assert.ok(normal.a >= 14 && normal.d <= 22);
    assert.ok(slow.a > normal.a && slow.d > normal.d);

    // Toggling Live Ambient OFF freezes animation without losing user speed; toggling back ON resumes cleanly
    const off = toggleLiveAmbientSetting(DEFAULT_PLAYER_SETTINGS);
    assert.equal(off.ambientMotion, false);
    assert.equal(sanitizePlayerSettings(off).ambientMotion, false);

    const restoredFromStatic = toggleLiveAmbientSetting({
      ...DEFAULT_PLAYER_SETTINGS,
      ambientMotion: false,
      ambientSpeed: 'static',
    });
    assert.equal(restoredFromStatic.ambientMotion, true);
    assert.equal(restoredFromStatic.ambientSpeed, 'normal');
  });

  it('clamps draggable floating window coordinates strictly inside viewport bounds', () => {
    const topLeft = clampFloatingPosition(-50, -30, 360, 220, 1440, 900, 12);
    assert.deepEqual(topLeft, { x: 12, y: 12 });

    const bottomRight = clampFloatingPosition(2000, 1500, 360, 220, 1440, 900, 12);
    assert.deepEqual(bottomRight, { x: 1440 - 360 - 12, y: 900 - 220 - 12 });

    const valid = clampFloatingPosition(400, 300, 360, 220, 1440, 900, 12);
    assert.deepEqual(valid, { x: 400, y: 300 });
  });

  it('resolves preferred fallback artwork theme for local tracks without custom art', () => {
    const localNoCover = {
      ...SAMPLE_TRACKS[0],
      id: 'local-1',
      isLocalImport: true,
      customCoverUrl: null,
      artworkVariant: 'midnight-echoes' as const,
    };
    assert.equal(
      resolveFallbackArtworkVariant(localNoCover, 'auto'),
      'midnight-echoes'
    );
    assert.equal(
      resolveFallbackArtworkVariant(localNoCover, 'amber-nocturne'),
      'amber-nocturne'
    );

    // Embedded or custom cover art always keeps its track untouched
    const localWithCover = {
      ...localNoCover,
      customCoverUrl: 'data:image/webp;base64,abc',
    };
    assert.equal(
      resolveFallbackArtworkVariant(localWithCover, 'amber-nocturne'),
      'midnight-echoes'
    );
  });
});
