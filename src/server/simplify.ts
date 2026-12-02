import { SimplifyLineSchema, bodyIndices, type Block, type Level, type SimplifyLine } from '@/lib/document';
import { SUMMARY_MAX, SUMMARY_MIN } from '@/lib/simplify-prompts';

/**
 * Turns the model's raw text stream into validated {i, t} lines.
 * - Only indices that exist in the source (body paragraphs) are accepted.
 * - Duplicates are ignored. Anything that is not a valid JSON line is dropped.
 * - `complete()` says whether every expected line arrived.
 */
export class LineAssembler {
  private buffer = '';
  private seen = new Map<number, string>();
  private allowed: Set<number>;

  constructor(
    private level: Level,
    blocks: Block[],
  ) {
    this.allowed =
      level === 'summary'
        ? new Set(Array.from({ length: SUMMARY_MAX }, (_, k) => k))
        : new Set(bodyIndices(blocks));
  }

  /** Feed a chunk of model text; returns lines that became complete and valid. */
  push(chunk: string): SimplifyLine[] {
    this.buffer += chunk;
    const parts = this.buffer.split('\n');
    this.buffer = parts.pop() ?? '';
    return parts.flatMap((p) => this.accept(p));
  }

  /** Flush any trailing line once the model has finished. */
  end(): SimplifyLine[] {
    const rest = this.buffer;
    this.buffer = '';
    return this.accept(rest);
  }

  private accept(raw: string): SimplifyLine[] {
    const line = raw.trim().replace(/^```(json)?|```$/g, '').trim();
    if (!line.startsWith('{')) return [];
    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      return [];
    }
    const parsed = SimplifyLineSchema.safeParse(json);
    if (!parsed.success) return [];
    const { i } = parsed.data;
    const t = parsed.data.t.trim();
    if (!t || !this.allowed.has(i) || this.seen.has(i)) return [];
    this.seen.set(i, t);
    return [{ i, t }];
  }

  complete(): boolean {
    if (this.level === 'summary') {
      const n = this.seen.size;
      // Points must be numbered 0..n-1 without gaps.
      return n >= SUMMARY_MIN && n <= SUMMARY_MAX && [...this.seen.keys()].every((k) => k < n);
    }
    return [...this.allowed].every((i) => this.seen.has(i));
  }

  /** Parts for the cache: index-aligned with source blocks (or the bullet list for summary). */
  parts(blocks: Block[]): string[] {
    if (this.level === 'summary') {
      return [...this.seen.entries()].sort((a, b) => a[0] - b[0]).map(([, t]) => t);
    }
    return blocks.map((b, i) => (b.type === 'h' ? b.text : (this.seen.get(i) ?? b.text)));
  }
}

/** Re-create stream lines from cached parts. */
export function linesFromCache(level: Level, blocks: Block[], parts: string[]): SimplifyLine[] {
  if (level === 'summary') return parts.map((t, i) => ({ i, t }));
  return bodyIndices(blocks)
    .filter((i) => parts[i] !== undefined)
    .map((i) => ({ i, t: parts[i]! }));
}
