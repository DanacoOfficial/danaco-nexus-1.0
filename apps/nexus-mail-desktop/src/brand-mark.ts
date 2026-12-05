// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/brand-mark.ts
// Responsibility:   Implements brand-mark.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { LogoMark } from '@nexus-mail/design-system/web';

/**
 * The mark of the approved brand direction ("Wysyłka", palette "Głębia"), copied to `src/brand/logo-mark.json` by
 * `pnpm run icons`. The glob keeps the interface building when the copy is missing: the screens then show the name of
 * the product instead of the mark.
 */
const found = import.meta.glob<LogoMark>('./brand/logo-mark.json', { eager: true, import: 'default' });

export const brandMark: LogoMark | null = Object.values(found)[0] ?? null;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
