/**
 * Anonymous identity, server side.
 *
 * Each install generates a random 256-bit id (see client/anon-id.ts) and sends
 * it in the `x-plainread-anon` header. It works like a bearer token: whoever
 * holds it owns those documents. It never contains personal data.
 */

export const ANON_HEADER = 'x-plainread-anon';
const ANON_RE = /^[A-Za-z0-9_-]{32,64}$/;

export function isValidAnonId(id: unknown): id is string {
  return typeof id === 'string' && ANON_RE.test(id);
}

/** Owner key for storage: `anon:<id>` now, `user:<id>` once accounts exist. */
export function ownerFromRequest(request: Request): string | null {
  const id = request.headers.get(ANON_HEADER);
  return isValidAnonId(id) ? `anon:${id}` : null;
}

export function jsonError(status: number, message: string, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error: message, ...extra }, { status, headers: { 'cache-control': 'no-store' } });
}

export const MISSING_ID = 'This device has no Plainread id yet. Reload the app and try again.';
