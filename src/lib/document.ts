import { z } from 'zod';

/** Shared document types, safe to import from client and server. */

export const MAX_WORDS = 6000;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_TITLE = 200;

export const BlockSchema = z.object({
  type: z.enum(['h', 'p', 'li']),
  text: z.string().min(1),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
});
export type Block = z.infer<typeof BlockSchema>;

export type ReadDocument = {
  id: string;
  title: string;
  sourceUrl: string | null;
  blocks: Block[];
  wordCount: number;
  createdAt: string;
};

export const LEVELS = ['lighter', 'simpler', 'summary'] as const;
export type Level = (typeof LEVELS)[number];
export type Version = 'original' | Level;

export const VERSION_LABELS: Record<Version, string> = {
  original: 'Original',
  lighter: 'Lighter',
  simpler: 'Simpler',
  summary: 'Summary',
};

export function countWords(text: string): number {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

export function countBlockWords(blocks: Block[]): number {
  return blocks.reduce((n, b) => n + countWords(b.text), 0);
}

/** Indices of blocks that are sent to the model (body text, not headings). */
export function bodyIndices(blocks: Block[]): number[] {
  return blocks.flatMap((b, i) => (b.type === 'h' ? [] : [i]));
}

export const DAILY_FREE_ARTICLES = 5;

export const SimplifyLineSchema = z.object({ i: z.number().int().min(0), t: z.string() });
export type SimplifyLine = z.infer<typeof SimplifyLineSchema>;

/** Messages that the user sees. Plain, active, no blame, no apology. */
export const MESSAGES = {
  tooLong: (words: number) =>
    `This text has ${words.toLocaleString('en-GB')} words. Plainread works with up to ${MAX_WORDS.toLocaleString('en-GB')} words. Try a shorter section.`,
  empty: 'There is no readable text here. Paste or choose some text and try again.',
  notFound: 'This document is not available. It may belong to another device. Import it again to read it here.',
} as const;
