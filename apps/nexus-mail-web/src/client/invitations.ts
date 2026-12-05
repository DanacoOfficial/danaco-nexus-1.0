// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/invitations.ts
// Responsibility:   Implements invitations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { counterIcs, type Invitation, type Proposal } from '@nexus-mail/domain';
import type { Email, EmailBodyPart, Identity, MailApi } from '@nexus-mail/jmap-client';
import { Composer, type Folders } from './composer';

const ICS_NAME = /\.ics$/i;

/** The part of a message that carries an invitation: a `text/calendar` part or an `.ics` file. */
export function calendarPart(
  email: Pick<Email, 'attachments' | 'textBody' | 'htmlBody'>,
): EmailBodyPart | null {
  const parts = [...email.attachments, ...email.textBody, ...email.htmlBody];
  return (
    parts.find((part) => part.type.toLowerCase() === 'text/calendar') ??
    parts.find((part) => ICS_NAME.test(part.name ?? '')) ??
    null
  );
}

export function downloadPath(accountId: string, blobId: string, name: string): string {
  return `/bff/jmap/download/${encodeURIComponent(accountId)}/${encodeURIComponent(blobId)}/${encodeURIComponent(name)}?accept=${encodeURIComponent('text/calendar')}`;
}

/** The iCalendar text of the part: from the body values when the server sent them, else downloaded. */
export async function readCalendarPart(
  email: Pick<Email, 'bodyValues'>,
  part: EmailBodyPart,
  accountId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const inline = part.partId ? email.bodyValues[part.partId]?.value : undefined;
  if (inline) return inline;
  if (!part.blobId) throw new Error('invitation has no content');
  const response = await fetchImpl(downloadPath(accountId, part.blobId, part.name ?? 'invite.ics'));
  if (!response.ok) throw new Error(`invitation not read: ${String(response.status)}`);
  return response.text();
}

export interface ProposalDependencies {
  api: Pick<MailApi, 'saveDraft' | 'submit' | 'cancelSubmission' | 'updateEmails' | 'destroyEmails'>;
  folders: Folders;
  identity: Pick<Identity, 'id' | 'name' | 'email'>;
}

/** Mails the organizer a different time for the event, with the iCalendar proposal next to the text. */
export async function sendCounterProposal(
  deps: ProposalDependencies,
  invitation: Invitation,
  proposal: Proposal,
  text: { subject: string; body: string },
  comment?: string,
  now: Date = new Date(),
): Promise<void> {
  if (!invitation.organizer) throw new Error('the invitation has no organizer');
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
      calendar: counterIcs(invitation, proposal, comment, now),
    },
    deps.identity.id,
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
