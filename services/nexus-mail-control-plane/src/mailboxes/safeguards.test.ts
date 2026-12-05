// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/safeguards.test.ts
// Responsibility:   Implements safeguards.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ControlPlaneStore } from '../database/store.js';
import { createHarness, type Harness } from '../test-support/harness.js';
import { LEGAL_HOLD_PERMISSIONS, StalwartError } from '@nexus-mail/stalwart-client';

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await h.app.close();
});

async function createMailbox(localPart = 'jan.kowalski'): Promise<{ id: string; address: string }> {
  const response = await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .send({ localPart, domain: 'example.com', ownerSubject: 'user-1' })
    .expect(201);
  return response.body as { id: string; address: string };
}

describe('creating a mailbox when the record cannot be written', () => {
  it('removes the account from the mail server again', async () => {
    vi.spyOn(h.app.get(ControlPlaneStore), 'insertMailbox').mockRejectedValueOnce(new Error('database down'));
    await api()
      .post('/v1/mailboxes')
      .set(h.auth)
      .send({ localPart: 'jan.kowalski', domain: 'example.com', ownerSubject: 'user-1' })
      .expect(500);
    expect(h.stalwart.accounts.size).toBe(0);
    const retry = await createMailbox();
    expect(retry.address).toBe('jan.kowalski@example.com');
  });

  it('does the same for a shared mailbox and still reports the original failure', async () => {
    vi.spyOn(h.app.get(ControlPlaneStore), 'insertMailbox').mockRejectedValueOnce(new Error('database down'));
    const organizationId = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
    await api().put(`/v1/organizations/${organizationId}`).set(h.auth).send({ name: 'Org' }).expect(204);
    await h.pool.query("UPDATE domains SET organization_id = $1 WHERE name = 'example.com'", [
      organizationId,
    ]);
    await api()
      .post(`/v1/organizations/${organizationId}/shared-mailboxes`)
      .set(h.auth)
      // Not a role name: example.com is the platform domain of the tests, where role names stay reserved
      // (they are allowed for shared mailboxes in a customer's own domain only).
      .send({ localPart: 'sprzedaz', domain: 'example.com' })
      .expect(500);
    expect(h.stalwart.accounts.size).toBe(0);
  });

  it('survives a failed rollback and leaves the cause in the response', async () => {
    vi.spyOn(h.app.get(ControlPlaneStore), 'insertMailbox').mockRejectedValueOnce(new Error('database down'));
    vi.spyOn(h.stalwart, 'deleteAccount').mockRejectedValueOnce(new Error('mail server down'));
    await api()
      .post('/v1/mailboxes')
      .set(h.auth)
      .send({ localPart: 'jan.kowalski', domain: 'example.com', ownerSubject: 'user-1' })
      .expect(500);
    expect(h.stalwart.accounts.size).toBe(1);
  });
});

describe('legal hold on the mail server', () => {
  const account = (id: string) => h.stalwart.accounts.get(id);

  it('withholds the permissions to delete mail while the hold lasts', async () => {
    const { id } = await createMailbox();
    expect(account(id)?.deletionBlocked).toBe(false);
    const held = await api()
      .put(`/v1/mailboxes/${id}/legal-hold`)
      .set(h.auth)
      .send({ enabled: true })
      .expect(200);
    expect(held.body).toMatchObject({ legalHold: true, deletionBlocked: true, suspended: false });
    expect(h.stalwart.trashExpungeAfter).toBeNull();
    const released = await api()
      .put(`/v1/mailboxes/${id}/legal-hold`)
      .set(h.auth)
      .send({ enabled: false })
      .expect(200);
    expect(released.body).toMatchObject({ legalHold: false, deletionBlocked: false });
    expect(h.stalwart.trashExpungeAfter).toBe(30 * 24 * 60 * 60 * 1000);
    expect(LEGAL_HOLD_PERMISSIONS).toContain('jmapEmailDestroy');
  });

  it('keeps the hold when the mailbox is suspended and resumed, and the suspension when the hold is lifted', async () => {
    const { id } = await createMailbox();
    await api().put(`/v1/mailboxes/${id}/legal-hold`).set(h.auth).send({ enabled: true }).expect(200);
    await api().put(`/v1/mailboxes/${id}/suspended`).set(h.auth).send({ enabled: true }).expect(200);
    const resumed = await api()
      .put(`/v1/mailboxes/${id}/suspended`)
      .set(h.auth)
      .send({ enabled: false })
      .expect(200);
    expect(resumed.body).toMatchObject({ suspended: false, deletionBlocked: true, legalHold: true });

    await api().put(`/v1/mailboxes/${id}/suspended`).set(h.auth).send({ enabled: true }).expect(200);
    const lifted = await api()
      .put(`/v1/mailboxes/${id}/legal-hold`)
      .set(h.auth)
      .send({ enabled: false })
      .expect(200);
    expect(lifted.body).toMatchObject({ suspended: true, legalHold: false });
  });

  it('does not record the hold when the mail server refuses to apply it', async () => {
    const { id } = await createMailbox();
    vi.spyOn(h.stalwart, 'setRestrictions').mockRejectedValueOnce(new Error('mail server down'));
    await api().put(`/v1/mailboxes/${id}/legal-hold`).set(h.auth).send({ enabled: true }).expect(500);
    const stored = await h.pool.query<{ legal_hold: boolean }>(
      'SELECT legal_hold FROM mailboxes WHERE id = $1',
      [id],
    );
    expect(stored.rows[0]?.legal_hold).toBe(false);
  });
});

describe('waking snoozed messages', () => {
  it('asks the mail server about every personal mailbox and reports what came back', async () => {
    const { id } = await createMailbox();
    h.stalwart.snoozeWoken = 2;
    const run = await api().post('/v1/mailboxes/maintenance/wake-snoozed').set(h.auth).expect(200);
    expect(run.body).toEqual({ checked: 1, woken: 2, failed: 0 });
    expect(h.stalwart.snoozeWakes).toEqual([{ accountId: id, now: h.now.value }]);
  });

  it('counts a mailbox the mail server fails on and goes on', async () => {
    await createMailbox();
    h.stalwart.failNext = new StalwartError('down', 'http', 503);
    const run = await api().post('/v1/mailboxes/maintenance/wake-snoozed').set(h.auth).expect(200);
    expect(run.body).toEqual({ checked: 1, woken: 0, failed: 1 });
  });

  it('is closed to callers without the service token', async () => {
    await api().post('/v1/mailboxes/maintenance/wake-snoozed').expect(401);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
