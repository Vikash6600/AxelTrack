import { type TextStyle } from 'react-native';

export type Scheme = 'dark' | 'light';

export interface Palette {
  bg: string;
  surface: string;
  surfaceMuted: string;
  line: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentStrong: string;
  heroStart: string;
  heroEnd: string;
  onHero: string;
  present: string;
  presentSoft: string;
  half: string;
  halfSoft: string;
  absent: string;
  absentSoft: string;
  danger: string;
  dangerSoft: string;
  warningInk: string;
  shadow: string;
  tabBar: string;
  tabBarEdge: string;
  glassFill: string;
  glassEdge: string;
  glassShine: string;
  bayBg: string;
  bayGrid: string;
}

// Glacier Cyan (Light) + Obsidian Cyan (Dark) paired palette.
export const darkColors: Palette = {
  bg: '#0B151E',
  surface: '#182734',
  surfaceMuted: '#1E2937',
  line: 'rgba(255,255,255,0.09)',
  ink: '#ECF7FA',
  inkMuted: '#A5BFCB',
  inkFaint: '#64748B',
  accent: '#ACEFFF',
  onAccent: '#09131D',
  accentSoft: 'rgba(56,189,248,0.16)',
  accentStrong: '#89E9FF',
  heroStart: '#132238',
  heroEnd: '#0C4A6E',
  onHero: '#F8FAFC',
  present: '#10B981',
  presentSoft: '#0E2E24',
  half: '#F59E0B',
  halfSoft: '#2E220D',
  absent: '#FB7185',
  absentSoft: '#35161F',
  danger: '#FB7185',
  dangerSoft: '#35161F',
  warningInk: '#FBBF24',
  shadow: '#000000',
  tabBar: 'rgba(20,27,36,0.92)',
  tabBarEdge: 'rgba(255,255,255,0.12)',
  glassFill: 'rgba(56,189,248,0.18)',
  glassEdge: 'rgba(125,211,252,0.25)',
  glassShine: 'rgba(255,255,255,0.14)',
  bayBg: '#0E151D',
  bayGrid: 'rgba(56,189,248,0.11)',
};

export const lightColors: Palette = {
  bg: '#E4EDF2',
  surface: '#FFFFFF',
  surfaceMuted: '#E6F1F7',
  line: 'rgba(12,74,110,0.09)',
  ink: '#102D39',
  inkMuted: '#435E6C',
  inkFaint: '#8FA3B0',
  accent: '#113C4B',
  onAccent: '#FFFFFF',
  accentSoft: 'rgba(14,165,233,0.12)',
  accentStrong: '#065872',
  heroStart: '#0D2231',
  heroEnd: '#113C4B',
  onHero: '#F8FAFC',
  present: '#10B981',
  presentSoft: '#E3F7F0',
  half: '#D97706',
  halfSoft: '#FEF3C7',
  absent: '#E11D48',
  absentSoft: '#FFE4E6',
  danger: '#E11D48',
  dangerSoft: '#FFE4E6',
  warningInk: '#92400E',
  shadow: '#0C4A6E',
  tabBar: 'rgba(255,255,255,0.92)',
  tabBarEdge: 'rgba(14,116,144,0.12)',
  glassFill: 'rgba(14,165,233,0.13)',
  glassEdge: 'rgba(255,255,255,0.96)',
  glassShine: 'rgba(255,255,255,0.88)',
  bayBg: '#EDF5FA',
  bayGrid: 'rgba(2,132,199,0.09)',
};

export const fonts = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export function makeType(c: Palette) {
  return {
    display: {
      fontFamily: fonts.bold,
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: -0.5,
      color: c.ink,
    } satisfies TextStyle,
    hero: {
      fontFamily: fonts.semibold,
      fontSize: 32,
      lineHeight: 38,
      letterSpacing: -0.8,
      fontVariant: ['tabular-nums'],
      color: c.ink,
    } satisfies TextStyle,
    title: {
      fontFamily: fonts.semibold,
      fontSize: 19,
      lineHeight: 24,
      letterSpacing: -0.3,
      color: c.ink,
    } satisfies TextStyle,
    subtitle: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      lineHeight: 20,
      color: c.ink,
    } satisfies TextStyle,
    body: {
      fontFamily: fonts.regular,
      fontSize: 14,
      lineHeight: 20,
      color: c.ink,
    } satisfies TextStyle,
    bodyMuted: {
      fontFamily: fonts.regular,
      fontSize: 13,
      lineHeight: 18,
      color: c.inkMuted,
    } satisfies TextStyle,
    label: {
      fontFamily: fonts.semibold,
      fontSize: 12,
      lineHeight: 16,
      color: c.inkMuted,
    } satisfies TextStyle,
    caption: {
      fontFamily: fonts.medium,
      fontSize: 11,
      lineHeight: 15,
      color: c.inkMuted,
    } satisfies TextStyle,
    number: {
      fontFamily: fonts.semibold,
      fontSize: 14,
      lineHeight: 18,
      fontVariant: ['tabular-nums'],
      color: c.ink,
    } satisfies TextStyle,
  };
}

export type AppType = ReturnType<typeof makeType>;
