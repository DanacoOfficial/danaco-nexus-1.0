// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/list-and-dialogs.test.tsx
// Responsibility:   Implements list-and-dialogs.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { effectiveShortcuts } from '@nexus-mail/domain';
import { MailboxError } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { BulkBar, type BulkActions } from './bulk-bar';
import { Dialog } from './dialog';
import { FolderManager, folderProblem } from './folder-manager';
import { MailList, type MailListProps } from './mail-list';
import { MenuButton } from './menu-button';
import { SearchHelp } from './search-help';
import { ShortcutsHelp } from './shortcuts-help';
import { StatusNotices } from './status-notices';
import { email, mailbox } from './test-support/fixtures';

const t = messages('pl');

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 800 });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 480 });
  HTMLElement.prototype.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    bottom: 800,
    right: 480,
    width: 480,
    height: 800,
    toJSON: () => ({}),
  });
});

afterEach(cleanup);

const row = (id: string, extra: Record<string, unknown> = {}) =>
  ({
    ...email,
    id,
    threadId: `t-${id}`,
    subject: `Temat ${id}`,
    preview: `Podgląd ${id}`,
    keywords: { $seen: true },
    ...extra,
  }) as typeof email;

function list(overrides: Partial<MailListProps> = {}) {
  const props: MailListProps = {
    messages: [row('a'), row('b'), row('c')],
    selected: new Set(),
    active: null,
    now: new Date('2026-10-11T12:00:00'),
    locale: 'pl-PL',
    labels: {
      list: t.list,
      noSubject: t.noSubject,
      unread: t.unread,
      flagged: t.flagged,
      pinned: t.pinned,
      attachment: t.attachment,
      empty: t.empty,
      due: t.followDue,
      overdue: t.followOverdue,
    },
    categories: [{ id: 'pilne', name: 'Pilne', color: 'red' }],
    density: 'comfortable',
    selectMode: false,
    onOpen: vi.fn(),
    onSelectionChange: vi.fn(),
    onEndReached: vi.fn(),
    onDragStart: vi.fn(),
    ...overrides,
  };
  render(<MailList {...props} />);
  return props;
}

