// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/booking-grants.test.ts
// Responsibility:   Implements booking-grants.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { NoMailboxError, SessionExpiredError } from '@nexus-mail/bff';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookingGrantError, controlPlaneBookingGrants } from './booking';

const answer = (status: number, body?: unknown) =>
  Promise.resolve(body === undefined ? new Response(null, { status }) : Response.json(body, { status }));

function grantsWith(reply: (url: string, init: RequestInit) => Promise<Response>) {
  const fetchImpl = vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => reply(String(input), init));
  return {
    fetchImpl,
    grants: controlPlaneBookingGrants('https://home.example/', 'service-token', fetchImpl),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the consent of a booking page in the control plane', () => {
  it('records the consent with the token of the owner and answers with the address of the mailbox', async () => {
    const { fetchImpl, grants } = grantsWith(() => answer(200, { address: 'jan@example.com' }));
    expect(await grants.grant('home-token')).toEqual({ address: 'jan@example.com' });
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('https://home.example/v1/me/booking-grant');
    expect(init).toMatchObject({ method: 'PUT', headers: { authorization: 'Bearer home-token' } });
  });

  it.each([401, 403])('takes %i for the end of the sign-in', async (status) => {
    const { grants } = grantsWith(() => answer(status));
    await expect(grants.grant('t')).rejects.toBeInstanceOf(SessionExpiredError);
  });

  it('takes 409 for an account without a mailbox', async () => {
    const { grants } = grantsWith(() => answer(409));
    await expect(grants.grant('t')).rejects.toBeInstanceOf(NoMailboxError);
  });

  it('reports any other status and an answer without an address', async () => {
    await expect(grantsWith(() => answer(500)).grants.grant('t')).rejects.toThrow(
      'The control plane answered HTTP 500',
    );
    await expect(grantsWith(() => answer(200, { address: 7 })).grants.grant('t')).rejects.toThrow(
      'The control plane gave no address',
    );
  });

  it('withdraws the consent and accepts that it was already gone', async () => {
    const { fetchImpl, grants } = grantsWith(() => answer(204));
    await expect(grants.revoke('home-token')).resolves.toBeUndefined();
    expect(fetchImpl.mock.calls[0]?.[1]).toMatchObject({ method: 'DELETE' });
    await expect(grantsWith(() => answer(404)).grants.revoke('t')).resolves.toBeUndefined();
    await expect(grantsWith(() => answer(500)).grants.revoke('t')).rejects.toThrow('HTTP 500');
  });

  it('asks for the mail token of a subject with the service token of the webmail', async () => {
    const { fetchImpl, grants } = grantsWith(() => answer(200, { access_token: 'mail-token' }));
    expect(await grants.mailToken('sub/1')).toBe('mail-token');
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('https://home.example/v1/booking-grants/sub%2F1/mail-token');
    expect(init).toMatchObject({ method: 'POST', headers: { authorization: 'Bearer service-token' } });
  });

  it.each([403, 404])('takes %i for a withdrawn consent', async (status) => {
    const { grants } = grantsWith(() => answer(status));
    await expect(grants.mailToken('sub-1')).rejects.toBeInstanceOf(BookingGrantError);
  });

  it('reports any other status and an answer without a token', async () => {
    await expect(grantsWith(() => answer(502)).grants.mailToken('s')).rejects.toThrow(
      'The control plane answered HTTP 502',
    );
    await expect(grantsWith(() => answer(200, {})).grants.mailToken('s')).rejects.toThrow(
      'The control plane gave no token',
    );
  });

  it('uses the global fetch when none is given', async () => {
    const global = vi.fn(() => answer(200, { access_token: 'from-global' }));
    vi.stubGlobal('fetch', global);
    const grants = controlPlaneBookingGrants('https://home.example', 'service-token');
    expect(await grants.mailToken('sub-1')).toBe('from-global');
    expect(global).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
