// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/invitation-card/invitation-card.test.tsx
// Responsibility:   Implements invitation-card.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { FoundInvitation, MessageView } from '@nexus-mail/client-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppServices } from '../../app-context.js';
import { button, cleanup, click, control, enter, has, hasButton, render, settle, t } from '../../test-support/dom.js';

const mocks = vi.hoisted(() => ({
  readInvitation: vi.fn<(...args: unknown[]) => Promise<FoundInvitation | null>>(),
  answerInvitation: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  proposeAnotherTime: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  ...mocks,
}));

const { InvitationCard } = await import('./invitation-card.js');

const view = { id: 'm1' } as unknown as MessageView;
const download = vi.fn();
const removeObject = vi.fn<(id: string) => Promise<void>>();
const findByUid = vi.fn();
const planner = { removeObject, findByUid } as unknown as NonNullable<AppServices['collaboration']['planner']>;
const mailApi = { accountId: 'a1' };

const mailboxes = [
  { id: 'drafts-id', role: 'drafts' },
  { id: 'sent-id', role: 'sent' },
] as unknown as AppServices['mailboxes'];

const identities = [{ id: 'i1', email: 'anna@example.pl' }] as unknown as AppServices['identities'];

function app(over: Partial<AppServices> = {}): Partial<AppServices> {
  return {
    collaboration: { planner } as unknown as AppServices['collaboration'],
    identities,
    mailboxes,
    userSettings: { timeZone: 'UTC' } as AppServices['userSettings'],
    account: { mail: mailApi } as unknown as AppServices['account'],
    ...over,
  };
}

