import { ArtworkVariant, Track, TrackPalette } from '../types/player';

export interface ProceduralCoverPreset {
  variant: ArtworkVariant;
  palette: TrackPalette;
}

/**
 * 8 curated procedural abstract fallback covers and reactive color palettes.
 * Deterministically assigned via a stable hash of title + artist when imported
 * tracks have no embedded cover art.
 */
export const PROCEDURAL_COVERS: readonly ProceduralCoverPreset[] = [
  {
    variant: 'midnight-echoes',
    palette: {
      accent: '#34d37d',
      secondary: '#38bdf8',
      tertiary: '#c084fc',
      base: '#061318',
      glowRgba: 'rgba(52, 211, 125, 0.22)',
      accentGlowRgba: 'rgba(52, 211, 125, 0.65)',
    },
  },
  {
    variant: 'solaris-drift',
    palette: {
      accent: '#fb923c',
      secondary: '#facc15',
      tertiary: '#e11d48',
      base: '#160a07',
      glowRgba: 'rgba(251, 146, 60, 0.24)',
      accentGlowRgba: 'rgba(251, 146, 60, 0.65)',
    },
  },
  {
    variant: 'velvet-static',
    palette: {
      accent: '#e879f9',
      secondary: '#fb7185',
      tertiary: '#6366f1',
      base: '#13081c',
      glowRgba: 'rgba(232, 121, 249, 0.24)',
      accentGlowRgba: 'rgba(232, 121, 249, 0.65)',
    },
  },
  {
    variant: 'glacier-pulse',
    palette: {
      accent: '#22d3ee',
      secondary: '#818cf8',
      tertiary: '#38bdf8',
      base: '#06111e',
      glowRgba: 'rgba(34, 211, 238, 0.24)',
      accentGlowRgba: 'rgba(34, 211, 238, 0.65)',
    },
  },
  {
    variant: 'kyoto-rain',
    palette: {
      accent: '#2dd4bf',
      secondary: '#f43f5e',
      tertiary: '#fbbf24',
      base: '#071411',
      glowRgba: 'rgba(45, 212, 191, 0.24)',
      accentGlowRgba: 'rgba(45, 212, 191, 0.65)',
    },
  },
  {
    variant: 'obsidian-horizon',
    palette: {
      accent: '#a78bfa',
      secondary: '#38bdf8',
      tertiary: '#f472b6',
      base: '#0a0918',
      glowRgba: 'rgba(167, 139, 250, 0.24)',
      accentGlowRgba: 'rgba(167, 139, 250, 0.65)',
    },
  },
  {
    variant: 'amber-nocturne',
    palette: {
      accent: '#f59e0b',
      secondary: '#f97316',
      tertiary: '#14b8a6',
      base: '#140f08',
      glowRgba: 'rgba(245, 158, 11, 0.24)',
      accentGlowRgba: 'rgba(245, 158, 11, 0.65)',
    },
  },
  {
    variant: 'indigo-prism',
    palette: {
      accent: '#60a5fa',
      secondary: '#c084fc',
      tertiary: '#34d399',
      base: '#070c1c',
      glowRgba: 'rgba(96, 165, 250, 0.24)',
      accentGlowRgba: 'rgba(96, 165, 250, 0.65)',
    },
  },
] as const;

export const SAMPLE_TRACKS: Track[] = [
  {
    id: 'midnight-echoes',
    title: 'Midnight Echoes',
    artist: 'Luna Ray',
    verified: true,
    album: 'Nocturne Glass',
    year: 2026,
    genre: 'Electronic · Dream Pop',
    duration: 227, // 3:47
    initialTime: 92, // 1:32
    artworkVariant: PROCEDURAL_COVERS[0].variant,
    artworkLines: ['MIDNIGHT', 'ECHOES'],
    palette: PROCEDURAL_COVERS[0].palette,
    isSynthesizedSample: true,
  },
  {
    id: 'solaris-drift',
    title: 'Solaris Drift',
    artist: 'Kaelen Voss',
    verified: true,
    album: 'Heliosphere',
    year: 2025,
    genre: 'Ambient · Synthwave',
    duration: 258, // 4:18
    artworkVariant: PROCEDURAL_COVERS[1].variant,
    artworkLines: ['SOLARIS', 'DRIFT'],
    palette: PROCEDURAL_COVERS[1].palette,
    isSynthesizedSample: true,
  },
  {
    id: 'velvet-static',
    title: 'Velvet Static',
    artist: 'Nora & The Halos',
    verified: true,
    album: 'Chromatic Bloom',
    year: 2026,
    genre: 'Alt R&B · Downtempo',
    duration: 204, // 3:24
    artworkVariant: PROCEDURAL_COVERS[2].variant,
    artworkLines: ['VELVET', 'STATIC'],
    palette: PROCEDURAL_COVERS[2].palette,
    isSynthesizedSample: true,
  },
  {
    id: 'glacier-pulse',
    title: 'Glacier Pulse',
    artist: 'Soren Lind',
    verified: true,
    album: 'Subzero Telemetry',
    year: 2025,
    genre: 'Melodic Techno · Nordic',
    duration: 302, // 5:02
    artworkVariant: PROCEDURAL_COVERS[3].variant,
    artworkLines: ['GLACIER', 'PULSE'],
    palette: PROCEDURAL_COVERS[3].palette,
    isSynthesizedSample: true,
  },
  {
    id: 'kyoto-rain',
    title: 'Kyoto Rain 2AM',
    artist: 'Hana Mori',
    verified: true,
    album: 'Neon Quiet',
    year: 2026,
    genre: 'Lo-Fi · Nu-Jazz',
    duration: 236, // 3:56
    artworkVariant: PROCEDURAL_COVERS[4].variant,
    artworkLines: ['KYOTO RAIN', '2AM'],
    palette: PROCEDURAL_COVERS[4].palette,
    isSynthesizedSample: true,
  },
];

export const DEFAULT_LIKED_IDS = ['midnight-echoes', 'kyoto-rain'];
