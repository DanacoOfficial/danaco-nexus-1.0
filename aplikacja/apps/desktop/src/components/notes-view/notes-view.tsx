import { useState } from 'react';
import { Button, EmptyState, Input, Textarea, useToast } from '@nexus-mail/design-system/web';
import { describeError } from '@nexus-mail/client-core';
import type { Note } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { useLoad } from '@nexus-mail/client-core/react';
import { FailureView, LoadingView } from '../state-views.js';
import './notes-view.css';

interface Draft {
  id: string | null;
  title: string;
  text: string;
}

export function NotesView() {
  const { account, translator, signedOut } = useApp();
  const t = translator.t;
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const loaded = useLoad(async () => (await account.notes()).list(), [account]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const open = (note: Note) => {
    setDraft({ id: note.id, title: note.title, text: note.text });
  };

  const save = async () => {
    if (!draft) return;
    try {
      const id = await (await account.notes()).save(draft.title, draft.text, draft.id ?? undefined);
      setDraft({ ...draft, id });
      toast.show({ title: t('states.saved'), tone: 'success' });
      loaded.reload();
    } catch (error) {
      fail(error);
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    try {
      await (await account.notes()).remove(draft.id);
      setDraft(null);
      loaded.reload();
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
              setDraft({ id: null, title: '', text: '' });
            }}
          >
            {t('notes.new')}
          </Button>
        </div>
        {loaded.status === 'loading' ? <LoadingView /> : null}
        {loaded.status === 'failed' ? <FailureView error={loaded.error} onRetry={loaded.reload} /> : null}
        {loaded.status === 'ready' && loaded.data.length === 0 ? (
          <EmptyState title={t('notes.empty')} />
        ) : null}
        {loaded.status === 'ready' ? (
          <ul className="notes-view-items">
            {loaded.data.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  className="notes-view-item"
                  aria-current={draft?.id === note.id ? 'true' : undefined}
                  onClick={() => {
                    open(note);
                  }}
                >
                  <span className="notes-view-item-title">{note.title || t('notes.untitled')}</span>
                  <span className="notes-view-item-date">
                    {translator.formatDate(note.updatedAt, 'date')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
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
              {draft.id ? (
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
