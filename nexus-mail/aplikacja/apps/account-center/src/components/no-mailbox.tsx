import { Button } from '@nexus-mail/design-system/web';
import type { MessageKey } from '../i18n/messages';

/**
 * A signed-in person with no mailbox. Account Center never creates one: the account and its `@nexus.mail.pl`
 * mailbox begin at registration in Nexus Home (decisions 33 and 34). A mailbox that is only now being prepared
 * after registration appears on a refresh.
 */
export function NoMailbox({
  t,
  registrationUrl,
  onRefresh,
}: {
  t: Record<MessageKey, string>;
  /** Registration page of Nexus Home. */
  registrationUrl: string;
  onRefresh: () => void;
}) {
  return (
    <section aria-labelledby="nm-no-mailbox" className="flex flex-col gap-5 py-4">
      <div className="flex flex-col gap-2">
        <h2 id="nm-no-mailbox" className="text-3xl font-semibold">
          {t.noMailboxTitle}
        </h2>
        <p className="max-w-prose">{t.noMailboxLead}</p>
        <p className="max-w-prose text-muted">{t.noMailboxHint}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <a className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent" href={registrationUrl}>
          {t.registerAccount}
          <span className="sr-only"> — {t.externalLink}</span>
        </a>
        <Button variant="ghost" onClick={onRefresh}>
          {t.refresh}
        </Button>
      </div>
    </section>
  );
}
