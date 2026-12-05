// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/base-path.ts
// Responsibility:   Implements base-path.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Path of the settings application on the webmail host (`https://poczta.danaco-nexus.pl/ustawienia`):
 * Next.js prefixes its own routes and links, client calls of the BFF use `withBasePath`.
 */
export const BASE_PATH = '/ustawienia';

export function withBasePath(path: string): string {
  return `${BASE_PATH}${path}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
