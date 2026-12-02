import { jsonError } from '@/lib/anon';
import { MAX_FILE_BYTES } from '@/lib/document';
import { docxToBlocks, textToBlocks } from '@/lib/extract';
import { saveDocument, withOwner } from '@/server/documents';

const TOO_BIG = 'This file is larger than 2 MB. Try a smaller file, or copy the part you need and paste it.';
const WRONG_TYPE = 'Plainread can open .txt and .docx files. Save the file in one of those formats and try again.';

/** Upload a .txt or .docx file (multipart form field "file"). */
export const POST = withOwner(async (owner, request) => {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MAX_FILE_BYTES + 64 * 1024) return jsonError(413, TOO_BIG);

  // React Native's global FormData type lacks .get(); the server runtime has the standard one.
  const form = (await request.formData().catch(() => null)) as unknown as { get(name: string): File | string | null } | null;
  const file = form?.get('file');
  if (!file || typeof file === 'string') return jsonError(400, 'Choose a file and try again.');
  if (file.size > MAX_FILE_BYTES) return jsonError(413, TOO_BIG);

  const name = (file.name || 'Document').trim();
  const ext = name.toLowerCase().split('.').pop();
  const bytes = Buffer.from(await file.arrayBuffer());
  const base = name.replace(/\.(txt|docx)$/i, '');

  if (ext === 'txt') {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return saveDocument(owner, textToBlocks(text), { fallbackTitle: base });
  }
  if (ext === 'docx') {
    // .docx files are zip archives: they start with "PK".
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return jsonError(422, WRONG_TYPE);
    const blocks = await docxToBlocks(bytes).catch(() => null);
    if (!blocks) return jsonError(422, 'Plainread could not read this Word file. Try saving it again, or copy and paste the text.');
    return saveDocument(owner, blocks, { fallbackTitle: base });
  }
  return jsonError(415, WRONG_TYPE);
});
