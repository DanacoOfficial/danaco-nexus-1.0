// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/external-accounts/external-accounts.store.ts
// Responsibility:   Implements external-accounts.store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import type { ExternalAccountKind } from '@nexus-mail/mail-connectors';
import { SQL_POOL, type SqlPool } from '../database/database.js';

export type ExternalAccountStatus = 'active' | 'reauth_required';

export interface ExternalAccountRow {
  id: string;
  ownerSubject: string;
  kind: ExternalAccountKind;
  email: string;
  displayName: string;
  settings: unknown;
  /** Sealed with the credential vault; opened only to talk to the provider. */
  credentials: string;
  status: ExternalAccountStatus;
  createdAt: Date;
}

export interface OAuthRequestRow {
  state: string;
  ownerSubject: string;
  provider: 'google' | 'microsoft';
  verifier: string;
  redirectUri: string;
  expiresAt: Date;
}

interface Row {
  id: string;
  owner_subject: string;
  kind: ExternalAccountKind;
  email: string;
  display_name: string;
  settings: unknown;
  credentials: string;
  status: ExternalAccountStatus;
  created_at: Date | string;
}

const COLUMNS = 'id, owner_subject, kind, email, display_name, settings, credentials, status, created_at';

function toRow(row: Row): ExternalAccountRow {
  return {
    id: row.id,
    ownerSubject: row.owner_subject,
    kind: row.kind,
    email: row.email,
    displayName: row.display_name,
    settings: row.settings,
    credentials: row.credentials,
    status: row.status,
    createdAt: row.created_at instanceof Date ? row.created_at : new Date(row.created_at),
  };
}

@Injectable()
export class ExternalAccountsStore {
  constructor(@Inject(SQL_POOL) private readonly db: SqlPool) {}

  async listOf(subject: string): Promise<ExternalAccountRow[]> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM external_accounts WHERE owner_subject = $1 ORDER BY created_at, id`,
      [subject],
    );
    return rows.map(toRow);
  }

  async find(subject: string, id: string): Promise<ExternalAccountRow | null> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM external_accounts WHERE owner_subject = $1 AND id = $2`,
      [subject, id],
    );
    return rows[0] ? toRow(rows[0]) : null;
  }

  async findByAddress(
    subject: string,
    kind: ExternalAccountKind,
    email: string,
  ): Promise<ExternalAccountRow | null> {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM external_accounts WHERE owner_subject = $1 AND kind = $2 AND email = $3`,
      [subject, kind, email],
    );
    return rows[0] ? toRow(rows[0]) : null;
  }

  async insert(row: Omit<ExternalAccountRow, 'createdAt' | 'status'>): Promise<void> {
    await this.db.query(
      `INSERT INTO external_accounts (id, owner_subject, kind, email, display_name, settings, credentials)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        row.id,
        row.ownerSubject,
        row.kind,
        row.email,
        row.displayName,
        JSON.stringify(row.settings),
        row.credentials,
      ],
    );
  }

  async replaceCredentials(id: string, credentials: string): Promise<void> {
    await this.db.query("UPDATE external_accounts SET credentials = $2, status = 'active' WHERE id = $1", [
      id,
      credentials,
    ]);
  }

  /** Sealed credentials of every account after `afterId`, in the order of the identifiers, for the resealing job. */
  async credentialsAfter(
    afterId: string | null,
    limit: number,
  ): Promise<{ id: string; credentials: string }[]> {
    const { rows } =
      afterId === null
        ? await this.db.query<{ id: string; credentials: string }>(
            'SELECT id, credentials FROM external_accounts ORDER BY id LIMIT $1',
            [limit],
          )
        : await this.db.query<{ id: string; credentials: string }>(
            'SELECT id, credentials FROM external_accounts WHERE id > $1 ORDER BY id LIMIT $2',
            [afterId, limit],
          );
    return rows;
  }

  /**
   * Replaces sealed credentials only while they are still the ones that were read, so a token refresh that
   * stored newer credentials in the meantime is not overwritten. The status of the account is left alone.
   */
  async resealCredentials(id: string, from: string, to: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE external_accounts SET credentials = $3 WHERE id = $1 AND credentials = $2',
      [id, from, to],
    );
    return Number(result.rowCount) > 0;
  }

  async setStatus(id: string, status: ExternalAccountStatus): Promise<void> {
    await this.db.query('UPDATE external_accounts SET status = $2 WHERE id = $1', [id, status]);
  }

  async rename(subject: string, id: string, displayName: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE external_accounts SET display_name = $3 WHERE owner_subject = $1 AND id = $2',
      [subject, id, displayName],
    );
    return Number(result.rowCount) > 0;
  }

  async remove(subject: string, id: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM external_accounts WHERE owner_subject = $1 AND id = $2', [
      subject,
      id,
    ]);
    return Number(result.rowCount) > 0;
  }

  async removeAllOf(subject: string): Promise<number> {
    const result = await this.db.query('DELETE FROM external_accounts WHERE owner_subject = $1', [subject]);
    await this.db.query('DELETE FROM external_oauth_requests WHERE owner_subject = $1', [subject]);
    return Number(result.rowCount);
  }

  async insertOAuthRequest(row: OAuthRequestRow): Promise<void> {
    await this.db.query(
      `INSERT INTO external_oauth_requests (state, owner_subject, provider, verifier, redirect_uri, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.state, row.ownerSubject, row.provider, row.verifier, row.redirectUri, row.expiresAt],
    );
  }

  /** Removes and returns the request: a state value works once. */
  async takeOAuthRequest(state: string): Promise<OAuthRequestRow | null> {
    const { rows } = await this.db.query<{
      state: string;
      owner_subject: string;
      provider: 'google' | 'microsoft';
      verifier: string;
      redirect_uri: string;
      expires_at: Date | string;
    }>(
      `DELETE FROM external_oauth_requests WHERE state = $1
       RETURNING state, owner_subject, provider, verifier, redirect_uri, expires_at`,
      [state],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      state: row.state,
      ownerSubject: row.owner_subject,
      provider: row.provider,
      verifier: row.verifier,
      redirectUri: row.redirect_uri,
      expiresAt: row.expires_at instanceof Date ? row.expires_at : new Date(row.expires_at),
    };
  }

  async purgeOAuthRequests(before: Date): Promise<void> {
    await this.db.query('DELETE FROM external_oauth_requests WHERE expires_at < $1', [before]);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
