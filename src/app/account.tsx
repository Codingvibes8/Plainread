import { H1, LinkButton, Screen, T } from '@/components/ui';

export default function Account() {
  return (
    <Screen>
      <H1>Accounts are coming soon</H1>
      <T className="mb-3">You do not need an account to use Plainread. Your settings and imported text are linked to this device.</T>
      <T className="mb-6">Later, an account will let you use the same settings on more than one device.</T>
      <LinkButton href="/" label="Back to start" />
    </Screen>
  );
}
