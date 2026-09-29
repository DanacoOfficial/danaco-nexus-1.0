import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  Keyring,
  NotFoundError,
  randomToken,
  UnauthorizedError,
} from '@nexus/service-kit';
import { SAML, type Profile } from '@node-saml/node-saml';
import { and, eq } from 'drizzle-orm';
import { resolveTxt } from 'node:dns/promises';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { organizationMembers, organizations } from '../database/schema.js';
import { KEYRING } from '../keys/signing-keys.service.js';
import { VALKEY } from '../tokens/tokens.service.js';
import type { Redis } from 'ioredis';
import type { ExternalClaims, OidcProviderSettings } from './external-identity.service.js';

export const oidcSsoSchema = z.object({
  protocol: z.literal('oidc'),
  issuer: z.url(),
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
});
export const samlSsoSchema = z.object({
  protocol: z.literal('saml'),
  entryPoint: z.url(),
  idpIssuer: z.string().min(1),
  /** IdP signing certificate (PEM body or full PEM). */
  idpCert: z.string().min(100),
});
export const ssoConfigSchema = z.discriminatedUnion('protocol', [oidcSsoSchema, samlSsoSchema]);
export type SsoConfig = z.infer<typeof ssoConfigSchema>;

export const DNS_RESOLVER = Symbol('DNS_RESOLVER');
export type TxtResolver = (domain: string) => Promise<string[][]>;
export const systemTxtResolver: TxtResolver = (domain) => resolveTxt(domain);

type OrganizationRow = typeof organizations.$inferSelect;

/**
 * Business organisations: verified e-mail domain, members and single sign-on (OIDC or SAML 2.0).
 * SSO applies only after the organisation proves ownership of the domain with a DNS TXT record,
 * otherwise anyone could claim a domain and intercept its users' sign-ins.
 */
