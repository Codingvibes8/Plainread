import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../src/lib/store';
import { isValidAnonId, ownerFromRequest } from '../src/lib/anon';

describe('memory store', () => {
  it('only returns documents to their owner', async () => {
    const s = new MemoryStore();
    const d = await s.createDocument('anon:a', { title: 't', sourceUrl: null, blocks: [{ type: 'p', text: 'x' }], wordCount: 1 });
    expect(await s.getDocument('anon:a', d.id)).toMatchObject({ title: 't' });
    expect(await s.getDocument('anon:b', d.id)).toBeNull();
  });
  it('counts distinct documents per day', async () => {
    const s = new MemoryStore();
    await s.recordUsage('o', '2026-12-02', 'd1');
    await s.recordUsage('o', '2026-12-02', 'd1');
    await s.recordUsage('o', '2026-12-02', 'd2');
    expect(await s.usageDocs('o', '2026-12-02')).toHaveLength(2);
    expect(await s.usageDocs('o', '2026-12-03')).toHaveLength(0);
  });
});

describe('anon id', () => {
  it('validates ids from the header', () => {
    const id = 'a'.repeat(43);
    expect(isValidAnonId(id)).toBe(true);
    expect(isValidAnonId('short')).toBe(false);
    expect(ownerFromRequest(new Request('http://x', { headers: { 'x-plainread-anon': id } }))).toBe(`anon:${id}`);
    expect(ownerFromRequest(new Request('http://x'))).toBeNull();
  });
});
