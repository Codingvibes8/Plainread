import '../global.css';
import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { Lexend_400Regular, Lexend_500Medium, Lexend_600SemiBold } from '@expo-google-fonts/lexend';
import { Literata_400Regular, Literata_600SemiBold } from '@expo-google-fonts/literata';
import { useFonts } from 'expo-font';
import { Slot, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProfileProvider, useProfile } from '@/client/profile-context';

// Fonts are bundled with the app from npm packages; nothing loads from Google at runtime.
SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { ready } = useProfile();
  const [fontsLoaded, fontError] = useFonts({
    Lexend_400Regular,
    Lexend_500Medium,
    Lexend_600SemiBold,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
    Literata_400Regular,
    Literata_600SemiBold,
  });
  // Render nothing until the saved profile and fonts are ready, so the first
  // painted text already uses the reader's settings (no style flash).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const done = mounted && ready && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (done) SplashScreen.hideAsync().catch(() => {});
  }, [done]);

  if (!done) return <View style={{ flex: 1, backgroundColor: '#EEF1F4' }} />;
  return (
    <>
      <StatusBar style="dark" />
      {/* Web: one screen in the DOM at a time (one main landmark, browser back works).
          Native: a stack for back gestures, with no transition animation. */}
      {Platform.OS === 'web' ? (
        <Slot />
      ) : (
        <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: '#EEF1F4' } }} />
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ProfileProvider>
        <Gate />
      </ProfileProvider>
    </SafeAreaProvider>
  );
}