@Injectable()
export class OrganizationsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(VALKEY) private readonly valkey: Redis,
    @Inject(KEYRING) private readonly keyring: Keyring,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    @Inject(DNS_RESOLVER) private readonly resolveTxtRecords: TxtResolver,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  private view(row: OrganizationRow, role?: string) {
    return {
      id: row.id,
      name: row.name,
      domain: row.domain,
      domainVerified: row.domainVerifiedAt !== null,
      verificationRecord: `nexus-verification=${row.domainVerificationToken}`,
      ssoProtocol: row.ssoProtocol,
      ...(role ? { role } : {}),
    };
  }

  async create(ownerId: string, name: string, domain: string) {
    const [existing] = await this.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.domain, domain));
    if (existing)
      throw new ConflictError(
        'domain_taken',
        'Another organisation already registered this domain',
      );
    const id = uuidv7();
    await this.db.transaction(async (tx) => {
      await tx
        .insert(organizations)
        .values({ id, name, domain, domainVerificationToken: randomToken(18) });
      await tx
        .insert(organizationMembers)
        .values({ organizationId: id, accountId: ownerId, role: 'owner' });
    });
    return this.get(ownerId, id);
  }

  async listForAccount(accountId: string) {
    const rows = await this.db
      .select({ org: organizations, role: organizationMembers.role })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(eq(organizationMembers.accountId, accountId));
    return rows.map((r) => this.view(r.org, r.role));
  }

  private async membership(accountId: string, organizationId: string) {
    const [row] = await this.db
      .select({ org: organizations, role: organizationMembers.role })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(
        and(
          eq(organizationMembers.accountId, accountId),
          eq(organizationMembers.organizationId, organizationId),
        ),
      );
    if (!row) throw new NotFoundError('Organisation');
    return row;
  }

  async get(accountId: string, organizationId: string) {
    const { org, role } = await this.membership(accountId, organizationId);
    return this.view(org, role);
  }

  private async requireAdmin(accountId: string, organizationId: string) {
    const row = await this.membership(accountId, organizationId);
    if (row.role === 'member') throw new ForbiddenError('organisation_admin_required');
    return row.org;
  }

  async verifyDomain(accountId: string, organizationId: string) {
    const org = await this.requireAdmin(accountId, organizationId);
    let records: string[][];
    try {
      records = await this.resolveTxtRecords(org.domain);
    } catch {
      records = [];
    }
    const expected = `nexus-verification=${org.domainVerificationToken}`;
    if (!records.some((chunks) => chunks.join('') === expected)) {
      throw new DomainError(
        'domain_not_verified',
        422,
        'Verification record not found',
        `Publish a TXT record "${expected}" on ${org.domain}`,
      );
    }
    await this.db
      .update(organizations)
      .set({ domainVerifiedAt: this.clock.now(), updatedAt: this.clock.now() })
      .where(eq(organizations.id, org.id));
    return this.get(accountId, organizationId);
  }

  async configureSso(accountId: string, organizationId: string, sso: SsoConfig) {
    const org = await this.requireAdmin(accountId, organizationId);
    if (!org.domainVerifiedAt)
      throw new ForbiddenError(
        'domain_not_verified',
        'Verify the domain before enabling single sign-on',
      );
    const encrypted = this.keyring.encrypt(JSON.stringify(sso), `organizations:${org.id}`);
    await this.db
      .update(organizations)
      .set({ ssoProtocol: sso.protocol, ssoConfig: encrypted, updatedAt: this.clock.now() })
      .where(eq(organizations.id, org.id));
    return this.get(accountId, organizationId);
  }

  async addMember(organizationId: string, accountId: string): Promise<void> {
    await this.db
      .insert(organizationMembers)
      .values({ organizationId, accountId, role: 'member' })
      .onConflictDoNothing();
  }

  /** Organisation that handles sign-in for this e-mail domain, if SSO is set up. */
  async discover(
    email: string,
  ): Promise<{ organizationId: string; name: string; protocol: 'oidc' | 'saml' } | undefined> {
    const domain = email.split('@')[1]?.toLowerCase();
    if (!domain) return undefined;
    const [org] = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.domain, domain));
    if (!org?.domainVerifiedAt || !org.ssoProtocol) return undefined;
    return { organizationId: org.id, name: org.name, protocol: org.ssoProtocol };
  }

  async ssoFor(organizationId: string): Promise<{ org: OrganizationRow; sso: SsoConfig }> {
    const [org] = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId));
    if (!org?.ssoConfig || !org.domainVerifiedAt)
      throw new NotFoundError('Single sign-on configuration');
    const sso = ssoConfigSchema.parse(
      JSON.parse(this.keyring.decryptString(org.ssoConfig, `organizations:${org.id}`)),
    );
    return { org, sso };
  }

  oidcSettings(
    org: OrganizationRow,
    sso: Extract<SsoConfig, { protocol: 'oidc' }>,
  ): OidcProviderSettings {
    return {
      id: `org:${org.id}`,
      issuer: sso.issuer,
      clientId: sso.clientId,
      clientSecret: sso.clientSecret,
      scope: 'openid email profile',
    };
  }

  private saml(org: OrganizationRow, sso: Extract<SsoConfig, { protocol: 'saml' }>): SAML {
    return new SAML({
      entryPoint: sso.entryPoint,
      issuer: this.spEntityId(org.id),
      callbackUrl: `${this.config.PUBLIC_ORIGIN}/v1/auth/saml/${org.id}/acs`,
      idpCert: sso.idpCert,
      idpIssuer: sso.idpIssuer,
      audience: this.spEntityId(org.id),
      wantAssertionsSigned: true,
      wantAuthnResponseSigned: false,
      signatureAlgorithm: 'sha256',
      acceptedClockSkewMs: 5000,
      identifierFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
    });
  }

  spEntityId(organizationId: string): string {
    return `${this.config.PUBLIC_ORIGIN}/v1/auth/saml/${organizationId}/metadata`;
  }

  async samlLoginUrl(organizationId: string, relayState: string): Promise<string> {
    const { org, sso } = await this.ssoFor(organizationId);
    if (sso.protocol !== 'saml') throw new NotFoundError('SAML configuration');
    return this.saml(org, sso).getAuthorizeUrlAsync(relayState, undefined, {});
  }

  async samlMetadata(organizationId: string): Promise<string> {
    const { org, sso } = await this.ssoFor(organizationId);
    if (sso.protocol !== 'saml') throw new NotFoundError('SAML configuration');
    return this.saml(org, sso).generateServiceProviderMetadata(null, null);
  }

  /** Validates a SAML response (signature, audience, validity window) and maps it to claims. */
  async samlAssertion(
    organizationId: string,
    samlResponse: string,
  ): Promise<{ org: OrganizationRow; claims: ExternalClaims }> {
    const { org, sso } = await this.ssoFor(organizationId);
    if (sso.protocol !== 'saml') throw new NotFoundError('SAML configuration');
    let profile: Profile | null;
    try {
      ({ profile } = await this.saml(org, sso).validatePostResponseAsync({
        SAMLResponse: samlResponse,
      }));
    } catch (error) {
      throw new UnauthorizedError('saml_invalid', (error as Error).message);
    }
    // Each assertion is accepted once: a captured SAMLResponse cannot be replayed.
    const assertionId = /<(?:\w+:)?Assertion\b[^>]*\sID="([^"]+)"/.exec(
      profile?.getAssertionXml?.() ?? '',
    )?.[1];
    if (
      !assertionId ||
      (await this.valkey.set(`saml_assertion:${org.id}:${assertionId}`, '1', 'EX', 3600, 'NX')) !==
        'OK'
    ) {
      throw new UnauthorizedError('saml_replay', 'This sign-in response was already used');
    }
    const email = String(profile?.email ?? profile?.nameID ?? '').toLowerCase();
    if (!email.endsWith(`@${org.domain}`))
      throw new UnauthorizedError(
        'saml_domain_mismatch',
        'The identity provider asserted an address outside the organisation domain',
      );
    const name = String(
      profile?.['displayName'] ??
        profile?.['http://schemas.microsoft.com/identity/claims/displayname'] ??
        email.split('@')[0],
    );
    return { org, claims: { subject: String(profile!.nameID), email, emailVerified: true, name } };
  }

  /** Records membership for SSO sign-ins so the account appears in the organisation. */
  async recordSsoMember(org: OrganizationRow, accountId: string, meta: RequestMeta): Promise<void> {
    await this.addMember(org.id, accountId);
    await this.audit.record('login_succeeded', accountId, meta, { sso: org.id });
  }
}
