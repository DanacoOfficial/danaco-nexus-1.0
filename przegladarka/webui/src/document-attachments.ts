import type { ActiveFile } from './browser-bridge.js';
import type { NexusCloud } from './nexus-cloud.js';

/** Cloud folder where files from the computer and open documents wait to join a conversation. */
export const ATTACHMENTS_FOLDER = '/Nexus One';

export const DOCUMENT_TYPES =
  '.pdf,.doc,.docx,.odt,.rtf,.txt,.md,.csv,.xls,.xlsx,.ods,.ppt,.pptx,.odp';

const FALLBACK_NAME = 'document.pdf';

function unescapeName(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** A name fit for one Cloud path segment; the address of a PDF may hold anything. */
export function safeFileName(raw: string): string {
  const name = [...unescapeName(raw)]
    .map((char) => (char.charCodeAt(0) < 32 || char === '/' || char === '\\' ? ' ' : char))
    .join('')
    .trim();
  if (!name || name === '.' || name === '..') return FALLBACK_NAME;
  return /\.pdf$/i.test(name) ? name : `${name}.pdf`;
}

export function fileFromActive(active: ActiveFile): File {
  const bytes = Uint8Array.from(atob(active.data), (char) => char.charCodeAt(0));
  return new File([bytes], safeFileName(active.name), { type: active.mimeType });
}

export async function putInCloud(cloud: NexusCloud, file: File): Promise<string> {
  await cloud.ensureFolder(ATTACHMENTS_FOLDER);
  const path = `${ATTACHMENTS_FOLDER}/${file.name}`;
  await cloud.upload(file, path);
  return path;
}