function found(over: Partial<FoundInvitation['invitation']> = {}, rest: Partial<FoundInvitation> = {}): FoundInvitation {
  return {
    invitation: {
      method: 'REQUEST',
      uid: 'u1',
      sequence: 0,
      event: {
        title: 'Spotkanie zespołu',
        start: '2026-11-10T09:00:00',
        timeZone: 'UTC',
        locations: { l1: { name: 'Sala 4' } },
      },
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

async function show(result: FoundInvitation | null, services: Partial<AppServices> = {}) {
  mocks.readInvitation.mockResolvedValue(result);
  await render(<InvitationCard view={view} download={download} />, app(services));
  await settle();
}

const alert = () => document.querySelector('[role="alert"]')?.textContent;
const status = () => document.querySelector('[role="status"]')?.textContent;

beforeEach(() => {
  for (const mock of [mocks.readInvitation, mocks.answerInvitation, mocks.proposeAnotherTime, removeObject, findByUid]) mock.mockReset();
  mocks.answerInvitation.mockResolvedValue({ id: 'ev1', participants: {} });
  mocks.proposeAnotherTime.mockResolvedValue(undefined);
  removeObject.mockResolvedValue();
});

afterEach(async () => {
  await cleanup();
});

describe('invitation in a message', () => {
  it('shows nothing without a calendar, without an invitation, or when the invitation cannot be read', async () => {
    await show(found(), { collaboration: { planner: undefined } as unknown as AppServices['collaboration'] });
    expect(mocks.readInvitation).not.toHaveBeenCalled();
    expect(document.body.textContent).toBe('');
    await cleanup();
    await show(null);
    expect(document.querySelector('section')).toBeNull();
    await cleanup();
    mocks.readInvitation.mockRejectedValue(new Error('damaged'));
    await render(<InvitationCard view={view} download={download} />, app());
    await settle();
    expect(document.querySelector('section')).toBeNull();
  });

  it('reads the invitation with the addresses of the person and the time zone of the settings', async () => {
    await show(found());
    const [message, loader, calendar, addresses, zone] = mocks.readInvitation.mock.calls[0]!;
    expect(message).toBe(view);
    expect(loader).toBe(download);
    expect(calendar).toBe(planner);
    expect(addresses).toEqual(['anna@example.pl', 'anna@example.pl']);
    expect(zone).toBe('UTC');
  });

  it('describes the event: title, place, organizer, and the zone of the event when it differs', async () => {
    const result = found({ event: { title: 'Spotkanie', start: '2026-11-10T09:00:00', timeZone: 'Europe/Warsaw', locations: { l1: { name: 'Sala 4' } } } as never });
    await show(result);
    expect(has(t('invitation.title'))).toBe(true);
    expect(has('Spotkanie')).toBe(true);
    expect(has('Sala 4')).toBe(true);
    expect(has(t('invitation.from', { name: 'Jan Szef' }))).toBe(true);
    expect(has(/\(Europe\/Warsaw\)/)).toBe(true);
  });

  it('falls back for a missing title, a missing organizer name and a day without time', async () => {
    const result = found({
      event: { title: '', start: '2026-11-10', showWithoutTime: true, timeZone: 'Europe/Warsaw' } as never,
      organizerName: null,
    });
    await show(result);
    expect(has(t('mail.noSubject'))).toBe(true);
    expect(has(t('invitation.from', { name: 'szef@example.pl' }))).toBe(true);
    expect(has(/Europe\/Warsaw/)).toBe(false);
  });

  it('shows an event without a start or a zone, and an invitation without an organizer', async () => {
    await show(found({ event: { title: 'Bez terminu' } as never, organizer: null, me: null }));
    expect(has('Bez terminu')).toBe(true);
    expect(has(/Jan Szef|szef@example\.pl/)).toBe(false);
    expect(hasButton(t('calendar.accept'))).toBe(false);
    await cleanup();
    await show(found({ event: { title: 'Lokalny', start: '2026-11-10T09:00:00' } as never }));
    expect(has('Lokalny')).toBe(true);
  });

  it('says it is an update of an invitation that is already known', async () => {
    await show(found({}, { novelty: 'update' }));
    expect(has(t('invitation.updated'))).toBe(true);
  });

  it('sends the answer with the comment and says it was sent', async () => {
    await show(found());
    await enter(control(t('calendar.respondComment')), 'Będę');
    await click(button(t('calendar.tentative')));
    await settle();
    const [calendar, result, value, comment, addresses] = mocks.answerInvitation.mock.calls[0]!;
    expect(calendar).toBe(planner);
    expect(result).toMatchObject({ novelty: 'new' });
    expect(value).toBe('tentative');
    expect(comment).toBe('Będę');
    expect(addresses).toEqual(['anna@example.pl', 'anna@example.pl']);
    expect(status()).toBe(t('invitation.sent'));
    expect(alert()).toBeUndefined();
  });

  it('says the answer failed, and sends it again when the person tries again', async () => {
    mocks.answerInvitation.mockRejectedValueOnce(new Error('server'));
    await show(found());
    await click(button(t('calendar.accept')));
    await settle();
    expect(alert()).toBe(t('invitation.failed'));
    expect(status()).toBeUndefined();
    await click(button(t('calendar.decline')));
    await settle();
    expect(alert()).toBeUndefined();
    expect(status()).toBe(t('invitation.sent'));
  });

  it('shows the answer the person gave before, from the stored event or from the invitation', async () => {
    const stored = {
      id: 'ev1',
      participants: { p1: { calendarAddress: 'MAILTO:Anna@Example.pl', participationStatus: 'accepted' } },
    };
    await show(found({}, { stored: stored as never }));
    expect(has(t('invitation.yourAnswer', { answer: t('invitation.answerAccepted') }))).toBe(true);
    await cleanup();
    await show(found({ me: { key: 'p1', address: 'anna@example.pl', status: 'declined' } as never }));
    expect(has(t('invitation.yourAnswer', { answer: t('invitation.answerDeclined') }))).toBe(true);
    await cleanup();
    await show(found({ me: { key: 'p1', address: 'anna@example.pl', status: 'delegated' } as never }));
    expect(has(t('invitation.yourAnswer', { answer: t('invitation.answerTentative') }))).toBe(true);
    await cleanup();
    await show(found({ me: { key: 'p1', address: 'anna@example.pl', status: 'needs-action' } as never }));
    for (const answer of ['invitation.answerAccepted', 'invitation.answerTentative', 'invitation.answerDeclined'] as const) {
      expect(has(t('invitation.yourAnswer', { answer: t(answer) }))).toBe(false);
    }
  });

  it('ignores a stored participant that is somebody else', async () => {
    const stored = { id: 'ev1', participants: { p9: { calendarAddress: 'mailto:ktos@example.pl', participationStatus: 'accepted' } } };
    await show(found({}, { stored: stored as never }));
    expect(has(t('invitation.yourAnswer', { answer: t('invitation.answerAccepted') }))).toBe(false);
  });

  it('does not let the person answer offline, and says why', async () => {
    await show(found(), { online: false });
    expect(button(t('calendar.accept')).disabled).toBe(true);
    expect(button(t('invitation.propose')).disabled).toBe(true);
    expect(has(t('invitation.needsConnection'))).toBe(true);
  });

  it('lets the person answer a published event but not a reply', async () => {
    await show(found({ method: 'PUBLISH' }));
    expect(hasButton(t('calendar.accept'))).toBe(true);
    await cleanup();
    await show(found({ method: 'REPLY' }));
    expect(hasButton(t('calendar.accept'))).toBe(false);
  });

  it('treats a cancelled event as cancelled and offers to remove it from the calendar', async () => {
    const stored = { id: 'ev1', participants: {} };
    await show(found({ method: 'CANCEL' }, { stored: stored as never }));
    expect(has(t('invitation.cancelled'))).toBe(true);
    expect(hasButton(t('calendar.accept'))).toBe(false);
    await click(button(t('invitation.remove')));
    await settle();
    expect(removeObject).toHaveBeenCalledWith('ev1');
    expect(status()).toBeUndefined();
  });

  it('says removing failed', async () => {
    removeObject.mockRejectedValueOnce(new Error('server'));
    await show(found({ method: 'CANCEL' }, { stored: { id: 'ev1', participants: {} } as never }));
    await click(button(t('invitation.remove')));
    await settle();
    expect(alert()).toBe(t('invitation.failed'));
  });

  it('has nothing to remove when the cancelled event was never stored, and a cancelled status counts as cancelled', async () => {
    await show(found({ method: 'CANCEL' }));
    expect(hasButton(t('invitation.remove'))).toBe(false);
    await cleanup();
    await show(found({ event: { title: 'X', status: 'cancelled' } as never }));
    expect(has(t('invitation.cancelled'))).toBe(true);
    expect(hasButton(t('calendar.accept'))).toBe(false);
  });
});

describe('proposing another time', () => {
  it('opens the time field, which has to be filled before it can be sent, and closes it again', async () => {
    await show(found());
    expect(hasButton(t('invitation.proposeSend'))).toBe(false);
    await click(button(t('invitation.propose')));
    expect(button(t('invitation.proposeSend')).disabled).toBe(true);
    await enter(control(t('invitation.proposeTime')), '2026-11-11T10:00');
    expect(button(t('invitation.proposeSend')).disabled).toBe(false);
    await click(button(t('invitation.propose')));
    expect(hasButton(t('invitation.proposeSend'))).toBe(false);
  });

  it('writes the proposal to the organizer with the comment, and says it was sent', async () => {
    await show(found());
    await enter(control(t('calendar.respondComment')), 'Czy może później?');
    await click(button(t('invitation.propose')));
    await enter(control(t('invitation.proposeTime')), '2026-11-11T10:00');
    await click(button(t('invitation.proposeSend')));
    await settle();
    const [target, invitation, proposal, zone, texts, comment] = mocks.proposeAnotherTime.mock.calls[0]!;
    expect(target).toEqual({ api: mailApi, folders: { drafts: 'drafts-id', sent: 'sent-id' }, identity: identities[0] });
    expect(invitation).toMatchObject({ uid: 'u1' });
    expect(proposal).toBe('2026-11-11T10:00');
    expect(zone).toBe('UTC');
    expect(texts).toEqual({ subject: t('invitation.proposalSubject'), body: t('invitation.proposalBody') });
    expect(comment).toBe('Czy może później?');
    expect(status()).toBe(t('invitation.proposalSent'));
    expect(hasButton(t('invitation.proposeSend'))).toBe(false);
  });

  it('uses the first identity when none has the address of the person, and fails without folders or identities', async () => {
    const other = [{ id: 'i2', email: 'inna@example.pl' }] as unknown as AppServices['identities'];
    await show(found(), { identities: other, ownAddress: 'anna@example.pl' });
    await click(button(t('invitation.propose')));
    await enter(control(t('invitation.proposeTime')), '2026-11-11T10:00');
    await click(button(t('invitation.proposeSend')));
    await settle();
    expect(mocks.proposeAnotherTime.mock.calls[0]![0]).toMatchObject({ identity: other[0] });
    await cleanup();
    mocks.proposeAnotherTime.mockClear();
    await show(found(), { mailboxes: [] });
    await click(button(t('invitation.propose')));
    await enter(control(t('invitation.proposeTime')), '2026-11-11T10:00');
    await click(button(t('invitation.proposeSend')));
    await settle();
    expect(mocks.proposeAnotherTime).not.toHaveBeenCalled();
    expect(alert()).toBe(t('invitation.failed'));
    await cleanup();
    await show(found(), { identities: [] });
    await click(button(t('invitation.propose')));
    await enter(control(t('invitation.proposeTime')), '2026-11-11T10:00');
    await click(button(t('invitation.proposeSend')));
    await settle();
    expect(mocks.proposeAnotherTime).not.toHaveBeenCalled();
    expect(alert()).toBe(t('invitation.failed'));
  });

  it('says the proposal failed and keeps the time field open', async () => {
    mocks.proposeAnotherTime.mockRejectedValueOnce(new Error('server'));
    await show(found());
    await click(button(t('invitation.propose')));
    await enter(control(t('invitation.proposeTime')), '2026-11-11T10:00');
    await click(button(t('invitation.proposeSend')));
    await settle();
    expect(alert()).toBe(t('invitation.failed'));
    expect(hasButton(t('invitation.proposeSend'))).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
