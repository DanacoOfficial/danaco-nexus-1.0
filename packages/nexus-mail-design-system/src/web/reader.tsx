// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/reader.tsx
// Responsibility:   Implements reader.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ReactNode, useId } from 'react';
import { Avatar } from './avatar.js';
import { personLabel } from './format.js';
import { cx } from './internal.js';

export interface ReaderPerson {
  name: string | null;
  email: string;
}

export interface ReaderAttachment {
  id: string;
  name: string;
  /** Size already formatted for the locale, for example "1,2 MB". */
  sizeLabel: string;
}

export interface ReaderLabels {
  noSubject: string;
  to: string;
  attachments: string;
}

export interface ReaderProps {
  subject: string | null;
  from: ReaderPerson;
  recipients: readonly ReaderPerson[];
  dateLabel: string;
  /** ISO timestamp for the `<time>` element. */
  dateTime: string;
  labels: ReaderLabels;
  /** Toolbar with message actions. */
  actions?: ReactNode;
  /** Banner above the body, for example blocked remote content. */
  notice?: ReactNode;
  attachments?: readonly ReaderAttachment[];
  onOpenAttachment?: (id: string) => void;
  /** Message body, already sanitised and isolated by the application. */
  children: ReactNode;
  className?: string;
}

/** Layout of the reading pane: header, actions, notice, body and attachments. */
export function Reader({
  subject,
  from,
  recipients,
  dateLabel,
  dateTime,
  labels,
  actions,
  notice,
  attachments,
  onOpenAttachment,
  children,
  className,
}: ReaderProps) {
  const headingId = useId();
  return (
    <article className={cx('nm-reader', className)} aria-labelledby={headingId}>
      <header className="nm-reader-header">
        <h2 className="nm-reader-subject" id={headingId}>
          {subject?.trim() || labels.noSubject}
        </h2>
        <div className="nm-reader-sender">
          <Avatar name={from.name} email={from.email} size={40} />
          <div className="nm-reader-people">
            <p className="nm-reader-from">
              <span className="nm-reader-name">{personLabel(from)}</span>
              {from.name ? <span className="nm-reader-address">{`<${from.email}>`}</span> : null}
            </p>
            <p className="nm-reader-to">
              {`${labels.to}: `}
              {recipients.map(personLabel).join(', ')}
            </p>
          </div>
          <time className="nm-reader-date" dateTime={dateTime}>
            {dateLabel}
          </time>
        </div>
        {actions ? <div className="nm-reader-actions">{actions}</div> : null}
      </header>
      {notice ? <div className="nm-reader-notice">{notice}</div> : null}
      <div className="nm-reader-body">{children}</div>
      {attachments && attachments.length > 0 ? (
        <section className="nm-reader-attachments" aria-label={labels.attachments}>
          <h2 className="nm-reader-attachments-title">{labels.attachments}</h2>
          <ul className="nm-reader-attachment-list">
            {attachments.map((attachment) => (
              <li key={attachment.id}>
                <button
                  type="button"
                  className="nm-reader-attachment"
                  onClick={() => {
                    onOpenAttachment?.(attachment.id);
                  }}
                >
                  <span className="nm-reader-attachment-name">{attachment.name}</span>
                  <span className="nm-reader-attachment-size">{attachment.sizeLabel}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
