// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/appearance-section.tsx
// Responsibility:   Implements appearance-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { Density, LanguageChoice, ReadingPane } from '@nexus-mail/jmap-client';
import { ThemeSwitcher } from '@nexus-mail/design-system/web';
import type { SettingsContext } from './context';

const select = 'rounded-lg border border-line bg-canvas px-3 py-2';

/** Look of the app: theme, density, position of the reading pane, language, conversations. */
export function AppearanceSection({ t, settings, updateSettings }: SettingsContext) {
  return (
    <div className="flex flex-col gap-4">
      <ThemeSwitcher
        labels={{
          theme: t.theme,
          light: t.themeLight,
          dark: t.themeDark,
          amoled: t.themeAmoled,
          midnight: t.themeMidnight,
        }}
      />
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.density}</span>
        <select
          className={select}
          value={settings.density}
          onChange={(event) => void updateSettings({ density: event.target.value as Density })}
        >
          <option value="comfortable">{t.densityComfortable}</option>
          <option value="compact">{t.densityCompact}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.readingPane}</span>
        <select
          className={select}
          value={settings.readingPane}
          onChange={(event) => void updateSettings({ readingPane: event.target.value as ReadingPane })}
        >
          <option value="right">{t.paneRight}</option>
          <option value="bottom">{t.paneBottom}</option>
          <option value="off">{t.paneOff}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.language}</span>
        <select
          className={select}
          value={settings.language}
          onChange={(event) => void updateSettings({ language: event.target.value as LanguageChoice })}
        >
          <option value="auto">{t.languageAuto}</option>
          <option value="pl">Polski</option>
          <option value="en">English</option>
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={settings.conversations}
          onChange={(event) => void updateSettings({ conversations: event.target.checked })}
        />
        <span>{t.showConversations}</span>
      </label>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
