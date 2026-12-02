import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_PROFILE, parseProfile, updateProfile, type Profile } from '@/lib/profile';
import { applyCssVars } from '@/lib/profile-to-style';

export const PROFILE_KEY = 'plainread.profile';
const SAVE_DELAY_MS = 400;

type Ctx = {
  profile: Profile;
  ready: boolean;
  /** Live edit: applies immediately, saves after a short pause. */
  update: (patch: Partial<Profile>) => void;
  replace: (p: Profile) => void;
  reset: () => void;
  /** Write now (e.g. before navigating away). */
  flush: () => Promise<void>;
};

const ProfileContext = createContext<Ctx | null>(null);

/** Read synchronously on web (localStorage) so the first render already uses the saved profile. */
function initialProfile(): Profile {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      return parseProfile(window.localStorage.getItem(PROFILE_KEY));
    } catch {
      /* storage blocked */
    }
  }
  return { ...DEFAULT_PROFILE };
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [ready, setReady] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(profile);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(PROFILE_KEY)
      .then((raw) => {
        if (alive && raw) {
          const p = parseProfile(raw);
          latest.current = p;
          setProfile(p);
        }
      })
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    applyCssVars(profile);
  }, [profile]);

  const persist = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(latest.current)).catch(() => {});
  }, []);

  const schedule = useCallback(
    (p: Profile) => {
      latest.current = p;
      setProfile(p);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void persist(), SAVE_DELAY_MS);
    },
    [persist],
  );

  const value = useMemo<Ctx>(
    () => ({
      profile,
      ready,
      update: (patch) => schedule(updateProfile(latest.current, patch)),
      replace: (p) => schedule(parseProfile(p)),
      reset: () => schedule({ ...DEFAULT_PROFILE }),
      flush: persist,
    }),
    [profile, ready, schedule, persist],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): Ctx {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside ProfileProvider');
  return ctx;
}
