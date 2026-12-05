// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/notes/notes.test.tsx
// Responsibility:   Implements notes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Note, NoteFolder } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotesController } from '@nexus-mail/client-core';
import { DEFAULT_ROUTE, type Route } from '../../client/route';
import { MemoryBackend, replicaOf } from '../../client/test-support/replicas';
import { messages } from '../../i18n/messages';
import { NotesPage } from './notes-page';

vi.mock('../rich-editor', async () => {
  const react = await import('react');
  interface FakeProps {
    t: Record<string, string>;
    initialHtml: string;
    editorRef: { current: unknown };
    onChange: () => void;
  }
  return {
    RichEditor: ({ t, initialHtml, editorRef, onChange }: FakeProps) => {
      const state = react.useRef({ html: initialHtml });
      editorRef.current = { getHTML: () => state.current.html };
      return react.createElement('textarea', {
        'aria-label': t['messageBody'],
        defaultValue: initialHtml,
        onChange: (event: { target: { value: string } }) => {
          state.current.html = `<p>${event.target.value}</p>`;
          onChange();
        },
      });
    },
  };
});

const t = messages('pl');
const root: NoteFolder = { id: 'f1', name: 'Notes', parentId: null };
const work: NoteFolder = { id: 'f2', name: 'Praca', parentId: 'f1' };
const zakupy: Note = {
  id: 'n1',
  emailId: 'm1',
  folderId: 'f1',
  title: 'Zakupy',
  html: '<p>mleko</p>',
  text: 'mleko',
  tags: ['dom'],
  pinned: true,
  links: [],
  updatedAt: '2026-10-05T10:00:00Z',
};
const plan: Note = {
  id: 'n2',
  emailId: 'm2',
  folderId: 'f2',
  title: 'Plan projektu',
  html: '<p>etapy</p>',
  text: 'etapy',
  tags: ['praca', 'dom'],
  pinned: false,
  links: [{ type: 'message', ref: '<a@b>', title: 'Oferta' }],
  updatedAt: '2026-10-06T10:00:00Z',
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function setup(options: { item?: string | null; narrow?: boolean; notes?: Note[] } = {}) {
  const notes = new MemoryBackend<Note>(options.notes ?? [zakupy, plan]);
  const api = {
    createFolder: vi.fn(() => Promise.resolve('f9')),
    renameFolder: vi.fn(() => Promise.resolve()),
    removeFolder: vi.fn(() => Promise.resolve()),
    findMessage: vi.fn(() => Promise.resolve(null)),
  };
  const controller = new NotesController({
    api,
    notes: replicaOf('Note', notes),
    folders: replicaOf('NoteFolder', new MemoryBackend<NoteFolder>([root, work])),
    newId: () => 'new-note',
  });
  await controller.start();
  const navigate = vi.fn();
  const onOpenLink = vi.fn();
  const onToast = vi.fn();
  const route: Route = { ...DEFAULT_ROUTE, module: 'notes', item: options.item ?? null };
  render(
    <NotesPage
      t={t}
      locale="pl-PL"
      controller={controller}
      route={route}
      navigate={navigate}
      narrow={options.narrow ?? false}
      targets={{
        message: { type: 'message', ref: '<open@msg>', title: 'Otwarta wiadomość' },
        events: [{ type: 'event', ref: 'u1', title: 'Spotkanie' }],
      }}
      onOpenLink={onOpenLink}
      onToast={onToast}
    />,
  );
  return { controller, notes, api, navigate, onOpenLink, onToast };
}

describe('NotesPage: the list', () => {
  it('lists notes with the pinned one first, with excerpt and tags', async () => {
    await setup();
    const items = within(screen.getByRole('region', { name: t.notes }) as HTMLElement).getAllByRole(
      'button',
      { name: /Zakupy|Plan projektu/ },
    );
    expect(items[0]?.textContent).toContain('Zakupy');
    expect(items[0]?.textContent).toContain(t.pinned);
    expect(items[1]?.textContent).toContain('praca, dom');
    expect(items[1]?.textContent).toContain('etapy');
  });

  it('filters by search, folder, tag and pin', async () => {
    await setup();
    fireEvent.change(screen.getAllByLabelText(t.search)[0] as HTMLElement, { target: { value: 'etapy' } });
    expect(screen.queryByText('Zakupy', { selector: 'span' })).toBeNull();
    fireEvent.change(screen.getAllByLabelText(t.search)[0] as HTMLElement, {
      target: { value: 'nic takiego' },
    });
    expect(screen.getByText(t.noNotesFound)).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText(t.search)[0] as HTMLElement, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Praca' }));
    expect(screen.queryByText('Zakupy', { selector: 'span' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Praca' }));
    fireEvent.click(screen.getByRole('button', { name: /^praca/ }));
    expect(screen.queryByText('Zakupy', { selector: 'span' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.notesAll }));
    fireEvent.click(screen.getByRole('button', { name: t.notesPinned }));
    expect(screen.queryByText('Plan projektu', { selector: 'span' })).toBeNull();
    expect(screen.getByText('Zakupy', { selector: 'span' })).toBeTruthy();
  });

  it('invites to the first note when there are none', async () => {
    await setup({ notes: [] });
    expect(screen.getByText(t.noNotes)).toBeTruthy();
    expect(screen.getByText(t.noNotesHint)).toBeTruthy();
  });

  it('creates a note in the chosen folder and opens it', async () => {
    const { notes, navigate } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Praca' }));
    fireEvent.click(screen.getByRole('button', { name: t.addNote }));
    await waitFor(() => {
      expect(notes.objects.get('new-note')?.folderId).toBe('f2');
    });
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ item: 'new-note' }));
  });

  it('opens a note through the route', async () => {
    const { navigate } = await setup();
    fireEvent.click(screen.getByRole('button', { name: /Plan projektu/ }));
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ item: 'n2' }));
  });

  it('manages folders: creates a subfolder, renames and deletes one', async () => {
    const { api } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.noteFolderNew }));
    fireEvent.change(screen.getByLabelText(t.noteFolderName), { target: { value: 'Dom' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(api.createFolder).toHaveBeenCalledWith('Dom', undefined);
    });
    fireEvent.click(screen.getByRole('button', { name: `${t.rename}: Praca` }));
    fireEvent.change(screen.getByLabelText(t.noteFolderName), { target: { value: 'Firma' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(api.renameFolder).toHaveBeenCalledWith('f2', 'Firma');
    });
    fireEvent.click(screen.getByRole('button', { name: `${t.rename}: Praca` }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.delete }));
    await waitFor(() => {
      expect(api.removeFolder).toHaveBeenCalledWith('f2');
    });
  });

  it('on a narrow screen shows the note instead of the list', async () => {
    await setup({ narrow: true, item: 'n1' });
    expect(screen.getByRole('button', { name: t.back })).toBeTruthy();
    expect(screen.getByLabelText(t.notes, { selector: 'section' }).className).toContain('hidden');
  });
});

