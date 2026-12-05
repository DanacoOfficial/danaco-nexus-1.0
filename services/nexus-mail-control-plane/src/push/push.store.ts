// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/push.store.ts
// Responsibility:   Implements push.store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { SQL_POOL, type SqlClient, type SqlPool } from '../database/database.js';
import type { PushNotice, PushPlatform } from './adapter.js';

export interface PushDeviceRow {
  id: string;
  ownerSubject: string;
  platform: PushPlatform;
  token: string;
  deviceClientId: string;
  locale: 'pl' | 'en';
  secretHash: string;
  verificationCode: string | null;
  pendingChanges: number;
  pendingKind: PushNotice['kind'] | null;
  lastSentAt: Date | null;
}

interface Row {
  id: string;
  owner_subject: string;
  platform: PushPlatform;
  token: string;
  device_client_id: string;
  locale: 'pl' | 'en';
  secret_hash: string;
  verification_code: string | null;
  pending_changes: number | string;
  pending_kind: PushNotice['kind'] | null;
  last_sent_at: Date | string | null;
}

const COLUMNS =
  'id, owner_subject, platform, token, device_client_id, locale, secret_hash, verification_code, pending_changes, pending_kind, last_sent_at';

function toRow(row: Row): PushDeviceRow {
  return {
    id: row.id,
    ownerSubject: row.owner_subject,
    platform: row.platform,
    token: row.token,
    deviceClientId: row.device_client_id,
    locale: row.locale,
    secretHash: row.secret_hash,
    verificationCode: row.verification_code,
    pendingChanges: Number(row.pending_changes),
    pendingKind: row.pending_kind,
    lastSentAt: row.last_sent_at === null ? null : new Date(row.last_sent_at),
  };
}

export interface NewPushDevice {
  id: string;
  ownerSubject: string;
  platform: PushPlatform;
  token: string;
  deviceClientId: string;
  locale: 'pl' | 'en';
  sessionId: string | null;
  secretHash: string;
  at: Date;
}

@Injectable()
export class PushStore {
  constructor(@Inject(SQL_POOL) private readonly db: SqlPool) {}

  async find(id: string): Promise<PushDeviceRow | null> {
    const { rows } = await this.db.query<Row>(`SELECT ${COLUMNS} FROM push_devices WHERE id = $1`, [id]);
    return rows[0] ? toRow(rows[0]) : null;
  }

  async findOwned(owner: string, id: string): Promise<PushDeviceRow | null> {
    const device = await this.find(id);
    return device?.ownerSubject === owner ? device : null;
  }

  async findByClient(owner: string, deviceClientId: string): Promise<PushDeviceRow | null> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM push_devices WHERE owner_subject = $1 AND device_client_id = $2`,
      [owner, deviceClientId],
    );
    return rows[0] ? toRow(rows[0]) : null;
  }

  async countOf(owner: string): Promise<number> {
    const { rows } = await this.db.query<{ count: number | string }>(
      'SELECT count(*) AS count FROM push_devices WHERE owner_subject = $1',
      [owner],
    );
    return Number(rows[0]?.count ?? 0);
  }

  /** Registers a device; the same device of the same person keeps its id and gets a new secret and token. */
  async save(device: NewPushDevice): Promise<string> {
    // A token moves between people when the device changes hands: it belongs to the last registration.
    await this.db.query('DELETE FROM push_devices WHERE token = $1 AND owner_subject <> $2', [
      device.token,
      device.ownerSubject,
    ]);
    const { rows } = await this.db.query<{ id: string }>(
      `INSERT INTO push_devices (id, owner_subject, platform, token, device_client_id, locale, session_id,
         secret_hash, registered_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (owner_subject, device_client_id) DO UPDATE SET
         platform = EXCLUDED.platform, token = EXCLUDED.token, locale = EXCLUDED.locale,
         session_id = EXCLUDED.session_id, secret_hash = EXCLUDED.secret_hash, verification_code = NULL,
         pending_changes = 0, pending_kind = NULL, last_sent_at = NULL, registered_at = EXCLUDED.registered_at
       RETURNING id`,
      [
        device.id,
        device.ownerSubject,
        device.platform,
        device.token,
        device.deviceClientId,
        device.locale,
        device.sessionId,
        device.secretHash,
        device.at,
      ],
    );
    return rows[0]?.id ?? device.id;
  }

  async setVerificationCode(id: string, code: string): Promise<void> {
    await this.db.query('UPDATE push_devices SET verification_code = $2 WHERE id = $1', [id, code]);
  }

  /** Counts a change that was not announced yet (throttled) so the next notification can state how many arrived. */
  async addPending(id: string, changes: number, kind: PushNotice['kind']): Promise<void> {
    await this.db.query(
      `UPDATE push_devices SET pending_changes = pending_changes + $2,
         pending_kind = CASE
           WHEN pending_kind = 'mail' OR $3 = 'mail' THEN 'mail'
           WHEN pending_kind = 'calendar' OR $3 = 'calendar' THEN 'calendar'
           ELSE 'change' END
       WHERE id = $1`,
      [id, changes, kind],
    );
  }

  async markSent(id: string, at: Date): Promise<void> {
    await this.db.query(
      'UPDATE push_devices SET pending_changes = 0, pending_kind = NULL, last_sent_at = $2 WHERE id = $1',
      [id, at],
    );
  }

  /** Devices with held-back changes whose last notification is older than `sentBefore` (or that never had one). */
  async listDue(sentBefore: Date, limit = 500): Promise<PushDeviceRow[]> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM push_devices
       WHERE pending_changes > 0 AND (last_sent_at IS NULL OR last_sent_at <= $1)
       ORDER BY last_sent_at NULLS FIRST LIMIT $2`,
      [sentBefore, limit],
    );
    return rows.map(toRow);
  }

  async remove(id: string): Promise<void> {
    await this.db.query('DELETE FROM push_devices WHERE id = $1', [id]);
  }

  async removeOwned(owner: string, id: string): Promise<boolean> {
    const { rows } = await this.db.query<{ id: string }>(
      'DELETE FROM push_devices WHERE id = $1 AND owner_subject = $2 RETURNING id',
      [id, owner],
    );
    return rows.length > 0;
  }

  /** Devices of a Home session that ended (back-channel logout with `sid`). */
  async removeOfSession(sessionId: string, client: SqlClient = this.db): Promise<void> {
    await client.query('DELETE FROM push_devices WHERE session_id = $1', [sessionId]);
  }

  /** Devices a person registered up to the moment their account was signed out everywhere. */
  async removeOfSubjectUntil(subject: string, until: Date, client: SqlClient = this.db): Promise<void> {
    await client.query('DELETE FROM push_devices WHERE owner_subject = $1 AND registered_at <= $2', [
      subject,
      until,
    ]);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
