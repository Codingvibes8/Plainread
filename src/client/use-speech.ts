import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export type SpeechStatus = 'idle' | 'playing' | 'paused';

/** Start offset of each whitespace-separated word, for mapping boundary charIndex to a word. */
function wordStarts(text: string): number[] {
  const starts: number[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) starts.push(m.index);
  return starts;
}

function wordAt(starts: number[], charIndex: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid]! <= charIndex) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

// Android has no pause/resume in expo-speech: we stop and restart the current paragraph.
const canPause = Platform.OS !== 'android';

/**
 * Reads paragraphs aloud one at a time. Highlights the current word when the
 * platform sends boundary events, and always highlights the current paragraph.
 */
export function useSpeech(paragraphs: string[], rate: number) {
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [para, setPara] = useState<number | null>(null);
  const [word, setWord] = useState<number | null>(null);
  const token = useRef(0);
  const paragraphsRef = useRef(paragraphs);
  paragraphsRef.current = paragraphs;
  const rateRef = useRef(rate);
  rateRef.current = rate;

  const speakFrom = useCallback((index: number) => {
    const list = paragraphsRef.current;
    const my = ++token.current;
    if (index >= list.length) {
      setStatus('idle');
      setPara(null);
      setWord(null);
      return;
    }
    const text = list[index]!;
    const starts = wordStarts(text);
    setPara(index);
    setWord(null);
    setStatus('playing');
    Speech.speak(text, {
      rate: rateRef.current,
      language: 'en-GB',
      onBoundary: (e: unknown) => {
        if (token.current !== my) return;
        const ci = (e as { charIndex?: number } | null)?.charIndex;
        if (typeof ci === 'number') setWord(wordAt(starts, ci));
      },
      onDone: () => {
        if (token.current === my) speakFrom(index + 1);
      },
      onError: () => {
        if (token.current === my) {
          setStatus('idle');
          setWord(null);
        }
      },
    });
  }, []);

  const listen = useCallback(async () => {
    await Speech.stop();
    speakFrom(0);
  }, [speakFrom]);

  const pause = useCallback(async () => {
    if (canPause) await Speech.pause();
    else {
      token.current++;
      await Speech.stop();
    }
    setStatus('paused');
  }, []);

  const resume = useCallback(async () => {
    if (canPause) {
      await Speech.resume();
      setStatus('playing');
    } else speakFrom(para ?? 0);
  }, [para, speakFrom]);

  const stop = useCallback(async () => {
    token.current++;
    await Speech.stop();
    setStatus('idle');
    setPara(null);
    setWord(null);
  }, []);

  // Stop speaking when the text changes (e.g. switching version) or on unmount.
  const key = paragraphs.join('\u0000');
  useEffect(() => {
    return () => {
      token.current++;
      void Speech.stop();
      setStatus('idle');
      setPara(null);
      setWord(null);
    };
  }, [key]);

  return { status, para, word, listen, pause, resume, stop };
}
