// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/notes.ts
// Responsibility:   Implements notes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, Email, Note, NoteLink } from '@nexus-mail/jmap-client';
import { escapeHtml } from './bodies.js';

/** Readable text of note markup, for the list preview and for search; block ends become line breaks. */
export function noteText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d{1,6});/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function noteExcerpt(note: Pick<Note, 'text' | 'html'>, length = 140): string {
  const text = (note.text || noteText(note.html)).replace(/\s+/g, ' ').trim();
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

/** Pinned notes first, then the most recently changed. */
export function sortNotes(notes: readonly Note[]): Note[] {
  return [...notes].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      b.updatedAt.localeCompare(a.updatedAt) ||
      a.id.localeCompare(b.id),
  );
}

export interface NoteFilter {
  text?: string;
  tag?: string | null;
  folderId?: string | null;
  pinnedOnly?: boolean;
}

/** Notes matching all the given conditions; the text must appear in the title, the content or a tag. */
export function filterNotes(notes: readonly Note[], filter: NoteFilter): Note[] {
  const needle = (filter.text ?? '').trim().toLowerCase();
  return sortNotes(
    notes.filter((note) => {
      if (filter.folderId && note.folderId !== filter.folderId) return false;
      if (filter.tag && !note.tags.some((tag) => tag.toLowerCase() === filter.tag?.toLowerCase()))
        return false;
      if (filter.pinnedOnly && !note.pinned) return false;
      if (!needle) return true;
      const haystack =
        `${note.title}\n${note.text || noteText(note.html)}\n${note.tags.join(' ')}`.toLowerCase();
      return needle.split(/\s+/).every((word) => haystack.includes(word));
    }),
  );
}

export function tagCounts(notes: readonly Note[]): { tag: string; count: number }[] {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const note of notes)
    for (const tag of note.tags) {
      const known = counts.get(tag.toLowerCase());
      if (known) known.count += 1;
      else counts.set(tag.toLowerCase(), { tag, count: 1 });
    }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function messageLink(email: Pick<Email, 'messageId' | 'subject'>): NoteLink | null {
  const ref = email.messageId?.[0];
  return ref ? { type: 'message', ref, title: email.subject ?? '' } : null;
}

export function eventLink(event: Pick<CalendarEvent, 'uid' | 'title'>): NoteLink | null {
  return event.uid ? { type: 'event', ref: event.uid, title: event.title } : null;
}

export function addLink(links: readonly NoteLink[], link: NoteLink): NoteLink[] {
  return links.some((entry) => entry.type === link.type && entry.ref === link.ref)
    ? [...links]
    : [...links, link];
}

export function removeLink(links: readonly NoteLink[], link: NoteLink): NoteLink[] {
  return links.filter((entry) => !(entry.type === link.type && entry.ref === link.ref));
}

/** The note a message becomes when it is saved as a note: title and quoted content with a link back to it. */
export function noteFromMessage(
  email: Pick<Email, 'subject' | 'messageId' | 'from'>,
  text: string,
): { title: string; html: string; links: NoteLink[] } {
  const link = messageLink(email);
  const sender = (email.from ?? []).map((entry) => entry.name ?? entry.email).join(', ');
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');
  return {
    title: email.subject ?? '',
    html: `${sender ? `<p><strong>${escapeHtml(sender)}</strong></p>` : ''}<blockquote>${paragraphs}</blockquote>`,
    links: link ? [link] : [],
  };
}

/** A tag typed by a person: trimmed, without commas (they separate tags in the stored note) and not too long. */
export function cleanTag(tag: string): string {
  return tag.replace(/[,\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
