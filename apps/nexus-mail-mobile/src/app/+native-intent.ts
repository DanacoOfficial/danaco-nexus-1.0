// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/+native-intent.ts
// Responsibility:   Implements +native-intent.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { MOBILE_IDENTITY } from '../config';

/** Outside links as routes; the sign-in return stays with the browser session that awaits it. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const lower = path.toLowerCase();
  if (lower.startsWith('mailto:')) return `/compose?mailto=${encodeURIComponent(path)}`;
  if (lower.startsWith(MOBILE_IDENTITY.redirectUri)) return '/';
  return path;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
