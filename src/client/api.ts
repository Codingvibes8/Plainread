import { Platform } from 'react-native';
import { fetch as expoFetch } from 'expo/fetch';
import { getAnonId } from './anon-id';

const ORIGIN = (process.env.EXPO_PUBLIC_API_ORIGIN ?? '').replace(/\/$/, '');

/** Web calls the API with relative URLs; native needs the server's absolute origin. */
export function apiUrl(path: string): string {
  return Platform.OS === 'web' ? path : `${ORIGIN}${path}`;
}

async function headers(extra?: Record<string, string>): Promise<Record<string, string>> {
  return { 'x-plainread-anon': await getAnonId(), ...extra };
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

const NETWORK_ERROR = 'Plainread could not reach its server. Check your connection and try again.';

export async function apiJson<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(apiUrl(path), {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: await headers(init.body ? { 'content-type': 'application/json' } : undefined),
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) return { ok: false, status: res.status, error: data.error ?? 'Something went wrong. Try again.' };
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, error: NETWORK_ERROR };
  }
}

/** Streaming POST (newline-delimited JSON). Uses expo/fetch, which streams on every platform. */
export async function apiStream(path: string, body: unknown, signal?: AbortSignal) {
  return expoFetch(apiUrl(path), {
    method: 'POST',
    headers: await headers({ 'content-type': 'application/json', accept: 'application/x-ndjson' }),
    body: JSON.stringify(body),
    signal,
  });
}

export { NETWORK_ERROR };
