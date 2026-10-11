'use client';

import type { Note, NotesApi } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { panelFrame } from './panel-frame';

export interface NotesPanelProps {
  t: Record<MessageKey, string>;
  api: Pick<NotesApi, 'list' | 'save' | 'remove'>;
  onClose: () => void;
  /** A page of the app instead of a floating window. */
  embedded?: boolean;
}

/** Notes kept in the Notes folder: list, write, edit and remove. */
export function NotesPanel({ t, api, onClose, embedded }: NotesPanelProps) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');

  const load = useCallback(() => {
    api.list().then(setNotes, () => {
      setProblem(t.error);
    });
  }, [api, t.error]);

  useEffect(load, [load]);

  function run(action: Promise<unknown>, after: () => void = () => undefined) {
    action.then(
      () => {
        after();
        setProblem(null);
        load();
      },
      () => {
        setProblem(t.saveFailed);
      },
    );
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <section
      aria-labelledby="nm-notes-title"
      {...panelFrame(
        embedded,
        'nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(560px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl',
      )}
    >
      <h2 id="nm-notes-title" className="text-lg font-semibold">
        {t.notes}
      </h2>
      {notes === null && !problem ? <p className="text-muted">{t.loading}</p> : null}
      {notes?.length === 0 ? <p className="text-muted">{t.noNotes}</p> : null}
      <ul className="flex flex-col gap-2">
        {(notes ?? []).map((note) => (
          <li
            key={note.id}
            className="flex items-start justify-between gap-3 rounded-lg border border-line px-3 py-2"
          >
            <button
              type="button"
              className="flex flex-col text-left"
              onClick={() => {
                setEditing(note.id);
                setTitle(note.title);
                setText(note.text);
              }}
            >
              <span className="font-semibold">{note.title || t.noSubject}</span>
              <span className="line-clamp-2 whitespace-pre-wrap text-muted">{note.text}</span>
            </button>
            <button
              type="button"
              aria-label={`${t.delete} ${note.title || t.noSubject}`}
              onClick={() => {
                run(api.remove(note.id));
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim() && !text.trim()) {
            setProblem(t.noteInvalid);
            return;
          }
          run(api.save(title.trim(), text, editing), () => {
            setEditing(undefined);
            setTitle('');
            setText('');
          });
        }}
      >
        <label className="flex flex-col">
          <span className="text-muted">{t.noteTitle}</span>
          <input
            className={input}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-muted">{t.noteText}</span>
          <textarea
            className={`${input} min-h-32`}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </label>
        <button
          type="submit"
          className="self-start rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
        >
          {editing ? t.save : t.addNote}
        </button>
      </form>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <button type="button" className="self-end rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}
