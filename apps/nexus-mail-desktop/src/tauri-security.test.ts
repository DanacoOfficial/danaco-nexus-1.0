// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/tauri-security.test.ts
// Responsibility:   Implements tauri-security.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const config = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8')) as {
  app: { security: { csp: Record<string, string>; devCsp: Record<string, string> } };
};
const capabilities = JSON.parse(
  readFileSync(new URL('../src-tauri/capabilities/interface.json', import.meta.url), 'utf8'),
) as { permissions: (string | { identifier: string; allow?: { url: string }[] })[] };

describe('policy of the desktop application', () => {
  const { csp } = config.app.security;

  it('allows scripts only from the application itself and no objects, framing or forms', () => {
    expect(csp['script-src']).toBe("'self'");
    expect(csp['object-src']).toBe("'none'");
    expect(csp['frame-ancestors']).toBe("'none'");
    expect(csp['form-action']).toBe("'none'");
  });

  it('lets the message frame (srcdoc, inheriting this policy) have its style element, and only styles', () => {
    expect(csp['style-src-elem']).toContain("'unsafe-inline'");
    expect(csp['style-src']).toBe("'self'");
    expect(csp['script-src']).not.toContain('unsafe-inline');
  });

  it('opens no connection from the page except to the shell', () => {
    expect(csp['connect-src']).toBe('ipc: http://ipc.localhost');
  });

  it('keeps loopback addresses of the development server out of the production policy and permissions', () => {
    expect(JSON.stringify(csp)).not.toMatch(/127\.0\.0\.1|localhost:\d/);
    const allowed = capabilities.permissions.flatMap((entry) =>
      typeof entry === 'string' ? [] : (entry.allow ?? []).map((rule) => rule.url),
    );
    expect(allowed.filter((url) => /127\.0\.0\.1|localhost/.test(url))).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
