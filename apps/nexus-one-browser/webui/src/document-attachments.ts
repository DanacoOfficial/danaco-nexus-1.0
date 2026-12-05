// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/document-attachments.ts
// Responsibility:   Implements document-attachments.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ActiveFile } from './browser-bridge.js';
import type { NexusCloud } from './nexus-cloud.js';

/** Cloud folder where files from the computer and open documents wait to join a conversation. */
export const ATTACHMENTS_FOLDER = '/Nexus One';

export const DOCUMENT_TYPES =
  '.pdf,.doc,.docx,.odt,.rtf,.txt,.md,.csv,.xls,.xlsx,.ods,.ppt,.pptx,.odp';

const FALLBACK_NAME = 'document';

function unescapeName(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** A name fit for one Cloud path segment; the address of a PDF may hold anything. */
export function safeSegment(raw: string): string {
  const name = [...unescapeName(raw)]
    .map((char) => (char.charCodeAt(0) < 32 || char === '/' || char === '\\' ? ' ' : char))
    .join('')
    .trim();
  return !name || name === '.' || name === '..' ? FALLBACK_NAME : name;
}

export function safeFileName(raw: string): string {
  const name = safeSegment(raw);
  return /\.pdf$/i.test(name) ? name : `${name}.pdf`;
}

export function fileFromActive(active: ActiveFile): File {
  const bytes = Uint8Array.from(atob(active.data), (char) => char.charCodeAt(0));
  return new File([bytes], safeFileName(active.name), { type: active.mimeType });
}

export async function putInCloud(cloud: NexusCloud, file: File, folder = ATTACHMENTS_FOLDER) {
  if (folder !== ATTACHMENTS_FOLDER) await cloud.ensureFolder(ATTACHMENTS_FOLDER);
  await cloud.ensureFolder(folder);
  const path = `${folder}/${file.name}`;
  await cloud.upload(file, path);
  return path;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
