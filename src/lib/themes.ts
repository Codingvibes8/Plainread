import type { ThemeId } from './profile';

export type Theme = {
  id: ThemeId;
  label: string;
  bg: string;
  ink: string;
  muted: string;
  /** Background for the word being spoken. */
  highlight: string;
  /** Background for the paragraph being spoken. */
  paragraph: string;
  /** Dimming colour outside the reading ruler. */
  dim: string;
  /** Tint of the ruler band itself. */
  band: string;
  dark: boolean;
};

// No theme uses pure white (#FFFFFF) or pure black (#000000).
export const THEME_MAP: Record<ThemeId, Theme> = {
  plain: {
    id: 'plain',
    label: 'Plain',
    bg: '#F8F9FA',
    ink: '#1E2733',
    muted: '#4A5665',
    highlight: '#FBE38E',
    paragraph: '#ECEFF3',
    dim: 'rgba(30, 39, 51, 0.32)',
    band: 'rgba(19, 111, 99, 0.08)',
    dark: false,
  },
  paper: {
    id: 'paper',
    label: 'Paper',
    bg: '#F6EFDD',
    ink: '#2B2620',
    muted: '#5A5145',
    highlight: '#F2CF7A',
    paragraph: '#ECE3CD',
    dim: 'rgba(43, 38, 32, 0.32)',
    band: 'rgba(120, 90, 30, 0.08)',
    dark: false,
  },
  mist: {
    id: 'mist',
    label: 'Mist',
    bg: '#E4ECF2',
    ink: '#1F2B36',
    muted: '#475766',
    highlight: '#F7DE8A',
    paragraph: '#D5E0E9',
    dim: 'rgba(31, 43, 54, 0.32)',
    band: 'rgba(31, 80, 120, 0.08)',
    dark: false,
  },
  mint: {
    id: 'mint',
    label: 'Mint',
    bg: '#E2F0E6',
    ink: '#1D2E25',
    muted: '#44594C',
    highlight: '#F5DC85',
    paragraph: '#D1E5D7',
    dim: 'rgba(29, 46, 37, 0.32)',
    band: 'rgba(19, 111, 99, 0.08)',
    dark: false,
  },
  peach: {
    id: 'peach',
    label: 'Peach',
    bg: '#FAE7D8',
    ink: '#33241B',
    muted: '#63493A',
    highlight: '#F3D27A',
    paragraph: '#F0D8C5',
    dim: 'rgba(51, 36, 27, 0.32)',
    band: 'rgba(140, 70, 30, 0.08)',
    dark: false,
  },
  dusk: {
    id: 'dusk',
    label: 'Dusk',
    bg: '#20262E',
    ink: '#E8E4D8',
    muted: '#B9B4A6',
    highlight: '#6B5A1E',
    paragraph: '#2C333D',
    dim: 'rgba(10, 12, 16, 0.5)',
    band: 'rgba(232, 228, 216, 0.06)',
    dark: true,
  },
};

export const THEME_LIST: Theme[] = Object.values(THEME_MAP);

/** WCAG relative-luminance contrast ratio between two #RRGGBB colours. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = hex.replace('#', '');
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const c = parseInt(n.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
