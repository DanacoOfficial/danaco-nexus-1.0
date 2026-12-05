// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/domains/domains.service.ts
// Responsibility:   Implements domains.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type DnsQuery,
  formatZoneFile,
  generateMailZone,
  publicKeyPemFromDkim,
  type RecordCheck,
  reportAuthorizationRecord,
  verifyZone,
  type ZoneRecord,
} from '@nexus-mail/dns-zone';
import { type StalwartAdminClient, StalwartError } from '@nexus-mail/stalwart-client';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore, type DkimKeyRow, type DomainRow } from '../database/store.js';
import { mtaStsSettings } from '../discovery/discovery.service.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock, DNS_QUERY, STALWART } from '../tokens.js';
import { generateDkimPair, nextSequence, RETIRING_PERIOD_MS } from './dkim.js';

const HOSTNAME = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

export interface DomainView {
  name: string;
  kind: DomainRow['kind'];
  organizationId: string | null;
  verified: boolean;
  verifiedAt: string | null;
  dkim: { selector: string; algorithm: DkimKeyRow['algorithm']; stage: DkimKeyRow['stage'] }[];
}

export interface VerificationResult {
  domain: string;
  ready: boolean;
  checks: {
    name: string;
    type: string;
    purpose: string;
    required: boolean;
    status: string;
    detail: string;
  }[];
}

export function normalizeDomain(raw: string): string {
  const name = raw.trim().toLowerCase().replace(/\.$/, '');
  if (name.length > 253 || !HOSTNAME.test(name)) {
    throw new DomainProblem(400, 'invalid-domain', 'Invalid domain name', `"${raw}" is not a host name`);
  }
  return name;
}

function summarize(check: RecordCheck): VerificationResult['checks'][number] {
  return {
    name: check.expected.record.name,
    type: check.expected.record.type,
    purpose: check.expected.purpose,
    required: check.expected.required,
    status: check.status,
    detail: check.detail,
  };
}

