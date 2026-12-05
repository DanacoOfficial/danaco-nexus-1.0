// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/connect-section.tsx
// Responsibility:   Implements connect-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import type { SettingsContext } from './context';

interface Row {
  id: 'imap' | 'smtp' | 'smtpStarttls' | 'caldav' | 'carddav';
  label: MessageKey;
  address: string;
  detail: string;
}

/** The settings of the server for programs that do not sign in through Nexus: mail, calendar and contacts. */
export function ConnectSection({
  t,
  email,
  connectHost,
  onSection,
}: SettingsContext & { onSection?: (section: 'appPasswords') => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const host = connectHost;
  const rows: Row[] = [
    { id: 'imap', label: 'connectImap', address: `${host}:993`, detail: t.connectSecurityTls },
    { id: 'smtp', label: 'connectSmtp', address: `${host}:465`, detail: t.connectSecurityTls },
    {
      id: 'smtpStarttls',
      label: 'connectSmtpStarttls',
      address: `${host}:587`,
      detail: t.connectSecurityStarttls,
    },
    {
      id: 'caldav',
      label: 'connectCaldav',
      address: `https://${host}/.well-known/caldav`,
      detail: t.connectDiscovery,
    },
    {
      id: 'carddav',
      label: 'connectCarddav',
      address: `https://${host}/.well-known/carddav`,
      detail: t.connectDiscovery,
    },
  ];

  function copy(id: string, text: string) {
    void navigator.clipboard.writeText(text).then(
      () => {
        setCopied(id);
      },
      () => {
        setCopied(null);
      },
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-muted">{t.connectIntro}</p>
      <dl className="grid gap-2 rounded-lg border border-line p-4 sm:grid-cols-[12rem_1fr]">
        <dt className="text-muted">{t.connectUser}</dt>
        <dd className="flex items-center gap-2">
          <code>{email}</code>
          <button
            type="button"
            className="rounded px-2 py-0.5 text-accent hover:bg-hover"
            onClick={() => {
              copy('user', email);
            }}
          >
            {copied === 'user' ? t.copied : t.copy}
          </button>
        </dd>
        <dt className="text-muted">{t.connectPassword}</dt>
        <dd>
          {t.connectPasswordHint}{' '}
          {onSection ? (
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => {
                onSection('appPasswords');
              }}
            >
              {t.appPasswords}
            </button>
          ) : null}
        </dd>
      </dl>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{t.connectTitle}</caption>
          <thead>
            <tr className="border-b border-line text-muted">
              <th className="py-2 pr-4 font-normal">{t.connectService}</th>
              <th className="py-2 pr-4 font-normal">{t.connectAddress}</th>
              <th className="py-2 font-normal">{t.connectSecurity}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-line">
                <th scope="row" className="py-2 pr-4 font-medium">
                  {t[row.label]}
                </th>
                <td className="py-2 pr-4">
                  <span className="flex items-center gap-2">
                    <code className="break-all">{row.address}</code>
                    <button
                      type="button"
                      aria-label={`${t.copy}: ${t[row.label]}`}
                      className="rounded px-2 py-0.5 text-accent hover:bg-hover"
                      onClick={() => {
                        copy(row.id, row.address);
                      }}
                    >
                      {copied === row.id ? t.copied : t.copy}
                    </button>
                  </span>
                </td>
                <td className="py-2">{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.connectPrograms}</h2>
        <ul className="flex flex-col gap-2 text-muted">
          <li>{t.connectThunderbird}</li>
          <li>{t.connectApple}</li>
          <li>{t.connectAndroid}</li>
          <li>{t.connectOutlook}</li>
        </ul>
      </section>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
