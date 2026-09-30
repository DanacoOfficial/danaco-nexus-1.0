import { DomainError } from '@nexus/service-kit';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';

/** Largest document accepted for analysis. */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
export const MAX_PDF_PAGES = 300;

export const DOCUMENT_TYPES = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'text',
  'text/markdown': 'text',
} as const;

export type DocumentMediaType = keyof typeof DOCUMENT_TYPES;

export interface ExtractedDocument {
  text: string;
  pages?: number;
}

function unreadable(): DomainError {
  return new DomainError('document_unreadable', 422, 'The document could not be read');
}

/** Plain text of a PDF, DOCX, TXT or Markdown document (PRD AI-04). */
export async function extractDocument(
  mediaType: DocumentMediaType,
  body: Buffer,
): Promise<ExtractedDocument> {
  const kind = DOCUMENT_TYPES[mediaType];
  if (kind === 'text') {
    const text = new TextDecoder('utf-8', { fatal: true });
    try {
      return { text: text.decode(body) };
    } catch {
      throw unreadable();
    }
  }
  if (kind === 'docx') {
    try {
      const result = await mammoth.extractRawText({ buffer: body });
      return { text: result.value };
    } catch {
      throw unreadable();
    }
  }
  let result: { totalPages: number; text: string };
  try {
    result = await extractText(new Uint8Array(body), { mergePages: true });
  } catch {
    throw unreadable();
  }
  if (result.totalPages > MAX_PDF_PAGES) {
    throw new DomainError(
      'document_too_long',
      422,
      'The document has too many pages',
      `At most ${MAX_PDF_PAGES} pages are analysed`,
    );
  }
  return { text: result.text, pages: result.totalPages };
}
