// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/invitations.ts
// Responsibility:   Implements invitations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  counterIcs,
  durationMinutes,
  type Invitation,
  invitationFromIcs,
  invitationNovelty,
  type Proposal,
} from '@nexus-mail/domain';
import type { CalendarEvent, Identity, MailApi } from '@nexus-mail/jmap-client';
import type { CalendarController } from './collab/calendar-controller.js';
import { Composer, type Folders } from './composer.js';
import type { AttachmentView } from './message-view.js';

export type InvitationAnswer = 'accepted' | 'declined' | 'tentative';

const ICS_NAME = /\.ics$/i;

/** The attachment of a message that carries an invitation: a `text/calendar` part or an `.ics` file. */
export function invitationAttachment(
  view: { attachments: readonly AttachmentView[]; inline: readonly AttachmentView[] },
): AttachmentView | null {
  const parts = [...view.attachments, ...view.inline];
  return (
    parts.find((part) => part.type.toLowerCase() === 'text/calendar') ??
    parts.find((part) => ICS_NAME.test(part.name)) ??
    null
  );
}

/** An invitation in a message with what is already known about it in the calendar. */
export interface FoundInvitation {
  invitation: Invitation;
  stored: CalendarEvent | null;
  novelty: 'new' | 'update' | 'known';
}

/** Reads the invitation of a message, if it carries one, and looks the event up in the calendar. */
export async function readInvitation(
  view: { attachments: readonly AttachmentView[]; inline: readonly AttachmentView[] },
  download: (attachment: AttachmentView) => Promise<Uint8Array>,
  planner: Pick<CalendarController, 'findByUid'>,
  addresses: readonly string[],
  zone: string,
): Promise<FoundInvitation | null> {
  const part = invitationAttachment(view);
  if (!part) return null;
  const text = new TextDecoder().decode(await download(part));
  const invitation = invitationFromIcs(text, addresses, zone);
  if (!invitation) return null;
  const stored = await planner.findByUid(invitation.uid).catch(() => null);
  return { invitation, stored, novelty: invitationNovelty(stored, invitation) };
}

const mailto = (address: string) => `mailto:${address.toLowerCase()}`;

/**
 * Answers an invitation. An event the calendar does not have yet is added first, so the answer has something to
 * refer to; the server tells the organizer. Returns the stored event after the answer.
 */
export async function answerInvitation(
  planner: Pick<CalendarController, 'findByUid' | 'saveEvent' | 'respond' | 'snapshot'>,
  found: FoundInvitation,
  answer: InvitationAnswer,
  comment: string,
  addresses: readonly string[],
): Promise<CalendarEvent | null> {
  const { invitation } = found;
  let target = found.stored ?? (await planner.findByUid(invitation.uid));
  if (!target) {
    const calendars = planner.snapshot().calendars;
    const calendar = calendars.find((entry) => entry.isDefault) ?? calendars[0];
    if (!calendar) throw new Error('no calendar');
    await planner.saveEvent({ ...invitation.event, calendarIds: { [calendar.id]: true } });
    target = await planner.findByUid(invitation.uid);
  }
  const key = Object.entries(target?.participants ?? {}).find(([, entry]) =>
    addresses.some((address) => mailto(address) === entry.calendarAddress.toLowerCase()),
  )?.[0];
  if (!target || !key) throw new Error('not invited');
  await planner.respond(target, key, answer, comment);
  return planner.findByUid(invitation.uid);
}

export interface ProposalDependencies {
  api: Pick<MailApi, 'saveDraft' | 'submit' | 'cancelSubmission' | 'updateEmails' | 'destroyEmails'>;
  folders: Folders;
  identity: Pick<Identity, 'id' | 'name' | 'email'>;
}

/** Mails the organizer a different time for the event, with the iCalendar proposal next to the text. */
export async function proposeAnotherTime(
  deps: ProposalDependencies,
  invitation: Invitation,
  start: string,
  zone: string,
  text: { subject: string; body: string },
  comment?: string,
): Promise<void> {
  if (!invitation.organizer) throw new Error('the invitation has no organizer');
  const proposal: Proposal = {
    start: `${start}:00`,
    timeZone: zone,
    minutes: Math.max(15, durationMinutes(invitation.event.duration) || 60),
  };
  // An answer or a proposal is not a message the person can take back from a screen: it goes at once (as in the webmail).
  const composer = new Composer(deps.api, deps.folders, { undoSeconds: 0 });
  await composer.send(
    {
      identity: { name: deps.identity.name, email: deps.identity.email },
      to: [
        {
          ...(invitation.organizerName ? { name: invitation.organizerName } : {}),
          email: invitation.organizer.replace(/^mailto:/i, ''),
        },
      ],
      subject: text.subject,
      textBody: text.body,
      calendar: counterIcs(invitation, proposal, comment, new Date()),
    },
    deps.identity.id,
    new Date(),
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
