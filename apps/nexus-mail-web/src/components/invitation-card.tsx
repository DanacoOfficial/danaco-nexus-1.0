// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/invitation-card.tsx
// Responsibility:   Implements invitation-card.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  durationMinutes,
  type Invitation,
  invitationFromIcs,
  invitationNovelty,
  type Proposal,
  instantToLocal,
  zonedToInstant,
} from '@nexus-mail/domain';
import type { CalendarEvent, Email } from '@nexus-mail/jmap-client';
import { useEffect, useState } from 'react';
import type { CalendarController } from '@nexus-mail/client-core';
import { calendarPart, readCalendarPart } from '../client/invitations';
import type { MessageKey } from '../i18n/messages';
import { clockLabel, dayLabel } from './calendar/format';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export interface InvitationCardProps {
  t: Record<MessageKey, string>;
  locale: string;
  zone: string;
  message: Email;
  accountId: string;
  addresses: readonly string[];
  planner: CalendarController;
  online: boolean;
  onPropose: (invitation: Invitation, proposal: Proposal, comment: string) => Promise<void>;
  /** Opens the event in the calendar module. */
  onOpenEvent: (event: CalendarEvent) => void;
}

type Answer = 'accepted' | 'declined' | 'tentative';

/** An invitation found in a message: when and where, the answers "yes", "maybe" and "no" with a comment, and a proposal of another time. */
export function InvitationCard(props: InvitationCardProps) {
  const { t, locale, zone, message, planner } = props;
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [stored, setStored] = useState<CalendarEvent | null>(null);
  const [comment, setComment] = useState('');
  const [proposing, setProposing] = useState(false);
  const [proposal, setProposal] = useState('');
  const [status, setStatus] = useState<Answer | 'sent' | 'cancelled' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const part = calendarPart(message);
    if (!part) return undefined;
    let cancelled = false;
    readCalendarPart(message, part, props.accountId)
      .then(async (text) => {
        const found = invitationFromIcs(text, props.addresses, zone);
        if (!found || cancelled) return;
        setInvitation(found);
        setStored(await planner.findByUid(found.uid).catch(() => null));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [message, props.accountId, props.addresses, zone, planner]);

  if (!invitation) return null;
  const event = invitation.event;
  const start =
    event.start && event.timeZone !== null
      ? instantToLocal(zonedToInstant(event.start, event.timeZone, zone), zone)
      : (event.start ?? '');
  const novelty = invitationNovelty(stored, invitation);
  const place = Object.values(event.locations ?? {})[0]?.name;
  const mine = stored
    ? Object.entries(stored.participants ?? {}).find(([, entry]) =>
        props.addresses.some(
          (address) => `mailto:${address.toLowerCase()}` === entry.calendarAddress.toLowerCase(),
        ),
      )
    : undefined;
  const current = mine?.[1].participationStatus ?? invitation.me?.status;

  async function answer(value: Answer) {
    setBusy(true);
    setProblem(null);
    try {
      let target = stored ?? (await planner.findByUid(invitation?.uid ?? ''));
      if (!target) {
        const calendar =
          planner.snapshot().calendars.find((entry) => entry.isDefault) ?? planner.snapshot().calendars[0];
        if (!calendar || !invitation) throw new Error('no calendar');
        await planner.saveEvent({ ...invitation.event, calendarIds: { [calendar.id]: true } });
        target = await planner.findByUid(invitation.uid);
      }
      const key = Object.entries(target?.participants ?? {}).find(([, entry]) =>
        props.addresses.some(
          (address) => `mailto:${address.toLowerCase()}` === entry.calendarAddress.toLowerCase(),
        ),
      )?.[0];
      if (!target || !key) throw new Error('not invited');
      await planner.respond(target, key, value, comment);
      setStored(await planner.findByUid(invitation?.uid ?? ''));
      setStatus(value);
    } catch {
      setProblem(t.rsvpFailed);
    } finally {
      setBusy(false);
    }
  }

  async function propose() {
    if (!proposal || !invitation) return;
    setBusy(true);
    setProblem(null);
    try {
      const minutes = Math.max(15, durationMinutes(event.duration) || 60);
      await props.onPropose(invitation, { start: `${proposal}:00`, timeZone: zone, minutes }, comment);
      setStatus('sent');
      setProposing(false);
    } catch {
      setProblem(t.rsvpFailed);
    } finally {
      setBusy(false);
    }
  }

  const cancelled = invitation.method === 'CANCEL' || event.status === 'cancelled';
  const actionable =
    (invitation.method === 'REQUEST' || invitation.method === 'PUBLISH') &&
    invitation.me !== null &&
    !cancelled;

  return (
    <section
      aria-label={t.invitation}
      className="mx-6 mb-3 flex flex-col gap-2 rounded-xl border border-line bg-subtle p-4"
    >
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">
        {cancelled ? t.invitationCancelled : novelty === 'update' ? t.invitationUpdated : t.invitation}
      </p>
      <h3 className="text-lg font-semibold">{event.title || t.noSubject}</h3>
      <p>
        {start
          ? `${dayLabel(start.slice(0, 10), locale, 'long')}, ${event.showWithoutTime ? t.allDay : clockLabel(start, locale)}`
          : ''}
        {event.timeZone && event.timeZone !== zone && !event.showWithoutTime ? ` (${event.timeZone})` : ''}
      </p>
      {place ? <p className="text-muted">{place}</p> : null}
      {invitation.organizer ? (
        <p className="text-muted">
          {t.invitationFrom.replace(
            '{name}',
            invitation.organizerName ?? invitation.organizer.replace(/^mailto:/i, ''),
          )}
        </p>
      ) : null}
      {current && current !== 'needs-action' && !status ? (
        <p>
          {t.invitationYourAnswer.replace(
            '{answer}',
            t[`rsvp_${current === 'delegated' ? 'tentative' : current}` as MessageKey],
          )}
        </p>
      ) : null}
      {actionable ? (
        <>
          <textarea
            aria-label={t.rsvpComment}
            placeholder={t.rsvpComment}
            className={`${field} min-h-14`}
            value={comment}
            onChange={(entry) => {
              setComment(entry.target.value);
            }}
          />
          <div className="flex flex-wrap gap-2">
            {(['accepted', 'tentative', 'declined'] as const).map((value) => (
              <button
                key={value}
                type="button"
                disabled={busy || !props.online}
                aria-pressed={current === value}
                className={`rounded-lg border px-4 py-1.5 ${current === value ? 'border-accent bg-accent text-on-accent' : 'border-line hover:bg-hover'}`}
                onClick={() => {
                  void answer(value);
                }}
              >
                {t[`rsvp_${value}` as MessageKey]}
              </button>
            ))}
            <button
              type="button"
              disabled={busy || !props.online}
              className="rounded-lg px-4 py-1.5 text-accent hover:bg-hover"
              onClick={() => {
                setProposing(!proposing);
              }}
            >
              {t.rsvpPropose}
            </button>
            {stored ? (
              <button
                type="button"
                className="rounded-lg px-4 py-1.5 text-accent hover:bg-hover"
                onClick={() => {
                  props.onOpenEvent(stored);
                }}
              >
                {t.invitationOpen}
              </button>
            ) : null}
          </div>
          {proposing ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.rsvpProposeTime}</span>
                <input
                  type="datetime-local"
                  className={field}
                  value={proposal}
                  onChange={(entry) => {
                    setProposal(entry.target.value);
                  }}
                />
              </label>
              <button
                type="button"
                disabled={busy || !proposal}
                className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
                onClick={() => {
                  void propose();
                }}
              >
                {t.rsvpProposeSend}
              </button>
            </div>
          ) : null}
        </>
      ) : null}
      {cancelled && stored ? (
        <button
          type="button"
          className="self-start rounded-lg px-4 py-1.5 text-danger hover:bg-hover"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            planner
              .removeObject(stored.id)
              .then(
                () => {
                  setStored(null);
                  setStatus('cancelled');
                },
                () => {
                  setProblem(t.rsvpFailed);
                },
              )
              .finally(() => {
                setBusy(false);
              });
          }}
        >
          {t.invitationRemove}
        </button>
      ) : null}
      {status === 'sent' ? <p role="status">{t.rsvpProposalSent}</p> : null}
      {status && status !== 'sent' && status !== 'cancelled' ? <p role="status">{t.rsvpSent}</p> : null}
      {!props.online && actionable ? <p className="text-muted">{t.rsvpNeedsConnection}</p> : null}
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
