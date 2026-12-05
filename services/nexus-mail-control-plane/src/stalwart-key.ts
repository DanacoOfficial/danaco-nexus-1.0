// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/stalwart-key.ts
// Responsibility:   Implements stalwart-key.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import type { AppConfig } from './config.js';
import { DomainProblem } from './problem.js';

/**
 * The mail-server client. With `STALWART_API_KEY_PATH` the key is read at the first call that needs
 * it and kept from then on; until the file exists every call fails with 503, while the rest of the
 * service (the mail-token issuer above all) already answers. Names that are not client methods (Nest
 * looking for lifecycle hooks, `then` of promise checks) are undefined and never read the key, so the
 * service starts before the mail server has created it.
 */
export function stalwartClient(
  config: Pick<AppConfig, 'STALWART_URL' | 'STALWART_API_KEY' | 'STALWART_API_KEY_PATH'>,
  read: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): StalwartAdminClient {
  const connect = (token: string) =>
    new StalwartAdminClient({ baseUrl: config.STALWART_URL, auth: { type: 'bearer', token } });
  if (config.STALWART_API_KEY !== undefined) return connect(config.STALWART_API_KEY);
  const path = String(config.STALWART_API_KEY_PATH);
  let client: StalwartAdminClient | null = null;
  const current = (): StalwartAdminClient => {
    if (client) return client;
    let key: string;
    try {
      key = read(path).trim();
    } catch {
      key = '';
    }
    if (!key) throw new DomainProblem(503, 'mail-server-unavailable', 'The mail server is not ready yet');
    client = connect(key);
    return client;
  };
  return new Proxy({} as StalwartAdminClient, {
    get: (_target, name) => {
      if (typeof name !== 'string' || !(name in StalwartAdminClient.prototype)) return undefined;
      const value: unknown = Reflect.get(current(), name);
      return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(current()) : value;
    },
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
