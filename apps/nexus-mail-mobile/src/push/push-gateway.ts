// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/push/push-gateway.ts
// Responsibility:   Implements push-gateway.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { DeviceToken, PushGateway } from '@nexus-mail/client-core';
import { SignedOutError } from '@nexus-mail/client-core';

/**
 * Client of the push gateway of the control plane (`/v1/me/push-devices`): it registers the push token of
 * this device and hands back the address the mail server pushes to. The gateway forwards each push to
 * FCM or APNs as a notification that carries no message content.
 */
export function httpPushGateway(
  baseUrl: string,
  token: () => Promise<string | null>,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): PushGateway {
  const root = baseUrl.replace(/\/+$/, '');
  const call = async (path: string, init: RequestInit = {}): Promise<Response> => {
    const bearer = await token();
    if (!bearer) throw new SignedOutError();
    return fetchImpl(`${root}${path}`, {
      ...init,
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${bearer}`,
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  };
  return {
    async register(device: DeviceToken, deviceClientId: string) {
      const response = await call('/v1/me/push-devices', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ platform: device.platform, token: device.token, deviceClientId }),
      });
      if (!response.ok) throw new Error(`push registration refused: HTTP ${response.status}`);
      const body = (await response.json()) as { id?: unknown; endpoint?: unknown };
      if (typeof body.id !== 'string' || typeof body.endpoint !== 'string')
        throw new Error('push registration answer is incomplete');
      return { id: body.id, endpoint: body.endpoint };
    },
    async verification(id: string) {
      const response = await call(`/v1/me/push-devices/${encodeURIComponent(id)}/verification`);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`push verification refused: HTTP ${response.status}`);
      const body = (await response.json()) as { code?: unknown };
      return typeof body.code === 'string' ? body.code : null;
    },
    async unregister(id: string) {
      const response = await call(`/v1/me/push-devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 404)
        throw new Error(`push removal refused: HTTP ${response.status}`);
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
