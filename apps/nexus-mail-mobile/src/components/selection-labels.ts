// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/selection-labels.ts
// Responsibility:   Implements selection-labels.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MessageSelectionLabels } from '@nexus-mail/design-system/native-ui';
import type { ClientTranslator } from '@nexus-mail/client-core';

/** The texts of the multiple selection in a message list, in the language of the app. */
export function selectionLabels(translator: ClientTranslator): MessageSelectionLabels {
  const t = translator.t;
  return {
    count: (count) => t('mail.selectedCount', { count }),
    clear: t('mail.clearSelection'),
    select: t('mail.select'),
    deselect: t('mail.deselect'),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
