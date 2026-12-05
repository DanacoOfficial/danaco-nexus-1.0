// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/invitation-card.test.tsx
// Responsibility:   Implements invitation-card.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createClientTranslator, type FoundInvitation, type MessageView } from '@nexus-mail/client-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountNative, type NativeRenderer, unmountAll } from '../test-support/native-tree.js';

const mocks = vi.hoisted(() => ({
  readInvitation: vi.fn<(...args: unknown[]) => Promise<FoundInvitation | null>>(),
  answerInvitation: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  proposeAnotherTime: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  removeObject: vi.fn<(id: string) => Promise<void>>(),
  account: {} as Record<string, unknown>,
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  ...(await import('../test-support/native-tree.js')).reactShim,
}));
vi.mock('react-native', async () => (await import('../test-support/native-modules.js')).reactNative);
vi.mock('@nexus-mail/design-system/native-ui', async () => (await import('../test-support/native-modules.js')).nativeUi);
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  readInvitation: mocks.readInvitation,
  answerInvitation: mocks.answerInvitation,
  proposeAnotherTime: mocks.proposeAnotherTime,
}));
vi.mock('./date-time-field', () => ({ DateTimeField: 'DateTimeField' }));
vi.mock('../runtime/account-provider', () => ({ useAccount: () => mocks.account }));
vi.mock('../runtime/ui-context', async () => {
  const { createClientTranslator: make } = await import('@nexus-mail/client-core');
  const translator = make('pl', 'UTC');
  return { useUi: () => ({ translator }) };
});

const { InvitationCard } = await import('./invitation-card.js');

const t = createClientTranslator('pl', 'UTC').t;

const view = { id: 'm1' } as unknown as MessageView;
const download = vi.fn();
const mailApi = { accountId: 'a1' };
const identities = [{ id: 'i1', email: 'anna@example.pl' }];
const mailboxes = [
  { id: 'drafts-id', role: 'drafts' },
  { id: 'sent-id', role: 'sent' },
];

function account(over: Record<string, unknown> = {}) {
  mocks.account = {
    collaboration: { planner: { removeObject: mocks.removeObject, findByUid: vi.fn() } },
    identities,
    mailboxes,
    online: true,
    userSettings: { timeZone: 'UTC' },
    account: { mail: mailApi },
    ...over,
  };
}

function found(over: Record<string, unknown> = {}, rest: Record<string, unknown> = {}): FoundInvitation {
  return {
    invitation: {
      method: 'REQUEST',
      uid: 'u1',
      sequence: 0,
      event: { title: 'Spotkanie zespołu', start: '2026-11-10T09:00:00', timeZone: 'UTC', locations: { l1: { name: 'Sala 4' } } },
      organizer: 'mailto:szef@example.pl',
      organizerName: 'Jan Szef',
      me: { key: 'p1', address: 'anna@example.pl', status: 'needs-action' },
      ...over,
    },
    stored: null,
    novelty: 'new',
    ...rest,
  } as unknown as FoundInvitation;
}

async function show(result: FoundInvitation | null) {
  mocks.readInvitation.mockResolvedValue(result);
  return mountNative(<InvitationCard view={view} download={download} />);
}

const problem = (screen: NativeRenderer) => screen.nodes('Text').find((node) => node.props['accessibilityRole'] === 'alert');

async function proposeAt(screen: NativeRenderer, when = new Date(2026, 10, 11, 10, 0)) {
  await screen.press(t('invitation.propose'));
  const field = screen.nodes('DateTimeField')[0]!;
  (field.props['onChange'] as (date: Date) => void)(when);
  await screen.settle();
}

beforeEach(() => {
  for (const mock of [mocks.readInvitation, mocks.answerInvitation, mocks.proposeAnotherTime, mocks.removeObject]) mock.mockReset();
  mocks.answerInvitation.mockResolvedValue({ id: 'ev1', participants: {} });
  mocks.proposeAnotherTime.mockResolvedValue(undefined);
  mocks.removeObject.mockResolvedValue();
  account();
});

