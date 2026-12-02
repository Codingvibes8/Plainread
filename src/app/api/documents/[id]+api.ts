import { MISSING_ID, jsonError, ownerFromRequest } from '@/lib/anon';
import { MESSAGES } from '@/lib/document';
import { getStore } from '@/lib/store';

/** Documents are only visible to the owner that created them; anyone else gets 404. */
export async function GET(request: Request, { id }: Record<string, string>) {
  const owner = ownerFromRequest(request);
  if (!owner) return jsonError(401, MISSING_ID);
  const doc = id ? await getStore().getDocument(owner, id) : null;
  if (!doc) return jsonError(404, MESSAGES.notFound);
  return Response.json(doc, { headers: { 'cache-control': 'private, no-store' } });
}