describe('NoteEditor', () => {
  it('shows the note and saves what is typed after a pause', async () => {
    const { notes } = await setup({ item: 'n1' });
    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText(t.noteTitle), { target: { value: 'Zakupy na weekend' } });
    expect(screen.getByRole('status').textContent).toBe(t.noteSaving);
    fireEvent.change(screen.getByLabelText(t.messageBody), { target: { value: 'mleko i chleb' } });
    await vi.advanceTimersByTimeAsync(1_000);
    vi.useRealTimers();
    await waitFor(() => {
      expect(notes.objects.get('n1')).toMatchObject({
        title: 'Zakupy na weekend',
        html: '<p>mleko i chleb</p>',
        text: 'mleko i chleb',
      });
    });
    expect(await screen.findByText(t.noteSaved)).toBeTruthy();
  });

  it('adds and removes tags, offering the ones that exist', async () => {
    const { notes } = await setup({ item: 'n1' });
    const input = screen.getByLabelText(t.noteTagAdd);
    fireEvent.change(input, { target: { value: 'pilne' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.change(input, { target: { value: 'DOM' } });
    fireEvent.keyDown(input, { key: ',' });
    expect(screen.getByText('pilne')).toBeTruthy();
    expect(document.querySelectorAll('datalist option')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: `${t.remove} dom` }));
    await waitFor(
      () => {
        expect(notes.objects.get('n1')?.tags).toEqual(['pilne']);
      },
      { timeout: 3_000 },
    );
  });

  it('pins, moves to another folder and deletes', async () => {
    const { notes, navigate } = await setup({ item: 'n1' });
    fireEvent.click(screen.getByRole('button', { name: t.unpin }));
    await waitFor(() => {
      expect(notes.objects.get('n1')?.pinned).toBe(false);
    });
    fireEvent.change(screen.getByLabelText(t.noteFolder), { target: { value: 'f2' } });
    await waitFor(() => {
      expect(notes.objects.get('n1')?.folderId).toBe('f2');
    });
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    await waitFor(() => {
      expect(notes.objects.has('n1')).toBe(false);
    });
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ item: null }));
  });

  it('links a note to the open message or an event, follows and removes links', async () => {
    const { notes, onOpenLink } = await setup({ item: 'n2' });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`${t.noteLinkMessage}: Oferta`) }));
    expect(onOpenLink).toHaveBeenCalledWith(plan.links[0]);
    fireEvent.change(screen.getByLabelText(t.noteLinkAdd), { target: { value: '1' } });
    await waitFor(() => {
      expect(notes.objects.get('n2')?.links).toHaveLength(2);
    });
    fireEvent.click(screen.getByRole('button', { name: `${t.remove} Oferta` }));
    await waitFor(() => {
      expect(notes.objects.get('n2')?.links).toEqual([{ type: 'event', ref: 'u1', title: 'Spotkanie' }]);
    });
  });

  it('goes back on a narrow screen', async () => {
    const { navigate } = await setup({ item: 'n1', narrow: true });
    fireEvent.click(screen.getByRole('button', { name: t.back }));
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ item: null }));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