@Injectable()
export class DomainsService {
  private readonly logger = new Logger(DomainsService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DNS_QUERY) private readonly dns: DnsQuery,
    private readonly store: ControlPlaneStore,
  ) {}

  private async require(name: string): Promise<DomainRow> {
    const domain = await this.store.domain(normalizeDomain(name));
    if (!domain) throw new DomainProblem(404, 'domain-not-found', 'Domain not found');
    return domain;
  }

  private async view(domain: DomainRow): Promise<DomainView> {
    const keys = await this.store.dkimKeys(domain.name);
    return {
      name: domain.name,
      kind: domain.kind,
      organizationId: domain.organizationId,
      verified: domain.verifiedAt !== null,
      verifiedAt: domain.verifiedAt?.toISOString() ?? null,
      dkim: keys
        .filter((key) => key.stage !== 'retired')
        // Keys are generated concurrently; a stable order keeps responses comparable between calls.
        .sort((a, b) => a.selector.localeCompare(b.selector))
        .map((key) => ({ selector: key.selector, algorithm: key.algorithm, stage: key.stage })),
    };
  }

  async list(): Promise<DomainView[]> {
    return Promise.all((await this.store.domains()).map((domain) => this.view(domain)));
  }

  async get(name: string): Promise<DomainView> {
    return this.view(await this.require(name));
  }

  /** Verified domains the platform or a customer can create mailboxes in. */
  async requireUsable(name: string): Promise<DomainRow> {
    const domain = await this.require(name);
    if (domain.verifiedAt === null) {
      throw new DomainProblem(409, 'domain-not-verified', 'Domain ownership is not verified yet');
    }
    return domain;
  }

  private async addKeys(domain: string, stage: 'active' | 'pending'): Promise<void> {
    const now = this.clock();
    const sequence = nextSequence(now, await this.store.dkimKeys(domain));
    for (const key of generateDkimPair(now, sequence)) {
      const id = await this.stalwart.createDkimKey({
        domain,
        selector: key.selector,
        algorithm: key.algorithm,
        privateKeyPem: key.privateKeyPem,
        stage,
      });
      await this.store.insertDkimKey({
        id,
        domain,
        selector: key.selector,
        algorithm: key.algorithm,
        stage,
        publicKeyPem: key.publicKeyPem,
      });
    }
  }

  /**
   * Takes over the DKIM keys a system domain already signs with (created by the server plan), so rotation,
   * the DNS wizard and the retirement of old keys treat them like keys of the control plane. Keys whose
   * public part cannot be read are left with the server; with no active key left, a new pair is created.
   */
  private async adoptKeys(domain: string): Promise<void> {
    for (const key of await this.stalwart.listDkimKeys(domain)) {
      if (!['pending', 'active', 'retiring'].includes(key.stage)) continue;
      const algorithm = key.algorithm as DkimKeyRow['algorithm'];
      let publicKeyPem: string;
      try {
        publicKeyPem = publicKeyPemFromDkim(key.dnsPublicKey, algorithm);
      } catch {
        this.logger.warn({ event: 'dkim-adopt-skipped', domain, selector: key.selector });
        continue;
      }
      await this.store.insertDkimKey({
        id: key.id,
        domain,
        selector: key.selector,
        algorithm,
        stage: key.stage as DkimKeyRow['stage'],
        publicKeyPem,
      });
    }
    if (!(await this.store.dkimKeys(domain)).some((key) => key.stage === 'active')) {
      await this.addKeys(domain, 'active');
    }
  }

  private async serve(name: string): Promise<void> {
    await this.stalwart.createDomain(name, { reportAddress: `dmarc@${this.config.REPORT_DOMAIN}` });
  }

  /**
   * System domains are served and sign at once. A customer domain reaches the mail server only after
   * its ownership is verified: a served domain is local, so an unverified `gmail.com` would divert
   * the platform's mail for it. Its keys start pending and sign once their records are visible.
   */
  async create(rawName: string, organizationId: string | null, actor: string): Promise<DomainView> {
    const name = normalizeDomain(rawName);
    if (await this.store.domain(name)) {
      throw new DomainProblem(409, 'domain-exists', 'Domain already exists');
    }
    const system = this.config.SYSTEM_DOMAINS.includes(name);
    // A system domain the mail server already serves (its plan creates it) is adopted: recorded here with
    // the DKIM keys it already signs with, so there is no second domain and no second pair of keys.
    let adopted = false;
    if (system) {
      try {
        await this.serve(name);
      } catch (error) {
        if (!(error instanceof StalwartError && error.type === 'primaryKeyViolation')) throw error;
        adopted = true;
      }
    } else if ((await this.stalwart.listDomains()).some((served) => served.name === name)) {
      throw new DomainProblem(409, 'domain-exists', 'Domain already exists');
    }
    const now = this.clock();
    await this.store.insertDomain({
      name,
      organizationId,
      kind: system ? 'system' : 'customer',
      ownershipToken: randomBytes(24).toString('base64url'),
      verifiedAt: system ? now : null,
    });
    if (system && adopted) await this.adoptKeys(name);
    else if (system) await this.addKeys(name, 'active');
    await this.store.audit({
      actor,
      action: 'domain.create',
      target: name,
      details: adopted ? { organizationId, adopted } : { organizationId },
    });
    return this.get(name);
  }

  /** Custom domains the person added in Account Center. */
  async listForSelf(subject: string): Promise<DomainView[]> {
    const owned = await this.store.domainsOwnedBy(subject);
    return Promise.all(owned.map((name) => this.get(name)));
  }

  /** A person adding their own domain: never a system domain, up to the per-person limit. */
  async createForSelf(rawName: string, subject: string): Promise<DomainView> {
    const name = normalizeDomain(rawName);
    if (this.config.SYSTEM_DOMAINS.includes(name)) {
      throw new DomainProblem(409, 'domain-exists', 'Domain already exists');
    }
    if ((await this.store.domainsOwnedBy(subject)).length >= this.config.SELF_SERVICE_MAX_DOMAINS) {
      throw new DomainProblem(409, 'domain-limit', 'Domain limit reached', undefined, {
        limit: this.config.SELF_SERVICE_MAX_DOMAINS,
      });
    }
    const created = await this.create(name, null, subject);
    await this.store.insertDomainOwner(created.name, subject);
    return created;
  }

  /** The domain if the person owns it; anyone else's domain answers as if it did not exist. */
  async requireOwned(rawName: string, subject: string): Promise<string> {
    const name = normalizeDomain(rawName);
    if (!(await this.store.domainsOwnedBy(subject)).includes(name)) {
      throw new DomainProblem(404, 'domain-not-found', 'Domain not found');
    }
    return name;
  }

  async removeForSelf(rawName: string, subject: string): Promise<void> {
    const name = await this.requireOwned(rawName, subject);
    await this.remove(name, subject);
    await this.store.deleteDomainOwner(name);
  }

  /** PEM of the mail host's certificate for the DANE record, only in the zones of the platform's own domains. */
  private daneCertificate(kind: DomainRow['kind']): string | null {
    const path = this.config.DANE_CERTIFICATE_PATH;
    if (!path || kind !== 'system') return null;
    try {
      return readFileSync(path, 'utf8');
    } catch {
      // A missing file must not take the DNS view down; the record is simply not offered.
      this.logger.warn({ event: 'dane-certificate-unreadable' });
      return null;
    }
  }

  async records(name: string): Promise<ZoneRecord[]> {
    const domain = await this.require(name);
    const keys = (await this.store.dkimKeys(domain.name)).filter((key) => key.stage !== 'retired');
    return generateMailZone({
      domain: domain.name,
      mailHost: this.config.MAIL_HOST,
      mailHostAddresses: { ipv4: this.config.MAIL_HOST_IPV4, ipv6: this.config.MAIL_HOST_IPV6 },
      dkim: keys.map((key) => ({
        selector: key.selector,
        algorithm: key.algorithm,
        publicKeyPem: key.publicKeyPem,
      })),
      dmarc: {
        policy: 'reject',
        aggregateReportAddress: `dmarc@${this.config.REPORT_DOMAIN}`,
        failureReportAddress: null,
        percentage: 100,
        strictAlignment: false,
      },
      mtaSts: mtaStsSettings(this.config),
      tlsReportAddress: `tlsrpt@${this.config.REPORT_DOMAIN}`,
      webHost: this.config.WEB_HOST,
      bimiLogoUrl: null,
      daneCertificatePem: this.daneCertificate(domain.kind),
      ownershipToken: domain.kind === 'customer' ? domain.ownershipToken : null,
    });
  }

  /**
   * Authorizations the platform zone needs so that other mail systems send aggregate reports of customer
   * domains to the report mailboxes (RFC 7489 §7.1): one TXT record per verified customer domain.
   */
  async reportAuthorizations(): Promise<{ records: ZoneRecord[]; zoneFile: string }> {
    const records = (await this.store.domains())
      .filter((domain) => domain.kind === 'customer' && domain.verifiedAt !== null)
      .map((domain) => reportAuthorizationRecord(domain.name, this.config.REPORT_DOMAIN));
    return { records, zoneFile: formatZoneFile(this.config.REPORT_DOMAIN, records) };
  }

  /**
   * Checks the published records. The first successful check marks ownership, serves the domain and
   * creates its pending keys; later checks let the keys sign once their records are visible.
   */
  async verify(name: string, actor: string): Promise<VerificationResult> {
    const domain = await this.require(name);
    const { ready, checks } = await verifyZone(await this.records(domain.name), this.dns);
    if (ready && domain.verifiedAt === null) {
      try {
        await this.serve(domain.name);
      } catch (error) {
        // Served by an earlier attempt that stopped before the domain was marked verified.
        if (!(error instanceof StalwartError && error.type === 'primaryKeyViolation')) throw error;
      }
      if ((await this.store.dkimKeys(domain.name)).length === 0) await this.addKeys(domain.name, 'pending');
      await this.store.markDomainVerified(domain.name, this.clock());
      await this.store.audit({ actor, action: 'domain.verify', target: domain.name });
    } else if (ready && (await this.store.dkimKeys(domain.name)).every((key) => key.stage !== 'active')) {
      await this.advanceDkim(domain.name);
    }
    return { domain: domain.name, ready, checks: checks.map(summarize) };
  }

  private async setStage(key: DkimKeyRow, stage: DkimKeyRow['stage']): Promise<void> {
    await this.stalwart.setDkimStage(key.id, stage);
    await this.store.setDkimStage(key.id, stage, this.clock());
  }

  /** Starts a rotation: a new key pair is published as pending while the current pair keeps signing. */
  async rotateDkim(name: string, actor: string): Promise<DomainView> {
    const domain = await this.requireUsable(name);
    const keys = await this.store.dkimKeys(domain.name);
    if (keys.some((key) => key.stage === 'pending')) {
      throw new DomainProblem(409, 'rotation-in-progress', 'A DKIM rotation is already in progress');
    }
    await this.addKeys(domain.name, 'pending');
    await this.store.audit({ actor, action: 'domain.dkim.rotate', target: domain.name });
    return this.get(domain.name);
  }

  /**
   * Moves rotations forward: pending keys whose DNS record is visible start signing and the keys
   * they replace retire; retiring keys past the grace period are withdrawn. Safe to run repeatedly.
   */
  async advanceDkim(name: string): Promise<DomainView> {
    const domain = await this.requireUsable(name);
    const keys = await this.store.dkimKeys(domain.name);
    const pending = keys.filter((key) => key.stage === 'pending');
    if (pending.length > 0) {
      const records = (await this.records(domain.name)).filter((record) => record.purpose === 'dkim');
      const { ready } = await verifyZone(
        records.filter((record) => pending.some((key) => record.record.name.startsWith(`${key.selector}.`))),
        this.dns,
      );
      if (ready) {
        for (const key of keys.filter((entry) => entry.stage === 'active'))
          await this.setStage(key, 'retiring');
        for (const key of pending) await this.setStage(key, 'active');
      }
    }
    const cutoff = this.clock().getTime() - RETIRING_PERIOD_MS;
    for (const key of keys.filter((entry) => entry.stage === 'retiring')) {
      if (key.stageChangedAt.getTime() <= cutoff) {
        await this.stalwart.deleteDkimKey(key.id);
        await this.store.deleteDkimKey(key.id);
      }
    }
    return this.get(domain.name);
  }

  /** Periodic job (maintenance.sh): moves every verified domain's DKIM rotation forward. */
  async advanceAllDkim(): Promise<{ domains: number; failed: number }> {
    let domains = 0;
    let failed = 0;
    for (const domain of await this.store.domains()) {
      if (domain.verifiedAt === null) continue;
      domains += 1;
      try {
        await this.advanceDkim(domain.name);
      } catch (error) {
        failed += 1;
        this.logger.warn(`DKIM rotation step failed for ${domain.name}: ${String(error)}`);
      }
    }
    return { domains, failed };
  }

  async remove(name: string, actor: string): Promise<void> {
    const domain = await this.require(name);
    if ((await this.store.countMailboxes(domain.name)) > 0) {
      throw new DomainProblem(409, 'domain-in-use', 'Delete the mailboxes of the domain first');
    }
    for (const key of await this.store.dkimKeys(domain.name)) await this.stalwart.deleteDkimKey(key.id);
    // An unverified customer domain never reached the mail server.
    if (domain.verifiedAt !== null) await this.stalwart.deleteDomain(domain.name);
    await this.store.deleteDomain(domain.name);
    await this.store.audit({ actor, action: 'domain.delete', target: domain.name });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
