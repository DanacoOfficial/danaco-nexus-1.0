import type { MessageKey } from '../i18n/messages';
import { MailboxCreateForm, type CreatedMailbox } from './mailbox-create-form';

/** First start of a person without a mailbox: one task, the address, and no other sections. */
export function FirstRun({
  t,
  domains,
  displayName,
  captchaSiteKey,
  onCreated,
}: {
  t: Record<MessageKey, string>;
  domains: readonly string[];
  displayName: string;
  captchaSiteKey?: string | null | undefined;
  onCreated: (mailbox: CreatedMailbox) => void;
}) {
  return (
    <section aria-labelledby="nm-welcome" className="flex flex-col gap-5 py-4">
      <div className="flex flex-col gap-2">
        <h2 id="nm-welcome" className="text-3xl font-semibold">
          {t.welcomeTitle}
        </h2>
        <p className="max-w-prose">{t.welcomeLead}</p>
        <p className="max-w-prose text-muted">{t.welcomeHint}</p>
      </div>
      <MailboxCreateForm
        t={t}
        domains={domains}
        displayName={displayName}
        heading={t.create}
        captchaSiteKey={captchaSiteKey}
        onCreated={onCreated}
      />
    </section>
  );
}
