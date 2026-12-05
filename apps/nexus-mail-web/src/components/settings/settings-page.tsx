// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/settings-page.tsx
// Responsibility:   Implements settings-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { useState } from 'react';
import { SETTINGS_SECTIONS, type SettingsSection } from '../../client/route';
import type { MessageKey } from '../../i18n/messages';
import { AppPasswordsPanel } from '../app-passwords-panel';
import { FolderManager } from '../folder-manager';
import { RulesPanel } from '../rules-panel';
import { VacationPanel } from '../vacation-panel';
import { AppearanceSection } from './appearance-section';
import { BookingSection } from './booking-section';
import { CalendarSection } from './calendar-section';
import { CryptoSection } from './crypto-section';
import { ConnectSection } from './connect-section';
import { ExternalAccountsSection } from './external-accounts-section';
import { CategoriesSection } from './categories-section';
import type { SettingsContext } from './context';
import { DelegationSection } from './delegation-section';
import { IdentitiesSection } from './identities-section';
import { NotificationsSection } from './notifications-section';
import { OfflineSection } from './offline-section';
import { SendingSection } from './sending-section';
import { ShortcutsSection } from './shortcuts-section';
import { TemplatesSection } from './templates-section';

const LABELS: Record<SettingsSection, MessageKey> = {
  appearance: 'settingsAppearance',
  sending: 'settingsSending',
  identities: 'settingsIdentities',
  categories: 'categories',
  folders: 'folders',
  templates: 'templates',
  rules: 'rules',
  vacation: 'vacation',
  shortcuts: 'shortcuts',
  calendar: 'settingsCalendar',
  booking: 'bookingPages',
  delegation: 'settingsDelegation',
  notifications: 'settingsNotifications',
  appPasswords: 'appPasswords',
  connect: 'connectTitle',
  accounts: 'accountsTitle',
  offline: 'settingsOffline',
  crypto: 'settingsCrypto',
};

export interface SettingsPageProps {
  context: SettingsContext;
  section: SettingsSection;
  onSection: (section: SettingsSection) => void;
}

/** The settings: sections listed on the left (a menu on a narrow screen), the chosen one beside them. */
export function SettingsPage({ context, section, onSection }: SettingsPageProps) {
  const { t } = context;
  const [managing, setManaging] = useState(false);

  function body() {
    switch (section) {
      case 'appearance':
        return <AppearanceSection {...context} />;
      case 'sending':
        return <SendingSection {...context} />;
      case 'identities':
        return <IdentitiesSection {...context} />;
      case 'categories':
        return <CategoriesSection {...context} />;
      case 'folders':
        return (
          <div className="flex flex-col gap-3">
            <p className="text-muted">{t.foldersIntro}</p>
            <button
              type="button"
              className="self-start rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
              onClick={() => {
                setManaging(true);
              }}
            >
              {t.manageFolders}
            </button>
          </div>
        );
      case 'templates':
        return <TemplatesSection {...context} />;
      case 'rules':
        return (
          <RulesPanel
            embedded
            t={t}
            api={context.mail}
            folders={context.mailboxes}
            categories={context.settings.categories}
            identities={context.identities}
            onClose={context.onClose}
          />
        );
      case 'vacation':
        return (
          <VacationPanel
            embedded
            t={t}
            api={context.mail}
            ownDomain={context.email.slice(context.email.lastIndexOf('@') + 1)}
            onClose={context.onClose}
          />
        );
      case 'shortcuts':
        return <ShortcutsSection {...context} />;
      case 'crypto':
        return <CryptoSection {...context} />;
      case 'calendar':
        return <CalendarSection {...context} />;
      case 'booking':
        return <BookingSection {...context} />;
      case 'connect':
        return <ConnectSection {...context} onSection={onSection} />;
      case 'delegation':
        return <DelegationSection {...context} />;
      case 'notifications':
        return <NotificationsSection {...context} />;
      case 'appPasswords':
        return (
          <AppPasswordsPanel
            embedded
            t={t}
            api={context.appPasswords}
            username={context.email}
            onClose={context.onClose}
          />
        );
      case 'accounts':
        return context.external ? <ExternalAccountsSection t={t} api={context.external} /> : null;
      case 'offline':
        return <OfflineSection {...context} />;
    }
  }

  const sections = SETTINGS_SECTIONS.filter((entry) => entry !== 'accounts' || context.external);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row">
      <nav
        aria-label={t.settings}
        className="shrink-0 border-b border-line p-3 lg:w-64 lg:border-r lg:border-b-0"
      >
        <label className="flex flex-col gap-1 lg:hidden">
          <span className="text-muted">{t.settings}</span>
          <select
            className="rounded-lg border border-line bg-canvas px-3 py-2"
            value={section}
            onChange={(event) => {
              onSection(event.target.value as SettingsSection);
            }}
          >
            {sections.map((entry) => (
              <option key={entry} value={entry}>
                {t[LABELS[entry]]}
              </option>
            ))}
          </select>
        </label>
        <ul className="hidden flex-col gap-0.5 lg:flex">
          {sections.map((entry) => (
            <li key={entry}>
              <button
                type="button"
                aria-current={entry === section ? 'page' : undefined}
                className={`w-full rounded-lg px-3 py-2 text-left hover:bg-hover ${entry === section ? 'bg-selected font-semibold' : ''}`}
                onClick={() => {
                  onSection(entry);
                }}
              >
                {t[LABELS[entry]]}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <h1 className="text-xl font-semibold">{t[LABELS[section]]}</h1>
        {context.settingsError ? (
          <p role="alert" className="text-danger">
            {t.settingsNotSaved}
          </p>
        ) : null}
        {body()}
      </div>
      {managing ? (
        <FolderManager
          t={t}
          mailboxes={context.mailboxes}
          actions={context.folderActions}
          onClose={() => {
            setManaging(false);
          }}
        />
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
