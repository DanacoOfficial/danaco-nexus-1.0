import { useEffect, useState, useSyncExternalStore } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
import { Button, Select } from '@nexus-mail/design-system/web';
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

  return (
    <section className="settings-view" aria-label={t('settings.title')}>
      <h2 className="settings-view-title">{t('settings.title')}</h2>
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
          {status.kind === 'available' || status.kind === 'installing'
            ? t('settings.updateAvailable', { version: status.version })
            : null}
        </p>
        <div className="settings-view-actions">
          <Button onClick={() => void updates.check()} loading={status.kind === 'checking'}>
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
    </section>
  );
}
