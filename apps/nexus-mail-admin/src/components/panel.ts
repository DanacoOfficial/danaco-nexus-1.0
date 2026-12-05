// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/panel.ts
// Responsibility:   Implements panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { AdminApi } from '../client/admin-client';
import type { MessageKey } from '../i18n/messages';

export type Texts = Record<MessageKey, string>;

/** What every section of the portal receives: the API, the chosen organization and the way to report errors. */
export interface PanelProps {
  client: AdminApi;
  organization: string;
  t: Texts;
  onError: (error: unknown) => void;
}

/** A section that changes data tells the shell to show the "saved" notice. */
export interface SavingPanelProps extends PanelProps {
  onSaved: () => void;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
