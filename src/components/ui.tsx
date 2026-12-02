import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View, type PressableProps, type TextProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Interface text: Lexend, sentence case, left aligned. */
export function T({ className = '', ...props }: TextProps & { className?: string }) {
  return <Text className={`font-ui text-ink text-base leading-6 ${className}`} {...props} />;
}

export function H1({ children }: { children: ReactNode }) {
  return (
    <Text role="heading" aria-level={1} className="font-ui-bold text-ink text-3xl leading-10 mb-3">
      {children}
    </Text>
  );
}

export function H2({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <Text
      role="heading"
      aria-level={2}
      className={`font-ui-bold text-ink text-xl leading-8 mb-2 ${/\bmt-/.test(className) ? '' : 'mt-6'} ${className}`}
    >
      {children}
    </Text>
  );
}

/** Lets a heading receive programmatic focus on web (tabIndex is web-only). */
export const focusTarget: object = Platform.OS === 'web' ? { tabIndex: -1 } : {};

function NavLink({ href, label, brand = false }: { href: Href; label: string; brand?: boolean }) {
  return (
    <Link href={href} asChild>
      <Pressable role="link" className="min-h-target min-w-target justify-center rounded-md px-3">
        <Text className={brand ? 'font-ui-bold text-lg text-accent' : 'font-ui-medium text-base text-ink'}>{label}</Text>
      </Pressable>
    </Link>
  );
}

const NAV: { href: Href; label: string }[] = [
  { href: '/import', label: 'Import' },
  { href: '/calibrate', label: 'Find my settings' },
  { href: '/settings', label: 'Settings' },
];

export function AppHeader() {
  return (
    <View role="banner" className="border-b border-line bg-card">
      <View className="w-full max-w-4xl self-center flex-row flex-wrap items-center gap-x-2 px-4 py-2">
        <NavLink href="/" label="Plainread" brand />
        <View role="navigation" aria-label="Main" className="flex-row flex-wrap gap-x-1">
          {NAV.map((n) => (
            <NavLink key={String(n.href)} href={n.href} label={n.label} />
          ))}
        </View>
      </View>
    </View>
  );
}

/** Page wrapper: header, then the main landmark that the skip link targets. */
export function Screen({ children, wide = false, scroll = true }: { children: ReactNode; wide?: boolean; scroll?: boolean }) {
  const body = (
    <View
      nativeID="main"
      role="main"
      {...focusTarget}
      className={`w-full ${wide ? 'max-w-5xl' : 'max-w-3xl'} self-center px-4 py-6`}
    >
      {children}
    </View>
  );
  return (
    <SafeAreaView edges={['top', 'left', 'right']} className="flex-1 bg-surface">
      <AppHeader />
      {scroll ? <ScrollView contentContainerClassName="pb-16">{body}</ScrollView> : body}
    </SafeAreaView>
  );
}

type ButtonProps = PressableProps & {
  label: string;
  variant?: 'primary' | 'secondary' | 'quiet';
  pressed?: boolean;
  className?: string;
};

export function Button({ label, variant = 'secondary', pressed, className = '', disabled, ...rest }: ButtonProps) {
  const base = 'min-h-target min-w-target items-center justify-center rounded-lg px-4 py-2 border-2';
  const look =
    variant === 'primary'
      ? 'bg-accent border-accent'
      : variant === 'quiet'
        ? 'bg-transparent border-transparent'
        : pressed
          ? 'bg-accent border-accent'
          : 'bg-card border-line';
  const text = variant === 'primary' || pressed ? 'text-accent-ink' : variant === 'quiet' ? 'text-accent' : 'text-ink';
  return (
    <Pressable
      role="button"
      accessibilityState={{ disabled: !!disabled, ...(pressed !== undefined ? { selected: pressed } : {}) }}
      {...(pressed !== undefined ? { 'aria-pressed': pressed } : {})}
      disabled={disabled}
      className={`${base} ${look} ${disabled ? 'opacity-50' : ''} ${className}`}
      {...rest}
    >
      <Text className={`font-ui-medium text-base ${text}`}>{label}</Text>
    </Pressable>
  );
}

export function LinkButton({ href, label, variant = 'secondary' }: { href: Href; label: string; variant?: 'primary' | 'secondary' }) {
  const primary = variant === 'primary';
  return (
    <Link href={href} asChild>
      <Pressable
        role="link"
        className={`min-h-target self-start items-center justify-center rounded-lg border-2 px-4 py-2 ${primary ? 'border-accent bg-accent' : 'border-line bg-card'}`}
      >
        <Text className={`font-ui-medium text-base ${primary ? 'text-accent-ink' : 'text-ink'}`}>{label}</Text>
      </Pressable>
    </Link>
  );
}

/** Polite live region for status and progress; assertive for errors. */
export function Live({ message, tone = 'status' }: { message: string | null | undefined; tone?: 'status' | 'error' }) {
  return (
    <View aria-live={tone === 'error' ? 'assertive' : 'polite'} accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}>
      {message ? (
        <Text
          role={tone === 'error' ? 'alert' : undefined}
          className={`font-ui text-base leading-6 my-2 ${tone === 'error' ? 'text-danger' : 'text-muted'}`}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-xl border border-line bg-card p-4 ${className}`}>{children}</View>;
}
