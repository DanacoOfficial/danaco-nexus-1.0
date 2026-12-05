// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/components/mailbox-manager.tsx
// Responsibility:   Implements mailbox-manager.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { AppHeader, Button, SkipLink } from '@nexus-mail/design-system/web';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { type Locale, messages, themeLabels } from '../i18n/messages';
import { withBasePath } from '../base-path';
import { problemMessage } from '../lib/problems';
import { DomainWizard } from './domain-wizard';
import { GroupManager } from './group-manager';
import { type Mailbox, MailboxList } from './mailbox-list';
import { NoMailbox } from './no-mailbox';

interface Overview {
  mailboxes: Mailbox[];
  domains: string[];
  webmailUrl: string;
  homeSecurityUrl: string;
  /** Registration page of Nexus Home, for a person whose account has no mailbox. */
  homeRegistrationUrl: string;
}

const HEADERS = { 'content-type': 'application/json', 'x-requested-with': 'nexus' };

/**
 * Account Center home (ADR-0105): the mailbox, its aliases, groups, custom domains and the link to account
 * security. A mailbox is not created here — the account and its mailbox begin at registration in Nexus Home — so
 * a person without one is pointed to the registration (ADR-0105).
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

  function content(current: Overview) {
    if (current.mailboxes.length === 0) {
      return (
        <NoMailbox
          t={t}
          registrationUrl={current.homeRegistrationUrl}
          onRefresh={() => {
            void load();
          }}
        />
      );
    }
    return (
      <>
        <MailboxList
          t={t}
          mailboxes={current.mailboxes}
          webmailUrl={current.webmailUrl}
          onAliases={(mailboxId, aliases) => {
            setOverview({
              ...current,
              mailboxes: current.mailboxes.map((entry) =>
                entry.id === mailboxId ? { ...entry, aliases } : entry,
              ),
            });
          }}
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
            <span className="nm-sr-only"> — {t.externalLink}</span>
          </a>
        </section>
      </>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-8">
      <SkipLink href="#nm-content">{t.skipToContent}</SkipLink>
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
