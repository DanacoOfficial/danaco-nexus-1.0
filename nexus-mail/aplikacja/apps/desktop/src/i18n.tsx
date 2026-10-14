import { type ClientMessageKey } from '@nexus-mail/client-core';
import { createI18nBindings } from '@nexus-mail/i18n/react';

export const { I18nProvider, useI18n } = createI18nBindings<ClientMessageKey>();
