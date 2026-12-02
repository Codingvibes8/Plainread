import { describe, expect, it } from 'vitest';
import { checkBlocks, extractArticle, htmlToBlocks, textToBlocks, titleFrom } from '../src/lib/extract';
import { bodyIndices } from '../src/lib/document';

describe('extract', () => {
  it('splits pasted text into headings, lists and paragraphs', () => {
    const b = textToBlocks('# Title\n\nFirst para\ncontinues.\n\n- one\n- two\n\nLast.');
    expect(b.map((x) => x.type)).toEqual(['h', 'p', 'li', 'li', 'p']);
    expect(b[1]!.text).toBe('First para continues.');
    expect(bodyIndices(b)).toEqual([1, 2, 3, 4]);
  });
  it('treats single newlines as paragraphs when there are no blank lines', () => {
    expect(textToBlocks('a\nb\nc')).toHaveLength(3);
  });
  it('pulls headings, paragraphs and list items from HTML without duplicates', () => {
    const b = htmlToBlocks('<h2>Hi</h2><p>Text</p><ul><li><p>Item</p></li></ul><div>skip</div>');
    expect(b).toEqual([
      { type: 'h', level: 2, text: 'Hi' },
      { type: 'p', text: 'Text' },
      { type: 'li', text: 'Item' },
    ]);
  });
  it('extracts an article with Readability', () => {
    const para = '<p>' + 'Words in a sentence that go on for a while. '.repeat(12) + '</p>';
    const html = `<html><head><title>My story</title></head><body><nav>menu</nav><article><h1>My story</h1>${para}${para}</article></body></html>`;
    const { title, blocks } = extractArticle(html, 'https://example.com/a');
    expect(title).toContain('My story');
    expect(blocks.filter((x) => x.type === 'p').length).toBeGreaterThanOrEqual(2);
  });
  it('rejects over 6,000 words with a plain message', () => {
    const blocks = [{ type: 'p' as const, text: 'word '.repeat(6001) }];
    expect(() => checkBlocks(blocks)).toThrow(/6,001 words.*up to 6,000/);
  });
  it('rejects heading-only input', () => {
    expect(() => checkBlocks([{ type: 'h', level: 1, text: 'Only' }])).toThrow(/no readable text/);
  });
  it('makes a short title', () => {
    expect(titleFrom([{ type: 'p', text: 'First sentence. Second.' }], 'x')).toBe('First sentence.');
  });
});
