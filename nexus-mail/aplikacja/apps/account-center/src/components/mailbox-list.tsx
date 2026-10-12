import { formatSize } from '@nexus-mail/i18n';
import { languageOf, type MessageKey } from '../i18n/messages';
import { AliasEditor } from './alias-editor';

export interface Mailbox {
  id: string;
  address: string;
  usedBytes: number;
  quotaBytes: number;
  aliases?: string[];
}

/** The person's mailboxes with their usage and aliases. */
export function MailboxList({
  t,
  mailboxes,
  onAliases,
}: {
  t: Record<MessageKey, string>;
  mailboxes: readonly Mailbox[];
  onAliases: (mailboxId: string, aliases: string[]) => void;
}) {
  return (
    <section aria-labelledby="nm-mailboxes" className="flex flex-col gap-2">
      <h2 id="nm-mailboxes" className="text-lg font-semibold">
        {t.mailboxes}
      </h2>
      {mailboxes.length === 0 ? <p className="text-muted">{t.none}</p> : null}
      <ul className="flex flex-col gap-2">
        {mailboxes.map((mailbox) => (
          <li key={mailbox.id} className="flex flex-col rounded-xl bg-surface px-4 py-3">
            <div className="flex flex-wrap justify-between gap-x-4">
              <span className="break-all">{mailbox.address}</span>
              <span className="text-muted">
                {formatSize(languageOf(t), mailbox.usedBytes)} / {formatSize(languageOf(t), mailbox.quotaBytes)}{' '}
                {t.used}
              </span>
            </div>
            <AliasEditor
              t={t}
              mailboxId={mailbox.id}
              aliases={mailbox.aliases ?? []}
              onChange={(next) => {
                onAliases(mailbox.id, next);
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
