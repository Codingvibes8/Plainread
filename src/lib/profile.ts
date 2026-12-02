import { z } from 'zod';

/**
 * Reading profile: display preferences only. Nothing here is health data, and
 * nothing here should ever describe the reader — only how text looks to them.
 */

export const FONTS = ['lexend', 'atkinson', 'literata', 'system'] as const;
export const THEMES = ['plain', 'paper', 'mist', 'mint', 'peach', 'dusk'] as const;

export type FontId = (typeof FONTS)[number];
export type ThemeId = (typeof THEMES)[number];

export const LIMITS = {
  size: { min: 16, max: 30, step: 1, unit: 'px' },
  letterSpacing: { min: 0, max: 0.2, step: 0.01, unit: 'em' },
  wordSpacing: { min: 0, max: 0.6, step: 0.02, unit: 'em' },
  lineHeight: { min: 1.3, max: 2.4, step: 0.05, unit: '' },
  width: { min: 40, max: 90, step: 1, unit: 'ch' },
  ttsRate: { min: 0.6, max: 1.6, step: 0.05, unit: '×' },
} as const;

export type NumericField = keyof typeof LIMITS;

const num = (k: NumericField) => z.number().finite().min(LIMITS[k].min).max(LIMITS[k].max);

export const fieldSchemas = {
  font: z.enum(FONTS),
  size: num('size'),
  letterSpacing: num('letterSpacing'),
  wordSpacing: num('wordSpacing'),
  lineHeight: num('lineHeight'),
  width: num('width'),
  theme: z.enum(THEMES),
  ruler: z.boolean(),
  ttsRate: num('ttsRate'),
};

export const ProfileSchema = z.object(fieldSchemas);
export type Profile = z.infer<typeof ProfileSchema>;

export const DEFAULT_PROFILE: Profile = Object.freeze({
  font: 'lexend',
  size: 19,
  letterSpacing: 0.03,
  wordSpacing: 0.12,
  lineHeight: 1.7,
  width: 65,
  theme: 'plain',
  ruler: false,
  ttsRate: 1,
});

/**
 * Parse an untrusted stored value (JSON string or object) into a valid profile.
 * Invalid or missing fields fall back to defaults one by one, so a single bad
 * field never throws away the rest of someone's settings.
 */
export function parseProfile(raw: unknown): Profile {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return { ...DEFAULT_PROFILE };
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...DEFAULT_PROFILE };

  const input = value as Record<string, unknown>;
  const out: Record<string, unknown> = { ...DEFAULT_PROFILE };
  for (const key of Object.keys(fieldSchemas) as (keyof Profile)[]) {
    const parsed = fieldSchemas[key].safeParse(input[key]);
    if (parsed.success) out[key] = parsed.data;
  }
  return ProfileSchema.parse(out);
}

/** Clamp and round a numeric value to its allowed range and step. */
export function clampField(key: NumericField, value: number): number {
  const { min, max, step } = LIMITS[key];
  if (!Number.isFinite(value)) return DEFAULT_PROFILE[key];
  const stepped = Math.round(value / step) * step;
  const decimals = (String(step).split('.')[1] ?? '').length;
  return Number(Math.min(max, Math.max(min, stepped)).toFixed(decimals));
}

export function updateProfile(profile: Profile, patch: Partial<Profile>): Profile {
  const next = { ...profile, ...patch };
  for (const key of Object.keys(LIMITS) as NumericField[]) {
    next[key] = clampField(key, next[key]);
  }
  return ProfileSchema.parse(next);
}

export function formatValue(key: NumericField, value: number): string {
  const { unit } = LIMITS[key];
  if (key === 'ttsRate') return `${value.toFixed(2)}${unit}`;
  if (key === 'lineHeight') return value.toFixed(2);
  if (unit === 'em') return `${value.toFixed(2)} em`;
  return `${value} ${unit}`;
}

export const FONT_LABELS: Record<FontId, string> = {
  lexend: 'Lexend',
  atkinson: 'Atkinson Hyperlegible',
  literata: 'Literata',
  system: 'Device font',
};
