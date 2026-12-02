import type { TextStyle, ViewStyle } from 'react-native';
import type { FontId, Profile } from './profile';
import { THEME_MAP } from './themes';

/**
 * Maps a reading profile to:
 *  - CSS custom properties (--r-*) applied to <html> on web, so web styles and
 *    any plain CSS can share one source of truth, and
 *  - React Native style objects, which is what actually renders on every platform.
 */

export const FONT_FAMILIES: Record<FontId, { regular?: string; bold?: string }> = {
  lexend: { regular: 'Lexend_400Regular', bold: 'Lexend_600SemiBold' },
  atkinson: {
    regular: 'AtkinsonHyperlegible_400Regular',
    bold: 'AtkinsonHyperlegible_700Bold',
  },
  literata: { regular: 'Literata_400Regular', bold: 'Literata_600SemiBold' },
  system: {},
};

/** Rough average glyph width as a fraction of font size, used to turn `ch` into px. */
const CH_RATIO: Record<FontId, number> = {
  lexend: 0.6,
  atkinson: 0.56,
  literata: 0.55,
  system: 0.54,
};

export function profileToCssVars(p: Profile): Record<string, string> {
  const theme = THEME_MAP[p.theme];
  return {
    '--r-font': FONT_FAMILIES[p.font].regular ?? 'system-ui, sans-serif',
    '--r-size': `${p.size}px`,
    '--r-letter-spacing': `${p.letterSpacing}em`,
    '--r-word-spacing': `${p.wordSpacing}em`,
    '--r-line-height': String(p.lineHeight),
    '--r-width': `${p.width}ch`,
    '--r-bg': theme.bg,
    '--r-ink': theme.ink,
    '--r-muted': theme.muted,
  };
}

export type Platform = 'web' | 'ios' | 'android' | string;

export function readingTextStyle(p: Profile, platform: Platform, heading?: 1 | 2 | 3): TextStyle {
  const theme = THEME_MAP[p.theme];
  const scale = heading === 1 ? 1.45 : heading === 2 ? 1.25 : heading === 3 ? 1.1 : 1;
  const size = Math.round(p.size * scale);
  const family = heading ? FONT_FAMILIES[p.font].bold : FONT_FAMILIES[p.font].regular;
  const style: { -readonly [K in keyof TextStyle]: TextStyle[K] } & { wordSpacing?: string } = {
    fontSize: size,
    lineHeight: Math.round(size * (heading ? Math.min(p.lineHeight, 1.5) : p.lineHeight)),
    letterSpacing: Number((size * p.letterSpacing).toFixed(2)),
    color: theme.ink,
    textAlign: 'left',
  };
  if (family) style.fontFamily = family;
  else if (heading) style.fontWeight = '700';
  // Web supports word-spacing directly; native uses padded separators (see wordSeparator).
  if (platform === 'web') style.wordSpacing = `${p.wordSpacing}em`;
  return style as TextStyle;
}

export function readingColumnStyle(p: Profile): ViewStyle {
  return {
    width: '100%',
    maxWidth: Math.round(p.width * p.size * CH_RATIO[p.font]),
    alignSelf: 'center',
  };
}

/**
 * React Native has no word-spacing style. On native we approximate it by
 * adding hair spaces (U+200A, roughly 0.1em in the bundled fonts) after each
 * normal space. On web we use real CSS word-spacing and a plain space.
 */
export function wordSeparator(p: Profile, platform: Platform): string {
  if (platform === 'web') return ' ';
  const extra = Math.max(0, Math.round(p.wordSpacing / 0.1));
  return ' ' + ' '.repeat(extra);
}

/** Apply the CSS variables to <html> on web. No-op elsewhere. */
export function applyCssVars(p: Profile): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const [k, v] of Object.entries(profileToCssVars(p))) root.style.setProperty(k, v);
  root.style.backgroundColor = THEME_MAP[p.theme].bg;
}
