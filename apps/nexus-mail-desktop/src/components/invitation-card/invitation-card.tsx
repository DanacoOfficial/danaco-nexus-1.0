// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/invitation-card/invitation-card.tsx
// Responsibility:   Implements invitation-card.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Button, Textarea, Input } from '@nexus-mail/design-system/web';
import {
  answerInvitation,
  type AttachmentView,
  type FoundInvitation,
  type InvitationAnswer,
  mailboxWithRole,
  type MessageView,
  proposeAnotherTime,
  readInvitation,
  calendarZone,
} from '@nexus-mail/client-core';
import { instantToLocal, zonedToInstant } from '@nexus-mail/domain';
import { useApp } from '../../app-context.js';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

export interface InvitationCardProps {
  view: MessageView;
  download: (attachment: AttachmentView) => Promise<Uint8Array>;
}

/** An invitation found in a message: when and where, the answers with a comment, and a proposal of another time. */
export function InvitationCard({ view, download }: InvitationCardProps) {
  const { collaboration, identities, ownAddress, translator, account, mailboxes, online, userSettings } = useApp();
  const t = translator.t;
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const planner = collaboration.planner;
  const addresses = [ownAddress, ...identities.map((identity) => identity.email)];
  const [found, setFound] = useState<FoundInvitation | null>(null);
  const [comment, setComment] = useState('');
  const [proposing, setProposing] = useState(false);
  const [proposal, setProposal] = useState('');
  const [done, setDone] = useState<'answered' | 'proposed' | 'removed' | null>(null);
  const [problem, setProblem] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!planner) return undefined;
    let cancelled = false;
    setFound(null);
    setDone(null);
    void readInvitation(view, download, planner, addresses, zone).then(
      (result) => {
        if (!cancelled) setFound(result);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
    // The invitation is read again only when another message is opened.
  }, [view.id, planner]);

  if (!planner || !found) return null;
  const { invitation, stored } = found;
  const event = invitation.event;
  const start =
    event.start && event.timeZone
      ? instantToLocal(zonedToInstant(event.start, event.timeZone, zone), zone)
      : (event.start ?? '');
  const cancelled = invitation.method === 'CANCEL' || event.status === 'cancelled';
  const actionable =
    (invitation.method === 'REQUEST' || invitation.method === 'PUBLISH') &&
    invitation.me !== null &&
    !cancelled;
  const mine = stored
    ? Object.values(stored.participants ?? {}).find((entry) =>
        addresses.some(
          (address) => `mailto:${address.toLowerCase()}` === entry.calendarAddress.toLowerCase(),
        ),
      )
    : undefined;
  const current = mine?.participationStatus ?? invitation.me?.status;
  const place = Object.values(event.locations ?? {})[0]?.name;
  const answerText: Record<string, string> = {
    accepted: t('invitation.answerAccepted'),
    tentative: t('invitation.answerTentative'),
    declined: t('invitation.answerDeclined'),
  };

  const run = async (work: () => Promise<void>, ok: 'answered' | 'proposed' | 'removed') => {
    setBusy(true);
    setProblem(false);
    try {
      await work();
      setDone(ok);
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  };

  const answer = (value: InvitationAnswer) =>
    run(async () => {
      const after = await answerInvitation(planner, found, value, comment, addresses);
      setFound({ ...found, stored: after });
    }, 'answered');

  const propose = () =>
    run(async () => {
      const drafts = mailboxWithRole(mailboxes, 'drafts');
      const sent = mailboxWithRole(mailboxes, 'sent');
      const identity = identities.find((entry) => addresses.includes(entry.email)) ?? identities[0];
      if (!drafts || !sent || !identity) throw new Error('no folders');
      await proposeAnotherTime(
        { api: account.mail, folders: { drafts: drafts.id, sent: sent.id }, identity },
        invitation,
        proposal,
        zone,
        { subject: t('invitation.proposalSubject'), body: t('invitation.proposalBody') },
        comment,
      );
      setProposing(false);
    }, 'proposed');

  return (
    <section aria-label={t('invitation.title')}>
      <p>
        {cancelled
          ? t('invitation.cancelled')
          : found.novelty === 'update'
            ? t('invitation.updated')
            : t('invitation.title')}
      </p>
      <h3>{event.title || t('mail.noSubject')}</h3>
      <p>
        {start ? translator.formatDate(start, event.showWithoutTime ? 'dateLong' : 'dateTime') : ''}
        {event.timeZone && event.timeZone !== zone && !event.showWithoutTime
          ? ` (${event.timeZone})`
          : ''}
      </p>
      {place ? <p>{place}</p> : null}
      {invitation.organizer ? (
        <p>
          {t('invitation.from', {
            name: invitation.organizerName ?? invitation.organizer.replace(/^mailto:/i, ''),
          })}
        </p>
      ) : null}
      {current && current !== 'needs-action' && done === null ? (
        <p>
          {t('invitation.yourAnswer', {
            answer: answerText[current === 'delegated' ? 'tentative' : current] ?? current,
          })}
        </p>
      ) : null}
      {actionable ? (
        <>
          <Textarea
            label={t('calendar.respondComment')}
            value={comment}
            rows={2}
            onChange={(entry) => {
              setComment(entry.target.value);
            }}
          />
          {(['accepted', 'tentative', 'declined'] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={current === value ? 'primary' : 'secondary'}
              disabled={busy || !online}
              onClick={() => void answer(value)}
            >
              {t(
                value === 'accepted'
                  ? 'calendar.accept'
                  : value === 'tentative'
                    ? 'calendar.tentative'
                    : 'calendar.decline',
              )}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            disabled={busy || !online}
            onClick={() => {
              setProposing(!proposing);
            }}
          >
            {t('invitation.propose')}
          </Button>
          {proposing ? (
            <>
              <Input
                label={t('invitation.proposeTime')}
                type="datetime-local"
                value={proposal}
                onChange={(entry) => {
                  setProposal(entry.target.value);
                }}
              />
              <Button
                variant="primary"
                size="sm"
                disabled={busy || proposal === ''}
                onClick={() => void propose()}
              >
                {t('invitation.proposeSend')}
              </Button>
            </>
          ) : null}
        </>
      ) : null}
      {cancelled && stored ? (
        <Button
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={() => {
            void run(async () => {
              await planner.removeObject(stored.id);
              setFound({ ...found, stored: null });
            }, 'removed');
          }}
        >
          {t('invitation.remove')}
        </Button>
      ) : null}
      {done === 'proposed' ? <p role="status">{t('invitation.proposalSent')}</p> : null}
      {done === 'answered' ? <p role="status">{t('invitation.sent')}</p> : null}
      {!online && actionable ? <p>{t('invitation.needsConnection')}</p> : null}
      {problem ? <p role="alert">{t('invitation.failed')}</p> : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
