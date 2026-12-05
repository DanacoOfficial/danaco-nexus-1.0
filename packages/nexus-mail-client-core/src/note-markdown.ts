// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/note-markdown.ts
// Responsibility:   Implements note-markdown.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { escapeHtml } from '@nexus-mail/domain';
import type { Note } from '@nexus-mail/jmap-client';
import type { NotesController } from './collab/notes-controller.js';

/**
 * Formatting for the notes of the native apps, which have no HTML editor on the phone: a note is typed as text
 * with a few marks and stored as the HTML the other apps' editors read.
 *
 * - `**bold**`, `*italic*` and `[text](https://address)` inside a line;
 * - `# heading` and `## subheading`, `- item`, `1. item`, `> quote` at the start of a line;
 * - a blank line starts a new paragraph.
 */

const SAFE_ADDRESS = /^(?:https?:\/\/|mailto:)[^\s"'<>]+$/i;

/** Inline marks of one already escaped line. */
function inline(escaped: string): string {
  return escaped
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (whole, label: string, address: string) => {
      // `escapeHtml` writes an ampersand as `&#38;`; the address is judged as the person typed it.
      const plain = address.replace(/&(?:amp|#38);/g, '&');
      return SAFE_ADDRESS.test(plain) ? `<a href="${address}">${label}</a>` : whole;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*(?!\*)/g, '$1<em>$2</em>');
}

type Block =
  | { kind: 'p'; lines: string[] }
  | { kind: 'h'; level: 2 | 3; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }
  | { kind: 'quote'; lines: string[] };

/** The HTML of a note typed with the marks above. */
export function noteHtmlFromMarks(text: string): string {
  const blocks: Block[] = [];
  const last = () => blocks[blocks.length - 1];
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (line.trim() === '') {
      blocks.push({ kind: 'p', lines: [] });
      continue;
    }
    const heading = /^(#{1,2})\s+(.*)$/.exec(line);
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const number = /^\d+[.)]\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    const tail = last();
    if (heading) blocks.push({ kind: 'h', level: heading[1] === '#' ? 2 : 3, text: heading[2] ?? '' });
    else if (bullet) {
      if (tail?.kind === 'ul') tail.items.push(bullet[1] ?? '');
      else blocks.push({ kind: 'ul', items: [bullet[1] ?? ''] });
    } else if (number) {
      if (tail?.kind === 'ol') tail.items.push(number[1] ?? '');
      else blocks.push({ kind: 'ol', items: [number[1] ?? ''] });
    } else if (quote) {
      if (tail?.kind === 'quote') tail.lines.push(quote[1] ?? '');
      else blocks.push({ kind: 'quote', lines: [quote[1] ?? ''] });
    } else if (tail?.kind === 'p') tail.lines.push(line);
    else blocks.push({ kind: 'p', lines: [line] });
  }
  return blocks
    .map((block) => {
      switch (block.kind) {
        case 'h':
          return `<h${String(block.level)}>${inline(escapeHtml(block.text))}</h${String(block.level)}>`;
        case 'ul':
        case 'ol':
          return `<${block.kind}>${block.items.map((item) => `<li><p>${inline(escapeHtml(item))}</p></li>`).join('')}</${block.kind}>`;
        case 'quote':
          return `<blockquote><p>${block.lines.map((line) => inline(escapeHtml(line))).join('<br>')}</p></blockquote>`;
        case 'p':
          return block.lines.length === 0
            ? ''
            : `<p>${block.lines.map((line) => inline(escapeHtml(line))).join('<br>')}</p>`;
      }
    })
    .join('');
}

export interface NoteTextEdit {
  title: string;
  text: string;
  tags: string[];
}

/**
 * Saves the note being edited in the copy on this device. Its HTML is rewritten only when the text changed, so
 * formatting made in another app survives a save that touched only the title or the labels.
 */
export async function saveFormattedNote(
  notes: NotesController,
  edit: NoteTextEdit,
  existing: Note | null,
  folderId: string | null,
): Promise<Note | null> {
  if (existing) {
    await notes.save(existing, {
      title: edit.title,
      html: edit.text === existing.text ? existing.html : noteHtmlFromMarks(edit.text),
      tags: edit.tags,
    });
    return notes.snapshot().notes.find((note) => note.id === existing.id) ?? null;
  }
  return notes.create({ title: edit.title, html: noteHtmlFromMarks(edit.text), tags: edit.tags }, folderId);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
