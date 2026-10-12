'use client';

import { AppHeader, Button } from '@nexus-mail/design-system/web';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { type Locale, messages, themeLabels } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { problemMessage } from '../lib/problems';
import { DomainWizard } from './domain-wizard';
import { FirstRun } from './first-run';
import { GroupManager } from './group-manager';
import { type CreatedMailbox, MailboxCreateForm } from './mailbox-create-form';
import { type Mailbox, MailboxList } from './mailbox-list';
import { RedirectNotice } from './redirect-notice';

interface Overview {
  mailboxes: Mailbox[];
  domains: string[];
  webmailUrl: string;
  homeSecurityUrl: string;
  /** Site key of the captcha widget; null while the captcha is off. */
  captchaSiteKey?: string | null;
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

/**
 * Account Center home (ADR-0022): a person without a mailbox starts with the address form and is taken to
 * mail once it exists; otherwise the mailboxes, groups, custom domains and the link to account security.
 */
export function MailboxManager({
  name,
  locale,
  logo,
}: {
  name: string;
  locale: Locale;
  /** The brand mark of the active direction; absent while none was generated. */
  logo?: ReactNode;
}) {
  const t = messages(locale);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [created, setCreated] = useState<{ address: string; first: boolean } | null>(null);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      const response = await fetch(withBasePath('/api/mailboxes'), { headers: HEADERS });
      if (response.status === 401) {
        window.location.assign(withBasePath('/auth/login'));
        return;
      }
      if (!response.ok) {
        setFailure(await problemMessage(response, t));
        return;
      }
      setOverview((await response.json()) as Overview);
    } catch {
      setFailure(t.genericError);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  function mailboxCreated(mailbox: CreatedMailbox) {
    setCreated({ address: mailbox.address, first: (overview?.mailboxes.length ?? 0) === 0 });
    void load();
  }

  function content(current: Overview) {
    if (created?.first) {
      return <RedirectNotice t={t} address={created.address} webmailUrl={current.webmailUrl} automatic />;
    }
    if (current.mailboxes.length === 0) {
      return (
        <FirstRun
          t={t}
          domains={current.domains}
          displayName={name}
          captchaSiteKey={current.captchaSiteKey}
          onCreated={mailboxCreated}
        />
      );
    }
    return (
      <>
        {created ? (
          <RedirectNotice t={t} address={created.address} webmailUrl={current.webmailUrl} automatic={false} />
        ) : null}
        <MailboxList
          t={t}
          mailboxes={current.mailboxes}
          onAliases={(mailboxId, aliases) => {
            setOverview({
              ...current,
              mailboxes: current.mailboxes.map((entry) =>
                entry.id === mailboxId ? { ...entry, aliases } : entry,
              ),
            });
          }}
        />
        <MailboxCreateForm
          t={t}
          domains={current.domains}
          displayName={name}
          heading={t.create}
          captchaSiteKey={current.captchaSiteKey}
          onCreated={mailboxCreated}
        />
        <GroupManager t={t} domains={current.domains} />
        <DomainWizard
          t={t}
          locale={locale}
          onVerified={() => {
            void load();
          }}
        />
        <section aria-labelledby="nm-security" className="flex flex-col gap-2">
          <h2 id="nm-security" className="text-lg font-semibold">
            {t.security}
          </h2>
          <p className="text-muted">{t.securityNote}</p>
          <a href={current.homeSecurityUrl} className="self-start font-semibold text-accent underline">
            {t.accountSettings}
            <span className="sr-only"> — {t.externalLink}</span>
          </a>
        </section>
      </>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <a
        href="#nm-content"
        className="sr-only focus:not-sr-only focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        {t.skipToContent}
      </a>
      <AppHeader title={t.title} user={name} logo={logo} themeLabels={themeLabels(t)} />
      <div id="nm-content" className="flex flex-col gap-6">
        {failure ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-danger">
            <span>
              {t.error}: {failure}
            </span>
            <Button
              size="sm"
              onClick={() => {
                void load();
              }}
            >
              {t.retry}
            </Button>
          </div>
        ) : null}
        {overview ? content(overview) : failure ? null : <p className="text-muted">{t.loading}</p>}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void fetch(withBasePath('/auth/logout'), { method: 'POST', headers: HEADERS })
            .then((response) => response.json() as Promise<{ location: string }>)
            .then((body) => {
              window.location.assign(body.location);
            });
        }}
      >
        <Button type="submit" variant="ghost">
          {t.signOut}
        </Button>
      </form>
    </main>
  );
}
