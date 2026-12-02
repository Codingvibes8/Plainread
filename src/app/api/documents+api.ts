import { z } from 'zod';
import { jsonError } from '@/lib/anon';
import { textToBlocks } from '@/lib/extract';
import { saveDocument, withOwner } from '@/server/documents';

const Body = z.object({ text: z.string().max(400_000), title: z.string().max(200).optional() });

/** Paste text. */
export const POST = withOwner(async (owner, request) => {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, 'Paste some text and try again.');
  return saveDocument(owner, textToBlocks(parsed.data.text), { title: parsed.data.title, fallbackTitle: 'Pasted text' });
});
