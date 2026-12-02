import { z } from 'zod';
import { jsonError } from '@/lib/anon';
import { extractArticle } from '@/lib/extract';
import { safeFetchHtml } from '@/lib/safe-fetch';
import { saveDocument, withOwner } from '@/server/documents';

const Body = z.object({ url: z.string().min(1).max(2048) });

/** Fetch a public web page server-side and keep only its article text. */
export const POST = withOwner(async (owner, request) => {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, 'Enter a web address and try again.');
  const { url, html } = await safeFetchHtml(parsed.data.url);
  const { title, blocks } = extractArticle(html, url);
  return saveDocument(owner, blocks, { title, sourceUrl: url, fallbackTitle: new URL(url).hostname });
});
