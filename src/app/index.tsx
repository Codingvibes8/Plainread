import { View } from 'react-native';
import { Card, H1, H2, LinkButton, Screen, T } from '@/components/ui';
import { SITE } from '@/lib/site-constants';

export default function Home() {
  return (
    <Screen>
      <H1>Read in a way that suits you</H1>
      <T className="text-lg leading-8 mb-6">{SITE.tagline}</T>

      <View className="gap-4">
        <Card>
          <H2 className="mt-0">1. Find your settings</H2>
          <T className="mb-3">Compare two short samples at a time and pick the one that is easier. It takes about two minutes.</T>
          <LinkButton href="/calibrate" label="Find my settings" variant="primary" />
        </Card>
        <Card>
          <H2 className="mt-0">2. Bring your own text</H2>
          <T className="mb-3">Paste text, open a web page, or upload a .txt or .docx file.</T>
          <LinkButton href="/import" label="Import text" />
        </Card>
        <Card>
          <H2 className="mt-0">3. Make it simpler, if you want</H2>
          <T>AI can rewrite text with shorter sentences, plainer words, or a short summary. The original is always one tap away.</T>
        </Card>
      </View>

      <View className="mt-8 flex-row flex-wrap gap-3">
        <LinkButton href="/settings" label="Settings" />
        <LinkButton href="/privacy" label="Privacy" />
        <LinkButton href="/account" label="Account" />
      </View>
      <T className="mt-8 text-sm text-muted">Plainread is a reading aid. It is not a medical tool.</T>
    </Screen>
  );
}
