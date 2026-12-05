// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/settings-view/settings-view.tsx
// Responsibility:   Implements settings-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useState, useSyncExternalStore } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
import { Button, Select, Tabs } from '@nexus-mail/design-system/web';
import { AboutPanel } from '../about-panel/about-panel.js';
import { CryptoPanel } from '../crypto-panel/crypto-panel.js';
import { CalendarPreferences } from '../calendar-preferences/calendar-preferences.js';
import { CategoriesEditor } from '../categories-editor/categories-editor.js';
import { IdentitiesPanel } from '../identities-panel/identities-panel.js';
import { ExternalAccountsPanel } from '../external-accounts-panel/external-accounts-panel.js';
import { RulesEditor } from '../rules-editor/rules-editor.js';
import { SendingPanel } from '../sending-panel/sending-panel.js';
import { ShortcutsPanel } from '../shortcuts/shortcuts.js';
import { SharingPanel } from '../sharing-panel/sharing-panel.js';
import { TemplatesPanel } from '../templates-panel/templates-panel.js';
import { VacationEditor } from '../vacation-editor/vacation-editor.js';
import type { Locale } from '@nexus-mail/i18n';
import { useApp } from '../../app-context.js';
import { THEMES, type ThemeName } from '../../settings.js';
import type { UpdateService } from '../../updates.js';
import './settings-view.css';

export interface SettingsViewProps {
  updates: UpdateService;
}

export function SettingsView({ updates }: SettingsViewProps) {
  const { translator, settings, changeSettings, signOut } = useApp();
  const t = translator.t;
  const [version, setVersion] = useState('');
  const [autostart, setAutostart] = useState(false);
  const [section, setSection] = useState('general');
  const status = useSyncExternalStore(
    (listener) => updates.subscribe(listener),
    () => updates.status,
  );

  useEffect(() => {
    void getVersion().then(setVersion);
    void isEnabled().then(setAutostart, () => {
      setAutostart(false);
    });
  }, []);

  const themeNames: Record<ThemeName, string> = {
    light: t('theme.light'),
    dark: t('theme.dark'),
    amoled: t('theme.amoled'),
    midnight: t('theme.midnight'),
  };

  const general = (
    <>
      <fieldset className="settings-view-group">
        <legend>{t('settings.appearance')}</legend>
        <Select
          label={t('settings.theme')}
          value={settings.theme}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            ...THEMES.map((name) => ({ value: name, label: themeNames[name] })),
          ]}
          onChange={(event) => {
            changeSettings({ theme: event.target.value as ThemeName | 'system' });
          }}
        />
        <Select
          label={t('settings.language')}
          value={settings.locale}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'pl', label: 'Polski' },
            { value: 'en', label: 'English' },
          ]}
          onChange={(event) => {
            changeSettings({ locale: event.target.value as Locale | 'system' });
          }}
        />
      </fieldset>
      <fieldset className="settings-view-group">
        <legend>{t('settings.notifications')}</legend>
        <label className="settings-view-check">
          <input
            type="checkbox"
            checked={settings.notifications}
            onChange={(event) => {
              changeSettings({ notifications: event.target.checked });
            }}
          />
          {t('settings.notifications')}
        </label>
        <p className="settings-view-hint">{t('settings.notificationsHint')}</p>
        <label className="settings-view-check">
          <input
            type="checkbox"
            checked={settings.closeToTray}
            onChange={(event) => {
              changeSettings({ closeToTray: event.target.checked });
            }}
          />
          {t('settings.minimizeToTray')}
        </label>
        <p className="settings-view-hint">{t('settings.minimizeToTrayHint')}</p>
        <label className="settings-view-check">
          <input
            type="checkbox"
            checked={autostart}
            onChange={(event) => {
              const wanted = event.target.checked;
              void (wanted ? enable() : disable()).then(() => {
                setAutostart(wanted);
              });
            }}
          />
          {t('settings.autostart')}
        </label>
      </fieldset>
      <fieldset className="settings-view-group">
        <legend>{t('settings.about')}</legend>
        <p className="settings-view-hint">{t('settings.version', { version })}</p>
        <p className="settings-view-hint" role="status">
          {status.kind === 'checking' ? t('settings.updateChecking') : null}
          {status.kind === 'up-to-date' ? t('settings.upToDate') : null}
          {status.kind === 'failed' ? t('settings.updateFailed') : null}
          {status.kind === 'unavailable'
            ? t(status.reason === 'no-key' ? 'settings.updatesNoKey' : 'settings.updatesNotServed')
            : null}
          {status.kind === 'available' || status.kind === 'installing'
            ? t('settings.updateAvailable', { version: status.version })
            : null}
        </p>
        <div className="settings-view-actions">
          <Button
            onClick={() => void updates.check()}
            loading={status.kind === 'checking'}
            disabled={status.kind === 'unavailable'}
          >
            {t('settings.checkUpdates')}
          </Button>
          {status.kind === 'available' ? (
            <Button variant="primary" onClick={() => void updates.install()}>
              {t('settings.updateInstall')}
            </Button>
          ) : null}
        </div>
      </fieldset>
      <fieldset className="settings-view-group">
        <legend>{t('settings.account')}</legend>
        <Button variant="danger" onClick={signOut}>
          {t('signin.signOut')}
        </Button>
      </fieldset>
    </>
  );

  return (
    <section className="settings-view" aria-label={t('settings.title')}>
      <h2 className="settings-view-title">{t('settings.title')}</h2>
      <Tabs
        label={t('settings.sections')}
        value={section}
        onChange={setSection}
        tabs={[
          { id: 'general', label: t('settings.sectionGeneral'), panel: general },
          { id: 'sending', label: t('preferences.sectionSending'), panel: <SendingPanel /> },
          { id: 'calendar', label: t('preferences.sectionCalendar'), panel: <CalendarPreferences /> },
          { id: 'identities', label: t('settings.sectionIdentities'), panel: <IdentitiesPanel /> },
          { id: 'templates', label: t('settings.sectionTemplates'), panel: <TemplatesPanel /> },
          { id: 'shortcuts', label: t('shortcuts.title'), panel: <ShortcutsPanel /> },
          { id: 'rules', label: t('settings.sectionRules'), panel: <RulesEditor /> },
          { id: 'vacation', label: t('settings.sectionVacation'), panel: <VacationEditor /> },
          { id: 'categories', label: t('settings.sectionCategories'), panel: <CategoriesEditor /> },
          { id: 'accounts', label: t('settings.sectionAccounts'), panel: <ExternalAccountsPanel /> },
          { id: 'crypto', label: t('crypto.title'), panel: <CryptoPanel /> },
          { id: 'sharing', label: t('settings.sectionSharing'), panel: <SharingPanel /> },
          { id: 'about', label: t('settings.about'), panel: <AboutPanel version={version} /> },
        ]}
      />
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
