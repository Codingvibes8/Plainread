import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, clampField, parseProfile, updateProfile } from '../src/lib/profile';
import { THEME_LIST, contrastRatio } from '../src/lib/themes';
import { profileToCssVars, wordSeparator, readingTextStyle } from '../src/lib/profile-to-style';

describe('profile', () => {
  it('has the specified defaults', () => {
    expect(DEFAULT_PROFILE).toMatchObject({ font: 'lexend', size: 19, letterSpacing: 0.03, wordSpacing: 0.12, lineHeight: 1.7, width: 65, theme: 'plain' });
  });
  it('falls back field by field on bad input', () => {
    const p = parseProfile(JSON.stringify({ font: 'comic', size: 24, theme: 'dusk', lineHeight: 9 }));
    expect(p.font).toBe('lexend');
    expect(p.size).toBe(24);
    expect(p.theme).toBe('dusk');
    expect(p.lineHeight).toBe(1.7);
  });
  it('handles garbage', () => {
    expect(parseProfile('not json')).toEqual(DEFAULT_PROFILE);
    expect(parseProfile(null)).toEqual(DEFAULT_PROFILE);
    expect(parseProfile([1, 2])).toEqual(DEFAULT_PROFILE);
  });
  it('clamps to ranges', () => {
    expect(clampField('size', 99)).toBe(30);
    expect(clampField('letterSpacing', -1)).toBe(0);
    expect(updateProfile(DEFAULT_PROFILE, { width: 10 }).width).toBe(40);
  });
});

describe('themes', () => {
  it('avoids pure white and black', () => {
    for (const t of THEME_LIST) {
      for (const c of [t.bg, t.ink]) expect(['#FFFFFF', '#000000']).not.toContain(c.toUpperCase());
    }
  });
  it('meets AAA contrast for body text', () => {
    for (const t of THEME_LIST) expect(contrastRatio(t.ink, t.bg)).toBeGreaterThanOrEqual(7);
  });
  it('keeps the UI accent at AA on the surface', () => {
    expect(contrastRatio('#136F63', '#EEF1F4')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('profile-to-style', () => {
  it('emits --r-* variables', () => {
    const v = profileToCssVars(DEFAULT_PROFILE);
    expect(v['--r-size']).toBe('19px');
    expect(v['--r-width']).toBe('65ch');
  });
  it('left-aligns and converts em letter spacing to px', () => {
    const s = readingTextStyle(DEFAULT_PROFILE, 'ios');
    expect(s.textAlign).toBe('left');
    expect(s.letterSpacing).toBeCloseTo(0.57);
  });
  it('pads word separators on native only', () => {
    expect(wordSeparator(DEFAULT_PROFILE, 'web')).toBe(' ');
    expect(wordSeparator({ ...DEFAULT_PROFILE, wordSpacing: 0.3 }, 'ios')).toBe('    ');
  });
});
