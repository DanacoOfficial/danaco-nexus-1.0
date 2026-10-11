import { Inject, Injectable } from '@nestjs/common';
import { SQL_POOL, type SqlPool } from '../database/database.js';
import type { PushPlatform } from './adapter.js';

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
  last_sent_at: Date | string | null;
}

const COLUMNS =
  'id, owner_subject, platform, token, device_client_id, locale, secret_hash, verification_code, pending_changes, last_sent_at';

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
    const existing = await this.findByClient(device.ownerSubject, device.deviceClientId);
    if (existing) {
      await this.db.query(
        `UPDATE push_devices SET platform = $2, token = $3, locale = $4, session_id = $5, secret_hash = $6,
           verification_code = NULL, pending_changes = 0, last_sent_at = NULL, registered_at = $7
         WHERE id = $1`,
        [
          existing.id,
          device.platform,
          device.token,
          device.locale,
          device.sessionId,
          device.secretHash,
          device.at,
        ],
      );
      return existing.id;
    }
    await this.db.query(
      `INSERT INTO push_devices (id, owner_subject, platform, token, device_client_id, locale, session_id,
         secret_hash, registered_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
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
    return device.id;
  }

  async setVerificationCode(id: string, code: string): Promise<void> {
    await this.db.query('UPDATE push_devices SET verification_code = $2 WHERE id = $1', [id, code]);
  }

  /** Counts a change that was not announced yet (throttled) so the next notification can state how many arrived. */
  async addPending(id: string, changes: number): Promise<void> {
    await this.db.query('UPDATE push_devices SET pending_changes = pending_changes + $2 WHERE id = $1', [
      id,
      changes,
    ]);
  }

  async markSent(id: string, at: Date): Promise<void> {
    await this.db.query('UPDATE push_devices SET pending_changes = 0, last_sent_at = $2 WHERE id = $1', [
      id,
      at,
    ]);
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
  async removeOfSession(sessionId: string): Promise<void> {
    await this.db.query('DELETE FROM push_devices WHERE session_id = $1', [sessionId]);
  }

  /** Devices a person registered up to the moment their account was signed out everywhere. */
  async removeOfSubjectUntil(subject: string, until: Date): Promise<void> {
    await this.db.query('DELETE FROM push_devices WHERE owner_subject = $1 AND registered_at <= $2', [
      subject,
      until,
    ]);
  }
}
