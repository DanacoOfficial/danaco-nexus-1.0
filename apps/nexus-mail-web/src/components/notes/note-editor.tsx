// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/notes/note-editor.tsx
// Responsibility:   Implements note-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { addLink, cleanTag, removeLink, sanitizeOutgoingHtml, tagCounts } from '@nexus-mail/domain';
import type { Editor } from '@tiptap/react';
import type { Note, NoteFolder, NoteLink } from '@nexus-mail/jmap-client';
import { useEffect, useRef, useState } from 'react';
import type { NoteEdit } from '@nexus-mail/client-core';
import type { MessageKey } from '../../i18n/messages';
import { RichEditor } from '../rich-editor';

const AUTOSAVE_MS = 900;
const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export interface LinkTargets {
  /** The message open in the mail module, which a note can be linked to. */
  message: NoteLink | null;
  events: NoteLink[];
}

export interface NoteEditorProps {
  t: Record<MessageKey, string>;
  note: Note;
  notes: readonly Note[];
  folders: readonly NoteFolder[];
  targets: LinkTargets;
  onSave: (note: Note, edit: NoteEdit) => Promise<void>;
  onLinks: (note: Note, links: NoteLink[]) => Promise<void>;
  onPin: (note: Note) => Promise<void>;
  onMove: (note: Note, folderId: string) => Promise<void>;
  onDelete: (note: Note) => Promise<void>;
  onOpenLink: (link: NoteLink) => void;
  onBack?: () => void;
}

/** One note: title, formatted text saved as it is typed, tags, links to a message or an event, pin, folder and removal. */
export function NoteEditor(props: NoteEditorProps) {
  const { t, note } = props;
  const editor = useRef<Editor | null>(null);
  const [title, setTitle] = useState(note.title);
  const [tags, setTags] = useState(note.tags);
  const [tagText, setTagText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ title, tags });
  latest.current = { title, tags };
  const known = tagCounts(props.notes).map((entry) => entry.tag);

  function save() {
    const html = editor.current ? sanitizeOutgoingHtml(editor.current.getHTML(), window) : note.html;
    props.onSave(note, { title: latest.current.title.trim(), html, tags: latest.current.tags }).then(
      () => {
        setSaved(true);
        setProblem(null);
      },
      () => {
        setProblem(t.saveFailed);
      },
    );
  }

  function later() {
    setSaved(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(save, AUTOSAVE_MS);
  }

  useEffect(
    () => () => {
      if (timer.current !== undefined) {
        clearTimeout(timer.current);
        save();
      }
      // The change typed last is stored when the note is closed or another one is opened.
    },
    [],
  );

  function addTag() {
    const tag = cleanTag(tagText);
    setTagText('');
    if (!tag || tags.some((entry) => entry.toLowerCase() === tag.toLowerCase())) return;
    setTags([...tags, tag]);
    latest.current = { title, tags: [...tags, tag] };
    later();
  }

  const options = [props.targets.message, ...props.targets.events].filter(
    (link): link is NoteLink =>
      link !== null && !note.links.some((entry) => entry.type === link.type && entry.ref === link.ref),
  );

  return (
    <article
      aria-label={note.title || t.noSubject}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        {props.onBack ? (
          <button type="button" className="rounded-lg px-3 py-1.5 hover:bg-hover" onClick={props.onBack}>
            {t.back}
          </button>
        ) : null}
        <input
          aria-label={t.noteTitle}
          placeholder={t.noteTitle}
          className={`${field} min-w-0 flex-1 text-lg font-semibold`}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            latest.current = { title: event.target.value, tags };
            later();
          }}
        />
        <button
          type="button"
          aria-pressed={note.pinned}
          className={`rounded-lg px-3 py-1.5 hover:bg-hover ${note.pinned ? 'font-semibold text-accent' : ''}`}
          onClick={() => {
            void props.onPin(note);
          }}
        >
          {note.pinned ? t.unpin : t.pin}
        </button>
        <select
          aria-label={t.noteFolder}
          className={field}
          value={note.folderId}
          onChange={(event) => {
            void props.onMove(note, event.target.value);
          }}
        >
          {props.folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-lg px-3 py-1.5 text-danger hover:bg-hover"
          onClick={() => {
            void props.onDelete(note);
          }}
        >
          {t.delete}
        </button>
      </div>
      <RichEditor
        key={note.id}
        t={t}
        initialHtml={note.html}
        editorRef={editor}
        onChange={later}
        onProblem={setProblem}
      />
      <section aria-label={t.noteTags} className="flex flex-wrap items-center gap-2">
        {tags.map((tag) => (
          <span key={tag} className="flex items-center gap-1 rounded-full border border-line px-3 py-1">
            {tag}
            <button
              type="button"
              aria-label={`${t.remove} ${tag}`}
              className="rounded px-1 hover:bg-hover"
              onClick={() => {
                const next = tags.filter((entry) => entry !== tag);
                setTags(next);
                latest.current = { title, tags: next };
                later();
              }}
            >
              ×
            </button>
          </span>
        ))}
        <input
          list={`note-tags-${note.id}`}
          aria-label={t.noteTagAdd}
          placeholder={t.noteTagAdd}
          className={`${field} w-40`}
          value={tagText}
          onChange={(event) => {
            setTagText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              addTag();
            }
          }}
          onBlur={addTag}
        />
        <datalist id={`note-tags-${note.id}`}>
          {known
            .filter((tag) => !tags.includes(tag))
            .map((tag) => (
              <option key={tag} value={tag} />
            ))}
        </datalist>
      </section>
      <section aria-label={t.noteLinks} className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.noteLinks}</h2>
        <ul className="flex flex-wrap gap-2">
          {note.links.map((link) => (
            <li
              key={`${link.type}:${link.ref}`}
              className="flex items-center gap-1 rounded-lg border border-line px-3 py-1"
            >
              <button
                type="button"
                className="text-accent hover:underline"
                onClick={() => {
                  props.onOpenLink(link);
                }}
              >
                {link.type === 'message' ? t.noteLinkMessage : t.noteLinkEvent}: {link.title || t.noSubject}
              </button>
              <button
                type="button"
                aria-label={`${t.remove} ${link.title}`}
                className="rounded px-1 hover:bg-hover"
                onClick={() => {
                  void props.onLinks(note, removeLink(note.links, link));
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        {options.length > 0 ? (
          <select
            aria-label={t.noteLinkAdd}
            className={`${field} self-start`}
            value=""
            onChange={(event) => {
              const chosen = options[Number(event.target.value)];
              if (chosen) void props.onLinks(note, addLink(note.links, chosen));
            }}
          >
            <option value="">{t.noteLinkAdd}</option>
            {options.map((link, index) => (
              <option key={`${link.type}:${link.ref}`} value={index}>
                {link.type === 'message' ? t.noteLinkMessage : t.noteLinkEvent}: {link.title || t.noSubject}
              </option>
            ))}
          </select>
        ) : null}
      </section>
      <p role="status" className="text-xs text-muted">
        {problem ?? (saved ? t.noteSaved : t.noteSaving)}
      </p>
    </article>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
