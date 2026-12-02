import { MISSING_ID, jsonError, ownerFromRequest } from '@/lib/anon';
import { DAILY_FREE_ARTICLES } from '@/lib/document';
import { getStore, utcDay } from '@/lib/store';

/** Remaining free simplifications today for this device. */
export async function GET(request: Request) {
  const owner = ownerFromRequest(request);
  if (!owner) return jsonError(401, MISSING_ID);
  const used = await getStore().usageDocs(owner, utcDay());
  return Response.json(
    {
      limit: DAILY_FREE_ARTICLES,
      remaining: Math.max(0, DAILY_FREE_ARTICLES - used.length),
      counted: used,
      aiAvailable: Boolean(process.env.ANTHROPIC_API_KEY),
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