afterEach(() => {
  unmountAll();
});

describe('invitation in a message', () => {
  it('shows nothing without a calendar, without an invitation, or when the invitation cannot be read', async () => {
    account({ collaboration: { planner: undefined } });
    const none = await show(found());
    expect(none.root).toEqual([]);
    expect(mocks.readInvitation).not.toHaveBeenCalled();
    unmountAll();
    account();
    expect((await show(null)).root).toEqual([]);
    unmountAll();
    mocks.readInvitation.mockRejectedValue(new Error('damaged'));
    const damaged = await mountNative(<InvitationCard view={view} download={download} />);
    expect(damaged.root).toEqual([]);
  });

  it('reads the invitation with the addresses of the identities and the time zone of the settings', async () => {
    await show(found());
    const [message, loader, , addresses, zone] = mocks.readInvitation.mock.calls[0]!;
    expect(message).toBe(view);
    expect(loader).toBe(download);
    expect(addresses).toEqual(['anna@example.pl']);
    expect(zone).toBe('UTC');
  });

  it('uses the zone of the device when the settings name none', async () => {
    account({ userSettings: { timeZone: '' } });
    await show(found());
    expect(mocks.readInvitation.mock.calls[0]![4]).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('describes the event: title, place, organizer, and the zone of the event when it differs', async () => {
    const result = found({ event: { title: 'Spotkanie', start: '2026-11-10T09:00:00', timeZone: 'Europe/Warsaw', locations: { l1: { name: 'Sala 4' } } } });
    const screen = await show(result);
    expect(screen.has(t('invitation.title'))).toBe(true);
    expect(screen.has('Spotkanie')).toBe(true);
    expect(screen.has('Sala 4')).toBe(true);
    expect(screen.has(t('invitation.from', { name: 'Jan Szef' }))).toBe(true);
    expect(screen.has(/\(Europe\/Warsaw\)/)).toBe(true);
  });

  it('falls back for a missing title, a missing organizer name and a day without time', async () => {
    const screen = await show(
      found({ event: { title: '', start: '2026-11-10', showWithoutTime: true, timeZone: 'Europe/Warsaw' }, organizerName: null }),
    );
    expect(screen.has(t('mail.noSubject'))).toBe(true);
    expect(screen.has(t('invitation.from', { name: 'szef@example.pl' }))).toBe(true);
    expect(screen.has(/Europe\/Warsaw/)).toBe(false);
  });

  it('shows an event without a start or a zone, and an invitation without an organizer', async () => {
    const first = await show(found({ event: { title: 'Bez terminu' }, organizer: null, me: null }));
    expect(first.has('Bez terminu')).toBe(true);
    expect(first.has(/Jan Szef|szef@example\.pl/)).toBe(false);
    expect(first.button(t('calendar.accept'))).toBeUndefined();
    unmountAll();
    const second = await show(found({ event: { title: 'Lokalny', start: '2026-11-10T09:00:00' } }));
    expect(second.has('Lokalny')).toBe(true);
  });

  it('says it is an update of an invitation that is already known', async () => {
    const screen = await show(found({}, { novelty: 'update' }));
    expect(screen.has(t('invitation.updated'))).toBe(true);
  });

  it('sends the answer with the comment and says it was sent', async () => {
    const screen = await show(found());
    await screen.enter(t('calendar.respondComment'), 'Będę');
    await screen.press(t('calendar.tentative'));
    const [, result, value, comment, addresses] = mocks.answerInvitation.mock.calls[0]!;
    expect(result).toMatchObject({ novelty: 'new' });
    expect(value).toBe('tentative');
    expect(comment).toBe('Będę');
    expect(addresses).toEqual(['anna@example.pl']);
    expect(screen.has(t('invitation.sent'))).toBe(true);
    expect(problem(screen)).toBeUndefined();
  });

  it('says the answer failed, and sends it again when the person tries again', async () => {
    mocks.answerInvitation.mockRejectedValueOnce(new Error('server'));
    const screen = await show(found());
    await screen.press(t('calendar.accept'));
    expect(screen.textOf(problem(screen)!)).toBe(t('invitation.failed'));
    expect(screen.has(t('invitation.sent'))).toBe(false);
    await screen.press(t('calendar.decline'));
    expect(problem(screen)).toBeUndefined();
    expect(screen.has(t('invitation.sent'))).toBe(true);
  });

  it('shows the answer the person gave before, from the stored event or from the invitation', async () => {
    const stored = { id: 'ev1', participants: { p1: { calendarAddress: 'MAILTO:Anna@Example.pl', participationStatus: 'accepted' } } };
    const first = await show(found({}, { stored }));
    expect(first.has(t('invitation.yourAnswer', { answer: t('invitation.answerAccepted') }))).toBe(true);
    unmountAll();
    const declined = await show(found({ me: { key: 'p1', address: 'anna@example.pl', status: 'declined' } }));
    expect(declined.has(t('invitation.yourAnswer', { answer: t('invitation.answerDeclined') }))).toBe(true);
    unmountAll();
    const delegated = await show(found({ me: { key: 'p1', address: 'anna@example.pl', status: 'delegated' } }));
    expect(delegated.has(t('invitation.yourAnswer', { answer: t('invitation.answerTentative') }))).toBe(true);
    unmountAll();
    const open = await show(found());
    for (const answer of ['invitation.answerAccepted', 'invitation.answerTentative', 'invitation.answerDeclined'] as const) {
      expect(open.has(t('invitation.yourAnswer', { answer: t(answer) }))).toBe(false);
    }
  });

  it('shows the status as it is when it is none of the three answers', async () => {
    const screen = await show(found({ me: { key: 'p1', address: 'anna@example.pl', status: 'completed' } }));
    expect(screen.has(t('invitation.yourAnswer', { answer: 'completed' }))).toBe(true);
  });

  it('ignores a stored participant that is somebody else', async () => {
    const stored = { id: 'ev1', participants: { p9: { calendarAddress: 'mailto:ktos@example.pl', participationStatus: 'accepted' } } };
    const screen = await show(found({}, { stored }));
    expect(screen.has(t('invitation.yourAnswer', { answer: t('invitation.answerAccepted') }))).toBe(false);
  });

  it('copes with a stored event that lists no participants', async () => {
    const screen = await show(found({}, { stored: { id: 'ev1' } }));
    expect(screen.button(t('calendar.accept'))).toBeDefined();
  });

  it('does not let the person answer offline, and says why', async () => {
    account({ online: false });
    const screen = await show(found());
    expect(screen.button(t('calendar.accept'))?.props['disabled']).toBe(true);
    expect(screen.button(t('invitation.propose'))?.props['disabled']).toBe(true);
    expect(screen.has(t('invitation.needsConnection'))).toBe(true);
  });

  it('lets the person answer a published event but not a reply', async () => {
    expect((await show(found({ method: 'PUBLISH' }))).button(t('calendar.accept'))).toBeDefined();
    unmountAll();
    const reply = await show(found({ method: 'REPLY' }));
    expect(reply.button(t('calendar.accept'))).toBeUndefined();
    expect(reply.has(t('invitation.needsConnection'))).toBe(false);
  });

  it('treats a cancelled event as cancelled and offers to remove it from the calendar', async () => {
    const screen = await show(found({ method: 'CANCEL' }, { stored: { id: 'ev1', participants: {} } }));
    expect(screen.has(t('invitation.cancelled'))).toBe(true);
    expect(screen.button(t('calendar.accept'))).toBeUndefined();
    await screen.press(t('invitation.remove'));
    expect(mocks.removeObject).toHaveBeenCalledWith('ev1');
    expect(screen.button(t('invitation.remove'))).toBeUndefined();
  });

  it('says removing failed', async () => {
    mocks.removeObject.mockRejectedValueOnce(new Error('server'));
    const screen = await show(found({ method: 'CANCEL' }, { stored: { id: 'ev1', participants: {} } }));
    await screen.press(t('invitation.remove'));
    expect(screen.textOf(problem(screen)!)).toBe(t('invitation.failed'));
  });

  it('has nothing to remove when the cancelled event was never stored, and a cancelled status counts as cancelled', async () => {
    const never = await show(found({ method: 'CANCEL' }));
    expect(never.button(t('invitation.remove'))).toBeUndefined();
    unmountAll();
    const status = await show(found({ event: { title: 'X', status: 'cancelled' } }));
    expect(status.has(t('invitation.cancelled'))).toBe(true);
    expect(status.button(t('calendar.accept'))).toBeUndefined();
  });
});

describe('proposing another time', () => {
  it('opens the time field and closes it again', async () => {
    const screen = await show(found());
    expect(screen.button(t('invitation.proposeSend'))).toBeUndefined();
    await screen.press(t('invitation.propose'));
    expect(screen.nodes('DateTimeField')).toHaveLength(1);
    expect(screen.nodes('DateTimeField')[0]!.props['label']).toBe(t('invitation.proposeTime'));
    await screen.press(t('invitation.propose'));
    expect(screen.button(t('invitation.proposeSend'))).toBeUndefined();
  });

  it('writes the proposal to the organizer with the comment, and says it was sent', async () => {
    const screen = await show(found());
    await screen.enter(t('calendar.respondComment'), 'Czy może później?');
    await proposeAt(screen);
    await screen.press(t('invitation.proposeSend'));
    const [target, invitation, proposal, zone, texts, comment] = mocks.proposeAnotherTime.mock.calls[0]!;
    expect(target).toEqual({ api: mailApi, folders: { drafts: 'drafts-id', sent: 'sent-id' }, identity: identities[0] });
    expect(invitation).toMatchObject({ uid: 'u1' });
    expect(proposal).toBe('2026-11-11T10:00');
    expect(zone).toBe('UTC');
    expect(texts).toEqual({ subject: t('invitation.proposalSubject'), body: t('invitation.proposalBody') });
    expect(comment).toBe('Czy może później?');
    expect(screen.has(t('invitation.proposalSent'))).toBe(true);
    expect(screen.button(t('invitation.proposeSend'))).toBeUndefined();
  });

  it('proposes a day later by default', async () => {
    const screen = await show(found());
    await screen.press(t('invitation.propose'));
    const shown = screen.nodes('DateTimeField')[0]!.props['value'] as Date;
    expect(shown.getTime() - Date.now()).toBeGreaterThan(86_000_000);
    expect(shown.getTime() - Date.now()).toBeLessThanOrEqual(86_400_000);
  });

  it('fails without the folders for the draft, or without an identity', async () => {
    account({ mailboxes: [] });
    const noFolders = await show(found());
    await proposeAt(noFolders);
    await noFolders.press(t('invitation.proposeSend'));
    expect(mocks.proposeAnotherTime).not.toHaveBeenCalled();
    expect(noFolders.textOf(problem(noFolders)!)).toBe(t('invitation.failed'));
    unmountAll();
    account({ identities: [] });
    const noIdentity = await show(found({ me: { key: 'p1', address: 'anna@example.pl', status: 'needs-action' } }));
    await proposeAt(noIdentity);
    await noIdentity.press(t('invitation.proposeSend'));
    expect(mocks.proposeAnotherTime).not.toHaveBeenCalled();
    expect(noIdentity.textOf(problem(noIdentity)!)).toBe(t('invitation.failed'));
  });

  it('says the proposal failed and keeps the time field open', async () => {
    mocks.proposeAnotherTime.mockRejectedValueOnce(new Error('server'));
    const screen = await show(found());
    await proposeAt(screen);
    await screen.press(t('invitation.proposeSend'));
    expect(screen.textOf(problem(screen)!)).toBe(t('invitation.failed'));
    expect(screen.button(t('invitation.proposeSend'))).toBeDefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
