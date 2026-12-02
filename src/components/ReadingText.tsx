import { Platform, Text, View } from 'react-native';
import type { Profile } from '@/lib/profile';
import { readingColumnStyle, readingTextStyle, wordSeparator } from '@/lib/profile-to-style';
import { THEME_MAP } from '@/lib/themes';

/** One paragraph of reading text, styled from a profile. Optionally highlights one word. */
export function ReadingParagraph({
  text,
  profile,
  heading,
  bullet,
  highlightWord,
  active,
}: {
  text: string;
  profile: Profile;
  heading?: 1 | 2 | 3;
  bullet?: string;
  highlightWord?: number | null;
  active?: boolean;
}) {
  const theme = THEME_MAP[profile.theme];
  const style = readingTextStyle(profile, Platform.OS, heading);
  const sep = wordSeparator(profile, Platform.OS);
  const words = text.split(/\s+/).filter(Boolean);
  const needsSplit = highlightWord != null || sep !== ' ';

  return (
    <View
      style={{
        flexDirection: 'row',
        marginBottom: Math.round(profile.size * (heading ? 0.6 : 0.9)),
        marginTop: heading ? Math.round(profile.size * 0.8) : 0,
        backgroundColor: active ? theme.paragraph : 'transparent',
        borderRadius: 6,
        paddingHorizontal: active ? 6 : 0,
        marginHorizontal: active ? -6 : 0,
      }}
    >
      {bullet ? <Text style={[style, { width: profile.size * 1.4 }]}>{bullet}</Text> : null}
      <Text
        style={[style, { flexShrink: 1 }]}
        {...(heading ? { role: 'heading' as const, 'aria-level': heading + 1 } : {})}
      >
        {needsSplit
          ? words.map((w, i) => (
              <Text key={i} style={i === highlightWord ? { backgroundColor: theme.highlight } : undefined}>
                {w}
                {i < words.length - 1 ? sep : ''}
              </Text>
            ))
          : text}
      </Text>
    </View>
  );
}

/** A themed reading column, used for samples and the reader. */
export function ReadingSurface({ profile, children, label }: { profile: Profile; children: React.ReactNode; label?: string }) {
  const theme = THEME_MAP[profile.theme];
  return (
    <View
      aria-label={label}
      style={{ backgroundColor: theme.bg, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 20 }}
    >
      <View style={readingColumnStyle(profile)}>{children}</View>
    </View>
  );
}
