import { View } from 'react-native';
import { useState } from 'react';
import { useProfile } from '@/client/profile-context';
import { ReadingParagraph, ReadingSurface } from '@/components/ReadingText';
import { SettingsEditor } from '@/components/SettingsEditor';
import { Button, H1, H2, Live, Screen, T } from '@/components/ui';
import { SAMPLE_TEXT } from '@/lib/calibration';

export default function Settings() {
  const { profile, update, reset } = useProfile();
  const [status, setStatus] = useState<string | null>(null);
  return (
    <Screen wide>
      <H1>Settings</H1>
      <T className="mb-4">Changes apply straight away and are saved on this device.</T>
      <H2 className="mt-0">Preview</H2>
      <ReadingSurface profile={profile} label="Preview of your reading settings">
        {SAMPLE_TEXT.map((p, i) => (
          <ReadingParagraph key={i} text={p} profile={profile} />
        ))}
      </ReadingSurface>
      <SettingsEditor
        profile={profile}
        onChange={(patch) => {
          setStatus(null);
          update(patch);
        }}
      />
      <View className="mt-8 flex-row gap-3">
        <Button
          label="Reset to default settings"
          onPress={() => {
            reset();
            setStatus('Settings are back to the defaults.');
          }}
        />
      </View>
      <Live message={status} />
    </Screen>
  );
}
