import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';

const KEY = 'plainread.anon';
let cached: Promise<string> | null = null;

function base64url(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let out = '';
  let bits = 0;
  let value = 0;
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 6) {
      out += alphabet[(value >>> (bits - 6)) & 63];
      bits -= 6;
    }
  }
  if (bits > 0) out += alphabet[(value << (6 - bits)) & 63];
  return out;
}

/** Random per-install id. Not linked to any person; never leaves this app except to our API. */
export function getAnonId(): Promise<string> {
  cached ??= (async () => {
    const existing = await AsyncStorage.getItem(KEY).catch(() => null);
    if (existing && /^[A-Za-z0-9_-]{32,64}$/.test(existing)) return existing;
    const id = base64url(getRandomBytes(32));
    await AsyncStorage.setItem(KEY, id).catch(() => {});
    return id;
  })();
  return cached;
}
