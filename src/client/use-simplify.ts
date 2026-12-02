import { useCallback, useEffect, useRef, useState } from 'react';
import { apiJson, apiStream, NETWORK_ERROR } from './api';
import type { Level } from '@/lib/document';

export type SimplifyState = {
  status: 'idle' | 'loading' | 'done' | 'error';
  /** Paragraph index -> text (lighter/simpler), or point index -> text (summary). */
  parts: Record<number, string>;
  error: string | null;
};

const empty: SimplifyState = { status: 'idle', parts: {}, error: null };

export type Quota = { limit: number; remaining: number; aiAvailable: boolean };

export function useSimplify(docId: string | undefined) {
  const [byLevel, setByLevel] = useState<Partial<Record<Level, SimplifyState>>>({});
  const [quota, setQuota] = useState<Quota | null>(null);
  const aborts = useRef(new Map<Level, AbortController>());

  const refreshQuota = useCallback(async () => {
    const r = await apiJson<Quota>('/api/quota');
    if (r.ok) setQuota(r.data);
  }, []);

  useEffect(() => {
    void refreshQuota();
    const map = aborts.current;
    return () => map.forEach((c) => c.abort());
  }, [refreshQuota]);

  const set = (level: Level, s: SimplifyState | ((prev: SimplifyState) => SimplifyState)) =>
    setByLevel((m) => ({ ...m, [level]: typeof s === 'function' ? s(m[level] ?? empty) : s }));

  const request = useCallback(
    async (level: Level) => {
      if (!docId) return;
      const current = byLevel[level];
      if (current && (current.status === 'loading' || current.status === 'done')) return;
      const controller = new AbortController();
      aborts.current.set(level, controller);
      set(level, { status: 'loading', parts: {}, error: null });

      try {
        const res = await apiStream('/api/simplify', { docId, level }, controller.signal);
        if (!res.ok || !res.body) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          set(level, { status: 'error', parts: {}, error: data.error ?? 'The simpler version is not available right now.' });
          if (res.status === 429) setQuota((q) => (q ? { ...q, remaining: 0 } : q));
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finished = false;
        const handle = (line: string) => {
          if (!line.trim()) return;
          let msg: { i?: number; t?: string; done?: boolean; error?: string; remaining?: number };
          try {
            msg = JSON.parse(line);
          } catch {
            return;
          }
          if (typeof msg.i === 'number' && typeof msg.t === 'string') {
            const { i, t } = msg as { i: number; t: string };
            set(level, (s) => ({ ...s, parts: { ...s.parts, [i]: t } }));
          } else if (msg.done) {
            finished = true;
            set(level, (s) => ({ ...s, status: 'done' }));
          } else if (msg.error) {
            finished = true;
            // Partial results are thrown away: show the original with a plain message.
            set(level, { status: 'error', parts: {}, error: msg.error });
          }
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          lines.forEach(handle);
        }
        handle(buffer);
        if (!finished) {
          set(level, {
            status: 'error',
            parts: {},
            error: 'The simpler version did not finish, so you are seeing the original. Try again in a moment.',
          });
        }
      } catch {
        if (!controller.signal.aborted) set(level, { status: 'error', parts: {}, error: NETWORK_ERROR });
      } finally {
        aborts.current.delete(level);
        void refreshQuota();
      }
    },
    [docId, byLevel, refreshQuota],
  );

  return { byLevel, quota, request };
}
