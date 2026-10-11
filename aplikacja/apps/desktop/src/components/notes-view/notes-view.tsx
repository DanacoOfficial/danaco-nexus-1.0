import { useMemo, useState } from 'react';
import { Button, EmptyState, Input, Textarea, useToast } from '@nexus-mail/design-system/web';
import { describeError, savePlainNoteOffline } from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { sortNotes } from '@nexus-mail/domain';
import type { Note } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { LoadingView } from '../state-views.js';
import './notes-view.css';

interface Draft {
  /** The note being edited; null for a new one. */
  note: Note | null;
  title: string;
  text: string;
}

export function NotesView() {
  const { collaboration, translator, signedOut } = useApp();
  const t = translator.t;
  const toast = useToast();
  const controller = collaboration.notes;
  const state = useObservable(controller);
  const [draft, setDraft] = useState<Draft | null>(null);
  const notes = useMemo(() => sortNotes(state.notes), [state.notes]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    if (!draft) return;
    try {
      const saved = await savePlainNoteOffline(controller, draft.title, draft.text, draft.note);
      setDraft({ ...draft, note: saved });
      toast.show({ title: t('states.saved'), tone: 'success' });
    } catch (error) {
      fail(error);
    }
  };

  const remove = async () => {
    if (!draft?.note) return;
    try {
      await controller.remove(draft.note);
      setDraft(null);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <section className="notes-view" aria-label={t('notes.title')}>
      <div className="notes-view-list">
        <div className="notes-view-tools">
          <Button
            variant="primary"
            onClick={() => {
              setDraft({ note: null, title: '', text: '' });
            }}
          >
            {t('notes.new')}
          </Button>
          {state.pending > 0 ? <span role="status">{t('offline.pending', { count: state.pending })}</span> : null}
        </div>
        {!state.loaded ? <LoadingView /> : null}
        {state.loaded && notes.length === 0 ? <EmptyState title={t('notes.empty')} /> : null}
        <ul className="notes-view-items">
          {notes.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                className="notes-view-item"
                aria-current={draft?.note?.id === note.id ? 'true' : undefined}
                onClick={() => {
                  setDraft({ note, title: note.title, text: note.text });
                }}
              >
                <span className="notes-view-item-title">{note.title || t('notes.untitled')}</span>
                <span className="notes-view-item-date">{translator.formatDate(note.updatedAt, 'date')}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="notes-view-editor">
        {draft ? (
          <form
            className="notes-view-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <Input
              label={t('notes.noteTitle')}
              value={draft.title}
              onChange={(event) => {
                setDraft({ ...draft, title: event.target.value });
              }}
            />
            <Textarea
              label={t('notes.text')}
              rows={16}
              value={draft.text}
              onChange={(event) => {
                setDraft({ ...draft, text: event.target.value });
              }}
            />
            <div className="notes-view-actions">
              <Button type="submit" variant="primary">
                {t('actions.save')}
              </Button>
              {draft.note ? (
                <Button variant="danger" onClick={() => void remove()}>
                  {t('notes.delete')}
                </Button>
              ) : null}
            </div>
          </form>
        ) : (
          <EmptyState title={t('notes.title')} />
        )}
      </div>
    </section>
  );
}
