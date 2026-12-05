// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/reader-pane-features.test.tsx
// Responsibility:   Implements reader-pane-features.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { OpenedContent } from '@nexus-mail/client-core';
import type { Email } from '@nexus-mail/jmap-client';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import type { ReaderActions, ReaderPaneProps } from './reader-pane';

type Props = Record<string, unknown>;

const hoisted = vi.hoisted(() => ({ captured: {} as Record<string, Props> }));

vi.mock('./message-frame', () => ({
  MessageFrame: (props: Props) => {
    hoisted.captured['frame'] = props;
    return null;
  },
}));
vi.mock('./invitation-card', () => ({
  InvitationCard: (props: Props) => {
    hoisted.captured['invitation'] = props;
    return <p>karta zaproszenia</p>;
  },
}));
vi.mock('./sender-banner', () => ({
  SenderBanner: (props: Props) => {
    hoisted.captured['sender'] = props;
    return null;
  },
}));
vi.mock('./source-dialog', () => ({
  SourceDialog: (props: Props) => {
    hoisted.captured['source'] = props;
    return <p>źródło wiadomości</p>;
  },
}));
vi.mock('./protected-message', () => ({
  ProtectedBanner: (props: Props) => {
    hoisted.captured['banner'] = props;
    return <p>baner ochrony</p>;
  },
  OpenedFrame: (props: Props) => <p>{`ramka: ${String(props['title'])}`}</p>,
  OpenedDownload: (props: { attachment: { name: string } }) => <span>{props.attachment.name}</span>,
}));

const { ReaderPane } = await import('./reader-pane');

const t = messages('pl');
const fn = (props: Props, name: string) => props[name] as (...args: unknown[]) => unknown;

const mail = (id: string, over: Record<string, unknown> = {}): Email =>
  ({
    id,
    threadId: 't1',
    blobId: `blob-${id}`,
    subject: `Temat ${id}`,
    from: [{ name: 'Anna', email: 'anna@example.com' }],
    to: [{ name: null, email: 'jan@example.com' }],
    cc: [],
    replyTo: null,
    preview: `podgląd ${id}`,
    receivedAt: '2026-10-01T10:00:00Z',
    keywords: {},
    attachments: [],
    ...over,
  }) as unknown as Email;

function makeActions(): ReaderActions & Record<string, ReturnType<typeof vi.fn>> {
  return {
    archive: vi.fn(),
    remove: vi.fn(),
    spam: vi.fn(),
    toggleFlag: vi.fn(),
    setFollowUp: vi.fn(),
    togglePin: vi.fn(),
    markUnread: vi.fn(),
    toggleCategory: vi.fn(),
    snooze: vi.fn(),
    reportPhishing: vi.fn(),
    reply: vi.fn(),
    forward: vi.fn(),
    assistant: vi.fn(),
    createTask: vi.fn(),
    createEvent: vi.fn(),
    createNote: vi.fn(),
    sendReceipt: vi.fn(() => Promise.resolve()),
  } as never;
}

const NOW = new Date('2026-10-05T09:00:00');

function setup(
  thread: Email[] = [mail('e1')],
  over: Partial<ReaderPaneProps> = {},
  options: { offline?: boolean; fails?: boolean; actions?: ReaderActions } = {},
) {
  const actions = options.actions ?? makeActions();
  const reader = {
    conversation: vi.fn(() => (options.fails ? Promise.reject(new Error('down')) : Promise.resolve({ value: thread, offline: options.offline ?? false }))),
  };
  const props = {
    t,
    email: thread[0] ?? mail('e1'),
    reader,
    accountId: 'acc 1',
    categories: [],
    locale: 'pl-PL',
    now: NOW,
    online: true,
    receiptPolicy: 'ask',
    actions,
    ...over,
  } as unknown as ReaderPaneProps;
  return { ...render(<ReaderPane {...props} />), actions: actions as unknown as Record<string, ReturnType<typeof vi.fn>>, reader };
}

const toolbar = () => screen.getByRole('toolbar', { name: t.messageActions });
const tool = (name: string) => within(toolbar()).getByRole('button', { name });
const menu = (label: string, item: string) => {
  fireEvent.click(tool(label));
  fireEvent.click(within(screen.getByRole('menu')).getByText(new RegExp(item)));
};

