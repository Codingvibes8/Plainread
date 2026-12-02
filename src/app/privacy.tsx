import { H1, H2, Screen, T } from '@/components/ui';

export default function Privacy() {
  return (
    <Screen>
      <H1>Privacy</H1>
      <T className="mb-3">Plainread keeps as little as it can.</T>
      <H2>What we store</H2>
      <T className="mb-2">• Your display settings, such as font, size and colours. These stay on this device.</T>
      <T className="mb-2">• The text you import, so you can read it. It is linked to a random id for this device, not to your name.</T>
      <T className="mb-2">• Simplified versions of that text, so you do not have to wait for them twice.</T>
      <H2>What we never ask for</H2>
      <T className="mb-2">We never ask about a diagnosis or your health, and we do not track how you read.</T>
      <H2>AI simplification</H2>
      <T className="mb-2">
        When you choose Lighter, Simpler or Summary, the text of that article is sent to Anthropic, the company that makes the
        Claude AI model, so it can rewrite it. Nothing is sent until you choose one of those options.
      </T>
      <H2>Web pages</H2>
      <T>When you import a web page, our server fetches that one page for you and keeps only its main text.</T>
    </Screen>
  );
}
