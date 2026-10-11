'use client';

import { Button } from '@nexus-mail/design-system/web';
import { useEffect, useState } from 'react';
import { format, type MessageKey } from '../i18n/messages';

export const REDIRECT_DELAY_MS = 3000;

/**
 * Shown right after the first mailbox is created: the person is taken to the webmail on their own
 * unless they stay; the sign-in to mail continues from the existing Nexus session.
 */
export function RedirectNotice({
  t,
  address,
  webmailUrl,
  automatic,
}: {
  t: Record<MessageKey, string>;
  address: string;
  webmailUrl: string;
  automatic: boolean;
}) {
  const [waiting, setWaiting] = useState(automatic);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => {
      window.location.assign(webmailUrl);
    }, REDIRECT_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [waiting, webmailUrl]);
  return (
    <div
      role="status"
      className="flex flex-col gap-4 rounded-2xl bg-subtle p-6 sm:flex-row sm:items-center sm:justify-between"
    >
      <p>{waiting ? format(t, 'createdRedirect', { address }) : `${t.created} ${address}`}</p>
      <div className="flex flex-wrap items-center gap-3">
        <a className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent" href={webmailUrl}>
          {waiting ? t.openNow : t.openMail}
        </a>
        {waiting ? (
          <Button
            variant="ghost"
            onClick={() => {
              setWaiting(false);
            }}
          >
            {t.stayHere}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