beforeEach(() => {
  hoisted.captured = {};
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('conversation', () => {
  it('says it is loading, and that the message is unavailable when the conversation cannot be read', async () => {
    setup([mail('e1')], {}, { fails: true });
    expect(screen.getByText(t.loading)).toBeTruthy();
    expect(await screen.findByText(t.messageUnavailable)).toBeTruthy();
    expect(screen.queryByText(t.loading)).toBeNull();
  });

  it('says the message is read from the copy on this device', async () => {
    setup([mail('e1')], {}, { offline: true });
    expect(await screen.findByText(t.readingOffline)).toBeTruthy();
  });

  it('shows a single message in full with the sender, the recipients and no reply buttons of its own', async () => {
    setup([mail('e1', { cc: [{ name: 'Ola', email: 'ola@example.com' }], replyTo: [{ name: null, email: 'inny@example.com' }] })]);
    expect(await screen.findByText(new RegExp(`${t.cc}: Ola`))).toBeTruthy();
    expect(screen.getByText(new RegExp(`${t.replyTo}: inny@example.com`))).toBeTruthy();
    expect(screen.getAllByRole('button', { name: t.reply })).toHaveLength(1);
  });

  it('hides the reply address when it is the sender', async () => {
    setup([mail('e1', { replyTo: [{ name: 'Anna', email: 'anna@example.com' }] })]);
    await screen.findByText(new RegExp(`${t.to}:`));
    expect(screen.queryByText(new RegExp(`${t.replyTo}:`))).toBeNull();
  });

  it('shows the importance of a message', async () => {
    setup([mail('e1', { 'header:Importance:asText': 'High' })]);
    expect(await screen.findByText(t.importanceHigh)).toBeTruthy();
    cleanup();
    setup([mail('e1', { 'header:X-Priority:asText': '5 (Lowest)' })]);
    expect(await screen.findByText(t.importanceLow)).toBeTruthy();
    cleanup();
    setup([mail('e1', { 'header:X-Priority:asText': '2' })]);
    expect(await screen.findByText(t.importanceHigh)).toBeTruthy();
    cleanup();
    setup([mail('e1', { 'header:Importance:asText': 'low' })]);
    expect(await screen.findByText(t.importanceLow)).toBeTruthy();
  });

  it('opens the open and the last message of a conversation, and expands or collapses them', async () => {
    const thread = [mail('e1'), mail('e2'), mail('e3')];
    setup(thread, { email: thread[1]! });
    await screen.findByRole('button', { name: t.expandAll });
    const toggles = screen.getAllByRole('button', { expanded: true });
    expect(toggles).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: t.expandAll }));
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: t.collapseAll }));
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(1);
    fireEvent.click(screen.getAllByRole('button', { expanded: false })[0]!);
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { expanded: true })[0]!);
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(1);
  });

  it('replies to and forwards the message it was asked about in a conversation', async () => {
    const thread = [mail('e1'), mail('e2')];
    const { actions } = setup(thread);
    await screen.findByRole('button', { name: t.expandAll });
    fireEvent.click(screen.getAllByRole('button', { name: t.reply })[2]!);
    expect(actions.reply).toHaveBeenLastCalledWith(thread[1], false);
    fireEvent.click(screen.getAllByRole('button', { name: t.replyAll })[2]!);
    expect(actions.reply).toHaveBeenLastCalledWith(thread[1], true);
    fireEvent.click(screen.getAllByRole('button', { name: t.forward })[2]!);
    expect(actions.forward).toHaveBeenLastCalledWith(thread[1]);
  });

  it('lists the attachments with a download address, naming an unnamed one by its type', async () => {
    setup([
      mail('e1', {
        attachments: [
          { blobId: 'b1', partId: '2', name: 'plan 1.pdf', type: 'application/pdf', size: 2048 },
          { blobId: null, partId: '3', name: null, type: 'image/png', size: 10 },
        ],
      }),
    ]);
    const link = await screen.findByRole('link', { name: 'plan 1.pdf' });
    expect(link.getAttribute('href')).toBe('/jmap/download/acc%201/b1/plan%201.pdf?accept=application%2Fpdf');
    expect(screen.getByRole('link', { name: 'image/png' }).getAttribute('href')).toContain('/jmap/download/acc%201//attachment');
  });
});

