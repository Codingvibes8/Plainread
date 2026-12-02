import { ExtractError, checkBlocks, titleFrom } from '@/lib/extract';
import { MAX_TITLE, type Block } from '@/lib/document';
import { getStore } from '@/lib/store';
import { SafeFetchError } from '@/lib/safe-fetch';
import { MISSING_ID, jsonError, ownerFromRequest } from '@/lib/anon';

/** Validate blocks, store the document for this owner, return its id. */
export async function saveDocument(
  owner: string,
  blocks: Block[],
  opts: { title?: string; sourceUrl?: string | null; fallbackTitle: string },
): Promise<Response> {
  const wordCount = checkBlocks(blocks);
  const title = (opts.title?.trim() || titleFrom(blocks, opts.fallbackTitle)).slice(0, MAX_TITLE);
  const doc = await getStore().createDocument(owner, { title, sourceUrl: opts.sourceUrl ?? null, blocks, wordCount });
  return Response.json({ id: doc.id, title: doc.title, wordCount }, { status: 201 });
}

/** Wrap a handler with owner lookup and plain-language error handling. */
export function withOwner(handler: (owner: string, request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const owner = ownerFromRequest(request);
    if (!owner) return jsonError(401, MISSING_ID);
    try {
      return await handler(owner, request);
    } catch (err) {
      if (err instanceof ExtractError || err instanceof SafeFetchError) return jsonError(422, err.message);
      console.error('[plainread] import failed', err);
      return jsonError(500, 'Plainread could not save this text. Try again in a moment.');
    }
  };
}
