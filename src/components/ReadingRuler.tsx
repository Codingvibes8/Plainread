import { useEffect, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import type { Profile } from '@/lib/profile';
import { THEME_MAP } from '@/lib/themes';

/**
 * A translucent band that follows the pointer on desktop and sits at 40% of the
 * screen height on touch screens. Everything outside the band is dimmed.
 * The overlay never takes pointer or keyboard input.
 */
export function ReadingRuler({ profile }: { profile: Profile }) {
  const { height } = useWindowDimensions();
  const theme = THEME_MAP[profile.theme];
  const band = Math.round(profile.size * profile.lineHeight * 1.6);
  const pinned = Math.round(height * 0.4);
  const [y, setY] = useState(pinned);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      setY(pinned);
      return;
    }
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    if (coarse) {
      setY(pinned);
      return;
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') setY(e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [pinned]);

  const top = Math.max(0, y - band / 2);
  return (
    <View
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[{ left: 0, right: 0, top: 0, bottom: 0, zIndex: 50 }, Platform.OS === 'web' ? ({ position: 'fixed' } as object) : { position: 'absolute' }]}
    >
      <View style={{ height: top, backgroundColor: theme.dim }} />
      <View style={{ height: band, backgroundColor: theme.band, borderTopWidth: 2, borderBottomWidth: 2, borderColor: '#136F63' }} />
      <View style={{ flex: 1, backgroundColor: theme.dim }} />
    </View>
  );
}
