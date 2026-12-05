// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/file-viewer/file-viewer.test.tsx
// Responsibility:   Implements file-viewer.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { IcsEvent, MessageView } from '@nexus-mail/client-core';
import { ToastProvider } from '@nexus-mail/design-system/web';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppServices } from '../../app-context.js';
import { button, cleanup, click, has, hasButton, render, settle, t } from '../../test-support/dom.js';

interface FrameProps {
  title: string;
  allowRemote: boolean;
  dark: boolean;
  download: (attachment: { blobId: string }) => Promise<Uint8Array>;
  onBlocked: (count: number) => void;
}

const mocks = vi.hoisted(() => ({
  importMessage: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  saveFile: vi.fn<(name: string, bytes: Uint8Array, open: boolean) => Promise<string | null>>(),
  frame: { props: null as FrameProps | null },
}));
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  importMessage: mocks.importMessage,
}));
vi.mock('../../shell.js', () => ({ tauriShell: { saveFile: mocks.saveFile } }));
vi.mock('../message-frame/message-frame.js', () => ({
  MessageFrame: (props: FrameProps) => {
    mocks.frame.props = props;
    return <div>{`frame:${props.title}`}</div>;
  },
}));

const { FileViewer } = await import('./file-viewer.js');

const bytes = new Uint8Array([1, 2, 3]);
const view = {
  subject: 'Faktura',
  from: { name: 'Jan', email: 'jan@example.pl' },
  to: [{ name: null, email: 'anna@example.pl' }],
  cc: [],
  sentAt: '2026-11-05T10:00:00Z',
  receivedAt: '2026-11-05T10:01:00Z',
  attachments: [{ blobId: 'b1', name: 'plan.pdf', size: 2048, type: 'application/pdf' }],
} as unknown as MessageView;

const eml = (over: Partial<MessageView> = {}) =>
  ({ kind: 'eml', raw: bytes, opened: { view: { ...view, ...over }, attachmentBytes: new Map([['b1', bytes]]) } }) as const;

const event = (over: Partial<IcsEvent> = {}): IcsEvent =>
  ({
    uid: 'e1',
    summary: 'Szkolenie',
    description: '',
    location: 'Sala 2',
    start: '2026-11-12T09:00:00',
    allDay: false,
    timeZone: null,
    duration: 'PT1H',
    organizer: { email: 'org@example.pl', name: 'Ola' },
    attendees: [
      { email: 'a@example.pl', name: 'Anna', status: null },
      { email: 'b@example.pl', name: null, status: null },
    ],
    recurrence: null,
    ...over,
  }) as IcsEvent;

const refreshMailboxes = vi.fn();
const save = vi.fn<(input: unknown) => Promise<void>>();
const calendars = vi.fn<() => Promise<{ id: string; isDefault?: boolean }[]>>();
const calendar = vi.fn();
const mailboxes = [{ id: 'inbox-id', role: 'inbox' }] as unknown as AppServices['mailboxes'];

async function show(file: Parameters<typeof FileViewer>[0]['file'], over: Partial<AppServices> = {}, onClose = vi.fn()) {
  await render(
    <ToastProvider regionLabel="toasts" dismissLabel="dismiss">
      <FileViewer file={file} dark={false} onClose={onClose} />
    </ToastProvider>,
    {
      account: { client: { name: 'client' }, mail: { accountId: 'a1' }, calendar } as unknown as AppServices['account'],
      mailboxes,
      refreshMailboxes,
      ...over,
    },
  );
  await settle();
  return onClose;
}

beforeEach(() => {
  for (const mock of [mocks.importMessage, mocks.saveFile, refreshMailboxes, save, calendars, calendar]) mock.mockReset();
  mocks.importMessage.mockResolvedValue(undefined);
  mocks.saveFile.mockResolvedValue('/tmp/plan.pdf');
  save.mockResolvedValue();
  calendars.mockResolvedValue([{ id: 'c1' }, { id: 'c2', isDefault: true }]);
  calendar.mockResolvedValue({ calendars, save });
  mocks.frame.props = null;
});

afterEach(async () => {
  await cleanup();
});

