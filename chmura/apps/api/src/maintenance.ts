import { planLimits } from '@nexus/service-kit';
import { and, isNotNull, lt, sql } from 'drizzle-orm';
import type { Database } from './database/db.js';
import { nodes } from './database/schema.js';
import type { NodesService } from './files/nodes.service.js';
import type { UploadsService } from './uploads/uploads.service.js';

/**
 * Periodic cleanup (Kubernetes CronJob): trash older than the plan's retention and expired tus
 * uploads. Cloud does not store plans (they arrive in access tokens), so the job purges only after
 * the longest retention of any plan and never deletes before the promised period; users empty
 * the trash themselves to free space sooner.
 */
export async function runMaintenance(
  db: Database,
  nodesService: NodesService,
  uploadsService: UploadsService,
  now = new Date(),
) {
  const retention = Math.max(
    ...(['free', 'plus', 'pro', 'business'] as const).map(
      (plan) => planLimits(plan).trashRetentionDays,
    ),
  );
  const cutoff = new Date(now.getTime() - retention * 24 * 60 * 60 * 1000);
  const accounts = await db
    .selectDistinct({ accountId: nodes.accountId })
    .from(nodes)
    .where(
      and(
        isNotNull(nodes.trashedAt),
        lt(nodes.trashedAt, cutoff),
        sql`${nodes.trashRootId} = ${nodes.id}`,
      ),
    );
  let purged = 0;
  for (const { accountId } of accounts) purged += await nodesService.emptyTrash(accountId, cutoff);
  const expiredUploads = await uploadsService.expire(now);
  return { purged, expiredUploads };
}
