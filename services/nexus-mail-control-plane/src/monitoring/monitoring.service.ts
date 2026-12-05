// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/monitoring/monitoring.service.ts
// Responsibility:   Implements monitoring.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { SQL_POOL, type SqlPool } from '../database/database.js';
import { QueueService, type QueueSummary } from '../queue/queue.service.js';
import { COLLECT_JOB } from '../reports/reports.service.js';
import { ReportsStore } from '../reports/reports.store.js';
import { CERTIFICATE_PROBE, type CertificateProbe, CLOCK, type Clock, STALWART } from '../tokens.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface MonitoringSnapshot {
  checkedAt: string;
  database: 'ok' | 'down';
  mailServer: { ok: boolean; latencyMs: number | null };
  /** `null` when the queue cannot be read. */
  queue: QueueSummary | null;
  certificates: { target: string; notAfter: string | null; daysLeft: number | null; error: boolean }[];
  reports: { lastCollectedAt: string | null; failedMailboxes: number | null };
}

/** One view of the health of the mail installation for the portal; a failing part never fails the whole view. */
@Injectable()
export class MonitoringService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(SQL_POOL) private readonly db: SqlPool,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CERTIFICATE_PROBE) private readonly probe: CertificateProbe,
    private readonly queue: QueueService,
    private readonly reports: ReportsStore,
  ) {}

  async snapshot(): Promise<MonitoringSnapshot> {
    const now = this.clock();
    const database = await this.db.query('SELECT 1').then(
      () => 'ok' as const,
      () => 'down' as const,
    );
    const started = Date.now();
    const mailServer = await this.stalwart.listDomains().then(
      () => ({ ok: true, latencyMs: Date.now() - started }),
      () => ({ ok: false, latencyMs: null }),
    );
    const queue = await this.queue.summary().catch(() => null);
    const certificates = await Promise.all(
      this.config.MONITOR_CERTIFICATE_TARGETS.map(async (target) => {
        const [host = '', port = ''] = target.split(':');
        try {
          const notAfter = await this.probe({ host, port: Number(port), servername: this.config.MAIL_HOST });
          return {
            target,
            notAfter: notAfter.toISOString(),
            daysLeft: Math.floor((notAfter.getTime() - now.getTime()) / DAY_MS),
            error: false,
          };
        } catch {
          return { target, notAfter: null, daysLeft: null, error: true };
        }
      }),
    );
    const collected = await this.reports.lastJob(COLLECT_JOB).catch(() => null);
    const failedMailboxes = collected?.details['failedMailboxes'];
    return {
      checkedAt: now.toISOString(),
      database,
      mailServer,
      queue,
      certificates,
      reports: {
        lastCollectedAt: collected?.finishedAt.toISOString() ?? null,
        failedMailboxes: typeof failedMailboxes === 'number' ? failedMailboxes : null,
      },
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
