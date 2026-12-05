// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/invitation-card.tsx
// Responsibility:   Implements invitation-card.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Input, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import {
  answerInvitation,
  type AttachmentView,
  calendarZone,
  type FoundInvitation,
  type InvitationAnswer,
  mailboxWithRole,
  type MessageView,
  proposeAnotherTime,
  readInvitation,
  toLocalString,
} from '@nexus-mail/client-core';
import { instantToLocal, zonedToInstant } from '@nexus-mail/domain';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';
import { DateTimeField } from './date-time-field';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

export interface InvitationCardProps {
  view: MessageView;
  download: (attachment: AttachmentView) => Promise<Uint8Array>;
}

function createStyles(theme: NativeTheme) {
  return {
    box: {
      gap: theme.space[2],
      margin: theme.space[3],
      padding: theme.space[3],
      borderWidth: 1,
      borderColor: theme.color.border,
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.subtle,
    },
    kicker: { color: theme.color.textSecondary, fontFamily: theme.fontFamily, fontSize: theme.fontSize.xs, textTransform: 'uppercase' },
    title: { color: theme.color.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize.lg, fontWeight: theme.fontWeight.bold },
    text: { color: theme.color.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize.md },
    problem: { color: theme.color.textDanger, fontFamily: theme.fontFamily, fontSize: theme.fontSize.md },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] },
  } as const;
}

/** An invitation found in a message: when and where, the answers with a comment, and a proposal of another time. */
export function InvitationCard({ view, download }: InvitationCardProps) {
  const styles = useStyles(createStyles);
  const { collaboration, identities, account, mailboxes, online, userSettings } = useAccount();
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const { translator } = useUi();
  const t = translator.t;
  const planner = collaboration.planner;
  const addresses = identities.map((identity) => identity.email);
  const [found, setFound] = useState<FoundInvitation | null>(null);
  const [comment, setComment] = useState('');
  const [proposing, setProposing] = useState(false);
  const [proposal, setProposal] = useState(() => new Date(Date.now() + 86_400_000));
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
  const actionable = (invitation.method === 'REQUEST' || invitation.method === 'PUBLISH') && invitation.me !== null && !cancelled;
  const mine = stored
    ? Object.values(stored.participants ?? {}).find((entry) =>
        addresses.some((address) => `mailto:${address.toLowerCase()}` === entry.calendarAddress.toLowerCase()),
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
        toLocalString(proposal).slice(0, 16),
        zone,
        { subject: t('invitation.proposalSubject'), body: t('invitation.proposalBody') },
        comment,
      );
      setProposing(false);
    }, 'proposed');

  return (
    <View style={styles.box} accessibilityLabel={t('invitation.title')}>
      <Text style={styles.kicker}>
        {cancelled ? t('invitation.cancelled') : found.novelty === 'update' ? t('invitation.updated') : t('invitation.title')}
      </Text>
      <Text style={styles.title}>{event.title || t('mail.noSubject')}</Text>
      <Text style={styles.text}>
        {`${start ? translator.formatDate(start, event.showWithoutTime ? 'dateLong' : 'dateTime') : ''}${
          event.timeZone && event.timeZone !== zone && !event.showWithoutTime ? ` (${event.timeZone})` : ''
        }`}
      </Text>
      {place ? <Text style={styles.text}>{place}</Text> : null}
      {invitation.organizer ? (
        <Text style={styles.text}>
          {t('invitation.from', { name: invitation.organizerName ?? invitation.organizer.replace(/^mailto:/i, '') })}
        </Text>
      ) : null}
      {current && current !== 'needs-action' && done === null ? (
        <Text style={styles.text}>
          {t('invitation.yourAnswer', { answer: answerText[current === 'delegated' ? 'tentative' : current] ?? current })}
        </Text>
      ) : null}
      {actionable ? (
        <>
          <Input label={t('calendar.respondComment')} value={comment} onChangeText={setComment} />
          <View style={styles.row}>
            {(['accepted', 'tentative', 'declined'] as const).map((value) => (
              <Button
                key={value}
                size="sm"
                variant={current === value ? 'primary' : 'secondary'}
                disabled={busy || !online}
                title={t(value === 'accepted' ? 'calendar.accept' : value === 'tentative' ? 'calendar.tentative' : 'calendar.decline')}
                onPress={() => void answer(value)}
              />
            ))}
            <Button
              title={t('invitation.propose')}
              size="sm"
              variant="ghost"
              disabled={busy || !online}
              onPress={() => {
                setProposing(!proposing);
              }}
            />
          </View>
          {proposing ? (
            <>
              <DateTimeField label={t('invitation.proposeTime')} value={proposal} onChange={setProposal} />
              <Button title={t('invitation.proposeSend')} variant="primary" size="sm" disabled={busy} onPress={() => void propose()} />
            </>
          ) : null}
        </>
      ) : null}
      {cancelled && stored ? (
        <Button
          title={t('invitation.remove')}
          size="sm"
          variant="danger"
          disabled={busy}
          onPress={() => {
            void run(async () => {
              await planner.removeObject(stored.id);
              setFound({ ...found, stored: null });
            }, 'removed');
          }}
        />
      ) : null}
      {done === 'proposed' ? <Text style={styles.text}>{t('invitation.proposalSent')}</Text> : null}
      {done === 'answered' ? <Text style={styles.text}>{t('invitation.sent')}</Text> : null}
      {!online && actionable ? <Text style={styles.text}>{t('invitation.needsConnection')}</Text> : null}
      {problem ? (
        <Text style={styles.problem} accessibilityRole="alert">
          {t('invitation.failed')}
        </Text>
      ) : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
