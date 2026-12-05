// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/app/welcome.tsx
// Responsibility:   Implements welcome.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Logo, type LogoMark } from '../components/brand-logo';

/**
 * The page of a visitor who is not signed in: sign in with the Nexus account, or create one. Creating an account is
 * registering at Nexus Home (decisions 33 and 34); the account is also the mailbox, so nothing else is set up here.
 */
const TEXT = {
  pl: {
    title: 'Nexus Mail',
    lead: 'Poczta, kalendarz, zadania, kontakty i notatki na Twoim koncie Nexus.',
    signIn: 'Zaloguj się kontem Nexus',
    register: 'Utwórz konto Nexus',
    hint: 'Adres Twojego konta (…@nexus.mail.pl) jest też skrzynką. Po rejestracji zalogujemy Cię tutaj od razu. Regulamin i umowy powierzenia przetwarzania danych akceptujesz przy zakładaniu konta w Nexus Home.',
  },
  en: {
    title: 'Nexus Mail',
    lead: 'Mail, calendar, tasks, contacts and notes on your Nexus account.',
    signIn: 'Sign in with your Nexus account',
    register: 'Create a Nexus account',
    hint: 'The address of your account (…@nexus.mail.pl) is also your mailbox. After registering we sign you in here at once. You accept the terms and the data processing agreements when you create the account in Nexus Home.',
  },
};

export function Welcome({ locale, mark }: { locale: 'pl' | 'en'; mark?: LogoMark }) {
  const text = TEXT[locale];
  return (
    <main className="grid h-full place-items-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-surface p-8 text-center shadow-lg">
        {mark ? <Logo mark={mark} variant="horizontal" height={48} label="" /> : null}
        <h1 className="text-xl font-semibold">{text.title}</h1>
        <p className="text-muted">{text.lead}</p>
        <a href="/auth/login" className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent">
          {text.signIn}
        </a>
        <a href="/auth/register" className="rounded-xl border border-line px-5 py-2 font-semibold">
          {text.register}
        </a>
        <p className="text-sm text-muted">{text.hint}</p>
      </div>
    </main>
  );
}

const WAITING = {
  pl: {
    title: 'Przygotowujemy Twoją skrzynkę',
    text: 'Konto Nexus zostało założone, a jego skrzynka jest jeszcze tworzona. Odśwież stronę za chwilę.',
    retry: 'Odśwież',
  },
  en: {
    title: 'We are preparing your mailbox',
    text: 'Your Nexus account exists and its mailbox is still being made. Refresh the page in a moment.',
    retry: 'Refresh',
  },
};

/** The account has no mailbox yet: it is made together with the account, so the person only waits (decision 34). */
export function MailboxPending({ locale, mark }: { locale: 'pl' | 'en'; mark?: LogoMark }) {
  const text = WAITING[locale];
  return (
    <main className="grid h-full place-items-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl bg-surface p-8 text-center shadow-lg">
        {mark ? <Logo mark={mark} variant="horizontal" height={48} label="" /> : null}
        <h1 className="text-xl font-semibold">{text.title}</h1>
        <p className="text-muted">{text.text}</p>
        <a href="/" className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent">
          {text.retry}
        </a>
      </div>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
