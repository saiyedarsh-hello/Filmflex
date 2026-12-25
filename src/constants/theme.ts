import { Platform } from 'react-native';

export const Palette = {
  canvas: '#07080B',
  surface: '#0D1017',
  card: '#12151E',
  cardElevated: '#191E2A',
  pillSurface: 'rgba(14, 17, 25, 0.88)',
  border: 'rgba(245, 243, 238, 0.09)',
  borderStrong: 'rgba(245, 243, 238, 0.18)',
  textPrimary: '#F5F3EE',
  textSecondary: '#A1A7B5',
  textMuted: '#6D7485',
  iconDefault: '#E2E0DA',
  // Obsidian smoked-glass tokens (deep contrast, bold highlights)
  glassBg: 'rgba(12, 14, 20, 0.94)',
  glassGradient:
    'linear-gradient(145deg, rgba(24, 28, 40, 0.96) 0%, rgba(10, 12, 18, 0.98) 100%)',
  glassBorder: 'rgba(245, 243, 238, 0.15)',
  glassInk: '#F5F3EE',
  // Accent highlights
  goldLight: '#F0D6A3',
  goldMid: '#E1BE7E',
  goldDark: '#CFA35C',
  goldInk: '#121318',
  goldGradient: 'linear-gradient(135deg, #F0D6A3 0%, #CFA35C 100%)',
  goldTint: '#1E2230',
  goldBorder: 'rgba(240, 214, 163, 0.48)',
  sage: '#7EBF9D',
  sageTint: 'rgba(126, 191, 157, 0.14)',
  coral: '#E07A7A',
  coralTint: 'rgba(224, 122, 122, 0.14)',
  blue: '#86B0F7',
  blueTint: 'rgba(134, 176, 247, 0.14)',
  scrim: 'rgba(7, 8, 12, 0.84)',
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    serif: 'Georgia',
    mono: 'Menlo',
  },
  default: {
    sans: 'sans-serif',
    serif: 'serif',
    mono: 'monospace',
  },
});

/** Theme Zone A: Midnight Festival (Home spotlight & kinetic premiere feel) */
export const FestivalPalette = {
  canvas: '#091114',
  surface: '#0E191E',
  card: '#112026',
  cardElevated: '#172A32',
  border: 'rgba(220, 238, 234, 0.10)',
  lime: '#C9F26B',
  limeTint: 'rgba(201, 242, 107, 0.14)',
  limeBorder: 'rgba(201, 242, 107, 0.44)',
  limeInk: '#091114',
  peach: '#F4A071',
  bronzeGlow: 'rgba(224, 178, 102, 0.16)',
} as const;

/** Theme Zone B: Criterion Art Gallery (Discover & Detail editorial curation) */
export const GalleryPalette = {
  canvas: '#101012',
  surface: '#161619',
  card: '#18181C',
  cardElevated: '#222227',
  border: 'rgba(245, 242, 235, 0.11)',
  borderStrong: 'rgba(245, 242, 235, 0.22)',
  ivory: '#F5F2EB',
  stone: '#A39F95',
  muted: '#736F67',
  highlight: 'rgba(245, 242, 235, 0.08)',
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const MaxContentWidth = 800;

export const Colors = {
  light: {
    text: Palette.textPrimary,
    textSecondary: Palette.textSecondary,
    background: Palette.canvas,
    backgroundElement: Palette.card,
    backgroundSelected: Palette.cardElevated,
  },
  dark: {
    text: Palette.textPrimary,
    textSecondary: Palette.textSecondary,
    background: Palette.canvas,
    backgroundElement: Palette.card,
    backgroundSelected: Palette.cardElevated,
  },
} as const;

export type ThemeColor = keyof typeof Colors.dark;

export const DISCOVER_GENRES = [
  'All',
  'Science Fiction',
  'Drama',
  'Thriller',
  'Animation',
  'Action',
  'Romance',
  'Crime',
  'Comedy',
  'Adventure',
  'Mystery',
  'Horror',
  'Fantasy',
] as const;

export type DiscoverGenre = (typeof DISCOVER_GENRES)[number];

export interface CuratedMood {
  genre: DiscoverGenre;
  label: string;
  icon: 'explore' | 'star' | 'favorite' | 'lock' | 'play' | 'repeat' | 'bookmark' | 'person' | 'list';
}

export const CURATED_MOODS: CuratedMood[] = [
  { genre: 'All', label: 'All Cinema', icon: 'explore' },
  { genre: 'Science Fiction', label: 'Mind-Benders', icon: 'star' },
  { genre: 'Crime', label: 'Late Night Noir', icon: 'lock' },
  { genre: 'Thriller', label: 'Edge of Seat', icon: 'play' },
  { genre: 'Drama', label: 'Prestige Drama', icon: 'list' },
  { genre: 'Action', label: 'Pulse & Fury', icon: 'repeat' },
  { genre: 'Romance', label: 'Heart & Soul', icon: 'favorite' },
  { genre: 'Animation', label: 'Pure Wonder', icon: 'star' },
  { genre: 'Comedy', label: 'Bright Picks', icon: 'person' },
  { genre: 'Adventure', label: 'Grand Horizons', icon: 'explore' },
  { genre: 'Mystery', label: 'Dark Corners', icon: 'bookmark' },
  { genre: 'Horror', label: 'After Midnight', icon: 'lock' },
  { genre: 'Fantasy', label: 'Myth & Magic', icon: 'star' },
];

/** Extra bottom padding so scrolled lists clear the floating pill navigation bar */
export const FLOATING_BAR_CLEARANCE = 94;