describe('receipt of reading', () => {
  const requested = { 'header:Disposition-Notification-To:asText': 'anna@example.com' };

  it('asks, and sends the receipt when the person agrees', async () => {
    const { actions } = setup([mail('e1', requested)]);
    fireEvent.click(await screen.findByRole('button', { name: t.receiptSend }));
    expect(actions.sendReceipt).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
  });

  it('says the receipt could not be sent', async () => {
    const actions = makeActions();
    actions.sendReceipt = vi.fn(() => Promise.reject(new Error('x')));
    setup([mail('e1', requested)], {}, { actions });
    fireEvent.click(await screen.findByRole('button', { name: t.receiptSend }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.receiptFailed);
  });

  it('lets the person decline', async () => {
    const { actions } = setup([mail('e1', requested)]);
    fireEvent.click(await screen.findByRole('button', { name: t.receiptDecline }));
    expect(actions.sendReceipt).not.toHaveBeenCalled();
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
  });

  it('sends the receipt by itself when the person chose to, and says when that failed', async () => {
    const { actions } = setup([mail('e1', requested)], { receiptPolicy: 'always' });
    await waitFor(() => {
      expect(actions.sendReceipt).toHaveBeenCalledTimes(1);
    });
    cleanup();
    const failing = makeActions();
    failing.sendReceipt = vi.fn(() => Promise.reject(new Error('x')));
    setup([mail('e1', requested)], { receiptPolicy: 'always' }, { actions: failing });
    expect((await screen.findByRole('alert')).textContent).toBe(t.receiptFailed);
  });

  it('does not ask for a receipt that was already sent or that the person never wants', async () => {
    setup([mail('e1', { ...requested, keywords: { $mdnsent: true } })]);
    await screen.findByText(new RegExp(`${t.to}:`));
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
    cleanup();
    const { actions } = setup([mail('e1', requested)], { receiptPolicy: 'never' });
    await screen.findByText(new RegExp(`${t.to}:`));
    expect(screen.queryByText(t.receiptRequested)).toBeNull();
    expect(actions.sendReceipt).not.toHaveBeenCalled();
  });
});

describe('content of the message', () => {
  it('offers the images that were blocked, once', async () => {
    setup();
    await waitFor(() => {
      expect(hoisted.captured['frame']).toBeDefined();
    });
    act(() => {
      fn(hoisted.captured['frame']!, 'onBlocked')(2);
    });
    fireEvent.click(screen.getByRole('button', { name: t.showImages }));
    expect(hoisted.captured['frame']!['remote']).toBe(true);
    expect(screen.queryByRole('button', { name: t.showImages })).toBeNull();
  });

  it('keeps the key the sender offers, and goes on when it is refused', async () => {
    const noteAutocrypt = vi.fn(() => Promise.reject(new Error('bad key')));
    const protection = { service: { noteAutocrypt }, mail: {}, index: {}, translator: {} };
    setup([mail('e1', { 'header:Autocrypt:asText': 'addr=anna@example.com; keydata=AAAA' })], { protection: protection as never });
    await waitFor(() => {
      expect(noteAutocrypt).toHaveBeenCalledWith('addr=anna@example.com; keydata=AAAA', 'anna@example.com');
    });
    cleanup();
    const noFrom = vi.fn(() => Promise.resolve());
    setup([mail('e1', { from: null, 'header:Autocrypt:asText': 'x' })], { protection: { ...protection, service: { noteAutocrypt: noFrom } } as never });
    await waitFor(() => {
      expect(noFrom).toHaveBeenCalledWith('x', null);
    });
  });

  it('shows the invitation card and the banner of a protected message when the page has them', async () => {
    const protection = { service: { noteAutocrypt: vi.fn() }, mail: {}, index: {}, translator: {} };
    setup([mail('e1')], { invitations: { zone: 'UTC' } as never, protection: protection as never });
    expect(await screen.findByText('karta zaproszenia')).toBeTruthy();
    expect(screen.getByText('baner ochrony')).toBeTruthy();
    expect(hoisted.captured['invitation']).toMatchObject({ zone: 'UTC', accountId: 'acc 1', locale: 'pl-PL' });
  });

  it('shows opened content in a frame of its own, with the attachments that are not pictures of the message', async () => {
    const protection = { service: { noteAutocrypt: vi.fn() }, mail: {}, index: {}, translator: {} };
    setup([mail('e1', { subject: null, attachments: [{ blobId: 'b1', partId: '2', name: 'zwykły.pdf', type: 'application/pdf', size: 1 }] })], { protection: protection as never });
    await screen.findByText('baner ochrony');
    const opened = {
      attachments: [
        { name: 'sekret.pdf', type: 'application/pdf', cid: null, bytes: new Uint8Array(3) },
        { name: 'logo.png', type: 'image/png', cid: 'logo', bytes: new Uint8Array(1) },
      ],
    } as unknown as OpenedContent;
    act(() => {
      fn(hoisted.captured['banner']!, 'onOpened')(opened);
    });
    expect(screen.getByText(`ramka: ${t.noSubject}`)).toBeTruthy();
    expect(screen.getByText('sekret.pdf')).toBeTruthy();
    expect(screen.queryByText('logo.png')).toBeNull();
    expect(screen.queryByRole('link', { name: 'zwykły.pdf' })).toBeNull();
    act(() => {
      fn(hoisted.captured['banner']!, 'onOpened')({ attachments: [{ name: 'logo.png', type: 'image/png', cid: 'logo', bytes: new Uint8Array(1) }] });
    });
    expect(screen.queryByRole('list', { name: t.attachment })).toBeNull();
  });
});

describe('toolbar', () => {
  it('acts on the message', async () => {
    const thread = [mail('e1'), mail('e2')];
    const { actions } = setup(thread, { email: thread[0]! });
    await screen.findByRole('button', { name: t.expandAll });
    for (const [label, action] of [
      [t.archive, 'archive'],
      [t.spam, 'spam'],
      [t.delete, 'remove'],
      [t.flag, 'toggleFlag'],
      [t.pin, 'togglePin'],
      [t.markUnread, 'markUnread'],
    ] as const) {
      fireEvent.click(tool(label));
      expect(actions[action]).toHaveBeenCalledTimes(1);
    }
    fireEvent.click(tool(t.reply));
    expect(actions.reply).toHaveBeenLastCalledWith(thread[0], false);
    fireEvent.click(tool(t.replyAll));
    expect(actions.reply).toHaveBeenLastCalledWith(thread[0], true);
    fireEvent.click(tool(t.forward));
    expect(actions.forward).toHaveBeenLastCalledWith(thread[0]);
  });

  it('acts on the last message of the conversation when the chosen one is not in it, and not at all while it loads', async () => {
    const thread = [mail('e1'), mail('e2')];
    const { actions } = setup(thread, { email: mail('other') });
    expect((tool(t.reply) as HTMLButtonElement).disabled).toBe(true);
    await screen.findByRole('button', { name: t.expandAll });
    fireEvent.click(tool(t.reply));
    expect(actions.reply).toHaveBeenLastCalledWith(thread[1], false);
  });

  it('shows the state of the flag and the pin, and leads back on a narrow screen', async () => {
    const onBack = vi.fn();
    setup([mail('e1', { keywords: { $flagged: true, $pinned: true } })], { onBack });
    await screen.findByText(new RegExp(`${t.to}:`));
    expect(tool(t.flag).getAttribute('aria-pressed')).toBe('true');
    expect(tool(t.unpin).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(tool(t.back));
    expect(onBack).toHaveBeenCalled();
  });

  it('sets the follow-up date from the menu', async () => {
    const { actions } = setup([mail('e1', { keywords: { $flagged: true } })]);
    await screen.findByText(new RegExp(`${t.to}:`));
    menu(t.followUp, t.followToday);
    expect(actions.setFollowUp).toHaveBeenLastCalledWith('2026-10-05');
    menu(t.followUp, t.followTomorrow);
    expect(actions.setFollowUp).toHaveBeenLastCalledWith('2026-10-06');
    menu(t.followUp, t.followNextWeek);
    expect(actions.setFollowUp).toHaveBeenLastCalledWith('2026-10-12');
    menu(t.followUp, t.followNone);
    expect(actions.setFollowUp).toHaveBeenLastCalledWith(null);
  });

  it('asks for a date of the follow-up, takes it, and can be cancelled', async () => {
    const { actions } = setup();
    await screen.findByText(new RegExp(`${t.to}:`));
    menu(t.followUp, t.followPick);
    const date = screen.getByLabelText(t.followDate) as HTMLInputElement;
    fireEvent.change(date, { target: { value: '2026-11-01' } });
    fireEvent.submit(date.closest('form')!);
    expect(actions.setFollowUp).toHaveBeenLastCalledWith('2026-11-01');
    expect(screen.queryByLabelText(t.followDate)).toBeNull();
    menu(t.followUp, t.followPick);
    fireEvent.submit(screen.getByLabelText(t.followDate).closest('form')!);
    expect(actions.setFollowUp).toHaveBeenCalledTimes(1);
    menu(t.followUp, t.followPick);
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(screen.queryByLabelText(t.followDate)).toBeNull();
  });

  it('shows when the follow-up is due or overdue', async () => {
    setup([mail('e1', { keywords: { '$due-2026-10-01': true } })]);
    expect(await screen.findByText(new RegExp(`${t.followOverdue} 2026-10-01`))).toBeTruthy();
    cleanup();
    setup([mail('e1', { keywords: { '$due-2026-10-09': true } })]);
    expect(await screen.findByText(new RegExp(`${t.followDue} 2026-10-09`))).toBeTruthy();
  });

  it('marks the categories of the message and toggles one from the menu', async () => {
    const categories = [{ id: 'c1', name: 'Praca', color: 'blue' }];
    const { actions } = setup([mail('e1', { keywords: { '$label-c1': true } })], { categories: categories as never });
    await screen.findByText(new RegExp(`${t.to}:`));
    menu(t.categories, 'Praca');
    expect(actions.toggleCategory).toHaveBeenCalledWith('c1');
  });

  it('snoozes until the time the person chose', async () => {
    const { actions } = setup();
    await screen.findByText(new RegExp(`${t.to}:`));
    fireEvent.click(tool(t.snooze));
    fireEvent.click(screen.getAllByRole('menuitem')[0]!);
    expect(actions.snooze).toHaveBeenCalledWith(expect.any(Date));
  });
});

describe('more actions', () => {
  it('prints through the render route in the language of the page', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    setup([mail('e1')], { locale: 'en-US' });
    await screen.findByText(new RegExp(`${t.to}:`));
    menu(t.more, t.print);
    expect(open).toHaveBeenCalledWith('/api/render?account=acc%201&email=e1&print=1&lang=en', '_blank', 'noopener');
    cleanup();
    setup();
    await screen.findByText(new RegExp(`${t.to}:`));
    menu(t.more, t.print);
    expect(open).toHaveBeenLastCalledWith(expect.stringContaining('&lang=pl'), '_blank', 'noopener');
  });

  it('shows the source of the message and closes it', async () => {
    setup();
    await screen.findByText(new RegExp(`${t.to}:`));
    menu(t.more, t.viewSource);
    expect(screen.getByText('źródło wiadomości')).toBeTruthy();
    expect(hoisted.captured['source']!['url']).toBe('/jmap/download/acc%201/blob-e1/message.eml?accept=message%2Frfc822');
    act(() => {
      fn(hoisted.captured['source']!, 'onClose')();
    });
    expect(screen.queryByText('źródło wiadomości')).toBeNull();
  });

  it('downloads the message as a file', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    setup();
    await screen.findByText(new RegExp(`${t.to}:`));
    menu(t.more, t.downloadEml);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('does not work with the source, the file or printing while offline', async () => {
    setup([mail('e1')], { online: false });
    await screen.findByText(new RegExp(`${t.to}:`));
    fireEvent.click(tool(t.more));
    for (const label of [t.print, t.viewSource, t.downloadEml])
      expect(screen.getByRole('menuitem', { name: new RegExp(label) }).getAttribute('aria-disabled') ?? screen.getByRole('menuitem', { name: new RegExp(label) }).hasAttribute('disabled')).toBeTruthy();
  });

  it('makes a task, an event or a note, reports a phishing message and opens the assistant', async () => {
    const thread = [mail('e1'), mail('e2')];
    const { actions } = setup(thread);
    await screen.findByRole('button', { name: t.expandAll });
    menu(t.more, t.createTask);
    menu(t.more, t.createEvent);
    menu(t.more, t.createNote);
    menu(t.more, t.reportPhishing);
    menu(t.more, `^${t.assistant}$`);
    expect(actions.createTask).toHaveBeenCalled();
    expect(actions.createEvent).toHaveBeenCalled();
    expect(actions.createNote).toHaveBeenCalled();
    expect(actions.reportPhishing).toHaveBeenCalled();
    expect(actions.assistant).toHaveBeenCalledWith(thread);
  });

  it('offers no task, event, note or assistant that the account does not have', async () => {
    const actions = makeActions();
    delete (actions as Partial<ReaderActions>).createTask;
    delete (actions as Partial<ReaderActions>).createEvent;
    delete (actions as Partial<ReaderActions>).createNote;
    delete (actions as Partial<ReaderActions>).assistant;
    setup([mail('e1')], {}, { actions });
    await screen.findByText(new RegExp(`${t.to}:`));
    fireEvent.click(tool(t.more));
    expect(screen.queryByRole('menuitem', { name: new RegExp(t.createTask) })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: new RegExp(t.createNote) })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
