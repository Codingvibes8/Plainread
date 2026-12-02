import Slider from '@react-native-community/slider';
import { Pressable, Text, View } from 'react-native';
import {
  FONTS,
  FONT_LABELS,
  LIMITS,
  clampField,
  formatValue,
  type NumericField,
  type Profile,
} from '@/lib/profile';
import { FONT_FAMILIES } from '@/lib/profile-to-style';
import { THEME_LIST } from '@/lib/themes';
import { H2, T } from './ui';

type Props = { profile: Profile; onChange: (patch: Partial<Profile>) => void; headingLevel?: 2 | 3 };

const SLIDERS: { key: NumericField; label: string; hint: string }[] = [
  { key: 'size', label: 'Text size', hint: 'How big the letters are' },
  { key: 'letterSpacing', label: 'Letter spacing', hint: 'Space between letters' },
  { key: 'wordSpacing', label: 'Word spacing', hint: 'Space between words' },
  { key: 'lineHeight', label: 'Line spacing', hint: 'Space between lines' },
  { key: 'width', label: 'Line length', hint: 'Most characters on one line' },
  { key: 'ttsRate', label: 'Reading voice speed', hint: 'How fast Listen reads aloud' },
];

/** Full settings editor. Every control has a visible text label and a visible current value. */
export function SettingsEditor({ profile, onChange }: Props) {
  return (
    <View>
      <H2>Font</H2>
      <View role="radiogroup" aria-label="Font" className="flex-row flex-wrap gap-2">
        {FONTS.map((f) => {
          const checked = profile.font === f;
          const family = FONT_FAMILIES[f].regular;
          return (
            <Pressable
              key={f}
              role="radio"
              aria-checked={checked}
              accessibilityState={{ checked }}
              onPress={() => onChange({ font: f })}
              className={`min-h-target justify-center rounded-lg border-2 px-4 py-2 ${checked ? 'border-accent bg-card' : 'border-line bg-card'}`}
            >
              <Text style={family ? { fontFamily: family } : undefined} className="text-ink text-lg">
                {checked ? '✓ ' : ''}
                {FONT_LABELS[f]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <H2>Spacing and size</H2>
      {SLIDERS.map(({ key, label, hint }) => (
        <SliderRow key={key} field={key} label={label} hint={hint} value={profile[key]} onChange={(v) => onChange({ [key]: v })} />
      ))}

      <H2>Background</H2>
      <View role="radiogroup" aria-label="Background colour" className="flex-row flex-wrap gap-3">
        {THEME_LIST.map((t) => {
          const checked = profile.theme === t.id;
          return (
            <Pressable
              key={t.id}
              role="radio"
              aria-checked={checked}
              aria-label={t.label}
              accessibilityState={{ checked }}
              onPress={() => onChange({ theme: t.id })}
              className={`items-center rounded-lg border-2 p-1 ${checked ? 'border-accent' : 'border-transparent'}`}
            >
              <View
                style={{ backgroundColor: t.bg, borderColor: '#8A96A3' }}
                className="h-14 w-20 items-center justify-center rounded-md border"
              >
                <Text style={{ color: t.ink }} className="font-ui text-lg">
                  Aa
                </Text>
              </View>
              <T className="mt-1 text-sm">
                {checked ? '✓ ' : ''}
                {t.label}
              </T>
            </Pressable>
          );
        })}
      </View>

      <H2>Reading ruler</H2>
      <Pressable
        role="switch"
        aria-checked={profile.ruler}
        accessibilityState={{ checked: profile.ruler }}
        onPress={() => onChange({ ruler: !profile.ruler })}
        className="min-h-target flex-row items-center gap-3"
      >
        <View className={`h-7 w-12 justify-center rounded-full px-1 ${profile.ruler ? 'bg-accent' : 'bg-line'}`}>
          <View className={`h-5 w-5 rounded-full bg-card ${profile.ruler ? 'self-end' : 'self-start'}`} />
        </View>
        <T>Show a reading ruler: {profile.ruler ? 'on' : 'off'}</T>
      </Pressable>
    </View>
  );
}

function SliderRow({
  field,
  label,
  hint,
  value,
  onChange,
}: {
  field: NumericField;
  label: string;
  hint: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const { min, max, step } = LIMITS[field];
  const shown = formatValue(field, value);
  const nudge = (dir: 1 | -1) => onChange(clampField(field, value + dir * step));
  return (
    <View className="mb-4">
      <View className="flex-row items-baseline justify-between">
        <T className="font-ui-medium">{label}</T>
        <T className="text-muted" aria-live="polite">
          {shown}
        </T>
      </View>
      <T className="text-sm text-muted">{hint}</T>
      <View className="flex-row items-center gap-2">
        <StepButton label="−" a11y={`Decrease ${label.toLowerCase()}`} onPress={() => nudge(-1)} disabled={value <= min} />
        <Slider
          style={{ flex: 1, height: 44 }}
          minimumValue={min}
          maximumValue={max}
          step={step}
          value={value}
          onValueChange={(v) => onChange(clampField(field, v))}
          minimumTrackTintColor="#136F63"
          maximumTrackTintColor="#8A96A3"
          thumbTintColor="#136F63"
          accessibilityLabel={label}
          accessibilityValue={{ min, max, now: value, text: shown }}
        />
        <StepButton label="+" a11y={`Increase ${label.toLowerCase()}`} onPress={() => nudge(1)} disabled={value >= max} />
      </View>
    </View>
  );
}

function StepButton({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      role="button"
      aria-label={a11y}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`h-11 w-11 items-center justify-center rounded-lg border-2 border-line bg-card ${disabled ? 'opacity-40' : ''}`}
    >
      <Text className="font-ui-bold text-xl text-ink">{label}</Text>
    </Pressable>
  );
}
