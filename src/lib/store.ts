import { randomUUID } from 'node:crypto';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { BlockSchema, type Block, type Level, type ReadDocument } from './document';
import { z } from 'zod';

/**
 * Storage behind one interface. `owner` is an opaque key: today it is
 * `anon:<id>`, later it can be `user:<id>` without changing callers.
 */

export type NewDocument = { title: string; sourceUrl: string | null; blocks: Block[]; wordCount: number };

export interface Store {
  createDocument(owner: string, doc: NewDocument): Promise<ReadDocument>;
  /** Returns null when missing OR owned by someone else (callers send 404). */
  getDocument(owner: string, id: string): Promise<ReadDocument | null>;
  getSimplification(docId: string, level: Level): Promise<string[] | null>;
  saveSimplification(docId: string, level: Level, parts: string[]): Promise<void>;
  /** Distinct documents this owner has simplified on `day` (YYYY-MM-DD, UTC). */
  usageDocs(owner: string, day: string): Promise<string[]>;
  recordUsage(owner: string, day: string, docId: string): Promise<void>;
}

export const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);

// ---------- In-memory (local development) ----------

type StoredDoc = ReadDocument & { owner: string };

export class MemoryStore implements Store {
  private docs = new Map<string, StoredDoc>();
  private simplified = new Map<string, string[]>();
  private usage = new Map<string, Set<string>>();

  async createDocument(owner: string, doc: NewDocument): Promise<ReadDocument> {
    const stored: StoredDoc = { ...doc, id: randomUUID(), owner, createdAt: new Date().toISOString() };
    this.docs.set(stored.id, stored);
    const { owner: _o, ...pub } = stored;
    return pub;
  }
  async getDocument(owner: string, id: string): Promise<ReadDocument | null> {
    const d = this.docs.get(id);
    if (!d || d.owner !== owner) return null;
    const { owner: _o, ...pub } = d;
    return pub;
  }
  async getSimplification(docId: string, level: Level) {
    return this.simplified.get(`${docId}:${level}`) ?? null;
  }
  async saveSimplification(docId: string, level: Level, parts: string[]) {
    this.simplified.set(`${docId}:${level}`, parts);
  }
  async usageDocs(owner: string, day: string) {
    return [...(this.usage.get(`${owner}:${day}`) ?? [])];
  }
  async recordUsage(owner: string, day: string, docId: string) {
    const key = `${owner}:${day}`;
    const set = this.usage.get(key) ?? new Set<string>();
    set.add(docId);
    this.usage.set(key, set);
  }
}

// ---------- Neon Postgres ----------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BlocksSchema = z.array(BlockSchema);
const PartsSchema = z.array(z.string());

export class NeonStore implements Store {
  constructor(private sql: NeonQueryFunction<false, false>) {}

  private toDoc(row: Record<string, unknown>): ReadDocument {
    return {
      id: String(row.id),
      title: String(row.title),
      sourceUrl: (row.source_url as string | null) ?? null,
      blocks: BlocksSchema.parse(row.blocks),
      wordCount: Number(row.word_count),
      createdAt: new Date(row.created_at as string).toISOString(),
    };
  }

  async createDocument(owner: string, doc: NewDocument): Promise<ReadDocument> {
    const rows = await this.sql`
      insert into documents (owner, title, source_url, blocks, word_count)
      values (${owner}, ${doc.title}, ${doc.sourceUrl}, ${JSON.stringify(doc.blocks)}::jsonb, ${doc.wordCount})
      returning id, title, source_url, blocks, word_count, created_at`;
    return this.toDoc(rows[0]!);
  }
  async getDocument(owner: string, id: string): Promise<ReadDocument | null> {
    if (!UUID_RE.test(id)) return null;
    const rows = await this.sql`
      select id, title, source_url, blocks, word_count, created_at
      from documents where id = ${id} and owner = ${owner}`;
    return rows[0] ? this.toDoc(rows[0]) : null;
  }
  async getSimplification(docId: string, level: Level) {
    const rows = await this.sql`select parts from simplifications where document_id = ${docId} and level = ${level}`;
    return rows[0] ? PartsSchema.parse(rows[0].parts) : null;
  }
  async saveSimplification(docId: string, level: Level, parts: string[]) {
    await this.sql`
      insert into simplifications (document_id, level, parts)
      values (${docId}, ${level}, ${JSON.stringify(parts)}::jsonb)
      on conflict (document_id, level) do update set parts = excluded.parts, created_at = now()`;
  }
  async usageDocs(owner: string, day: string) {
    const rows = await this.sql`select document_id from simplify_usage where owner = ${owner} and day = ${day}`;
    return rows.map((r) => String(r.document_id));
  }
  async recordUsage(owner: string, day: string, docId: string) {
    await this.sql`
      insert into simplify_usage (owner, day, document_id) values (${owner}, ${day}, ${docId})
      on conflict do nothing`;
  }
}

// ---------- Selection ----------

const globalStore = globalThis as unknown as { __plainreadStore?: Store };

export function getStore(): Store {
  if (globalStore.__plainreadStore) return globalStore.__plainreadStore;
  const url = process.env.DATABASE_URL;
  const store: Store = url ? new NeonStore(neon(url)) : new MemoryStore();
  if (!url && process.env.NODE_ENV === 'production') {
    console.warn('[plainread] DATABASE_URL is not set; using in-memory storage. Data will not persist.');
  }
  globalStore.__plainreadStore = store;
  return store;
}
