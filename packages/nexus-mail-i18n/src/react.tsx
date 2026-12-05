// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/react.tsx
// Responsibility:   Implements react.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createContext, type ReactNode, useContext } from 'react';
import type { MessageKey } from './locales/pl.js';
import type { Translator } from './translator.js';

export interface I18nBindings<K extends string> {
  I18nProvider: (props: { translator: Translator<K>; children: ReactNode }) => ReactNode;
  useI18n: () => Translator<K>;
}

/** Provider and hook for a translator; call it with the key type of an extended catalog to keep keys checked. */
export function createI18nBindings<K extends string = MessageKey>(): I18nBindings<K> {
  const Context = createContext<Translator<K> | null>(null);
  return {
    I18nProvider: ({ translator, children }) => <Context value={translator}>{children}</Context>,
    useI18n: () => {
      const translator = useContext(Context);
      if (!translator) throw new Error('useI18n must be used inside <I18nProvider>');
      return translator;
    },
  };
}

export const { I18nProvider, useI18n } = createI18nBindings();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
