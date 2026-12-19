import { Platform } from 'react-native';

export const Palette = {
  canvas: '#0B0C10',
  surface: '#11141C',
  card: '#161922',
  cardElevated: '#1C202B',
  pillSurface: '#141720',
  border: 'rgba(244, 246, 250, 0.09)',
  borderStrong: 'rgba(244, 246, 250, 0.16)',
  textPrimary: '#F4F6FA',
  textSecondary: '#9AA5B8',
  textMuted: '#6E788C',
  iconDefault: '#D4DCE8',
  goldLight: '#F0D6A3',
  goldMid: '#E1BE7E',
  goldDark: '#CFA35C',
  goldInk: '#121318',
  goldGradient: 'linear-gradient(135deg, #F0D6A3 0%, #CFA35C 100%)',
  goldTint: '#1E2230',
  goldBorder: 'rgba(240, 214, 163, 0.52)',
  sage: '#7EBF9D',
  sageTint: 'rgba(126, 191, 157, 0.14)',
  coral: '#E07A7A',
  coralTint: 'rgba(224, 122, 122, 0.14)',
  blue: '#7CA6E8',
  blueTint: 'rgba(124, 166, 232, 0.14)',
  scrim: 'rgba(7, 8, 12, 0.84)',
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    mono: 'Menlo',
  },
  default: {
    sans: 'sans-serif',
    mono: 'monospace',
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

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

/** Extra bottom padding so scrolled lists clear the floating pill navigation bar */
export const FLOATING_BAR_CLEARANCE = 96;
