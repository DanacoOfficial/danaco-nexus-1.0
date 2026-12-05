// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/file-viewer/file-viewer.tsx
// Responsibility:   Implements file-viewer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useState } from 'react';
import { Button, Dialog, Reader, useToast } from '@nexus-mail/design-system/web';
import {
  type AttachmentView,
  describeError,
  type IcsEvent,
  importMessage,
  mailboxWithRole,
  safeFileName,
  toEventInput,
} from '@nexus-mail/client-core';
import { useApp } from '../../app-context.js';
import type { OpenedEml } from '../../eml.js';
import { tauriShell } from '../../shell.js';
import { MessageFrame } from '../message-frame/message-frame.js';
import './file-viewer.css';

export type OpenedFile =
  { kind: 'eml'; raw: Uint8Array; opened: OpenedEml } | { kind: 'ics'; events: IcsEvent[] };

export interface FileViewerProps {
  file: OpenedFile | null;
  dark: boolean;
  onClose: () => void;
}

export function FileViewer({ file, dark, onClose }: FileViewerProps) {
  const { translator } = useApp();
  const t = translator.t;
  return (
    <Dialog
      open={file !== null}
      onClose={onClose}
      title={file?.kind === 'ics' ? t('calendar.invitation') : t('mail.openedFile')}
      closeLabel={t('actions.close')}
      placement="end"
    >
      {file?.kind === 'eml' ? <EmlBody file={file} dark={dark} /> : null}
      {file?.kind === 'ics' ? <IcsBody events={file.events} /> : null}
    </Dialog>
  );
}

function EmlBody({ file, dark }: { file: Extract<OpenedFile, { kind: 'eml' }>; dark: boolean }) {
  const { account, translator, mailboxes, refreshMailboxes } = useApp();
  const t = translator.t;
  const toast = useToast();
  const { view, attachmentBytes } = file.opened;
  const [allowRemote, setAllowRemote] = useState(false);
  const [blocked, setBlocked] = useState(0);
  const download = useCallback(
    (attachment: AttachmentView) =>
      Promise.resolve(attachmentBytes.get(attachment.blobId) ?? new Uint8Array()),
    [attachmentBytes],
  );
  const onBlocked = useCallback((count: number) => {
    setBlocked(count);
  }, []);

  const saveToMailbox = async () => {
    const inbox = mailboxWithRole(mailboxes, 'inbox');
    if (!inbox) return;
    try {
      await importMessage(account.client, account.mail.accountId, file.raw, inbox.id);
      toast.show({ title: t('mail.savedToMailbox'), tone: 'success' });
      refreshMailboxes();
    } catch (error) {
      const human = describeError(error);
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    }
  };

  return (
    <div className="file-viewer-eml">
      <Reader
        subject={view.subject}
        from={view.from ?? { name: null, email: '' }}
        recipients={[...view.to, ...view.cc]}
        dateLabel={translator.formatDate(view.sentAt ?? view.receivedAt, 'dateTime')}
        dateTime={view.sentAt ?? view.receivedAt}
        labels={{ noSubject: t('mail.noSubject'), to: t('mail.to'), attachments: t('mail.attachments') }}
        attachments={view.attachments.map((attachment) => ({
          id: attachment.blobId,
          name: attachment.name,
          sizeLabel: translator.formatBytes(attachment.size),
        }))}
        onOpenAttachment={(id) => {
          const attachment = view.attachments.find((entry) => entry.blobId === id);
          const bytes = attachmentBytes.get(id);
          if (attachment && bytes) void tauriShell.saveFile(safeFileName(attachment.name), bytes, true);
        }}
        actions={
          <Button size="sm" onClick={() => void saveToMailbox()}>
            {t('mail.saveToMailbox')}
          </Button>
        }
        {...(blocked > 0 && !allowRemote
          ? {
              notice: (
                <span>
                  {t('mail.remoteContentBlocked')}{' '}
                  <Button
                    size="sm"
                    onClick={() => {
                      setAllowRemote(true);
                    }}
                  >
                    {t('mail.showImages')}
                  </Button>
                </span>
              ),
            }
          : {})}
      >
        <MessageFrame
          view={view}
          title={view.subject ?? t('mail.noSubject')}
          allowRemote={allowRemote}
          dark={dark}
          download={download}
          onBlocked={onBlocked}
        />
      </Reader>
    </div>
  );
}

function IcsBody({ events }: { events: IcsEvent[] }) {
  const { account, translator } = useApp();
  const t = translator.t;
  const toast = useToast();
  const [added, setAdded] = useState<ReadonlySet<number>>(new Set());

  const add = async (event: IcsEvent, index: number) => {
    try {
      const api = await account.calendar();
      const calendars = await api.calendars();
      const calendar = calendars.find((entry) => entry.isDefault) ?? calendars[0];
      if (!calendar) return;
      await api.save(toEventInput(event, calendar.id));
      setAdded((current) => new Set(current).add(index));
      toast.show({ title: t('calendar.added'), tone: 'success' });
    } catch (error) {
      const human = describeError(error);
      toast.show({ title: t(human.key, human.params), tone: 'danger' });
    }
  };

  return (
    <ul className="file-viewer-events">
      {events.map((event, index) => (
        <li key={`${event.uid ?? ''}-${String(index)}`} className="file-viewer-event">
          <h3 className="file-viewer-event-title">{event.summary || t('calendar.untitled')}</h3>
          <p>
            {event.allDay
              ? translator.formatDate(event.start, 'dateLong')
              : translator.formatDate(event.start, 'dateTime')}
          </p>
          {event.location ? <p>{event.location}</p> : null}
          {event.organizer ? <p>{event.organizer.name ?? event.organizer.email}</p> : null}
          {event.attendees.length > 0 ? (
            <p>{event.attendees.map((attendee) => attendee.name ?? attendee.email).join(', ')}</p>
          ) : null}
          <Button variant="primary" disabled={added.has(index)} onClick={() => void add(event, index)}>
            {t('calendar.addToCalendar')}
          </Button>
        </li>
      ))}
    </ul>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
