// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { type ClientMessageKey } from '@nexus-mail/client-core';
import { createI18nBindings } from '@nexus-mail/i18n/react';

export const { I18nProvider, useI18n } = createI18nBindings<ClientMessageKey>();