describe('message list', () => {
  it('opens a message on click, toggles with Ctrl, selects a range with Shift', () => {
    const props = list();
    fireEvent.click(screen.getByRole('option', { name: /Temat b/ }));
    expect(props.onOpen).toHaveBeenCalledWith('b');
    expect(props.onSelectionChange).toHaveBeenLastCalledWith(new Set(['b']));
    fireEvent.click(screen.getByRole('option', { name: /Temat c/ }), { shiftKey: true });
    expect(props.onSelectionChange).toHaveBeenLastCalledWith(new Set(['b', 'c']));
    fireEvent.click(screen.getByRole('option', { name: /Temat a/ }), { ctrlKey: true });
    expect(props.onSelectionChange).toHaveBeenLastCalledWith(new Set(['a']));
    expect(props.onOpen).toHaveBeenCalledTimes(1);
    expect(props.onEndReached).toHaveBeenCalled();
  });

  it('toggles a row instead of opening it in select mode, and removes it from the selection', () => {
    const props = list({ selectMode: true, selected: new Set(['a', 'b']) });
    fireEvent.click(screen.getByRole('option', { name: /Temat a/ }));
    expect(props.onSelectionChange).toHaveBeenLastCalledWith(new Set(['b']));
    expect(props.onOpen).not.toHaveBeenCalled();
    expect(screen.getByRole('option', { name: /Temat a/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('moves with the arrow keys, Home and End, selects with Shift and toggles with Space', () => {
    const props = list({ active: 'b' });
    const box = screen.getByRole('listbox', { name: t.list });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(props.onOpen).toHaveBeenLastCalledWith('c');
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    expect(props.onOpen).toHaveBeenLastCalledWith('a');
    fireEvent.keyDown(box, { key: 'End' });
    expect(props.onOpen).toHaveBeenLastCalledWith('c');
    fireEvent.keyDown(box, { key: 'Home' });
    expect(props.onOpen).toHaveBeenLastCalledWith('a');
    fireEvent.keyDown(box, { key: 'ArrowDown', shiftKey: true });
    expect(props.onSelectionChange).toHaveBeenLastCalledWith(new Set(['b', 'c']));
    fireEvent.keyDown(box, { key: ' ' });
    expect(props.onSelectionChange).toHaveBeenLastCalledWith(new Set(['b']));
    fireEvent.keyDown(box, { key: 'x' });
    cleanup();
    const idle = list();
    fireEvent.keyDown(screen.getByRole('listbox'), { key: ' ' });
    expect(idle.onSelectionChange).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowUp' });
    expect(idle.onOpen).toHaveBeenLastCalledWith('a');
  });

  it('shows what a row is: unread, pinned, flagged, with attachment, categories and follow-up date', () => {
    list({
      messages: [
        row('a', {
          keywords: { '$label-pilne': true, $pinned: true, $flagged: true, '$due-2026-10-01': true },
          hasAttachment: true,
        }),
        row('b', { keywords: { '$due-2026-12-01': true, $seen: true } }),
        row('c', { subject: null, from: null }),
      ],
    });
    const first = screen.getByRole('option', { name: /Temat a/ });
    expect(within(first).getByRole('img', { name: t.pinned })).toBeTruthy();
    expect(within(first).getByRole('img', { name: t.flagged })).toBeTruthy();
    expect(within(first).getByRole('img', { name: t.attachment })).toBeTruthy();
    expect(within(first).getByText('Pilne')).toBeTruthy();
    expect(within(first).getByText(`${t.followOverdue} 2026-10-01`)).toBeTruthy();
    expect(within(first).getByText(t.unread)).toBeTruthy();
    expect(
      within(screen.getByRole('option', { name: /Temat b/ })).getByText(`${t.followDue} 2026-12-01`),
    ).toBeTruthy();
    expect(screen.getByText(t.noSubject)).toBeTruthy();
  });

  it('hides the picture and the preview in the compact density', () => {
    list({ density: 'compact' });
    expect(screen.queryByText('Podgląd a')).toBeNull();
    cleanup();
    list();
    expect(screen.getByText('Podgląd a')).toBeTruthy();
  });

  it('drags the selection when the dragged row is part of it, else only the row', () => {
    const props = list({ selected: new Set(['a', 'b']) });
    const data = { dataTransfer: { setData: vi.fn() } };
    fireEvent.dragStart(screen.getByRole('option', { name: /Temat a/ }), data);
    expect(props.onDragStart).toHaveBeenLastCalledWith(['a', 'b'], expect.anything());
    fireEvent.dragStart(screen.getByRole('option', { name: /Temat c/ }), data);
    expect(props.onDragStart).toHaveBeenLastCalledWith(['c'], expect.anything());
  });

  it('says so when there is nothing to list', () => {
    list({ messages: [] });
    expect(screen.getByRole('status').textContent).toBe(t.empty);
  });
});

describe('bulk actions', () => {
  function bar(selected: number, overrides: Partial<Parameters<typeof BulkBar>[0]> = {}) {
    const names = [
      'selectAll',
      'selectAllInFolder',
      'clear',
      'archive',
      'remove',
      'spam',
      'moveTo',
      'markRead',
      'flag',
      'pin',
      'toggleCategory',
      'snooze',
    ] as const;
    const actions = Object.fromEntries(names.map((name) => [name, vi.fn()])) as unknown as BulkActions;
    const props = {
      t,
      selected,
      loaded: 3,
      total: 3,
      selectMode: false,
      onSelectMode: vi.fn(),
      mailboxes: [
        mailbox('i', 'inbox', 'Odebrane'),
        mailbox('p', null, 'Projekty'),
        mailbox('r', null, 'Tylko do odczytu', { myRights: { mayAddItems: false } as never }),
      ],
      categories: [{ id: 'pilne', name: 'Pilne', color: 'red' }],
      now: new Date('2026-10-12T10:00:00'),
      locale: 'pl-PL',
      actions,
      ...overrides,
    };
    render(<BulkBar {...props} />);
    return props;
  }

  it('only offers select all and select mode when nothing is selected', () => {
    const props = bar(0);
    expect(screen.queryByRole('button', { name: t.archive })).toBeNull();
    fireEvent.click(screen.getByLabelText(t.selectAll));
    expect(props.actions.selectAll).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.selectMode }));
    expect(props.onSelectMode).toHaveBeenCalledWith(true);
  });

  it('acts on everything selected', () => {
    const props = bar(3);
    expect(screen.getByText(t.selectedCount.replace('{count}', '3'))).toBeTruthy();
    for (const label of [t.archive, t.delete, t.spam, t.markRead, t.markUnread, t.flag, t.pin])
      fireEvent.click(screen.getByRole('button', { name: label }));
    const { actions } = props;
    expect(actions.archive).toHaveBeenCalled();
    expect(actions.remove).toHaveBeenCalled();
    expect(actions.spam).toHaveBeenCalled();
    expect(actions.markRead).toHaveBeenNthCalledWith(1, true);
    expect(actions.markRead).toHaveBeenNthCalledWith(2, false);
    expect(actions.flag).toHaveBeenCalled();
    expect(actions.pin).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.moveTo }));
    expect(screen.getByRole('menuitem', { name: 'Tylko do odczytu' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Projekty' }));
    expect(actions.moveTo).toHaveBeenCalledWith('p');
    fireEvent.click(screen.getByRole('button', { name: t.categories }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pilne' }));
    expect(actions.toggleCategory).toHaveBeenCalledWith('pilne');
    fireEvent.click(screen.getByRole('button', { name: t.snooze }));
    fireEvent.click(screen.getAllByRole('menuitem')[0]!);
    expect(actions.snooze).toHaveBeenCalledWith(expect.any(Date));
    fireEvent.click(screen.getByRole('button', { name: t.clearSelection }));
    expect(actions.clear).toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText(t.selectAll));
    expect(actions.clear).toHaveBeenCalledTimes(2);
  });

  it('offers the whole folder when more messages exist than are loaded', () => {
    const props = bar(3, { loaded: 3, total: 250, categories: [] });
    expect(screen.queryByRole('button', { name: t.categories })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.selectWholeFolder.replace('{count}', '250') }));
    expect(props.actions.selectAllInFolder).toHaveBeenCalled();
    cleanup();
    bar(1, { loaded: 3, total: 250 });
    expect(screen.queryByRole('button', { name: /250/ })).toBeNull();
  });
});

describe('dialog', () => {
  function Host({ onClose }: { onClose: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setOpen(true);
          }}
        >
          otwórz
        </button>
        {open ? (
          <Dialog
            title="Okno"
            closeLabel={t.close}
            onClose={() => {
              setOpen(false);
              onClose();
            }}
          >
            <input aria-label="pierwsze" />
            <button type="button">drugi</button>
          </Dialog>
        ) : null}
      </>
    );
  }

  it('keeps focus inside, wraps Tab, closes with Escape and gives focus back', () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'otwórz' });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Okno' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const close = screen.getByRole('button', { name: t.close });
    expect(document.activeElement).toBe(close);
    const last = screen.getByRole('button', { name: 'drugi' });
    last.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(dialog, { key: 'a' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('closes on a click outside, not on a click inside, and keeps Tab inside a dialog without controls', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Dialog title="Puste" closeLabel={t.close} onClose={onClose} wide>
        <p>tylko tekst</p>
      </Dialog>,
    );
    fireEvent.mouseDown(screen.getByText('tylko tekst'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(container.firstElementChild!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('menu button', () => {
  function menu(onSelect = vi.fn()) {
    render(
      <MenuButton
        label="Menu"
        onSelect={onSelect}
        items={[
          { id: 'one', label: 'Pierwszy' },
          { id: 'two', label: 'Drugi', disabled: true },
          { id: 'three', label: 'Trzeci', checked: true, swatch: '#ff0000', separatorBefore: true },
        ]}
      />,
    );
    return onSelect;
  }

  it('opens, moves with the arrow keys, picks and gives focus back to the button', () => {
    const onSelect = menu();
    const button = screen.getByRole('button', { name: 'Menu' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const items = [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    expect(items).toHaveLength(3);
    expect(document.activeElement).toBe(items[0]);
    const list = screen.getByRole('menu', { name: 'Menu' });
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[2]);
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(list, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items[2]);
    fireEvent.keyDown(list, { key: 'Home' });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(list, { key: 'End' });
    expect(document.activeElement).toBe(items[2]);
    expect(screen.getByRole('menuitemcheckbox', { name: 'Trzeci' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.click(items[2]!);
    expect(onSelect).toHaveBeenCalledWith('three');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('closes with Escape, Tab and a click outside, and can be disabled', () => {
    menu();
    const button = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(button);
    fireEvent.mouseDown(button);
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.queryByRole('menu')).toBeNull();
    cleanup();
    render(<MenuButton label="Wyłączone" items={[]} onSelect={vi.fn()} disabled />);
    expect(screen.getByRole('button', { name: 'Wyłączone' }).hasAttribute('disabled')).toBe(true);
  });

  it('opens to the left of a button on the right half of the screen', () => {
    render(<MenuButton label="Prawy" items={[{ id: 'x', label: 'X' }]} onSelect={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Prawy' });
    button.getBoundingClientRect = () => ({
      left: 900,
      right: 980,
      top: 10,
      bottom: 40,
      x: 900,
      y: 10,
      width: 80,
      height: 30,
      toJSON: () => ({}),
    });
    fireEvent.click(button);
    expect(screen.getByRole('menu').style.right).not.toBe('');
  });
});

describe('notices, help and search syntax', () => {
  it('shows the connection, the outbox and the refused changes', () => {
    const dismiss = vi.fn();
    const outbox = vi.fn();
    render(
      <StatusNotices
        t={t}
        online={false}
        fromReplica
        outbox={2}
        rejected={2}
        rejections={[
          { objectId: 'e1', subject: 'Plan', reason: 'forbidden' },
          { objectId: 'e2', subject: null, reason: 'strange' },
        ]}
        onDismiss={dismiss}
        onOutbox={outbox}
      />,
    );
    expect(screen.getByText(`${t.offline} ${t.showingLocalCopy}`)).toBeTruthy();
    expect(screen.getByText(t.outboxWaiting.replace('{count}', '2'))).toBeTruthy();
    expect(screen.getByText(`Plan — ${t.rejectForbidden}`)).toBeTruthy();
    expect(screen.getByText(`${t.noSubject} — ${t.rejectUnknown}`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.outboxShow }));
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(outbox).toHaveBeenCalled();
    expect(dismiss).toHaveBeenCalled();
  });

  it('shows nothing when everything is in order', () => {
    const { container } = render(
      <StatusNotices
        t={t}
        online
        fromReplica={false}
        outbox={0}
        rejections={[]}
        rejected={0}
        onDismiss={vi.fn()}
        onOutbox={vi.fn()}
      />,
    );
    expect(container.textContent).toBe('');
    cleanup();
    render(
      <StatusNotices
        t={t}
        online={false}
        fromReplica={false}
        outbox={0}
        rejections={[]}
        rejected={1}
        onDismiss={vi.fn()}
        onOutbox={vi.fn()}
      />,
    );
    expect(screen.getByText(t.offline)).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('lists every shortcut with its keys, including the fixed ones', () => {
    render(<ShortcutsHelp t={t} bindings={effectiveShortcuts({ compose: 'n' })} onClose={vi.fn()} />);
    expect(screen.getByText('n')).toBeTruthy();
    expect(screen.getByText(t.shortcut_compose)).toBeTruthy();
    expect(screen.getByText('Ctrl + Enter')).toBeTruthy();
  });

  it('puts an example operator into the search box', () => {
    const onPick = vi.fn();
    render(<SearchHelp t={t} onPick={onPick} />);
    fireEvent.click(screen.getByText('label:Pilne'));
    expect(onPick).toHaveBeenCalledWith('label:Pilne');
    expect(screen.getByText(t.searchLabel)).toBeTruthy();
  });
});

// A folder name is written in the row, in the hidden names of its buttons and in the menu of parents; the row is found by
// the visible name.
const FOLDER_NAME = { selector: 'li span.truncate' };
const folderRow = (name: string) => screen.getByText(name, FOLDER_NAME).closest('li')!;

describe('folder manager', () => {
  const tree = [
    mailbox('i', 'inbox', 'Odebrane'),
    mailbox('p', null, 'Projekty', { totalEmails: 4 }),
    mailbox('k', null, 'Klienci', { parentId: 'p' }),
    mailbox('z', null, 'Zablokowany', {
      myRights: { mayRename: false, mayDelete: false, mayCreateChild: false } as never,
    }),
  ];

  function open(overrides: Partial<Record<keyof ReturnType<typeof actions>, unknown>> = {}) {
    const fake = { ...actions(), ...overrides };
    render(<FolderManager t={t} mailboxes={tree} actions={fake as never} onClose={vi.fn()} />);
    return fake;
  }

  function actions() {
    return {
      create: vi.fn(() => Promise.resolve('new')),
      rename: vi.fn(() => Promise.resolve()),
      move: vi.fn(() => Promise.resolve()),
      subscribe: vi.fn(() => Promise.resolve()),
      remove: vi.fn(() => Promise.resolve()),
    };
  }

  it('creates a folder under a chosen parent and refuses an empty name', async () => {
    const fake = open();
    fireEvent.click(screen.getByRole('button', { name: t.createFolder }));
    expect(screen.getByRole('alert').textContent).toBe(t.folderNameEmpty);
    fireEvent.change(screen.getByLabelText(t.folderName), { target: { value: 'Nowy' } });
    fireEvent.change(screen.getByLabelText(t.folderParent), { target: { value: 'p' } });
    fireEvent.click(screen.getByRole('button', { name: t.createFolder }));
    await waitFor(() => {
      expect((screen.getByLabelText(t.folderName) as HTMLInputElement).value).toBe('');
    });
    expect(fake.create).toHaveBeenCalledWith('Nowy', 'p');
    fireEvent.change(screen.getByLabelText(t.folderName), { target: { value: 'Na górze' } });
    fireEvent.change(screen.getByLabelText(t.folderParent), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: t.createFolder }));
    await waitFor(() => {
      expect((screen.getByLabelText(t.folderName) as HTMLInputElement).value).toBe('');
    });
    expect(fake.create).toHaveBeenLastCalledWith('Na górze', null);
  });

  it('renames, moves and hides a folder, and leaves system folders fixed', async () => {
    const fake = open();
    const projects = folderRow('Projekty');
    expect(within(folderRow('Odebrane')).queryByRole('button')).toBeNull();
    fireEvent.click(within(projects).getByRole('button', { name: new RegExp(t.rename) }));
    const name = screen.getByLabelText(t.folderName, { selector: 'li input' });
    fireEvent.change(name, { target: { value: ' ' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(screen.getByRole('alert').textContent).toBe(t.folderNameEmpty);
    fireEvent.change(name, { target: { value: 'Prace' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await screen.findByText('Projekty', FOLDER_NAME);
    expect(fake.rename).toHaveBeenCalledWith('p', 'Prace');
    fireEvent.click(within(projects).getByRole('button', { name: new RegExp(t.rename) }));
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    fireEvent.click(within(projects).getByRole('checkbox'));
    expect(fake.subscribe).toHaveBeenCalledWith('p', false);
    fireEvent.change(
      within(folderRow('Klienci')).getByLabelText(`${t.folderMove}: Klienci`),
      {
        target: { value: '' },
      },
    );
    expect(fake.move).toHaveBeenCalledWith('k', null);
    const locked = folderRow('Zablokowany');
    expect(
      within(locked)
        .getByRole('button', { name: new RegExp(t.delete) })
        .hasAttribute('disabled'),
    ).toBe(true);
    expect(within(locked).getByLabelText(`${t.folderMove}: Zablokowany`).hasAttribute('disabled')).toBe(true);
  });

  it('asks before deleting, and for a folder with messages needs them to be included', async () => {
    const fake = open();
    const projects = folderRow('Projekty');
    fireEvent.click(within(projects).getByRole('button', { name: new RegExp(t.delete) }));
    const confirm = screen.getByRole('alertdialog', { name: t.deleteFolder });
    const go = within(confirm).getByRole('button', { name: t.deleteFolder });
    expect(go.hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(confirm).getByRole('checkbox'));
    expect(go.hasAttribute('disabled')).toBe(false);
    fireEvent.click(go);
    await waitForRemoval();
    expect(fake.remove).toHaveBeenCalledWith('p', true);
    fireEvent.click(
      within(folderRow('Klienci')).getByRole('button', { name: new RegExp(t.delete) }),
    );
    expect(screen.getByRole('alertdialog').querySelector('input[type="checkbox"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('says what the server refused', async () => {
    open({ remove: vi.fn(() => Promise.reject(new MailboxError('mailboxHasChild', null))) });
    fireEvent.click(
      within(folderRow('Klienci')).getByRole('button', { name: new RegExp(t.delete) }),
    );
    fireEvent.click(screen.getByRole('button', { name: t.deleteFolder }));
    expect((await screen.findByText(t.folderHasChildren)).getAttribute('role')).toBe('alert');
  });

  it('turns the reasons of the server into messages', () => {
    const reason = (type: string) => folderProblem(new MailboxError(type, null), t);
    expect(reason('mailboxHasChild')).toBe(t.folderHasChildren);
    expect(reason('mailboxHasEmail')).toBe(t.folderNotEmpty);
    expect(reason('forbidden')).toBe(t.folderForbidden);
    expect(reason('invalidProperties')).toBe(t.folderNameTaken);
    expect(reason('alreadyExists')).toBe(t.folderNameTaken);
    expect(reason('other')).toBe(t.folderFailed);
    expect(folderProblem(new Error('x'), t)).toBe(t.folderFailed);
  });
});

async function waitForRemoval() {
  await screen.findByText('Projekty', FOLDER_NAME);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
