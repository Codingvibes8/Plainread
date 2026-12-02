import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { MISSING_ID, jsonError, ownerFromRequest } from '@/lib/anon';
import { DAILY_FREE_ARTICLES, LEVELS, MESSAGES } from '@/lib/document';
import { MODEL } from '@/lib/site-constants';
import { SYSTEM_PROMPTS, buildUserMessage } from '@/lib/simplify-prompts';
import { getStore, utcDay } from '@/lib/store';
import { LineAssembler, linesFromCache } from '@/server/simplify';

const Body = z.object({ docId: z.string().min(1).max(64), level: z.enum(LEVELS) });

const NDJSON_HEADERS = {
  'content-type': 'application/x-ndjson; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

const PARTIAL =
  'The simpler version did not finish, so you are seeing the original. Try again in a moment.';

/**
 * POST /api/simplify  { docId, level }
 * Streams newline-delimited JSON: {"i": n, "t": "..."} per paragraph (or per
 * key point for summary), then {"done": true}. On failure: {"error": "..."}.
 * Headings are never sent to the model. Only complete results are cached.
 */
export async function POST(request: Request) {
  const owner = ownerFromRequest(request);
  if (!owner) return jsonError(401, MISSING_ID);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, 'Choose Lighter, Simpler or Summary and try again.');
  const { docId, level } = parsed.data;

  const store = getStore();
  const doc = await store.getDocument(owner, docId);
  if (!doc) return jsonError(404, MESSAGES.notFound);

  const day = utcDay();
  const used = await store.usageDocs(owner, day);
  const remaining = (alreadyCounted: boolean) => Math.max(0, DAILY_FREE_ARTICLES - used.length - (alreadyCounted ? 0 : 1));
  const counted = used.includes(docId);

  // Cached results are free and instant.
  const cached = await store.getSimplification(docId, level);
  if (cached) {
    const body = linesFromCache(level, doc.blocks, cached).map((l) => JSON.stringify(l)).join('\n');
    return new Response(`${body}\n${JSON.stringify({ done: true })}\n`, {
      headers: { ...NDJSON_HEADERS, 'x-plainread-remaining': String(Math.max(0, DAILY_FREE_ARTICLES - used.length)) },
    });
  }

  if (!counted && used.length >= DAILY_FREE_ARTICLES) {
    return jsonError(
      429,
      `You have simplified ${DAILY_FREE_ARTICLES} articles today, which is the free limit. You can still read the original, and simplify more tomorrow.`,
      { remaining: 0 },
    );
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return jsonError(503, 'AI simplification is not set up on this server yet. You can still read the original.');
  }

  const client = new Anthropic({ apiKey });
  const assembler = new LineAssembler(level, doc.blocks);
  const encoder = new TextEncoder();
  const abort = new AbortController();
  request.signal?.addEventListener('abort', () => abort.abort());

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n'));
      let stopReason: string | null = null;
      try {
        const events = await client.messages.create(
          {
            model: MODEL,
            max_tokens: level === 'summary' ? 1500 : 16000,
            system: SYSTEM_PROMPTS[level],
            messages: [{ role: 'user', content: buildUserMessage(doc.blocks, level, doc.title) }],
            stream: true,
          },
          { signal: abort.signal },
        );
        for await (const event of events) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            for (const line of assembler.push(event.delta.text)) send(line);
          } else if (event.type === 'message_delta') {
            stopReason = event.delta.stop_reason ?? stopReason;
          }
        }
        for (const line of assembler.end()) send(line);

        if (stopReason !== 'max_tokens' && assembler.complete()) {
          await store.saveSimplification(docId, level, assembler.parts(doc.blocks));
          if (!counted) await store.recordUsage(owner, day, docId);
          send({ done: true, remaining: remaining(counted) });
        } else {
          send({ error: PARTIAL });
        }
      } catch (err) {
        if (!abort.signal.aborted) console.error('[plainread] simplify failed', err);
        try {
          send({ error: PARTIAL });
        } catch {
          /* client went away */
        }
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, { headers: NDJSON_HEADERS });
}
