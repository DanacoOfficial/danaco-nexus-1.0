// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/nexus-links.ts
// Responsibility:   Implements nexus-links.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { ATTACHMENTS_FOLDER, safeSegment } from './document-attachments.js';

export const PAGES_FOLDER = `${ATTACHMENTS_FOLDER}/Strony`;

const MAX_TITLE = 200;

export function conversationUrl(issuer: string, conversationId: string): string {
  return `${issuer}/c/${encodeURIComponent(conversationId)}`;
}

export function calendarEventUrl(issuer: string, title: string, address: string): string {
  const query = new URLSearchParams({
    nowe: '1',
    tytul: title.slice(0, MAX_TITLE),
    opis: address,
  });
  return `${issuer}/m/kalendarz?${query}`;
}

export function pageAsMarkdown(page: { title: string; url: string; text: string }): File {
  const title = page.title.trim() || page.url;
  const body = `# ${title}\n\n${page.url}\n\n${page.text.trim()}\n`;
  return new File([body], `${safeSegment(title).slice(0, MAX_TITLE)}.md`, {
    type: 'text/markdown',
  });
}

/** `?open=` of the new tab, written by the Nexus links "Open in Nexus One": web addresses only. */
export function addressToOpen(search: string): string | undefined {
  const raw = new URLSearchParams(search).get('open');
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
