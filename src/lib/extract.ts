import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { MAX_TITLE, MAX_WORDS, MESSAGES, countBlockWords, type Block } from './document';

/** Server-only text extraction. Turns pasted text, HTML or .docx into blocks. */

export class ExtractError extends Error {}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

export function textToBlocks(text: string): Block[] {
  const normalised = text.replace(/\r\n?/g, '\n').trim();
  if (!normalised) return [];
  // Split on blank lines. If there are none, treat each line as a paragraph.
  const chunks = /\n\s*\n/.test(normalised) ? normalised.split(/\n\s*\n/) : normalised.split('\n');
  const blocks: Block[] = [];
  for (const chunk of chunks) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const heading = lines.length === 1 ? /^(#{1,3})\s+(.+)$/.exec(lines[0]!) : null;
    if (heading) {
      blocks.push({ type: 'h', level: heading[1]!.length as 1 | 2 | 3, text: clean(heading[2]!) });
      continue;
    }
    if (lines.every((l) => /^([-*•]|\d+[.)])\s+/.test(l))) {
      for (const l of lines) blocks.push({ type: 'li', text: clean(l.replace(/^([-*•]|\d+[.)])\s+/, '')) });
      continue;
    }
    blocks.push({ type: 'p', text: clean(lines.join(' ')) });
  }
  return blocks.filter((b) => b.text.length > 0);
}

/** Collect headings, paragraphs and list items from an HTML fragment, in order. */
export function htmlToBlocks(html: string): Block[] {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  const blocks: Block[] = [];
  const nodes = document.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li');
  for (const el of Array.from(nodes) as Element[]) {
    // Skip paragraphs nested in list items so text is not duplicated.
    if (el.tagName === 'P' && el.closest('li')) continue;
    const text = clean(el.textContent ?? '');
    if (!text) continue;
    const tag = el.tagName.toLowerCase();
    if (tag.startsWith('h')) {
      const n = Math.min(3, Number(tag.slice(1))) as 1 | 2 | 3;
      blocks.push({ type: 'h', level: n, text });
    } else {
      blocks.push({ type: tag === 'li' ? 'li' : 'p', text });
    }
  }
  return blocks;
}

export function extractArticle(html: string, url: string): { title: string; blocks: Block[] } {
  const { document } = parseHTML(html);
  // linkedom's document is close enough for Readability.
  const article = new Readability(document as unknown as Document, { charThreshold: 200 }).parse();
  if (!article?.content) throw new ExtractError('This page has no article text that Plainread can read. Try copying the text and pasting it instead.');
  const blocks = htmlToBlocks(article.content);
  const title = clean(article.title ?? '') || new URL(url).hostname;
  return { title: title.slice(0, MAX_TITLE), blocks };
}

export async function docxToBlocks(buffer: Buffer): Promise<Block[]> {
  const mammoth = await import('mammoth');
  const { value } = await mammoth.convertToHtml({ buffer });
  return htmlToBlocks(value);
}

/** Enforce the word limit and emptiness rule. Throws ExtractError with a plain message. */
export function checkBlocks(blocks: Block[]): number {
  if (!blocks.some((b) => b.type !== 'h')) throw new ExtractError(MESSAGES.empty);
  const words = countBlockWords(blocks);
  if (words > MAX_WORDS) throw new ExtractError(MESSAGES.tooLong(words));
  return words;
}

export function titleFrom(blocks: Block[], fallback: string): string {
  const h = blocks.find((b) => b.type === 'h');
  const base = h?.text ?? blocks[0]?.text.split(/(?<=[.!?])\s/)[0] ?? fallback;
  const t = clean(base);
  return (t.length > 80 ? t.slice(0, 77).trimEnd() + '…' : t) || fallback;
}
