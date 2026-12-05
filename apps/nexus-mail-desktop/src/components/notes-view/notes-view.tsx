// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/notes-view/notes-view.tsx
// Responsibility:   Implements notes-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Chip,
  ConfirmAction,
  Dialog,
  EmptyState,
  Input,
  Select,
  useToast,
} from '@nexus-mail/design-system/web';
import { describeError, type NotesController } from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import {
  addLink,
  cleanTag,
  eventLink,
  filterNotes,
  noteExcerpt,
  removeLink,
  sanitizeOutgoingHtml,
  tagCounts,
} from '@nexus-mail/domain';
import type { Note, NoteFolder, NoteLink } from '@nexus-mail/jmap-client';
import type { Editor } from '@tiptap/react';
import { useApp } from '../../app-context.js';
import { LoadingView } from '../state-views.js';
import { RichEditor } from '../rich-editor/rich-editor.js';
import './notes-view.css';

const AUTOSAVE_MS = 900;

/** One note: title, formatted text saved as it is typed, labels, links to an event or a message, pin, folder and removal. */
function NoteEditor(props: {
  note: Note;
  notes: readonly Note[];
  folders: readonly NoteFolder[];
  events: readonly NoteLink[];
  controller: NotesController;
  onDeleted: () => void;
  onOpenLink: (link: NoteLink) => void;
}) {
  const { note, controller } = props;
  const { translator } = useApp();
  const t = translator.t;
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

  const save = () => {
    const html = editor.current ? sanitizeOutgoingHtml(editor.current.getHTML(), window) : note.html;
    controller.save(note, { title: latest.current.title.trim(), html, tags: latest.current.tags }).then(
      () => {
        setSaved(true);
        setProblem(null);
      },
      () => {
        setProblem(t('notes.saveFailed'));
      },
    );
  };

  const later = () => {
    setSaved(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(save, AUTOSAVE_MS);
  };

  useEffect(
    () => () => {
      // The change typed last is stored when the note is closed or another one is opened.
      if (timer.current !== undefined) {
        clearTimeout(timer.current);
        save();
      }
    },
    [],
  );

  const addTag = () => {
    const tag = cleanTag(tagText);
    setTagText('');
    if (!tag || tags.some((entry) => entry.toLowerCase() === tag.toLowerCase())) return;
    const next = [...tags, tag];
    setTags(next);
    latest.current = { title, tags: next };
    later();
  };

  const options = props.events.filter(
    (link) => !note.links.some((entry) => entry.type === link.type && entry.ref === link.ref),
  );
  const guarded = (work: Promise<unknown>) => {
    work.catch(() => {
      setProblem(t('notes.saveFailed'));
    });
  };

  return (
    <article className="notes-view-form" aria-label={note.title || t('notes.untitled')}>
      <Input
        label={t('notes.noteTitle')}
        value={title}
        onChange={(event) => {
          setTitle(event.target.value);
          latest.current = { title: event.target.value, tags };
          later();
        }}
      />
      <div className="notes-view-actions">
        <Button
          aria-pressed={note.pinned}
          variant={note.pinned ? 'primary' : 'secondary'}
          onClick={() => {
            guarded(controller.setPinned(note, !note.pinned));
          }}
        >
          {note.pinned ? t('notes.unpin') : t('notes.pin')}
        </Button>
        <Select
          label={t('notes.folder')}
          value={note.folderId}
          options={props.folders.map((folder) => ({ value: folder.id, label: folder.name }))}
          onChange={(event) => {
            guarded(controller.move(note, event.target.value));
          }}
        />
        <ConfirmAction
          label={t('notes.delete')}
          title={t('confirm.removeNoteTitle')}
          description={t('confirm.irreversible')}
          target={note.title || t('notes.untitled')}
          confirmLabel={t('notes.delete')}
          cancelLabel={t('actions.cancel')}
          closeLabel={t('actions.close')}
          variant="danger"
          onConfirm={() => {
            props.onDeleted();
            guarded(controller.remove(note));
          }}
        />
      </div>
      <RichEditor
        key={note.id}
        translator={translator}
        label={t('notes.text')}
        initialHtml={note.html}
        editorRef={editor}
        onChange={later}
        onProblem={setProblem}
      />
      <section className="notes-view-tags" aria-label={t('notes.tags')}>
        {tags.map((tag) => (
          <Chip
            key={tag}
            selected
            onSelectedChange={() => {
              const next = tags.filter((entry) => entry !== tag);
              setTags(next);
              latest.current = { title, tags: next };
              later();
            }}
          >
            {`${tag} ×`}
          </Chip>
        ))}
        <Input
          label={t('notes.tagAdd')}
          list={`note-tags-${note.id}`}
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
      <section className="notes-view-links" aria-label={t('notes.links')}>
        <h3>{t('notes.links')}</h3>
        <ul className="notes-view-link-list">
          {note.links.map((link) => (
            <li key={`${link.type}:${link.ref}`} className="notes-view-link">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  props.onOpenLink(link);
                }}
              >
                {link.type === 'message' ? t('notes.linkMessage') : t('notes.linkEvent')}:{' '}
                {link.title || t('notes.untitled')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={t('notes.linkRemove', { title: link.title })}
                onClick={() => {
                  guarded(controller.setLinks(note, removeLink(note.links, link)));
                }}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
        {options.length > 0 ? (
          <Select
            label={t('notes.linkAdd')}
            value=""
            placeholder={t('notes.linkAdd')}
            options={options.map((link, index) => ({
              value: String(index),
              label: `${t('notes.linkEvent')}: ${link.title || t('notes.untitled')}`,
            }))}
            onChange={(event) => {
              const chosen = options[Number(event.target.value)];
              if (chosen) guarded(controller.setLinks(note, addLink(note.links, chosen)));
            }}
          />
        ) : null}
      </section>
      <p role="status" className="notes-view-status">
        {problem ?? (saved ? t('notes.saved') : t('notes.saving'))}
      </p>
    </article>
  );
}

/** Notes: folders, labels and pinned ones in the list, search, and the open note with its editor. */
export function NotesView() {
  const { collaboration, translator, signedOut, openNoteLink } = useApp();
  const t = translator.t;
  const toast = useToast();
  const controller = collaboration.notes;
  const state = useObservable(controller);
  const [query, setQuery] = useState('');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [folderDialog, setFolderDialog] = useState<{ folder: NoteFolder | null; name: string } | null>(null);

  const shown = useMemo(
    () => filterNotes(state.notes, { text: query, tag, folderId, pinnedOnly }),
    [state.notes, query, tag, folderId, pinnedOnly],
  );
  const tags = useMemo(() => tagCounts(state.notes), [state.notes]);
  const selected = state.notes.find((note) => note.id === selectedId) ?? null;
  const root = controller.rootFolder();
  const events = (collaboration.planner?.snapshot().objects ?? [])
    .filter((object) => object['@type'] !== 'Task')
    .sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''))
    .flatMap((object) => eventLink(object) ?? [])
    .slice(0, 50);

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const create = async () => {
    try {
      const created = await controller.create({ title: '', html: '', tags: [] }, folderId);
      if (created) setSelectedId(created.id);
    } catch (error) {
      fail(error);
    }
  };

  const submitFolder = async () => {
    if (!folderDialog || folderDialog.name.trim() === '') return;
    const { folder, name } = folderDialog;
    try {
      if (folder) await controller.renameFolder(folder.id, name.trim());
      else await controller.createFolder(name.trim(), folderId ?? undefined);
      setFolderDialog(null);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <section className="notes-view" aria-label={t('notes.title')}>
      <div className="notes-view-list">
        <div className="notes-view-tools">
          <Input
            label={t('notes.search')}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
          <Select
            label={t('notes.folders')}
            value={folderId ?? ''}
            options={[
              { value: '', label: t('notes.all') },
              ...state.folders.map((folder) => ({
                value: folder.id,
                label: folder.id === root?.id ? t('notes.title') : folder.name,
              })),
            ]}
            onChange={(event) => {
              setFolderId(event.target.value === '' ? null : event.target.value);
            }}
          />
          <Chip selected={pinnedOnly} onSelectedChange={setPinnedOnly}>
            {t('notes.pinnedOnly')}
          </Chip>
          {tags.map((entry) => (
            <Chip
              key={entry.tag}
              selected={tag === entry.tag}
              onSelectedChange={(on) => {
                setTag(on ? entry.tag : null);
              }}
            >
              {`${entry.tag} ${String(entry.count)}`}
            </Chip>
          ))}
          <div className="notes-view-actions">
            <Button variant="primary" disabled={!root} onClick={() => void create()}>
              {t('notes.new')}
            </Button>
            <Button
              disabled={!state.online}
              onClick={() => {
                setFolderDialog({ folder: null, name: '' });
              }}
            >
              {t('notes.folderNew')}
            </Button>
            {folderId !== null && folderId !== root?.id ? (
              <Button
                disabled={!state.online}
                onClick={() => {
                  const folder = state.folders.find((entry) => entry.id === folderId) ?? null;
                  if (folder) setFolderDialog({ folder, name: folder.name });
                }}
              >
                {t('notes.folderRename')}
              </Button>
            ) : null}
          </div>
          {state.pending > 0 ? (
            <span role="status">{t('offline.pending', { count: state.pending })}</span>
          ) : null}
        </div>
        {!state.loaded ? <LoadingView /> : null}
        {state.loaded && shown.length === 0 ? (
          <EmptyState
            title={state.notes.length === 0 ? t('notes.empty') : t('notes.noResults')}
            {...(state.notes.length === 0 ? { description: t('notes.hint') } : {})}
          />
        ) : null}
        <ul className="notes-view-items">
          {shown.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                className="notes-view-item"
                aria-current={selected?.id === note.id ? 'true' : undefined}
                onClick={() => {
                  setSelectedId(note.id);
                }}
              >
                <span className="notes-view-item-title">
                  {note.pinned ? `${t('notes.pinnedOnly')} · ` : ''}
                  {note.title || t('notes.untitled')}
                </span>
                <span className="notes-view-item-date">{noteExcerpt(note)}</span>
                <span className="notes-view-item-date">
                  {translator.formatDate(note.updatedAt, 'date')}
                  {note.tags.length > 0 ? ` · ${note.tags.join(', ')}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="notes-view-editor">
        {selected ? (
          <NoteEditor
            key={selected.id}
            note={selected}
            notes={state.notes}
            folders={state.folders}
            events={events}
            controller={controller}
            onDeleted={() => {
              setSelectedId(null);
            }}
            onOpenLink={openNoteLink}
          />
        ) : (
          <EmptyState title={t('notes.select')} />
        )}
      </div>
      {folderDialog ? (
        <Dialog
          open
          onClose={() => {
            setFolderDialog(null);
          }}
          title={folderDialog.folder ? t('notes.folderRename') : t('notes.folderNew')}
          closeLabel={t('actions.close')}
          footer={
            <>
              {folderDialog.folder ? (
                <Button
                  variant="danger"
                  onClick={() => {
                    const target = folderDialog.folder;
                    if (!target) return;
                    controller.removeFolder(target.id).then(() => {
                      setFolderDialog(null);
                      setFolderId(null);
                    }, fail);
                  }}
                >
                  {t('notes.folderDelete')}
                </Button>
              ) : null}
              <Button
                onClick={() => {
                  setFolderDialog(null);
                }}
              >
                {t('actions.cancel')}
              </Button>
              <Button variant="primary" onClick={() => void submitFolder()}>
                {t('actions.save')}
              </Button>
            </>
          }
        >
          <Input
            label={t('notes.folderName')}
            value={folderDialog.name}
            onChange={(event) => {
              setFolderDialog({ ...folderDialog, name: event.target.value });
            }}
          />
        </Dialog>
      ) : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
