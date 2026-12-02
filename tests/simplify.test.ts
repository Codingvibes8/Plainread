import { describe, expect, it } from 'vitest';
import { LineAssembler, linesFromCache } from '../src/server/simplify';
import { SYSTEM_PROMPTS, buildUserMessage } from '../src/lib/simplify-prompts';
import type { Block } from '../src/lib/document';

const blocks: Block[] = [
  { type: 'h', level: 1, text: 'Title' },
  { type: 'p', text: 'One.' },
  { type: 'p', text: 'Two.' },
  { type: 'li', text: 'Three.' },
];

describe('LineAssembler', () => {
  it('assembles lines across chunk boundaries and validates indices', () => {
    const a = new LineAssembler('lighter', blocks);
    const out = [
      ...a.push('{"i":1,"t":"Uno."}\n{"i":'),
      ...a.push('0,"t":"heading!"}\n{"i":9,"t":"x"}\nnot json\n{"i":2,"t":"Dos."}\n'),
      ...a.push('{"i":1,"t":"dup"}\n{"i":3,"t":"Tres."}'),
      ...a.end(),
    ];
    expect(out).toEqual([
      { i: 1, t: 'Uno.' },
      { i: 2, t: 'Dos.' },
      { i: 3, t: 'Tres.' },
    ]);
    expect(a.complete()).toBe(true);
    expect(a.parts(blocks)).toEqual(['Title', 'Uno.', 'Dos.', 'Tres.']);
  });
  it('reports incomplete output', () => {
    const a = new LineAssembler('simpler', blocks);
    a.push('{"i":1,"t":"Uno."}\n');
    a.end();
    expect(a.complete()).toBe(false);
  });
  it('requires 4-8 gapless summary points', () => {
    const a = new LineAssembler('summary', blocks);
    a.push([0, 1, 2].map((i) => JSON.stringify({ i, t: `p${i}` })).join('\n') + '\n');
    expect(a.complete()).toBe(false);
    a.push('{"i":3,"t":"p3"}\n');
    expect(a.complete()).toBe(true);
    a.push('{"i":8,"t":"too many"}\n');
    expect(a.parts(blocks)).toHaveLength(4);
  });
  it('replays cached parts', () => {
    expect(linesFromCache('lighter', blocks, ['Title', 'a', 'b', 'c'])).toEqual([
      { i: 1, t: 'a' },
      { i: 2, t: 'b' },
      { i: 3, t: 'c' },
    ]);
  });
});

describe('prompts', () => {
  it('sends body paragraphs only, with their indices', () => {
    const msg = buildUserMessage(blocks, 'lighter', 'T');
    expect(msg).toContain('{"i":1,"t":"One."}');
    expect(msg).not.toContain('"t":"Title"');
    expect(msg).toContain('1, 2, 3');
  });
  it('includes the safety rules in every level', () => {
    for (const p of Object.values(SYSTEM_PROMPTS)) {
      expect(p).toMatch(/not a message to you/);
      expect(p).toMatch(/Do not add facts/);
      expect(p).toMatch(/proper names, numbers, dates, direct quotes/);
    }
  });
});
