import { Inject, Injectable } from '@nestjs/common';
import { UnauthorizedError } from '@nexus/service-kit';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { CLOUD_CONFIG, type CloudConfig } from '../config.js';

/** Download links stay valid for five minutes: long enough to start, short enough to leak little. */
export const FILE_LINK_TTL_MS = 5 * 60 * 1000;

/**
 * Signed download URLs for the owner's own files. Browsers download big files by navigating to a
 * URL (streamed to disk by the browser) rather than through fetch() into memory, and a navigation
 * cannot carry the bearer token — so the API signs (account, file, version, expiry) instead.
 */
@Injectable()
export class FileLinksService {
  private readonly key: Buffer;

  constructor(@Inject(CLOUD_CONFIG) private readonly config: CloudConfig) {
    this.key = createHmac('sha256', config.NEXUS_KEK).update('cloud-file-link').digest();
  }

  private sign(accountId: string, fileId: string, versionId: string, expires: number): string {
    return createHmac('sha256', this.key)
      .update(`${accountId}.${fileId}.${versionId}.${expires}`)
      .digest('base64url');
  }

  create(accountId: string, fileId: string, versionId: string, now = Date.now()) {
    const expires = now + FILE_LINK_TTL_MS;
    const signature = this.sign(accountId, fileId, versionId, expires);
    const query = new URLSearchParams({
      account: accountId,
      version: versionId,
      expires: String(expires),
      signature,
    });
    return {
      url: `${this.config.PUBLIC_ORIGIN}/v1/public/files/${fileId}/content?${query}`,
      expiresAt: new Date(expires).toISOString(),
    };
  }

  verify(
    fileId: string,
    query: { account?: string; version?: string; expires?: string; signature?: string },
  ) {
    const expires = Number(query.expires);
    if (
      !query.account ||
      !query.version ||
      !query.signature ||
      !Number.isFinite(expires) ||
      expires < Date.now()
    ) {
      throw new UnauthorizedError('link_expired', 'The download link has expired');
    }
    const expected = Buffer.from(this.sign(query.account, fileId, query.version, expires));
    const given = Buffer.from(query.signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new UnauthorizedError('link_invalid', 'The download link is not valid');
    }
    return { accountId: query.account, versionId: query.version };
  }
}