describe('opened file', () => {
  it('shows nothing while there is no file, and closes from the dialog', async () => {
    await show(null);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await cleanup();
    const onClose = await show(eml());
    await click(button(t('actions.close')));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('opened message', () => {
  it('shows the message with its attachments and gives the frame the bytes of the attachments', async () => {
    await show(eml());
    expect(has(t('mail.openedFile'))).toBe(true);
    expect(has('frame:Faktura')).toBe(true);
    expect(mocks.frame.props).toMatchObject({ allowRemote: false, dark: false });
    expect(await mocks.frame.props!.download({ blobId: 'b1' })).toBe(bytes);
    expect(await mocks.frame.props!.download({ blobId: 'unknown' })).toEqual(new Uint8Array());
  });

  it('titles the frame when the message has no subject', async () => {
    await show(eml({ subject: null, from: null, sentAt: null } as never));
    expect(has(`frame:${t('mail.noSubject')}`)).toBe(true);
  });

  it('saves an attachment through the system dialog', async () => {
    await show(eml());
    await click(button(/plan\.pdf/));
    expect(mocks.saveFile).toHaveBeenCalledWith('plan.pdf', bytes, true);
  });

  it('does not save an attachment whose bytes are missing', async () => {
    await show({ kind: 'eml', raw: bytes, opened: { view, attachmentBytes: new Map() } });
    await click(button(/plan\.pdf/));
    expect(mocks.saveFile).not.toHaveBeenCalled();
  });

  it('saves the message into the inbox and reports it', async () => {
    await show(eml());
    await click(button(t('mail.saveToMailbox')));
    await settle();
    expect(mocks.importMessage).toHaveBeenCalledWith({ name: 'client' }, 'a1', bytes, 'inbox-id');
    expect(has(t('mail.savedToMailbox'))).toBe(true);
    expect(refreshMailboxes).toHaveBeenCalledTimes(1);
  });

  it('reports a message that could not be saved, and does nothing without an inbox', async () => {
    mocks.importMessage.mockRejectedValueOnce(new Error('server'));
    await show(eml());
    await click(button(t('mail.saveToMailbox')));
    await settle();
    expect(has(t('mail.savedToMailbox'))).toBe(false);
    expect(refreshMailboxes).not.toHaveBeenCalled();
    expect(document.querySelectorAll('[role="status"], [role="alert"]').length).toBeGreaterThan(0);
    await cleanup();
    mocks.importMessage.mockClear();
    await show(eml(), { mailboxes: [] });
    await click(button(t('mail.saveToMailbox')));
    await settle();
    expect(mocks.importMessage).not.toHaveBeenCalled();
  });

  it('offers remote images when the frame blocked some, and allows them once', async () => {
    await show(eml());
    expect(hasButton(t('mail.showImages'))).toBe(false);
    const props = mocks.frame.props!;
    const { act } = await import('react');
    await act(async () => {
      props.onBlocked(2);
      await Promise.resolve();
    });
    expect(has(t('mail.remoteContentBlocked'))).toBe(true);
    await click(button(t('mail.showImages')));
    expect(mocks.frame.props!.allowRemote).toBe(true);
    expect(hasButton(t('mail.showImages'))).toBe(false);
  });
});

describe('opened calendar file', () => {
  it('lists the events with their place, organizer and attendees', async () => {
    await show({ kind: 'ics', events: [event(), event({ uid: null, summary: '', allDay: true, location: '', organizer: null, attendees: [] })] });
    expect(has(t('calendar.invitation'))).toBe(true);
    expect(has('Szkolenie')).toBe(true);
    expect(has('Sala 2')).toBe(true);
    expect(has('Ola')).toBe(true);
    expect(has('Anna, b@example.pl')).toBe(true);
    expect(has(t('calendar.untitled'))).toBe(true);
  });

  it('shows the email of an organizer who has no name', async () => {
    await show({ kind: 'ics', events: [event({ organizer: { email: 'org@example.pl', name: null } })] });
    expect(has('org@example.pl')).toBe(true);
  });

  it('adds an event to the default calendar once, and reports it', async () => {
    await show({ kind: 'ics', events: [event()] });
    await click(button(t('calendar.addToCalendar')));
    await settle();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Szkolenie', calendarIds: { c2: true } }));
    expect(has(t('calendar.added'))).toBe(true);
    expect(button(t('calendar.addToCalendar')).disabled).toBe(true);
  });

  it('adds to the first calendar when none is the default', async () => {
    calendars.mockResolvedValue([{ id: 'c1' }]);
    await show({ kind: 'ics', events: [event()] });
    await click(button(t('calendar.addToCalendar')));
    await settle();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ calendarIds: { c1: true } }));
  });

  it('adds nothing when there is no calendar, and stays available when saving fails', async () => {
    calendars.mockResolvedValueOnce([]);
    await show({ kind: 'ics', events: [event()] });
    await click(button(t('calendar.addToCalendar')));
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(button(t('calendar.addToCalendar')).disabled).toBe(false);
    save.mockRejectedValueOnce(new Error('server'));
    await click(button(t('calendar.addToCalendar')));
    await settle();
    expect(has(t('calendar.added'))).toBe(false);
    expect(button(t('calendar.addToCalendar')).disabled).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
