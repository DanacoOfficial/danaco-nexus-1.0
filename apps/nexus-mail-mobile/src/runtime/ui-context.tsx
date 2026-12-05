// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/ui-context.tsx
// Responsibility:   Implements ui-context.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { getLocales } from 'expo-localization';
import { themes } from '@nexus-mail/design-system/native';
import { createNativeTheme, type NativeTheme, ThemeProvider } from '@nexus-mail/design-system/native-ui';
import {
  type ClientMessageKey,
  type ClientTranslator,
  createClientTranslator,
} from '@nexus-mail/client-core';
import { createI18nBindings } from '@nexus-mail/i18n/react';
import { createContext, useContext } from 'react';
import { effectiveTheme, type ThemeName } from '../appearance';
import { effectiveLocale, loadSettings, saveSettings, type Settings } from '../settings';
import { kv } from './kv';

export const { I18nProvider, useI18n } = createI18nBindings<ClientMessageKey>();

interface UiValue {
  settings: Settings;
  changeSettings: (patch: Partial<Settings>) => void;
  translator: ClientTranslator;
  theme: NativeTheme;
  themeName: ThemeName;
}

const UiContext = createContext<UiValue | null>(null);

/** Settings, language and theme of the whole app; the four themes and both languages switch without a restart. */
export function UiProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => loadSettings(kv));
  const scheme = useColorScheme();
  const themeName = effectiveTheme(settings.theme, scheme);
  const theme = useMemo(() => createNativeTheme(themeName, themes[themeName]), [themeName]);
  const locale = effectiveLocale(settings, getLocales()[0].languageTag);
  const translator = useMemo(() => createClientTranslator(locale), [locale]);
  const changeSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      saveSettings(kv, next);
      return next;
    });
  }, []);
  const value = useMemo(
    () => ({ settings, changeSettings, translator, theme, themeName }),
    [settings, changeSettings, translator, theme, themeName],
  );
  return (
    <UiContext value={value}>
      <ThemeProvider theme={theme}>
        <I18nProvider translator={translator}>{children}</I18nProvider>
      </ThemeProvider>
    </UiContext>
  );
}

export function useUi(): UiValue {
  const value = useContext(UiContext);
  if (!value) throw new Error('useUi must be used inside <UiProvider>');
  return value;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
