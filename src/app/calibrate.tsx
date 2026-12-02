import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text, View, useWindowDimensions } from 'react-native';
import { useProfile } from '@/client/profile-context';
import { ReadingParagraph, ReadingSurface } from '@/components/ReadingText';
import { SettingsEditor } from '@/components/SettingsEditor';
import { Button, H1, H2, Live, Screen, T, focusTarget } from '@/components/ui';
import {
  ROUNDS,
  SAMPLE_TEXT,
  choose,
  currentOptions,
  initCalibration,
  randomOrder,
  skipRest,
  type CalibrationState,
  type Choice,
} from '@/lib/calibration';
import { updateProfile, type Profile } from '@/lib/profile';

/**
 * Calibration runs client-side only (the root layout renders nothing on the
 * server), so the random left/right order is chosen once here and can never
 * cause a hydration mismatch.
 */
export default function Calibrate() {
  const { profile, replace, flush } = useProfile();
  const [state, setState] = useState<CalibrationState>(() => initCalibration(randomOrder(), profile));
  const [draft, setDraft] = useState<Profile | null>(null);
  const { width } = useWindowDimensions();
  const sideBySide = width >= 820;
  const headingRef = useRef<React.ComponentRef<typeof Text>>(null);

  // Move focus to the round heading after each choice, for keyboard and screen reader users.
  useEffect(() => {
    if (Platform.OS === 'web' && state.round > 0) {
      (headingRef.current as unknown as HTMLElement | null)?.focus?.();
    }
  }, [state.round, state.done]);

  const pick = (c: Choice) => setState((s) => choose(s, c));

  if (state.done) {
    const current = draft ?? state.profile;
    return (
      <Screen wide>
        <Text ref={headingRef} {...focusTarget} role="heading" aria-level={1} className="font-ui-bold text-ink text-3xl leading-10 mb-3">
          Fine-tune your settings
        </Text>
        <T className="mb-4">This is what you picked. Change anything you like, then save.</T>
        <ReadingSurface profile={current} label="Preview of your chosen settings">
          {SAMPLE_TEXT.map((p, i) => (
            <ReadingParagraph key={i} text={p} profile={current} />
          ))}
        </ReadingSurface>
        <SettingsEditor profile={current} onChange={(patch) => setDraft(updateProfile(current, patch))} />
        <View className="mt-8 flex-row flex-wrap gap-3">
          <Button
            label="Save and start reading"
            variant="primary"
            onPress={async () => {
              replace(current);
              await flush();
              router.push('/import');
            }}
          />
          <Button
            label="Start again"
            onPress={() => {
              setDraft(null);
              setState(initCalibration(randomOrder(), profile));
            }}
          />
        </View>
      </Screen>
    );
  }

  const round = ROUNDS[state.round]!;
  const options = currentOptions(state);

  return (
    <Screen wide>
      <H1>Find your settings</H1>
      <Live message={`Round ${state.round + 1} of ${ROUNDS.length}: ${round.title}`} />
      <Text ref={headingRef} {...focusTarget} role="heading" aria-level={2} className="font-ui-bold text-ink text-xl leading-8 mb-1">
        {round.question}
      </Text>
      <T className="mb-4 text-muted">Read both, then choose. There is no right answer.</T>

      <View className={sideBySide ? 'flex-row gap-4' : 'gap-6'}>
        {options.map((opt, i) => (
          <View key={`${state.round}-${i}`} className={sideBySide ? 'flex-1' : ''}>
            <H2 className="mt-0">Option {i + 1}</H2>
            <ReadingSurface profile={opt} label={`Option ${i + 1} sample`}>
              {SAMPLE_TEXT.map((p, j) => (
                <ReadingParagraph key={j} text={p} profile={opt} />
              ))}
            </ReadingSurface>
            <Button className="mt-3" variant="primary" label={`Option ${i + 1} is easier`} onPress={() => pick(i as 0 | 1)} />
          </View>
        ))}
      </View>

      <View className="mt-6 flex-row flex-wrap gap-3">
        <Button label="About the same" onPress={() => pick('same')} />
        <Button label="Skip the rest" variant="quiet" onPress={() => setState((s) => skipRest(s))} />
      </View>
    </Screen>
  );
}
